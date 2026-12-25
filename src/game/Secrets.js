// Phase 9: Secrets, Multi-Step Puzzles, Lore Objects & Hidden Christmas Presents across all 3 maps.
// Persistent discovery tracking via Profile, zero duplicate rewards, subtle world clues.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored } from '../render/toon.js';
import { VISITOR_POS } from '../entities/LostVisitor.js';

export const SECRETS = Object.freeze([
  // ---------------- Coral Row (4) ----------------
  Object.freeze({
    id: 'coral_visitor', map: 'coral', name: 'A Familiar Stranger',
    coins: 50, xp: 20, x: VISITOR_POS.x, z: VISITOR_POS.z, kind: 'visitor',
    lore: 'He insists this reef is a distorted mirror of his own home—and that his real best friend is missing.',
  }),
  Object.freeze({
    id: 'coral_switches', map: 'coral', name: 'Hidden Reef Cache',
    coins: 85, xp: 30, x: -24.5, z: -24.5, kind: 'switch_puzzle',
    switches: Object.freeze([
      { x: 11.8, z: 25.0, label: 'Valve behind Barnacle Burgers' },
      { x: -4.2, z: -14.2, label: 'Valve beside Buoy Lighthouse' },
      { x: -16.5, z: -24.0, label: 'Valve behind Urchin Dome' },
    ]),
    lore: 'Three brass coral valves groan open, revealing an old stash tucked behind Urchin Dome.',
  }),
  Object.freeze({
    id: 'coral_bottle', map: 'coral', name: 'Drifting Rift Bottle',
    coins: 45, xp: 15, x: -64.0, z: 24.0, kind: 'interact',
    lore: 'Note inside: "The trench cracked on December 24th. The lights went cold, and someone walked out wearing Patrick\'s smile."',
  }),
  Object.freeze({
    id: 'coral_bell', map: 'coral', name: 'Sunken Sleigh Bell',
    coins: 60, xp: 20, x: 46.0, z: -26.0, kind: 'interact',
    lore: 'A frost-rimmed brass sleigh bell buried in warm sand. When struck, icy snowflakes drift down across sunny Coral Row.',
  }),

  // ---------------- The Dark (4) ----------------
  Object.freeze({
    id: 'dark_obelisk', map: 'dark', name: 'Abyssal Rune Resonance',
    coins: 95, xp: 35, x: -72.0, z: 0.0, kind: 'rune_puzzle',
    // Activate in pitch order: Low (Cyan) -> Mid (Violet) -> High (Gold)
    runes: Object.freeze([
      { x: -72.0, z: -6.5, color: 0x36f5ff, pitch: 0.82, order: 0 },
      { x: -72.0, z: 6.5,  color: 0xc06bff, pitch: 1.05, order: 1 },
      { x: -66.5, z: 0.0,  color: 0xffd24d, pitch: 1.32, order: 2 },
    ]),
    lore: 'The three runes harmonize across the trench, unlocking an ancient cache beneath the Rift Obelisk.',
  }),
  Object.freeze({
    id: 'dark_sub_log', map: 'dark', name: 'Bathysphere Black Box',
    coins: 55, xp: 20, x: 38.5, z: 58.0, kind: 'interact',
    lore: 'Audio Log #19: "Sonar detected a civilian sponge falling straight through a blue tear above Coral Row. No return signal."',
  }),
  Object.freeze({
    id: 'dark_whisper_alcove', map: 'dark', name: 'Frozen Music Box',
    coins: 65, xp: 25, x: -68.0, z: 42.0, kind: 'interact',
    lore: 'An icy wind-up music box resting beside volcanic vents—it refuses to melt, humming a winter lullaby.',
  }),
  Object.freeze({
    id: 'dark_echo_portal', map: 'dark', name: 'The Angler\'s Rift Crack',
    coins: 70, xp: 25, x: -12.0, z: -68.0, kind: 'interact',
    lore: 'A hairline dimensional fracture murmurs: "Where did the real friend go? Follow the frost..."',
  }),

  // ---------------- The Frozen Night (5) ----------------
  Object.freeze({
    id: 'frozen_vault', map: 'frozen', name: 'Workshop Ice Cellar',
    coins: 90, xp: 35, x: 64.0, z: -32.0, kind: 'switch_puzzle',
    switches: Object.freeze([
      { x: 58.0, z: -26.5, label: 'East Candy-Cane Lever' },
      { x: 42.0, z: -24.0, label: 'North Workshop Lever' },
    ]),
    lore: 'Twin candy-cane levers unseal the frozen cellar behind the Toy Workshop, exposing a hoard of forgotten Shell Coins.',
  }),
  Object.freeze({
    id: 'frozen_cabin_note', map: 'frozen', name: 'Kringle Cabin Diary',
    coins: 50, xp: 20, x: -20.5, z: -50.0, kind: 'interact',
    lore: 'Torn page: "December 25th — The snow never stops falling underwater. The snowmen moved closer while I slept."',
  }),
  Object.freeze({
    id: 'frozen_lake_relic', map: 'frozen', name: 'Sunken Star Under the Ice',
    coins: 65, xp: 25, x: -44.0, z: 44.0, kind: 'interact',
    lore: 'Beneath the frozen pond gleams a warm pink star charm—a remnant of the real Patrick from another timeline.',
  }),
  Object.freeze({
    id: 'frozen_tree_chime', map: 'frozen', name: 'Heart of the Frost Tree',
    coins: 70, xp: 25, x: 0.0, z: -25.5, kind: 'interact',
    lore: 'A concealed golden bell chime behind the giant Christmas tree erupts in blinding aurora light!',
  }),
  Object.freeze({
    id: 'frozen_secret_ending_altar', map: 'frozen', name: 'The Rift Snowglobe',
    coins: 100, xp: 40, x: -65.5, z: 18.0, kind: 'snowglobe',
    lore: 'Inside the cracked snowglobe swirls a miniature Coral Row under warm sun. Defeating the Frost Regent now will shatter the curse!',
  }),
]);

