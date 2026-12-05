// Owns all NPCs: spawning/respawning, police dispatch by heat, separation, witnesses, combat resolution.
import { NPC } from './NPC.js';
import { findTargets, computeDamage, knockback } from '../combat/Combat.js';
import { RNG } from '../core/rng.js';
import { MAP_RADIUS } from '../world/terrain.js';

export const NPC_CONFIG = Object.freeze({
  initialCitizens: 14, initialToughs: 2, minCitizens: 12, maxCorpses: 24,
  witnessRadius: 15, respawnInterval: 4, policeInterval: 5, maxPolice: 5,
});

export class NPCManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.rng = new RNG(1234);
    this.seedCounter = 1;
    this.respawnT = 0; this.policeT = 0;
    this._targets = [];
  }

  get alive() { return this.list.filter((n) => n.alive); }

  spawn(type, x, z) {
    const npc = new NPC(this, { type, seed: this.seedCounter++, x, z });
    this.game.scene.add(npc.root);
    this.list.push(npc);
    return npc;
  }

  randomSpawnPoint(minFromPlayer = 14, edge = false) {
    const w = this.game.world, p = this.game.player.pos;
    for (let i = 0; i < 60; i++) {
      const np = w.navPoints[Math.floor(this.rng.next() * w.navPoints.length)];
      const r = Math.hypot(np.x, np.y);
      if (edge && r < MAP_RADIUS - 18) continue;
      if (Math.hypot(np.x - p.x, np.y - p.z) < minFromPlayer) continue;
      return { x: np.x, z: np.y };
    }
    return null;
  }

  spawnInitial() {
    for (let i = 0; i < NPC_CONFIG.initialCitizens; i++) {
      const sp = this.randomSpawnPoint(8); if (sp) this.spawn('citizen', sp.x, sp.z);
    }
    for (let i = 0; i < NPC_CONFIG.initialToughs; i++) {
      const sp = this.randomSpawnPoint(16); if (sp) this.spawn('tough', sp.x, sp.z);
    }
  }

  clear() {
    for (const n of this.list) n.dispose();
    this.list.length = 0;
    this.seedCounter = 1; this.rng = new RNG(1234);
    this.respawnT = 0; this.policeT = 0;
  }

  update(dt) {
    const game = this.game;
    const ctx = { player: game.player, world: game.world };
    for (const n of this.list) n.update(dt, ctx);

    // separation between living NPCs and from the player (O(n^2), n <= ~30)
    const live = this.list.filter((n) => n.alive && !n.airborne);
    const pp = game.player.pos;
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j];
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          a.pos.x -= (dx / d) * push; a.pos.z -= (dz / d) * push;
          b.pos.x += (dx / d) * push; b.pos.z += (dz / d) * push;
        }
      }
      if (game.player.alive) {
        const dx = a.pos.x - pp.x, dz = a.pos.z - pp.z;
        const min = a.radius + 0.58;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2); a.pos.x += (dx / d) * (min - d); a.pos.z += (dz / d) * (min - d); }
      }
    }

    // corpse cap: oldest bodies sink into the sand
    const down = this.list.filter((n) => !n.alive && n.state === 'down');
    if (down.length > NPC_CONFIG.maxCorpses) {
      down.sort((a, b) => b.downT - a.downT);
      for (let i = 0; i < down.length - NPC_CONFIG.maxCorpses; i++) { down[i].setState('sinking'); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.list[i].removed) { this.list[i].dispose(); this.list.splice(i, 1); }
    }

    // respawn citizens at the edge so the street stays busy
    this.respawnT -= dt;
    const citizens = this.list.filter((n) => n.alive && n.type === 'citizen').length;
    if (citizens < NPC_CONFIG.minCitizens && this.respawnT <= 0) {
      const sp = this.randomSpawnPoint(26, true);
      if (sp) { const n = this.spawn('citizen', sp.x, sp.z); n._pickWander(game.world); }
      this.respawnT = NPC_CONFIG.respawnInterval;
    }
    // police dispatch
    this.policeT -= dt;
    const heat = game.rules.heatLevel;
    const police = this.list.filter((n) => n.alive && n.type === 'police').length;
    if (heat > 0 && police < Math.min(NPC_CONFIG.maxPolice, heat) && this.policeT <= 0) {
      const sp = this.randomSpawnPoint(24, true);
      if (sp) { const n = this.spawn('police', sp.x, sp.z); n.aggro = true; n.setState('chase'); game.events.emit('npc:police', { npc: n }); }
      this.policeT = NPC_CONFIG.policeInterval;
    }
  }

  /** Witnesses near a violent event panic / get aggressive. */
  alert(pos, radius = NPC_CONFIG.witnessRadius, except = null) {
    for (const n of this.list) {
      if (!n.alive || n === except) continue;
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z);
      if (d < radius) n.alarm(pos, d < radius * 0.5 ? 1 : 0.5);
    }
  }

  /** Resolve a player attack. Returns the list of hit results. */
  resolveAttack(attack, origin, yaw, { devil = false, fallHeight = 0, rangeOverride } = {}) {
    const targets = this._targets; targets.length = 0;
    for (const n of this.list) if (n.alive) targets.push({ pos: n.pos, radius: n.radius, alive: true, npc: n });
    const hits = findTargets(targets, origin, yaw, attack, rangeOverride);
    const results = [];
    for (const h of hits) {
      const n = h.target.npc;
      const damage = computeDamage(attack, { devil, fallHeight, distance: h.distance });
      const kb = knockback(origin, n.pos, attack, devil);
      const r = n.takeHit({ damage, knock: kb, attack, from: origin });
      results.push({ npc: n, damage, killed: r.killed, knock: kb, distance: h.distance });
    }
    return results;
  }

  /** Yaw towards the best target in front of `yaw` within 4.5 m (soft lock-on), or null. */
  aimAssist(pos, yaw) {
    let best = null, bestScore = Infinity;
    for (const n of this.list) {
      if (!n.alive) continue;
      const dx = n.pos.x - pos.x, dz = n.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 4.5) continue;
      const a = Math.atan2(dx, dz);
      let diff = Math.abs(((a - yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff > 0.9) continue;
      const score = d + diff * 3;
      if (score < bestScore) { bestScore = score; best = a; }
    }
    return best;
  }

  counts() {
    const c = { citizen: 0, tough: 0, police: 0, corpses: 0, total: this.list.length };
    for (const n of this.list) { if (n.alive) c[n.type]++; else c.corpses++; }
    return c;
  }
}
