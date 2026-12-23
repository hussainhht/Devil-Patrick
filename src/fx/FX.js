// Visual effects: instanced particles (cartoon blood, dust, sparks, fire), ground splat decals,
// comic text pop-ups and shockwave rings. Everything is pooled; no per-frame allocation.
import * as THREE from 'three';
import { splatTexture, comicTexture, glowTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

const MAX_P = 900;
const MAX_DECALS = 160;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();
const _ndc = new THREE.Vector3(), _fwd = new THREE.Vector3(), _rel = new THREE.Vector3();
// Comic words: largest on-screen half-height in NDC (0.12 = 12 % of the view height) and gap kept to
// the rectangles they must not cover (player, their target, notices). AC-FINAL condition 3.
const COMIC_MAX_HALF_H = 0.12, COMIC_GAP = 0.03;
const overlaps = (x, y, hw, hh, r) => x + hw > r.x0 - COMIC_GAP && x - hw < r.x1 + COMIC_GAP && y + hh > r.y0 - COMIC_GAP && y - hh < r.y1 + COMIC_GAP;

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
      this.comics.push({ sprite: sp, life: 0, max: 0.8, base: 1, anchor: new THREE.Vector3(), rise: 0, owner: null, side: 0 });
    }
    this.comicNext = 0;
    /** Optional (out) => out: screen rectangles {x0,y0,x1,y1} in NDC that comic words must not cover. Set by Game. */
    this.screenGuard = null;
    this._guardRects = [];
    this._ownerRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
    this._avoid = []; this._xs = []; this._ys = [];

    // ---- damage numbers: own small canvas per slot, redrawn on use, so values never pile up textures ----
    this.numbers = Array.from({ length: 22 }, () => {
      const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 64;
      const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      sprite.visible = false; sprite.renderOrder = 19; scene.add(sprite);
      return { sprite, map, ctx: canvas.getContext('2d'), life: 0, max: 0.8, base: 1, v: new THREE.Vector3() };
    });
    this.numberNext = 0;

    // ---- shockwave rings ----
    const rg = new THREE.RingGeometry(0.85, 1, 48); rg.rotateX(-Math.PI / 2);
    this.rings = [];
    for (let i = 0; i < 4; i++) {
      const rm = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const r = new THREE.Mesh(rg, rm); r.visible = false; scene.add(r);
      this.rings.push({ mesh: r, life: 0, max: 0.5, radius: 4 });
    }
    this.ringNext = 0;
    this.stats = { bloodBursts: 0, bloodParticles: 0, decalsPlaced: 0, comics: 0, fireGlows: 0 };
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
    this.stats.bloodParticles += n;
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

  /** Comic word above `pos`. `owner` (optional, an object with `pos`) is the hit target, kept uncovered. */
  comic(word, pos, scale = 1.6, color = '#ffe14d', burst = '#ff4d4d', owner = null) {
    this.stats.comics++;
    const c = this.comics[this.comicNext]; this.comicNext = (this.comicNext + 1) % this.comics.length;
    c.sprite.material.map = comicTexture(word, color, '#3a0d0d', burst);
    c.sprite.material.needsUpdate = true;
    c.anchor.set(pos.x + this.rng.float(-0.4, 0.4), pos.y + 0.6, pos.z + this.rng.float(-0.4, 0.4));
    c.sprite.position.copy(c.anchor);
    c.sprite.material.rotation = this.rng.float(-0.25, 0.25);
    c.base = scale; c.life = 0; c.max = 0.75; c.rise = 0; c.owner = owner; c.side = 0; c.sprite.visible = true;
  }

  /** Floating damage / heal number that pops out of `pos` and arcs away. */
  number(text, pos, color = '#ffffff', scale = 1) {
    const n = this.numbers[this.numberNext]; this.numberNext = (this.numberNext + 1) % this.numbers.length;
    const g = n.ctx; g.clearRect(0, 0, 128, 64);
    g.font = '46px "Luckiest Guy", "Impact", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 10; g.strokeStyle = '#1b0f2e'; g.strokeText(text, 64, 36); g.fillStyle = color; g.fillText(text, 64, 36);
    n.map.needsUpdate = true;
    n.sprite.position.set(pos.x + this.rng.float(-0.35, 0.35), pos.y + this.rng.float(0, 0.3), pos.z + this.rng.float(-0.35, 0.35));
    n.v.set(this.rng.float(-1.3, 1.3), 3.6, this.rng.float(-1.3, 1.3)); n.life = 0; n.base = scale; n.sprite.visible = true;
  }

  /** Project a vertical box (centre x/z, half-width r, from y0 to y1) to an NDC rectangle. False if behind the camera. */
  screenBox(camera, x, z, y0, y1, r, out) {
    out.x0 = out.y0 = Infinity; out.x1 = out.y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      _ndc.set(x + (i & 1 ? r : -r), i & 2 ? y1 : y0, z + (i & 4 ? r : -r)).project(camera);
      if (_ndc.z > 1) return false;
      if (_ndc.x < out.x0) out.x0 = _ndc.x; if (_ndc.x > out.x1) out.x1 = _ndc.x;
      if (_ndc.y < out.y0) out.y0 = _ndc.y; if (_ndc.y > out.y1) out.y1 = _ndc.y;
    }
    return true;
  }

  /**
   * Keep live comic words legible without hiding the action: cap their on-screen size and nudge them in
   * screen space off the rectangles from `screenGuard` and off their own target (AC-FINAL condition 3).
   * Positions are rebuilt from the anchor every frame, so nudges never accumulate. Game calls this after
   * the camera has moved for the frame.
   */
  placeComics(camera) {
    if (!this._liveComics || !this.screenGuard) return;
    camera.updateMatrixWorld(); // the camera has moved this frame; projections need fresh matrices
    const rects = this.screenGuard(this._guardRects);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), aspect = camera.aspect;
    camera.getWorldDirection(_fwd);
    for (const c of this.comics) {
      if (!c.sprite.visible) continue;
      const sp = c.sprite;
      const depth = _rel.copy(sp.position).sub(camera.position).dot(_fwd);
      if (depth < 0.2) continue;
      let hh = sp.scale.y / (2 * depth * tanH);
      if (hh > COMIC_MAX_HALF_H) { const f = COMIC_MAX_HALF_H / hh; sp.scale.x *= f; sp.scale.y *= f; hh = COMIC_MAX_HALF_H; }
      _ndc.copy(sp.position).project(camera);
      const x0 = _ndc.x, y0 = _ndc.y, z = _ndc.z;
      const avoid = this._avoid; avoid.length = 0;
      for (const r of rects) avoid.push(r);
      if (c.owner && c.owner.pos && this.screenBox(camera, c.owner.pos.x, c.owner.pos.z, c.owner.pos.y, c.owner.pos.y + Math.max(2.25, c.owner.height || 0) * (c.owner.root?.scale.y || 1), Math.max(0.7, c.owner.radius || 0), this._ownerRect)) avoid.push(this._ownerRect);
      // Search: x from {current, beside each rectangle} x y from {current, above/below each rectangle};
      // take the nearest on-screen spot that clears every rectangle (sticking to the side used before).
      // If nothing fits, shrink the word and search again.
      let x = x0, y = y0, placed = false;
      for (let shrink = 0; shrink < 3 && !placed; shrink++) {
        const f = shrink ? 0.75 : 1;
        if (shrink) { sp.scale.x *= f; sp.scale.y *= f; hh *= f; }
        const hw = sp.scale.x / (2 * depth * tanH * aspect) * 1.1 + 0.01; // +10 % for the sprite tilt
        const hhP = hh * 1.1 + 0.01;
        const xs = this._xs, ys = this._ys; xs.length = 0; ys.length = 0; xs.push(x0); ys.push(y0);
        for (const r of avoid) { xs.push(r.x1 + hw + COMIC_GAP, r.x0 - hw - COMIC_GAP); ys.push(r.y0 - hhP - COMIC_GAP, r.y1 + hhP + COMIC_GAP); }
        let bestCost = Infinity;
        for (const cx of xs) {
          if (Math.abs(cx) > 1 - hw) continue;
          for (const cy of ys) {
            if (Math.abs(cy) > 1 - hhP) continue;
            let clear = true;
            for (const r of avoid) if (overlaps(cx, cy, hw, hhP, r)) { clear = false; break; }
            if (!clear) continue;
            const side = Math.sign(cx - x0);
            const cost = Math.abs(cx - x0) + Math.abs(cy - y0) + (c.side && side && side !== c.side ? 0.3 : 0);
            if (cost < bestCost) { bestCost = cost; x = cx; y = cy; }
          }
        }
        if (bestCost < Infinity) { placed = true; const side = Math.sign(x - x0); if (side) c.side = side; }
      }
      // nowhere clear even when small: fade it so it cannot hide the action
      if (!placed) sp.material.opacity = Math.min(sp.material.opacity, 0.35);
      const hw = sp.scale.x / (2 * depth * tanH * aspect) * 1.1 + 0.01;
      hh = hh * 1.1 + 0.01;
      if (x !== x0 || y !== y0) sp.position.copy(_ndc.set(x, y, z).unproject(camera));
      c.ndc = c.ndc || { x: 0, y: 0, hw: 0, hh: 0 };
      c.ndc.x = x; c.ndc.y = y; c.ndc.hw = hw; c.ndc.hh = hh; // exposed for tests
    }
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
    let liveComics = 0;
    for (const c of this.comics) {
      if (!c.sprite.visible) continue;
      c.life += dt;
      const k = c.life / c.max;
      if (k >= 1) { c.sprite.visible = false; c.owner = null; continue; }
      const pop = k < 0.18 ? (k / 0.18) * 1.25 : 1.25 - (k - 0.18) * 0.3;
      c.sprite.scale.set(c.base * pop * 1.6, c.base * pop, 1);
      c.rise += dt * 0.9;
      c.sprite.position.set(c.anchor.x, c.anchor.y + c.rise, c.anchor.z);
      c.sprite.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      liveComics++;
    }
    this._liveComics = liveComics;
    for (const n of this.numbers) {
      if (!n.sprite.visible) continue;
      n.life += dt; const k = n.life / n.max;
      if (k >= 1) { n.sprite.visible = false; continue; }
      n.v.y -= 7 * dt; n.sprite.position.addScaledVector(n.v, dt);
      const s = n.base * 0.62 * (k < 0.15 ? 0.6 + k / 0.15 * 0.75 : 1.35 - Math.min(1, (k - 0.15) * 3) * 0.35);
      n.sprite.scale.set(s * 2, s, 1); n.sprite.material.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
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
    for (const c of this.comics) { c.sprite.visible = false; c.owner = null; }
    for (const r of this.rings) r.mesh.visible = false;
    for (const n of this.numbers) n.sprite.visible = false;
    this.pmesh.count = 0; this.gmesh.count = 0;
  }
}
