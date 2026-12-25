// Evolution: the run-only mutation build. Owns the choice shells in the world, every mutation and
// fusion effect, the perfect-dodge counter, domino KOs, enemy traits and Patrick's Apex growth.
// All meshes are created once and pooled, so a long run allocates no new GPU resources.
import * as THREE from 'three';
import {
  MUTATIONS, MUTATION_BY_ID, TRAITS, APEX_AT, MAX_LEVEL,
  value, totalLevels, activeFusions, fusionUnlockedBy, rollOffer,
} from './Mutations.js';
import { iconTexture, glowTexture, swirlTexture } from '../render/textures.js';
import { toonMat, addOutline } from '../render/toon.js';

const PUNCHES = new Set(['jab', 'jab2', 'haymaker']);
const COUNTER_MULT = 2.5, COUNTER_WINDOW = 2.4;
const BOLT_POINTS = 11, MAX_BOLTS = 14, MAX_BLASTS = 14, MAX_SHELLS = 12, MAX_GHOSTS = 4, MAX_AURAS = 12;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _side = new THREE.Vector3(), _view = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Glassy rim-lit material for shells, blasts and ice. */
function rimMaterial(color, { core = 0.18, additive = true } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uAlpha: { value: 1 }, uCore: { value: core } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 p = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha, uCore; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7);
        gl_FragColor = vec4(uColor * (.6 + f*.75), clamp((uCore + f) * uAlpha, 0., 1.));
        #include <colorspace_fragment>
      }`,
  });
}

function spikyGeometry(radius) {
  const g = new THREE.IcosahedronGeometry(radius, 1);
  const p = g.attributes.position, base = new THREE.IcosahedronGeometry(radius, 0).attributes.position;
  const tips = []; for (let i = 0; i < base.count; i++) tips.push(new THREE.Vector3().fromBufferAttribute(base, i));
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (tips.some((t) => t.distanceToSquared(v) < 1e-4)) v.multiplyScalar(2.1);
    else v.multiplyScalar(0.92);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Evolution {
  static M = MUTATION_BY_ID;
  constructor(game) {
    this.g = game;
    this.levels = new Map();
    this.fusions = [];
    this.choices = [];
    const scene = game.scene;

    // ---- choice shells ----
    const shellGeo = new THREE.IcosahedronGeometry(0.82, 3), ringGeo = new THREE.TorusGeometry(1.15, 0.06, 6, 40);
    const beamGeo = new THREE.CylinderGeometry(0.75, 1.05, 9, 20, 1, true);
    this.shells = [0, 1, 2].map(() => {
      const root = new THREE.Group();
      const orb = new THREE.Mesh(shellGeo, rimMaterial(0xffffff, { core: 0.22 })); orb.position.y = 1.55;
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12;
      const beam = new THREE.Mesh(beamGeo, rimMaterial(0xffffff, { core: 0.05 })); beam.position.y = 4.5; beam.material.uniforms.uAlpha.value = 0.22;
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false })); icon.position.y = 1.55; icon.scale.setScalar(1.05);
      root.add(beam, ring, orb, icon); root.visible = false; scene.add(root);
      return { root, orb, ring, beam, icon };
    });

    // ---- urchin guards ----
    const urchinGeo = spikyGeometry(0.18), urchinMat = toonMat(0x6d3fd1, { emissive: 0x4a1fb0, emissiveIntensity: 0.55, tag: 'urchin-guard' });
    this.urchins = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(urchinGeo, urchinMat); addOutline(m, 0.02); m.castShadow = true; m.visible = false; scene.add(m); return m; });

    // ---- halo pearls: one per mutation level, so the build reads at a glance ----
    this.halo = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ fog: false }), MUTATIONS.length * MAX_LEVEL);
    this.halo.setColorAt(0, _c.set(0xffffff)); this.halo.count = 0; this.halo.frustumCulled = false; scene.add(this.halo);

    // ---- auras under adapted raiders ----
    const auraGeo = new THREE.RingGeometry(0.72, 1, 32); auraGeo.rotateX(-Math.PI / 2);
    this.auras = new THREE.InstancedMesh(auraGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), MAX_AURAS);
    this.auras.setColorAt(0, _c.set(0xffffff)); this.auras.count = 0; this.auras.frustumCulled = false; scene.add(this.auras);

    // ---- lightning ribbons ----
    this.bolts = Array.from({ length: MAX_BOLTS }, () => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 6), 3).setUsage(THREE.DynamicDrawUsage));
      const idx = []; for (let i = 0; i < BOLT_POINTS - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
      return { mesh, life: 0, max: 0.24, from: new THREE.Vector3(), to: new THREE.Vector3(), width: 0.1, jitterT: 0 };
    });

    // ---- blasts (spheres) and geysers (columns) share one pool ----
    const sphere = new THREE.IcosahedronGeometry(1, 3), column = new THREE.CylinderGeometry(0.55, 1, 1, 18, 1, true); column.translate(0, 0.5, 0);
    this.geo = { sphere, column };
    this.blasts = Array.from({ length: MAX_BLASTS }, () => { const mesh = new THREE.Mesh(sphere, rimMaterial(0xffffff, { core: 0.04 })); mesh.visible = false; scene.add(mesh); return { mesh, life: 0, max: 0.4, radius: 1, height: 0 }; });

    // ---- ice on frozen fish ----
    this.ice = Array.from({ length: MAX_SHELLS }, () => { const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), rimMaterial(0x8fdcff, { core: 0.22, additive: false })); mesh.visible = false; scene.add(mesh); return mesh; });

    // ---- whirlpool disc, ink bombs, shock front ----
    this.whirl = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: swirlTexture(), color: 0x35e0c2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.whirl.visible = false; scene.add(this.whirl);
    this.bombs = Array.from({ length: 3 }, () => { const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), toonMat(0x24103f, { emissive: 0x5a22b8, emissiveIntensity: 0.4, tag: 'ink-bomb' })); addOutline(mesh, 0.03, 0xb58bff); mesh.visible = false; scene.add(mesh); return { mesh, t: 0, live: false }; });
    this.front = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 28, Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe37a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.front.visible = false; scene.add(this.front);

    // ---- after-images: reuse Patrick's own geometry with a ghost material ----
    this.ghosts = Array.from({ length: MAX_GHOSTS }, () => { const group = new THREE.Group(); group.visible = false; group.matrixAutoUpdate = false; scene.add(group); return { group, meshes: [], life: 1, max: 0.4, mat: new THREE.MeshBasicMaterial({ color: 0x66fff0, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, map: null }) }; });
    this.apexGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x3fd8c4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.apexGlow.scale.setScalar(5); this.apexGlow.visible = false; scene.add(this.apexGlow);

    game.events.on('player:swing', ({ attack }) => { if (attack.name === 'spin') this.onSpinStart(); });
    game.events.on('npc:defeated', ({ npc }) => this.onKill(npc));
    game.events.on('player:perfect', () => this.onPerfect());
    this.reset();
  }

  reset() {
    this.levels.clear(); this.fusions = []; this.choices = [];
    this.queue = []; this.pulls = []; this.time = 0;
    this.counterT = 0; this.perfects = 0; this.dominoes = 0; this.apex = false; this.growth = 1; this.ghostT = 0; this.whirlT = 0;
    this.wave = null; this.bonusPicks = 0;
    for (const s of this.shells) s.root.visible = false;
    for (const u of this.urchins) u.visible = false;
    for (const b of this.bolts) b.mesh.visible = false;
    for (const b of this.blasts) b.mesh.visible = false;
    for (const m of this.ice) m.visible = false;
    for (const b of this.bombs) { b.live = false; b.mesh.visible = false; }
    for (const g of this.ghosts) { g.life = 1; g.group.visible = false; }
    this.whirl.visible = this.front.visible = this.apexGlow.visible = false;
    this.halo.count = this.auras.count = 0;
    this.g.player?.root.scale.setScalar(1);
    this.g.ui?.renderEvolution?.();
  }

  /** Every pooled effect object, for the boot warm-up. */
  get pooled() {
    return [...this.shells.map((s) => s.root), ...this.urchins, ...this.bolts.map((b) => b.mesh), ...this.blasts.map((b) => b.mesh), ...this.ice, ...this.bombs.map((b) => b.mesh), this.whirl, this.front, this.apexGlow];
  }

  // ------------------------------------------------------------------ queries used by combat
  lv(id) { return this.levels.get(id) || 0; }
  val(id) { return value(this.levels, id); }
  has(fusion) { return this.fusions.some((f) => f.id === fusion); }
  get total() { return totalLevels(this.levels); }
  get offering() { return this.choices.length > 0; }

  damageMult(attack, npc) {
    let m = this.apex ? 1.2 : 1;
    if (this.counterT > 0) m *= COUNTER_MULT;
    if (attack.name === 'haymaker') m *= 1 + this.val('titan') / 100;
    if (attack.name === 'slam' && npc.chillT > 0 && this.has('thermal')) m *= 3;
    return m;
  }
  rangeFor(attack) { return attack.name === 'haymaker' && this.lv('titan') ? attack.range + 0.5 + this.lv('titan') * 0.45 : undefined; }

  // ------------------------------------------------------------------ choosing
  /** Raise three mutation shells in front of the player. Returns false when the build is complete. */
  offer() {
    const g = this.g;
    if (this.offering) this.settleOffer();
    const picks = rollOffer(this.levels, Math.random, 3);
    if (!picks.length) return false;
    const p = g.player.pos, f = g.camCtl.forward, base = Math.atan2(f.x, f.z);
    const free = (x, z) => !g.world.colliders.blocked(x, z, 1.2);
    // fan the shells out ahead of the camera; turn the fan until all three stand on open ground
    let best = null;
    for (let i = 0; i < 16 && !best; i++) {
      const turn = base + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.39;
      const spots = picks.map((_, k) => { const a = turn - (k - (picks.length - 1) / 2) * 0.62; return { x: p.x + Math.sin(a) * 5.6, z: p.z + Math.cos(a) * 5.6 }; });
      if (spots.every((s) => free(s.x, s.z)) || i === 15) best = spots;
    }
    this.choices = picks.map((m, i) => ({ m, level: this.lv(m.id) + 1, fusion: fusionUnlockedBy(this.levels, m.id), ...best[i] }));
    this.choices.forEach((c, i) => {
      const s = this.shells[i];
      s.root.position.set(c.x, g.world.heightAt(c.x, c.z), c.z); s.root.visible = true; s.root.scale.setScalar(0.01);
      for (const mesh of [s.orb, s.beam]) mesh.material.uniforms.uColor.value.set(c.m.color);
      s.ring.material.color.set(c.fusion ? 0xffd84a : c.m.color);
      s.icon.material.map = iconTexture(c.m.icon); s.icon.material.needsUpdate = true;
    });
    g.audio.playExtra('evolve_offer');
    g.ui?.renderEvolution?.();
    return true;
  }

  /** Close an unanswered offer: the tide picks the first shell. */
  settleOffer() {
    if (this.offering) this.take(0, true);
    while (this.bonusPicks > 0) { this.bonusPicks--; if (!this.offer()) break; this.take(0, true); } // a captain's second pick is not lost
  }

  take(index, auto = false) {
    const c = this.choices[index]; if (!c) return false;
    const g = this.g;
    this.choices.forEach((o, i) => {
      this.shells[i].root.visible = false;
      const at = { x: o.x, y: g.world.heightAt(o.x, o.z) + 1.5, z: o.z };
      g.fx.sparks(at, i === index ? 26 : 8, o.m.color);
      if (i === index) this.blast(at, 2.2, o.m.color, 0.45);
    });
    this.choices = [];
    this.levels.set(c.m.id, c.level);
    const before = this.fusions.length;
    this.fusions = activeFusions(this.levels);
    const p = g.player.pos;
    this.blast({ x: p.x, y: p.y + 1.1, z: p.z }, 2.6, c.m.color, 0.5);
    g.fx.shockwave(p, 3.4);
    g.audio.playExtra('evolve_take');
    const fused = this.fusions.length > before;
    if (!fused) g.ui?.toast(`${c.m.icon} ${c.m.name}${c.level > 1 ? ' ' + 'I'.repeat(c.level) : ''}`, auto ? 'The tide chose for you' : c.m.text(c.m.v[c.level - 1]), '#' + c.m.color.toString(16).padStart(6, '0'));
    if (fused) {
      const f = this.fusions.find((x) => x.needs.includes(c.m.id) && x.needs.every((n) => this.lv(n)));
      this.celebrate(`${f.icon} FUSION: ${f.name}`, f.text, f.color);
    }
    if (!this.apex && this.total >= APEX_AT) { this.apex = true; this.celebrate('APEX FORM', 'Bigger, faster, +20% damage', 0x4dffe1); }
    const d = g.director;
    if (this.bonusPicks > 0 && !auto) { this.bonusPicks--; if (this.offer()) return true; } // captains pay out twice
    if (d?.phase === 'rest') d.timer = Math.min(d.timer, 3);
    g.ui?.renderEvolution?.();
    return true;
  }

  celebrate(title, sub, color) {
    const g = this.g, p = g.player.pos;
    g.ui?.toast(title, sub, '#' + color.toString(16).padStart(6, '0'));
    g.audio.playExtra('fusion');
    g.slowmo(0.7, 0.3); g.camCtl.addTrauma(0.4); g.post?.pulse(1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this.bolt({ x: p.x + Math.cos(a) * 3, y: p.y + 7, z: p.z + Math.sin(a) * 3 }, { x: p.x, y: p.y + 1.2, z: p.z }, color, 0.4, 0.16); }
    this.blast({ x: p.x, y: p.y + 1, z: p.z }, 5, color, 0.7);
  }

  // ------------------------------------------------------------------ visuals
  bolt(from, to, color = 0x9ff4ff, life = 0.26, width = 0.11) {
    const b = this.bolts.find((x) => !x.mesh.visible) || this.bolts[0];
    b.from.copy(from); b.to.copy(to); b.life = 0; b.max = life; b.width = width; b.jitterT = 0;
    b.mesh.material.color.set(color); b.mesh.material.opacity = 1; b.mesh.visible = true;
    this._shapeBolt(b);
  }
  _shapeBolt(b) {
    const pos = b.mesh.geometry.attributes.position;
    _d.subVectors(b.to, b.from); const len = _d.length() || 1; _d.divideScalar(len);
    _view.subVectors(this.g.camera.position, b.from).normalize(); _side.crossVectors(_d, _view).normalize();
    const amp = Math.min(0.55, len * 0.1);
    for (let i = 0; i < BOLT_POINTS; i++) {
      const k = i / (BOLT_POINTS - 1), env = Math.sin(k * Math.PI);
      _a.lerpVectors(b.from, b.to, k).addScaledVector(_side, (Math.random() - 0.5) * 2 * amp * env); _a.y += (Math.random() - 0.5) * amp * env;
      const w = b.width * (0.35 + env * 0.65);
      pos.setXYZ(i * 2, _a.x + _side.x * w, _a.y + _side.y * w, _a.z + _side.z * w);
      pos.setXYZ(i * 2 + 1, _a.x - _side.x * w, _a.y - _side.y * w, _a.z - _side.z * w);
    }
    pos.needsUpdate = true;
  }
  blast(pos, radius, color, life = 0.4, height = 0) {
    const b = this.blasts.find((x) => !x.mesh.visible) || this.blasts[0];
    b.mesh.geometry = height ? this.geo.column : this.geo.sphere;
    b.mesh.position.set(pos.x, pos.y, pos.z); b.life = 0; b.max = life; b.radius = radius; b.height = height;
    b.mesh.material.uniforms.uColor.value.set(color); b.mesh.scale.setScalar(0.01); b.mesh.visible = true;
  }
  /** Freeze Patrick's current pose as a fading ghost. */
  ghost(color = 0x66fff0, life = 0.42) {
    const gh = this.ghosts.find((x) => x.life >= x.max) || this.ghosts[0];
    let n = 0;
    this.g.player.root.updateMatrixWorld(true);
    this.g.player.root.traverseVisible((o) => {
      if (!o.isMesh || o.userData.isOutline || o.isInstancedMesh) return;
      let m = gh.meshes[n];
      if (!m) { m = new THREE.Mesh(o.geometry, gh.mat); m.matrixAutoUpdate = false; m.frustumCulled = false; gh.meshes.push(m); gh.group.add(m); }
      m.geometry = o.geometry; m.matrix.copy(o.matrixWorld); m.visible = true; n++;
    });
    for (let i = n; i < gh.meshes.length; i++) gh.meshes[i].visible = false;
    gh.mat.color.set(color); gh.life = 0; gh.max = life; gh.group.visible = true;
  }

  // ------------------------------------------------------------------ damage
  later(t, fn) { this.queue.push({ t, fn }); }
  foes(pos, radius, except = null) { return this.g.npcs.list.filter((n) => n.alive && !n.shielded && n !== except && dist(n.pos, pos) < radius + n.radius * 0.5); }

  /** Secondary damage from a mutation. Counts for combo and meter exactly like a punch. */
  strike(npc, damage, from, { knock = 4, up = 1.5, color = '#ffffff' } = {}) {
    if (!npc.alive || npc.shielded) return false;
    const g = this.g, dmg = Math.round(damage * (g.rules.devilActive ? 2 : 1) * (this.apex ? 1.2 : 1));
    const dx = npc.pos.x - from.x, dz = npc.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
    g.fx.number(dmg, { x: npc.pos.x, y: npc.pos.y + 2, z: npc.pos.z }, color, 0.8);
    g.rules.onHit({ damage: dmg });
    const flash = npc.flash || 0;
    npc.takeHit({ damage: dmg, knock: { x: dx / d * knock, y: up, z: dz / d * knock }, attack: { name: 'mutation' }, from });
    npc.flash = Math.max(flash, g.settings.reducedFlashing ? 0 : 0.35); // rapid mutation hits must not strobe
    return true;
  }
  explode(pos, radius, damage, color, { heal = 0, hurtsPlayer = 0, up = 6 } = {}) {
    const g = this.g, at = { x: pos.x, y: g.world.heightAt(pos.x, pos.z) + 0.8, z: pos.z };
    this.blast(at, radius, color, 0.42); g.fx.shockwave(pos, radius); g.fx.sparks(at, 14, color); g.fx.dust(pos, 10);
    g.audio.playExtra('boom', { pos: at }); g.camCtl.addTrauma(0.22);
    const hit = this.foes(pos, radius);
    for (const n of hit) this.strike(n, damage, pos, { knock: 7, up, color: '#ffd76a' });
    if (heal && hit.length) this.heal(heal * hit.length);
    if (hurtsPlayer && dist(g.player.pos, pos) < radius && Math.abs(g.player.pos.y - pos.y) < 2) g.player.takeDamage(hurtsPlayer, pos);
    return hit.length;
  }
  heal(n) {
    const p = this.g.player; if (p.dead || p.hp >= p.maxHp) return;
    p.hp = Math.min(p.maxHp, p.hp + n);
    this.g.fx.number('+' + n, { x: p.pos.x, y: p.pos.y + 2.3, z: p.pos.z }, '#ff9dc0');
  }

  // ------------------------------------------------------------------ combat hooks
  /** After every punch / spin hit frame, including misses. */
  onAttack(attack, origin, yaw, results) {
    const g = this.g;
    for (const r of results) g.fx.number(r.damage, { x: r.npc.pos.x, y: r.npc.pos.y + 2, z: r.npc.pos.z }, this.counterT > 0 ? '#7dfff0' : attack.name === 'haymaker' ? '#ffd23f' : '#ffffff', this.counterT > 0 || attack.name === 'haymaker' ? 1.3 : 0.9);
    if (results.length && this.counterT > 0) this._spendCounter(results[0].npc);
    if (PUNCHES.has(attack.name) && results.length && this.lv('storm')) this._chain(results, Math.max(6, results[0].damage * 0.55));
    if (attack.name === 'haymaker' && this.has('thunderfist')) {
      this.wave = { x: origin.x, z: origin.z, dx: Math.sin(yaw), dz: Math.cos(yaw), t: 0, hit: new Set(results.map((r) => r.npc)) };
      this.front.rotation.set(0, yaw, 0); g.audio.playExtra('boom', { pos: origin, rate: 1.4, volume: 0.7 });
    }
    if (attack.name === 'spin' && this.lv('frost')) {
      for (const r of results) if (r.npc.alive) this.freeze(r.npc, this.val('frost'));
      if (results.length) g.audio.playExtra('frost_crack', { pos: origin });
    }
  }
  _spendCounter(npc) {
    const g = this.g; this.counterT = 0;
    g.fx.comic('COUNTER!', { x: npc.pos.x, y: npc.pos.y + 1.6, z: npc.pos.z }, 2.2, '#ffffff', '#12a594', npc);
    g.hitStop(0.14); g.camCtl.addTrauma(0.5); g.post?.pulse(0.9);
    this.blast({ x: npc.pos.x, y: npc.pos.y + 1, z: npc.pos.z }, 2.4, 0x5dffe6, 0.35);
  }
  _chain(results, damage) {
    const g = this.g, seen = new Set(results.map((r) => r.npc));
    let src = results[0].npc, left = this.val('storm');
    while (left-- > 0) {
      const next = this.foes(src.pos, 6.5).filter((n) => !seen.has(n)).sort((a, b) => dist(a.pos, src.pos) - dist(b.pos, src.pos))[0];
      if (!next) break;
      seen.add(next);
      this.bolt(_a.set(src.pos.x, src.pos.y + 1.2, src.pos.z).clone(), _b.set(next.pos.x, next.pos.y + 1.2, next.pos.z));
      g.fx.sparks({ x: next.pos.x, y: next.pos.y + 1.2, z: next.pos.z }, 6, 0x7df9ff);
      this.strike(next, damage, src.pos, { knock: 2.5, up: 0.6, color: '#7df9ff' });
      src = next;
    }
    if (seen.size > results.length) g.audio.playExtra('zap', { pos: src.pos });
  }
  freeze(npc, seconds) {
    if (!npc.alive || npc.shielded) return;
    npc.chillT = Math.max(npc.chillT || 0, npc === this.g.director.boss ? seconds * 0.45 : seconds);
    this.g.fx.sparks({ x: npc.pos.x, y: npc.pos.y + 1, z: npc.pos.z }, 8, 0xbff4ff);
  }
  onSpinStart() {
    if (!this.lv('vortex')) return;
    const g = this.g, r = this.val('vortex'), p = g.player.pos;
    this.whirlT = 0.6; this.whirl.scale.setScalar(r);
    const caught = this.foes(p, r).slice(0, 12);
    for (const n of caught) this.pulls.push({ n, to: p, t: 0.42 });
    if (this.has('maelstrom')) caught.slice(0, 8).forEach((n, i) => this.later(0.3 + i * 0.07, () => {
      if (!n.alive) return;
      this.bolt({ x: n.pos.x + 0.6, y: n.pos.y + 11, z: n.pos.z }, { x: n.pos.x, y: n.pos.y + 0.9, z: n.pos.z }, 0xbafcff, 0.32, 0.22);
      g.audio.playExtra('zap', { pos: n.pos, rate: 0.75 }); g.camCtl.addTrauma(0.12);
      this.strike(n, 24, { x: n.pos.x + 0.1, z: n.pos.z }, { knock: 1, up: 3.5, color: '#bafcff' });
    }));
  }
  onSlam(pos, results) {
    const g = this.g;
    for (const r of results) {
      const shattered = r.npc.chillT > 0 && this.has('thermal');
      g.fx.number(r.damage, { x: r.npc.pos.x, y: r.npc.pos.y + 2, z: r.npc.pos.z }, shattered ? '#c9f6ff' : '#ff9d3d', shattered ? 1.4 : 1.15);
      if (shattered) { r.npc.chillT = 0; this.blast({ x: r.npc.pos.x, y: r.npc.pos.y + 1, z: r.npc.pos.z }, 2.3, 0xc9f6ff, 0.4); g.audio.playExtra('frost_crack', { pos: r.npc.pos }); }
    }
    if (results.length && this.counterT > 0) this._spendCounter(results[0].npc);
    const n = this.val('vent'); if (!n) return;
    const near = this.foes(pos, 10).sort((a, b) => dist(a.pos, pos) - dist(b.pos, pos)).slice(0, Math.ceil(n * 0.6));
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.time, r = 3 + (i % 3) * 1.5, foe = near[i];
      this.later(0.16 + i * 0.07, () => {
        const x = foe?.alive ? foe.pos.x : pos.x + Math.cos(a) * r, z = foe?.alive ? foe.pos.z : pos.z + Math.sin(a) * r;
        const at = { x, y: g.world.heightAt(x, z), z };
        this.blast(at, 1.15, 0xff7a2f, 0.5, 5.5);
        for (let k = 0; k < 5; k++) g.fx.fire(at, 2);
        g.audio.playExtra('boom', { pos: at, rate: 1.5, volume: 0.55 });
        for (const f of this.foes(at, 1.7)) this.strike(f, 20, at, { knock: 2, up: 7.5, color: '#ff9d3d' });
      });
    }
  }
  onDodge(perfect) {
    this.ghostT = 0.26; this.ghostTick = 0;
    if (perfect) this.g.events.emit('player:perfect', { pos: this.g.player.pos });
    if (!this.lv('ink')) return;
    const b = this.bombs.find((x) => !x.live) || this.bombs[0], p = this.g.player.pos;
    b.live = true; b.t = 0; b.mesh.visible = true; b.mesh.position.set(p.x, this.g.world.heightAt(p.x, p.z) + 0.45, p.z);
    if (this.has('kraken')) for (const n of this.foes(p, 8)) this.pulls.push({ n, to: b.mesh.position, t: 0.6 });
  }
  /**
   * Is an attack about to land? True in the last 0.3 s of a windup and while a lunge is still travelling.
   * Swings and slams deal damage as their strike begins, so dodging after that is too late.
   */
  threatened() {
    const p = this.g.player.pos;
    return this.g.npcs.list.some((n) => n.alive && n.type !== 'citizen' && !(n.chillT > 0) && dist(n.pos, p) < 4.6
      && ((n.state === 'strike' && n.activeAttack?.kind === 'lane' && !n._strikeHitDone)
        || (n.state === 'windup' && n.stateDur - n.stateT < Math.min(0.3, n.stateDur * 0.7))));
  }
  onPerfect() {
    const g = this.g, p = g.player;
    this.perfects++; this.counterT = COUNTER_WINDOW;
    p.dodgeCD = Math.min(p.dodgeCD, 0.35);
    if (!g.rules.devilActive) g.rules.devilMeter = Math.min(100, g.rules.devilMeter + 12);
    g.slowmo(1.15, 0.22, true); g.post?.pulse(0.6);
    g.audio.playExtra('slowmo');
    g.fx.comic('PERFECT!', { x: p.pos.x, y: p.pos.y + 2.1, z: p.pos.z }, 1.7, '#ffffff', '#12a594');
  }
  onKill(npc) {
    const g = this.g; if (g.state !== 'playing') return;
    g.director.twist.onKill(npc);
    if (this.lv('leech')) this.heal(this.val('leech'));
    const body = npc.phys;
    if (this.lv('pop')) {
      const moon = this.has('bloodmoon');
      this.later(0.2, () => this.explode(body, moon ? 4.8 : 3.2, this.val('pop'), moon ? 0xff4d6a : 0xffc93f, { heal: moon ? 3 : 0 }));
    }
    if (npc.trait === 'volatile') {
      for (let i = 0; i < 4; i++) this.later(i * 0.17, () => this.blast({ x: body.x, y: body.y + 0.6, z: body.z }, 0.9 + i * 0.25, 0xffb02e, 0.17));
      this.later(0.75, () => this.explode(body, 3.6, 34, 0xff8a1f, { hurtsPlayer: 14 }));
    }
    const d = g.director;
    if (d.managed && d.enemies.length && !d.reserve.length && !d.enemies.some((n) => n.alive)) { // last fish standing: let it land
      g.slowmo(0.85, 0.2); g.camCtl.punch(13); g.post?.pulse(0.8);
    }
  }

  /** Give a raider one of the wave traits. */
  adapt(npc, id) {
    const t = TRAITS[id]; if (!t) return;
    npc.trait = id;
    npc.root.scale.multiplyScalar(t.scale); npc.radius *= t.scale;
    npc.hp = npc.maxHp = Math.round(npc.maxHp * t.hp); npc.runSpeed *= t.speed;
    npc.showEmote?.(t.label, '#' + t.color.toString(16).padStart(6, '0'), 2.6);
  }

  // ------------------------------------------------------------------ frame
  update(dt, playing) {
    const g = this.g, p = g.player, now = (this.time += dt);
    if (playing) this._simulate(dt);

    // choice shells
    this.nearest = -1;
    if (this.offering) {
      let near = Infinity;
      this.choices.forEach((c, i) => {
        const s = this.shells[i], d = dist(p.pos, c);
        if (d < near) { near = d; this.nearest = i; }
        const k = s.root.scale.x + (1 + (d < 2.6 ? 0.16 : 0) - s.root.scale.x) * Math.min(1, dt * 7);
        s.root.scale.setScalar(k);
        s.orb.rotation.y = now * 0.8 + i; s.orb.position.y = s.icon.position.y = 1.55 + Math.sin(now * 2.2 + i * 1.7) * 0.14;
        s.ring.scale.setScalar(1 + Math.sin(now * 3 + i) * 0.05);
        s.beam.material.uniforms.uAlpha.value = (c.fusion ? 0.34 : 0.2) + Math.sin(now * 4 + i) * 0.04;
      });
      if (playing) for (let i = 0; i < this.choices.length; i++) if (g.input.hit('Digit' + (i + 1)) || g.input.hit('Numpad' + (i + 1))) { this.take(i); break; }
      if (playing && this.offering && near < 1.35) this.take(this.nearest);
      if (playing && this.offering && near > 26) this.settleOffer(); // walked away: do not leave the cards up
      if (near > 3.2) this.nearest = -1;
    }

    // Patrick's growth, halo pearls and Apex glow
    const total = this.total;
    this.growth += (1 + Math.min(0.26, total * 0.02) + (this.apex ? 0.06 : 0) - this.growth) * Math.min(1, dt * 4);
    if (playing || g.state === 'gameover') p.root.scale.setScalar(this.growth);
    let n = 0;
    if (!p.dead) for (const [id, lv] of this.levels) for (let k = 0; k < lv; k++) {
      const a = now * 1.1 + n / total * Math.PI * 2, r = 0.95 * this.growth;
      _m.makeTranslation(p.pos.x + Math.cos(a) * r, p.pos.y + 0.5 + Math.sin(now * 2 + n * 1.3) * 0.12, p.pos.z + Math.sin(a) * r);
      this.halo.setMatrixAt(n, _m); this.halo.setColorAt(n, _c.set(MUTATION_BY_ID.get(id).color)); n++;
    }
    this.halo.count = n; this.halo.visible = p.root.visible;
    if (n) { this.halo.instanceMatrix.needsUpdate = true; this.halo.instanceColor.needsUpdate = true; }
    this.apexGlow.visible = this.apex && p.root.visible && !p.dead;
    if (this.apexGlow.visible) { this.apexGlow.position.set(p.pos.x, p.pos.y + 1.1, p.pos.z); this.apexGlow.material.opacity = 0.16 + Math.sin(now * 5) * 0.05; }

    // pooled effects
    for (const b of this.bolts) {
      if (!b.mesh.visible) continue;
      b.life += dt; b.jitterT += dt;
      if (b.life >= b.max) { b.mesh.visible = false; continue; }
      if (b.jitterT > 0.045) { b.jitterT = 0; this._shapeBolt(b); }
      b.mesh.material.opacity = 1 - (b.life / b.max) ** 2;
    }
    for (const b of this.blasts) {
      if (!b.mesh.visible) continue;
      b.life += dt; const k = b.life / b.max;
      if (k >= 1) { b.mesh.visible = false; continue; }
      const e = 1 - (1 - k) ** 3;
      if (b.height) b.mesh.scale.set(b.radius * (1 - k * 0.6), b.height * e, b.radius * (1 - k * 0.6)); else b.mesh.scale.setScalar(b.radius * e);
      b.mesh.material.uniforms.uAlpha.value = (1 - k) ** 1.4;
    }
    let ice = 0, aura = 0;
    for (const f of g.npcs.list) {
      if (!f.alive) continue;
      if (f.chillT > 0 && ice < MAX_SHELLS) {
        const m = this.ice[ice++], s = f.root.scale.x; m.visible = true;
        m.position.set(f.pos.x, f.pos.y + 1.05 * s, f.pos.z); m.scale.set(0.85 * s, 1.3 * s, 0.85 * s); m.rotation.y = f.id;
        m.material.uniforms.uAlpha.value = Math.min(1, f.chillT * 2.5) * 0.85;
      }
      if (f.trait && aura < MAX_AURAS) {
        const s = (1.05 + Math.sin(now * 5 + f.id) * 0.1) * f.root.scale.x;
        _m.compose(_a.set(f.pos.x, g.world.heightAt(f.pos.x, f.pos.z) + 0.07, f.pos.z), _q.identity(), _s.set(s, 1, s));
        this.auras.setMatrixAt(aura, _m); this.auras.setColorAt(aura++, _c.set(TRAITS[f.trait].color));
      }
    }
    for (let i = ice; i < MAX_SHELLS; i++) this.ice[i].visible = false;
    this.auras.count = aura;
    if (aura) { this.auras.instanceMatrix.needsUpdate = true; this.auras.instanceColor.needsUpdate = true; }
    if (this.whirlT > 0) {
      this.whirlT -= dt; this.whirl.visible = this.whirlT > 0;
      this.whirl.position.set(p.pos.x, g.world.heightAt(p.pos.x, p.pos.z) + 0.12, p.pos.z); this.whirl.rotation.y -= dt * 11;
      this.whirl.material.opacity = Math.min(1, this.whirlT * 3) * 0.9;
    }
    if (this.ghostT > 0) {
      this.ghostT -= dt; this.ghostTick -= dt;
      if (this.ghostTick <= 0 && p.root.visible) { this.ghostTick = 0.075; this.ghost(this.counterT > 0 ? 0x5dffe6 : 0x4aa8ff); }
    }
    for (const gh of this.ghosts) {
      if (!gh.group.visible) continue;
      gh.life += dt; const k = gh.life / gh.max;
      if (k >= 1) gh.group.visible = false; else gh.mat.opacity = 0.34 * (1 - k);
    }
  }

  _simulate(dt) {
    const g = this.g, p = g.player;
    this.counterT = Math.max(0, this.counterT - dt / Math.max(0.2, g.timeScale)); // counter window runs in real time
    if (this.queue.length) {
      const due = [];
      this.queue = this.queue.filter((q) => ((q.t -= dt) <= 0 ? (due.push(q), false) : true));
      for (const q of due) q.fn();
    }
    // drags (whirlpool, kraken ink)
    this.pulls = this.pulls.filter((q) => {
      q.t -= dt; if (q.t <= 0 || !q.n.alive || q.n.shielded) return false;
      const d = dist(q.n.pos, q.to); const stop = 1.1 + q.n.radius * 1.2; if (d < stop + 0.1) return false; // big fish stop further out
      const s = Math.min(d - stop, 17 * dt); q.n.pos.x += (q.to.x - q.n.pos.x) / d * s; q.n.pos.z += (q.to.z - q.n.pos.z) / d * s;
      return true;
    });
    // urchin guard
    const count = this.val('urchin');
    for (let i = 0; i < this.urchins.length; i++) {
      const u = this.urchins[i]; u.visible = i < count; if (!u.visible) continue;
      const a = this.time * 3.1 + i / count * Math.PI * 2, r = 1.95 + this.lv('urchin') * 0.2;
      u.position.set(p.pos.x + Math.cos(a) * r, p.pos.y + 0.95, p.pos.z + Math.sin(a) * r); u.rotation.set(this.time * 5, this.time * 4, 0);
      for (const n of g.npcs.list) {
        if (!n.alive || n.shielded || (n.urchinT || 0) > this.time || dist(n.pos, u.position) > n.radius + 0.4 || Math.abs(n.pos.y - p.pos.y) > 2) continue;
        n.urchinT = this.time + 0.55;
        this.strike(n, 7 + this.lv('urchin') * 3, p.pos, { knock: 4.5, up: 1, color: '#d3b0ff' });
        g.audio.play('punch', { pos: u.position, rate: 1.5, volume: 0.5 }); g.fx.sparks(u.position, 4, 0xc08bff);
      }
    }
    // ink bombs
    for (const b of this.bombs) {
      if (!b.live) continue;
      b.t += dt; b.mesh.scale.setScalar(1 + b.t * 0.5 + Math.sin(b.t * 30) * 0.08);
      if (b.t < 0.75) continue;
      b.live = b.mesh.visible = false;
      this.explode(b.mesh.position, this.has('kraken') ? 5.6 : 3, this.val('ink'), 0x9a6bff);
    }
    // thunderfist shock front
    if (this.wave) {
      const w = this.wave; w.t += dt; w.x += w.dx * 21 * dt; w.z += w.dz * 21 * dt;
      const y = g.world.heightAt(w.x, w.z), stop = w.t > 0.75 || g.world.colliders.blocked(w.x, w.z, 0.4);
      this.front.visible = !stop; this.front.position.set(w.x, y, w.z); this.front.scale.setScalar(0.7 + w.t);
      g.fx.sparks({ x: w.x, y: y + 0.5, z: w.z }, 2, 0xffe37a);
      for (const n of this.foes(w, 2)) if (!w.hit.has(n)) { w.hit.add(n); this.bolt({ x: w.x, y: y + 1, z: w.z }, { x: n.pos.x, y: n.pos.y + 1, z: n.pos.z }, 0xffe37a); this.strike(n, 34, w, { knock: 9, up: 4, color: '#ffe37a' }); }
      if (stop) this.wave = null;
    }
    // domino KOs: a flying body bowls over whoever it hits
    for (const body of g.npcs.list) {
      if (body.alive || body.state !== 'dead' || Math.hypot(body.vel.x, body.vel.z) < 5) continue;
      for (const n of g.npcs.list) {
        if (!n.alive || n.shielded || body.domino?.has(n) || dist(n.pos, body.phys) > n.radius + body.radius + 0.15 || Math.abs(n.pos.y - body.phys.y) > 1.9) continue;
        (body.domino ||= new Set()).add(n);
        this.dominoes++;
        this.strike(n, 16, body.phys, { knock: 8, up: 3.4, color: '#ffffff' });
        g.audio.play('body_fall', { pos: n.pos }); g.camCtl.addTrauma(0.15);
        if (body.domino.size === 1) g.fx.comic('STRIKE!', { x: n.pos.x, y: n.pos.y + 1.4, z: n.pos.z }, 1.5, '#ffffff', '#2f7bff', n);
      }
    }
  }
}
