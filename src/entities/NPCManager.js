// Owns all NPCs: spawning/respawning, police dispatch by heat, separation, witnesses, combat resolution.
import { NPC } from './NPC.js';
import { findTargets, computeDamage, knockback, wrapAngle } from '../combat/Combat.js';
import { RNG } from '../core/rng.js';
import { MAP_RADIUS } from '../world/terrain.js';
import * as THREE from 'three';

// Render detail by view (performance, AC-FINAL condition 4). Fish are drawn as ~9 rig parts + outlines,
// and every part also drew into the 68 m sun shadow map, also for fish behind the camera.
//   0 near (< 16 m): all parts cast shadows (except the face, which sits inside the head's shadow)
//   1 mid  (16-30 m): head, torso and hips cast shadows
//   2 far  (> 30 m): head and torso cast shadows, no outlines
//   3 out of view (camera frustum widened by 3.5 m for shadows that fall into view): no shadow casting
const LOD_NEAR = 16, LOD_FAR = 30, LOD_HYST = 1.5, LOD_SHADOW_MARGIN = 3.5;
const LOD_CASTERS = [null, new Set(['head', 'torso', 'hips']), new Set(['head', 'torso']), new Set()];
const _frustum = new THREE.Frustum(), _pv = new THREE.Matrix4(), _sphere = new THREE.Sphere();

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
    // Keep the first pearl clear and put a pair of pedestrians in view.
    this.spawn('citizen', -4, 1);
    this.spawn('citizen', 5, -2);
    for (let i = 2; i < NPC_CONFIG.initialCitizens; i++) {
      const sp = this.randomSpawnPoint(8); if (sp) this.spawn('citizen', sp.x, sp.z);
    }
    for (let i = 0; i < NPC_CONFIG.initialToughs; i++) {
      const sp = this.randomSpawnPoint(16); if (sp) this.spawn('tough', sp.x, sp.z);
    }
    // On The Frozen Night, plant disguised Haunted Snowmen & Gift Mimics around landmarks!
    if (this.game.world?.map === 'frozen') {
      const ambushSpots = [
        ['haunted_snowman', -14, -14],
        ['haunted_snowman', 34, 16],
        ['gift_mimic', 32, -8],
        ['gift_mimic', -34, 24],
      ];
      for (const [type, x, z] of ambushSpots) {
        if (!this.game.world.colliders.blocked(x, z, 1.0)) this.spawn(type, x, z);
      }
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
    for (const n of this.list) {
      if (n.chillT > 0 && n.alive) { n.chillT -= dt; n.flash = Math.max(0, n.flash - dt * 4.5); n.update(dt * 0.1, ctx); } // Cold Current: frozen fish barely move
      else n.update(dt, ctx);
    }

    // separation between living NPCs and from the player (O(n^2), n <= ~30)
    const live = this._live || (this._live = []); live.length = 0;
    let citizens = 0, police = 0;
    for (const n of this.list) {
      if (!n.alive) continue;
      if (n.type === 'citizen') citizens++; else if (n.type === 'police') police++;
      if (!n.airborne) live.push(n);
    }
    const pp = game.player.pos;
    const colliders = game.world.colliders;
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
      if (game.player.alive && Math.abs(pp.y - a.pos.y) < 1.6) { // CR-008: no shove when the player is above (jump/slam)
        const dx = a.pos.x - pp.x, dz = a.pos.z - pp.z;
        const min = a.radius + 0.58;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2); a.pos.x += (dx / d) * (min - d); a.pos.z += (dz / d) * (min - d); }
      }
    }
    // CR-008: separation must not push anyone into a wall
    for (const a of live) colliders.resolve(a.pos, a.radius, 2);

    // corpse cap: oldest bodies sink into the sand (reused scratch array, zero per-frame alloc)
    const down = this._down || (this._down = []); down.length = 0;
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i];
      if (!n.alive && n.state === 'down') down.push(n);
    }
    if (down.length > NPC_CONFIG.maxCorpses) {
      down.sort((a, b) => b.downT - a.downT);
      for (let i = 0; i < down.length - NPC_CONFIG.maxCorpses; i++) { down[i].setState('sinking'); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.list[i].removed) { this.list[i].dispose(); this.list.splice(i, 1); }
    }

    if (game.director?.managed) return;
    // respawn citizens at the edge so the street stays busy
    this.respawnT -= dt;
    if (citizens < NPC_CONFIG.minCitizens && this.respawnT <= 0) {
      const sp = this.randomSpawnPoint(26, true);
      if (sp) { const n = this.spawn('citizen', sp.x, sp.z); n._pickWander(game.world); }
      this.respawnT = NPC_CONFIG.respawnInterval;
    }
    // police dispatch
    this.policeT -= dt;
    const heat = game.rules.heatLevel;
    if (game.state === 'playing' && heat > 0 && police < Math.min(NPC_CONFIG.maxPolice, heat) && this.policeT <= 0) {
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
    this.emitNoise(pos, radius * 1.15);
  }

  /** Acoustic sound event that draws Nightmare / smart enemies (and Frozen Night ambushes) to investigate. */
  emitNoise(pos, baseRadius = 14) {
    const diff = this.game.getDifficulty?.();
    const smart = !!diff?.smartAI;
    if (!smart && this.game.world?.map !== 'frozen') return;
    const scale = diff ? diff.hearingRange / 15 : 1;
    const radius = baseRadius * scale;
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i];
      if (!n.alive || n.type === 'citizen') continue;
      if (!smart && !n.disguised) continue;
      n.hearNoise?.(pos, radius);
    }
  }

  /** Resolve a player attack. Returns the list of hit results. */
  resolveAttack(attack, origin, yaw, { devil = false, fallHeight = 0, rangeOverride } = {}) {
    const targets = this._targets; targets.length = 0;
    for (const n of this.list) if (n.alive && !n.shielded) targets.push({ pos: n.pos, radius: n.radius, alive: true, npc: n });
    const evo = this.game.evo;
    const hits = findTargets(targets, origin, yaw, attack, rangeOverride ?? evo?.rangeFor(attack));
    const results = [];
    for (const h of hits) {
      const n = h.target.npc;
      const perks = this.game.profile;
      const bonus = attack.name === 'slam' && perks.has('slam') ? 1.25 :
        ['jab','jab2','haymaker'].includes(attack.name) && perks.has('punch') ? 1.2 : 1;
      const damage = Math.round(computeDamage(attack, { devil, fallHeight, distance: h.distance }) * bonus * (evo?.damageMult(attack, n) ?? 1));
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
      if (!n.alive || n.shielded) continue;
      const dx = n.pos.x - pos.x, dz = n.pos.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 4.5) continue;
      const a = Math.atan2(dx, dz);
      const diff = Math.abs(wrapAngle(a - yaw));
      if (diff > 0.9) continue;
      const score = d + diff * 3;
      if (score < bestScore) { bestScore = score; best = a; }
    }
    return best;
  }

  /** Choose each fish's render detail from its distance to the camera and whether it is in view. */
  updateLod(camera) {
    camera.updateMatrixWorld();
    _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = camera.position.x, cz = camera.position.z;
    for (const n of this.list) {
      _sphere.center.set(n.pos.x, n.pos.y + 1, n.pos.z); _sphere.radius = LOD_SHADOW_MARGIN;
      let level;
      if (!_frustum.intersectsSphere(_sphere)) level = 3;
      else {
        const d = Math.hypot(n.pos.x - cx, n.pos.z - cz);
        const prev = n.lod ?? 0, h = prev === 3 ? 0 : LOD_HYST;
        level = d < LOD_NEAR + (prev <= 0 ? h : -h) ? 0 : d < LOD_FAR + (prev <= 1 ? h : -h) ? 1 : 2;
      }
      if (level !== n.lod) this.applyLod(n, level);
    }
  }

  applyLod(n, level) {
    if (!n._lodParts) {
      n._lodParts = [];
      n.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline && o.castShadow !== undefined) n._lodParts.push({ mesh: o, name: o.name || o.parent?.name || '', cast: o.castShadow, outline: o.children.find((c) => c.userData.isOutline) || null }); });
    }
    const casters = LOD_CASTERS[level];
    for (const p of n._lodParts) {
      p.mesh.castShadow = p.cast && p.name !== 'face' && (casters === null || casters.has(p.name));
      if (p.outline) p.outline.visible = level < 2 || level === 3; // off-screen fish are culled anyway
    }
    n.lod = level;
  }

  counts() {
    const c = {
      citizen: 0, tough: 0, police: 0, tank: 0, flanker: 0, elite: 0,
      frost_brute: 0, jingle_stalker: 0, haunted_snowman: 0, gift_mimic: 0, frost_regent: 0,
      corpses: 0, total: this.list.length,
    };
    for (const n of this.list) { if (n.alive) c[n.type] = (c[n.type] || 0) + 1; else c.corpses++; }
    return c;
  }
}