export const SECRET_BY_ID = new Map(SECRETS.map((s) => [s.id, s]));

export const CHRISTMAS_PRESENTS = Object.freeze([
  Object.freeze({ id: 'present-ice-cellar',    x: 66.0,  z: -34.0, color: 0xe63946, ribbon: 0xffd166, coins: 30, xp: 10 }),
  Object.freeze({ id: 'present-frost-vault',   x: -68.0, z: 18.0,  color: 0x2a9d8f, ribbon: 0xffe66d, coins: 30, xp: 10 }),
  Object.freeze({ id: 'present-frozen-lake',   x: -44.0, z: 54.0,  color: 0x457b9d, ribbon: 0xff6b6b, coins: 30, xp: 10 }),
  Object.freeze({ id: 'present-kringle-back',  x: -34.0, z: -67.0, color: 0x9b5de5, ribbon: 0xfee440, coins: 30, xp: 10 }),
  Object.freeze({ id: 'present-market-nook',   x: 56.0,  z: 46.0,  color: 0xf15bb5, ribbon: 0x00f5d4, coins: 30, xp: 10 }),
  Object.freeze({ id: 'present-cottage-alley', x: -66.0, z: -17.0, color: 0xf77f00, ribbon: 0xffffff, coins: 30, xp: 10 }),
]);

