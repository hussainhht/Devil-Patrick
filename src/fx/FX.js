// Visual effects: instanced particles (cartoon blood, dust, sparks, fire), ground splat decals,
// comic text pop-ups and shockwave rings. Everything is pooled; no per-frame allocation.
import * as THREE from 'three';
import { splatTexture, comicTexture, glowTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

const MAX_P = 900;
const MAX_DECALS = 160;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();

/** Mark only the first n instances of an InstancedMesh for GPU upload (no upload when n = 0). */
function uploadLive(mesh, n) {
  if (n <= 0) return;
  const m = mesh.instanceMatrix;
  m.clearUpdateRanges(); m.addUpdateRange(0, n * 16); m.needsUpdate = true;
  const c = mesh.instanceColor;
  if (c) { c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true; }
}

export class FX {
  constructor(scene, heightAt) {
    this.scene = scene;
    this.heightAt = heightAt;
    this.rng = new RNG(77);
    this.quality = 1;

    // ---- particles ----
    const pg = new THREE.IcosahedronGeometry(1, 1);
    const pm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    this.pmesh = new THREE.InstancedMesh(pg, pm, MAX_P);
    this.pmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pmesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.pmesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.pmesh.frustumCulled = false; this.pmesh.count = 0;
    this.pmesh.name = 'particles';
    scene.add(this.pmesh);
    this.parts = [];
    for (let i = 0; i < MAX_P; i++) this.parts.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.1, color: new THREE.Color(), g: 0, drag: 0, kind: 0, stretch: 0 });
    this.pFree = 0;

    // glow particles (additive) for devil fire / sparks
    const gm = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
    this.gmesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), gm, 300);
    this.gmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.gmesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.gmesh.frustumCulled = false; this.gmesh.count = 0;
    scene.add(this.gmesh);
    this.glows = [];
    for (let i = 0; i < 300; i++) this.glows.push({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0.3, color: new THREE.Color() });

    // ---- decals ----
    const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
    const dm = new THREE.MeshBasicMaterial({ map: splatTexture(), transparent: true, depthWrite: false, color: 0xffffff, fog: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.dmesh = new THREE.InstancedMesh(dg, dm, MAX_DECALS);
    this.dmesh.setColorAt(0, new THREE.Color(1, 0, 0));
    this.dmesh.frustumCulled = false; this.dmesh.count = 0; this.dmesh.renderOrder = 1;
    this.dmesh.receiveShadow = false;
    scene.add(this.dmesh);
    this.decals = [];
    this.dNext = 0;

    // ---- comic text sprites ----
    this.comics = [];
    for (let i = 0; i < 10; i++) {
      const sm = new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false });
      const sp = new THREE.Sprite(sm); sp.visible = false; sp.renderOrder = 20;
      scene.add(sp);
      this.comics.push({ sprite: sp, life: 0, max: 0.8, base: 1 });
    }
    this.comicNext = 0;

    // ---- shockwave rings ----
    const rg = new THREE.RingGeometry(0.85, 1, 48); rg.rotateX(-Math.PI / 2);
    this.rings = [];
    for (let i = 0; i < 4; i++) {
      const rm = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const r = new THREE.Mesh(rg, rm); r.visible = false; scene.add(r);
      this.rings.push({ mesh: r, life: 0, max: 0.5, radius: 4 });
    }
    this.ringNext = 0;
    this.stats = { bloodBursts: 0, decalsPlaced: 0, comics: 0, fireGlows: 0 };
  }

  _spawn(px, py, pz, vx, vy, vz, life, size, color, g, drag, kind = 0, stretch = 0) {
    // find a free slot (round robin; overwrite oldest if full)
    let idx = -1;
    for (let k = 0; k < MAX_P; k++) {
      const i = (this.pFree + k) % MAX_P;
      if (!this.parts[i].alive) { idx = i; break; }
    }
    if (idx < 0) idx = this.pFree;
    this.pFree = (idx + 1) % MAX_P;
    const pt = this.parts[idx];
    pt.alive = true; pt.p.set(px, py, pz); pt.v.set(vx, vy, vz);
    pt.life = 0; pt.max = life; pt.size = size; pt.color.set(color); pt.g = g; pt.drag = drag; pt.kind = kind; pt.stretch = stretch;
    return pt;
  }

  /** Cartoon blood burst. dir = knockback direction (normalized-ish). */
  blood(pos, dir = { x: 0, y: 0, z: 0 }, amount = 16, big = false) {
    this.stats.bloodBursts++;
    const r = this.rng;
    const n = Math.round(amount * this.quality);
    for (let i = 0; i < n; i++) {
      const sp = big ? r.float(2, 7) : r.float(1.5, 5);
      const vx = dir.x * sp * 0.8 + r.float(-2.2, 2.2), vz = dir.z * sp * 0.8 + r.float(-2.2, 2.2);
      const vy = r.float(1.5, big ? 7.5 : 5.5);
      const col = r.chance(0.25) ? 0xff2a3d : r.chance(0.5) ? 0xd4001f : 0xa8001a;
      this._spawn(pos.x, pos.y, pos.z, vx, vy, vz, r.float(0.7, 1.4), r.float(0.06, big ? 0.2 : 0.15), col, 9, 1.2, 1, 0.9);
    }
  }

  dust(pos, amount = 10, color = 0xf1dfb0, spread = 2.5) {
    const r = this.rng;
    for (let i = 0; i < Math.round(amount * this.quality); i++) {
      const a = r.float(0, Math.PI * 2), s = r.float(0.5, spread);
      this._spawn(pos.x, pos.y + 0.1, pos.z, Math.cos(a) * s, r.float(0.6, 2.2), Math.sin(a) * s, r.float(0.5, 1.0), r.float(0.12, 0.3), color, -0.6, 2.2, 2, 0);
    }
  }

  sparks(pos, amount = 8, color = 0xffffff) {
    const r = this.rng;
    for (let i = 0; i < amount; i++) {
      const g = this._glow();
      g.p.set(pos.x, pos.y, pos.z); g.v.set(r.float(-4, 4), r.float(-1, 4), r.float(-4, 4));
      g.life = 0; g.max = r.float(0.15, 0.35); g.size = r.float(0.25, 0.55); g.color.set(color);
    }
  }

  fire(pos, amount = 2) {
    const r = this.rng;
    this.stats.fireGlows += amount;
    for (let i = 0; i < amount; i++) {
      const g = this._glow();
      g.p.set(pos.x + r.float(-0.45, 0.45), pos.y + r.float(0, 1.6), pos.z + r.float(-0.45, 0.45));
      g.v.set(r.float(-0.4, 0.4), r.float(1.2, 2.6), r.float(-0.4, 0.4));
      g.life = 0; g.max = r.float(0.35, 0.7); g.size = r.float(0.35, 0.7); g.color.setHSL(r.float(0.0, 0.07), 1, 0.55);
    }
  }

  _glow() {
    for (const g of this.glows) if (!g.alive) { g.alive = true; return g; }
    const g = this.glows[Math.floor(this.rng.next() * this.glows.length)]; g.alive = true; return g;
  }

  /** Blood splat on the ground. grow: seconds to reach full size (pools grow slowly). */
  splat(x, z, size = 1, grow = 0.25, colorHex = null) {
    this.stats.decalsPlaced++;
    const i = this.dNext; this.dNext = (this.dNext + 1) % MAX_DECALS;
    const d = this.decals[i] || (this.decals[i] = {});
    d.x = x; d.z = z; d.y = this.heightAt(x, z) + 0.04 + (i % 7) * 0.002; d.size = size; d.t = 0; d.grow = grow;
    d.rot = this.rng.float(0, Math.PI * 2);
    _c.set(colorHex ?? (this.rng.chance(0.5) ? 0xc00020 : 0x9c0018));
    this.dmesh.setColorAt(i, _c);
    this.dmesh.instanceColor.needsUpdate = true;
    this.dmesh.count = Math.max(this.dmesh.count, i + 1);
  }

  comic(word, pos, scale = 1.6, color = '#ffe14d', burst = '#ff4d4d') {
    this.stats.comics++;
    const c = this.comics[this.comicNext]; this.comicNext = (this.comicNext + 1) % this.comics.length;
    c.sprite.material.map = comicTexture(word, color, '#3a0d0d', burst);
    c.sprite.material.needsUpdate = true;
    c.sprite.position.set(pos.x + this.rng.float(-0.4, 0.4), pos.y + 0.6, pos.z + this.rng.float(-0.4, 0.4));
    c.sprite.material.rotation = this.rng.float(-0.25, 0.25);
    c.base = scale; c.life = 0; c.max = 0.75; c.sprite.visible = true;
  }

  shockwave(pos, radius = 4.2) {
    const r = this.rings[this.ringNext]; this.ringNext = (this.ringNext + 1) % this.rings.length;
    r.mesh.position.set(pos.x, this.heightAt(pos.x, pos.z) + 0.08, pos.z);
    r.life = 0; r.max = 0.45; r.radius = radius; r.mesh.visible = true;
  }

  update(dt, camera) {
    // particles
    let n = 0;
    for (let i = 0; i < MAX_P; i++) {
      const pt = this.parts[i];
      if (!pt.alive) continue;
      pt.life += dt;
      if (pt.life >= pt.max) { pt.alive = false; continue; }
      pt.v.y -= pt.g * dt;
      const dr = Math.exp(-pt.drag * dt);
      pt.v.x *= dr; pt.v.z *= dr; if (pt.kind !== 1) pt.v.y *= dr;
      pt.p.addScaledVector(pt.v, dt);
      if (pt.kind === 1) {
        const gy = this.heightAt(pt.p.x, pt.p.z);
        if (pt.p.y <= gy + 0.03) {
          pt.alive = false;
          if (this.rng.chance(0.35)) this.splat(pt.p.x, pt.p.z, this.rng.float(0.25, 0.6), 0.08);
          continue;
        }
      }
      const k = pt.life / pt.max;
      const sz = pt.size * (pt.kind === 2 ? (0.6 + k * 1.2) * (1 - k * 0.6) : 1 - k * k);
      if (pt.kind === 1 && pt.stretch > 0) {
        _dir.copy(pt.v); const sp = _dir.length();
        if (sp > 0.01) { _dir.multiplyScalar(1 / sp); _q.setFromUnitVectors(_up, _dir); } else _q.identity();
        _s.set(sz, sz * (1 + Math.min(2.5, sp * 0.25 * pt.stretch)), sz);
      } else { _q.identity(); _s.set(sz, sz, sz); }
      _m.compose(pt.p, _q, _s);
      this.pmesh.setMatrixAt(n, _m);
      _c.copy(pt.color);
      if (pt.kind === 2) _c.multiplyScalar(1 + 0.15 * (1 - k));
      this.pmesh.setColorAt(n, _c);
      n++;
    }
    this.pmesh.count = n;
    uploadLive(this.pmesh, n); // CR-012: only upload the live range, and nothing when idle

    // glows (camera-facing)
    let gn = 0;
    for (const g of this.glows) {
      if (!g.alive) continue;
      g.life += dt;
      if (g.life >= g.max) { g.alive = false; continue; }
      g.p.addScaledVector(g.v, dt);
      const k = g.life / g.max;
      const sz = g.size * (1 - k * 0.7);
      _m.compose(g.p, camera.quaternion, _s.set(sz, sz, sz));
      this.gmesh.setMatrixAt(gn, _m);
      _c.copy(g.color).multiplyScalar(1 - k);
      this.gmesh.setColorAt(gn, _c);
      gn++;
    }
    this.gmesh.count = gn;
    uploadLive(this.gmesh, gn);

    // decals (grow in)
    let dirty = false;
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      if (!d || d.t >= d.grow + 0.01) continue;
      d.t += dt;
      const k = Math.min(1, d.t / Math.max(d.grow, 0.001));
      const e = 1 - Math.pow(1 - k, 3);
      _q.setFromAxisAngle(_up, d.rot);
      _m.compose(_p.set(d.x, d.y, d.z), _q, _s.set(d.size * e + 0.001, 1, d.size * e + 0.001));
      this.dmesh.setMatrixAt(i, _m);
      dirty = true;
    }
    if (dirty) this.dmesh.instanceMatrix.needsUpdate = true;

    // comics
    for (const c of this.comics) {
      if (!c.sprite.visible) continue;
      c.life += dt;
      const k = c.life / c.max;
      if (k >= 1) { c.sprite.visible = false; continue; }
      const pop = k < 0.18 ? (k / 0.18) * 1.25 : 1.25 - (k - 0.18) * 0.3;
      c.sprite.scale.set(c.base * pop * 1.6, c.base * pop, 1);
      c.sprite.position.y += dt * 0.9;
      c.sprite.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    }
    // rings
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.life += dt;
      const k = r.life / r.max;
      if (k >= 1) { r.mesh.visible = false; continue; }
      const s = 0.3 + k * r.radius;
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = 0.9 * (1 - k);
    }
  }

  clear() {
    for (const p of this.parts) p.alive = false;
    for (const g of this.glows) g.alive = false;
    this.decals.length = 0; this.dNext = 0; this.dmesh.count = 0;
    for (const c of this.comics) c.sprite.visible = false;
    for (const r of this.rings) r.mesh.visible = false;
    this.pmesh.count = 0; this.gmesh.count = 0;
  }
}