let sharedSecretGeos = null;
function getSecretGeos() {
  if (sharedSecretGeos) return sharedSecretGeos;
  const beacon = mergeColored([
    { geo: new THREE.CylinderGeometry(0.32, 0.42, 0.22, 10), color: 0x2a3d5c, pos: [0, 0.11, 0] },
    { geo: new THREE.OctahedronGeometry(0.28, 0), color: 0xffe26b, pos: [0, 0.68, 0] },
  ]);
  const switchGeo = mergeColored([
    { geo: new THREE.CylinderGeometry(0.14, 0.20, 0.85, 8), color: 0x52647a, pos: [0, 0.425, 0] },
    { geo: new THREE.SphereGeometry(0.22, 10, 8), color: 0xffffff, pos: [0, 0.92, 0] },
  ]);
  const runeGeo = mergeColored([
    { geo: new THREE.CylinderGeometry(0.26, 0.34, 1.35, 6), color: 0x1d2740, pos: [0, 0.675, 0] },
    { geo: new THREE.OctahedronGeometry(0.26, 0), color: 0xffffff, pos: [0, 1.62, 0] },
  ]);
  const snowglobeGeo = mergeColored([
    { geo: new THREE.CylinderGeometry(0.42, 0.50, 0.32, 12), color: 0x4c2a1e, pos: [0, 0.16, 0] },
    { geo: new THREE.SphereGeometry(0.46, 16, 12), color: 0xbcf6ff, pos: [0, 0.68, 0] },
    { geo: new THREE.ConeGeometry(0.16, 0.34, 6), color: 0x3be07e, pos: [0, 0.62, 0] },
  ]);
  const presentBox = new THREE.BoxGeometry(0.95, 0.82, 0.95);
  const presentRibbon = mergeColored([
    { geo: new THREE.BoxGeometry(0.99, 0.86, 0.18), color: 0xffffff, pos: [0, 0, 0] },
    { geo: new THREE.BoxGeometry(0.18, 0.86, 0.99), color: 0xffffff, pos: [0, 0, 0] },
    { geo: new THREE.TorusGeometry(0.18, 0.055, 6, 12), color: 0xffffff, pos: [-0.14, 0.50, 0], rot: [0, 0, 0.4] },
    { geo: new THREE.TorusGeometry(0.18, 0.055, 6, 12), color: 0xffffff, pos: [0.14, 0.50, 0], rot: [0, 0, -0.4] },
  ]);
  sharedSecretGeos = { beacon, switchGeo, runeGeo, snowglobeGeo, presentBox, presentRibbon };
  return sharedSecretGeos;
}

export class SecretManager {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.name = 'SecretsLayer';
    game.scene.add(this.group);

    this.nodes = [];
    this.ownedMats = [];
    this.switchStates = new Map();
    this.runeOrder = 0;
    this.secretEndingArmed = false;
    this.runSecretsFound = 0;
    this.t = 0;
    this._buildAll();
  }

  _trackMat(m) { this.ownedMats.push(m); return m; }

  _buildAll() {
    const geos = getSecretGeos();
    const baseMat = toonMat(0xffffff, { vertexColors: true });

    for (const s of SECRETS) {
      if (s.kind === 'visitor') continue;
      if (s.kind === 'switch_puzzle') {
        s.switches.forEach((sw, idx) => {
          const mat = this._trackMat(toonMat(0xff725e, { vertexColors: true, emissive: 0xff4020, emissiveIntensity: 0.45, unique: true }));
          const mesh = new THREE.Mesh(geos.switchGeo, mat);
          addOutline(mesh, 0.02, 0x1a1026);
          this.group.add(mesh);
          this.nodes.push({
            type: 'switch', secret: s, index: idx, x: sw.x, z: sw.z, map: s.map,
            mesh, mat, prompt: `Activate ${sw.label}`,
          });
        });
      } else if (s.kind === 'rune_puzzle') {
        s.runes.forEach((r, idx) => {
          const mat = this._trackMat(toonMat(r.color, { vertexColors: true, emissive: r.color, emissiveIntensity: 0.55, unique: true }));
          const mesh = new THREE.Mesh(geos.runeGeo, mat);
          addOutline(mesh, 0.02, 0x0b0e1e);
          this.group.add(mesh);
          this.nodes.push({
            type: 'rune', secret: s, rune: r, index: idx, x: r.x, z: r.z, map: s.map,
            mesh, mat, prompt: `Touch Rune Pillar (${idx + 1}/3)`,
          });
        });
      } else {
        const isGlobe = s.kind === 'snowglobe';
        const mat = this._trackMat(toonMat(0xffffff, {
          vertexColors: true,
          emissive: isGlobe ? 0x54e8ff : 0xffc847,
          emissiveIntensity: 0.45,
          unique: true,
        }));
        const mesh = new THREE.Mesh(isGlobe ? geos.snowglobeGeo : geos.beacon, mat);
        addOutline(mesh, 0.02, 0x1d132e);
        this.group.add(mesh);
        this.nodes.push({
          type: 'secret', secret: s, x: s.x, z: s.z, map: s.map,
          mesh, mat, prompt: `Inspect ${s.name}`,
        });
      }
    }

    for (const pr of CHRISTMAS_PRESENTS) {
      const boxMat = this._trackMat(toonMat(pr.color, { emissive: pr.color, emissiveIntensity: 0.16, unique: true }));
      const ribMat = this._trackMat(toonMat(pr.ribbon, { vertexColors: true, emissive: pr.ribbon, emissiveIntensity: 0.25, unique: true }));
      const g = new THREE.Group();
      const box = new THREE.Mesh(geos.presentBox, boxMat);
      box.position.y = 0.41;
      addOutline(box, 0.025, 0x1a1026);
      const rib = new THREE.Mesh(geos.presentRibbon, ribMat);
      rib.position.y = 0.41;
      g.add(box, rib);
      this.group.add(g);
      this.nodes.push({
        type: 'present', present: pr, x: pr.x, z: pr.z, map: 'frozen',
        mesh: g, mat: boxMat, prompt: 'Open Hidden Christmas Present',
      });
    }
    void baseMat;
    this.syncMap();
  }

  resetRun() {
    this.runSecretsFound = 0;
    this.switchStates.clear();
    this.runeOrder = 0;
    this.secretEndingArmed = this.game.profile.secrets.has('frozen_secret_ending_altar') && this._endingReady();
    this.syncMap();
  }

  /** The altar answers those who met the Visitor or know enough of the reef's secrets. */
  _endingReady() { const p = this.game.profile; return p.visitorTalks > 0 || p.secrets.size >= 3; }

  syncMap() {
    const map = this.game.world?.map || 'coral';
    const hAt = this.game.world?.heightAt || (() => 0);
    const profile = this.game.profile;
    for (const n of this.nodes) {
      const onMap = n.map === map;
      if (n.type === 'present') {
        n.mesh.visible = onMap && !profile.presents.has(n.present.id);
      } else if (n.type === 'switch') {
        const done = profile.secrets.has(n.secret.id);
        n.mesh.visible = onMap;
        const lit = done || this.switchStates.get(`${n.secret.id}:${n.index}`);
        n.mat.emissive.setHex(lit ? 0x3effa8 : 0xff4020);
        n.mat.color.setHex(lit ? 0x7fffea : 0xff725e);
      } else if (n.type === 'rune') {
        n.mesh.visible = onMap;
      } else {
        n.mesh.visible = onMap;
        const done = profile.secrets.has(n.secret.id);
        n.mat.emissiveIntensity = done ? 0.12 : 0.55;
      }
      if (onMap) {
        const y = hAt(n.x, n.z);
        n.mesh.position.set(n.x, y, n.z);
        n.baseY = y;
      }
    }
  }

  getNearestInteractable() {
    if (this.game.state !== 'playing' || this.game.player.dead) return null;
    const map = this.game.world?.map;
    const p = this.game.player.pos;
    let best = null, bestD = 3.1;
    for (const n of this.nodes) {
      if (!n.mesh.visible || n.map !== map) continue;
      if (n.type === 'switch' && (this.game.profile.secrets.has(n.secret.id) || this.switchStates.get(`${n.secret.id}:${n.index}`))) continue;
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  markVisitorMet() {
    const s = SECRET_BY_ID.get('coral_visitor');
    if (s) this._unlockSecret(s, false);
  }

  _unlockSecret(s, showLore = true) {
    const g = this.game;
    const mult = g.getDifficulty().coinMult;
    const coins = Math.round(s.coins * mult);
    const newlyFound = g.profile.discoverSecret(s.id, { coins, xp: s.xp });
    if (newlyFound) {
      this.runSecretsFound++;
      g.runCoins = (g.runCoins || 0) + coins;
      g.runXP = (g.runXP || 0) + s.xp;
      g.audio?.playExtra?.('secret', { pos: g.player.pos });
      g.fx?.sparks?.({ x: s.x, y: (g.world.heightAt(s.x, s.z) || 0) + 1.1, z: s.z }, 28, 0xffe46b);
      g.ui?.toast(`SECRET DISCOVERED: ${s.name}`, `+${coins} Coins · +${s.xp} XP`, '#ff8fe8');
      g.checkAchievements?.();
    } else {
      g.audio?.playExtra?.('secret', { pos: g.player.pos, rate: 1.15, volume: 0.65 });
    }
    if (s.id === 'coral_bell') {
      g.audio?.playExtra?.('bell_distant', { pos: g.player.pos });
      g.fx?.dust?.(g.player.pos, 26, 0xe8f8ff, 4.5);
    }
    if (s.id === 'frozen_tree_chime') {
      g.audio?.playExtra?.('bell_distant', { pos: { x: 0, y: 4, z: -18 } });
      g.fx?.sparks?.({ x: 0, y: 6, z: -18 }, 40, 0xffe878);
    }
    if (s.id === 'frozen_secret_ending_altar') {
      if (this._endingReady()) this.secretEndingArmed = true;
    }
    if (showLore) {
      g.ui?.showSubtitle?.(`${s.name}: ${s.lore}`, 5.5);
    }
    this.syncMap();
    return newlyFound;
  }

  interactNearest() {
    const n = this.getNearestInteractable();
    if (!n) return false;
    const g = this.game;

    if (n.type === 'present') {
      const pr = n.present;
      const coins = Math.round(pr.coins * g.getDifficulty().coinMult);
      if (g.profile.findPresent(pr.id, { coins, xp: pr.xp })) {
        g.runCoins = (g.runCoins || 0) + coins;
        g.runXP = (g.runXP || 0) + pr.xp;
        g.audio?.playExtra?.('gift_open', { pos: n.mesh.position });
        g.fx?.sparks?.({ x: pr.x, y: n.baseY + 0.8, z: pr.z }, 26, 0xffe26b);
        g.ui?.toast(`CHRISTMAS PRESENT (${g.profile.presents.size}/${CHRISTMAS_PRESENTS.length})`, `+${coins} Coins · +${pr.xp} XP`, '#7fffea');
        g.checkAchievements?.();
      }
      n.mesh.visible = false;
      return true;
    }

    if (n.type === 'switch') {
      const key = `${n.secret.id}:${n.index}`;
      this.switchStates.set(key, true);
      n.mat.emissive.setHex(0x3effa8);
      n.mat.color.setHex(0x7fffea);
      g.audio?.playExtra?.('coin', { pos: n.mesh.position, rate: 0.9 + n.index * 0.2 });
      g.fx?.sparks?.({ x: n.x, y: n.baseY + 1.0, z: n.z }, 14, 0x7fffea);
      const count = n.secret.switches.filter((_, idx) => this.switchStates.get(`${n.secret.id}:${idx}`)).length;
      if (count >= n.secret.switches.length) {
        this._unlockSecret(n.secret, true);
      } else {
        g.ui?.toast('HIDDEN SWITCH ACTIVATED', `${count}/${n.secret.switches.length} found`, '#7fffea');
      }
      return true;
    }

    if (n.type === 'rune') {
      const r = n.rune;
      g.audio?.playExtra?.('bell_distant', { pos: n.mesh.position, rate: r.pitch });
      g.fx?.sparks?.({ x: n.x, y: n.baseY + 1.5, z: n.z }, 14, r.color);
      if (r.order === this.runeOrder) {
        this.runeOrder++;
        if (this.runeOrder >= n.secret.runes.length) {
          this._unlockSecret(n.secret, true);
          this.runeOrder = 0;
        } else {
          g.ui?.toast('RUNE RESONATES', `${this.runeOrder}/${n.secret.runes.length} — listen for the higher pitch`, '#7fffea');
        }
      } else {
        this.runeOrder = r.order === 0 ? 1 : 0;
        g.audio?.playExtra?.('error_buzz', { pos: n.mesh.position });
        g.ui?.toast('RUNE DISCORD', 'Start with the lowest tone (North pillar)', '#ff857a');
      }
      return true;
    }

    if (n.type === 'secret') {
      this._unlockSecret(n.secret, true);
      return true;
    }
    return false;
  }

  update(dt) {
    this.t += dt;
    const map = this.game.world?.map;
    for (const n of this.nodes) {
      if (!n.mesh.visible || n.map !== map) continue;
      if (n.type === 'present') {
        n.mesh.rotation.y += dt * 0.9;
        n.mesh.position.y = (n.baseY || 0) + Math.sin(this.t * 2.6 + n.x) * 0.08;
      } else if (n.type === 'secret') {
        n.mesh.rotation.y += dt * 1.1;
      } else if (n.type === 'rune') {
        n.mat.emissiveIntensity = 0.45 + 0.35 * Math.sin(this.t * (2.0 + n.rune.order * 1.1));
      }
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    for (const m of this.ownedMats) m.dispose();
    this.ownedMats.length = 0;
  }
}
