// Lightweight static collision world: vertical prisms (circles / oriented boxes) over an analytic terrain.
// Entities are treated as vertical capsules: an XZ circle of `radius` spanning [y, y + height].
import { clamp } from '../core/rng.js';

const STEP = 0.45; // entities whose feet are within STEP below a prism top may stand on it

export class Colliders {
  constructor(heightFn = () => 0) {
    this.list = [];
    this.heightFn = heightFn;
    this.boundary = null; // { x, z, r }
    this.cellSize = 8;
    this.grid = new Map();
  }

  _key(ix, iz) { return ix * 100003 + iz; }
  _insert(c) {
    const cs = this.cellSize;
    const x0 = Math.floor((c.x - c.bound) / cs), x1 = Math.floor((c.x + c.bound) / cs);
    const z0 = Math.floor((c.z - c.bound) / cs), z1 = Math.floor((c.z + c.bound) / cs);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const k = this._key(ix, iz);
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(c);
    }
  }
  /** Colliders whose bounds may overlap a circle at (x,z) with radius r. */
  query(x, z, r, out = []) {
    out.length = 0;
    const cs = this.cellSize;
    const x0 = Math.floor((x - r) / cs), x1 = Math.floor((x + r) / cs);
    const z0 = Math.floor((z - r) / cs), z1 = Math.floor((z + r) / cs);
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const cell = this.grid.get(this._key(ix, iz));
      if (!cell) continue;
      for (const c of cell) if (!seen.has(c)) { seen.add(c); out.push(c); }
    }
    return out;
  }

  addCircle(x, z, r, { yMin = -5, yMax = 50, tag = '', camera = true } = {}) {
    const c = { type: 'circle', x, z, r, yMin, yMax, tag, camera, bound: r };
    this.list.push(c); this._insert(c); return c;
  }
  addBox(x, z, hw, hd, rotY = 0, { yMin = -5, yMax = 50, tag = '', camera = true } = {}) {
    const c = { type: 'box', x, z, hw, hd, rot: rotY, cos: Math.cos(rotY), sin: Math.sin(rotY), yMin, yMax, tag, camera, bound: Math.hypot(hw, hd) };
    this.list.push(c); this._insert(c); return c;
  }
  setBoundary(x, z, r) { this.boundary = { x, z, r }; }

  /** Signed push-out for a circle (x,z,rad) against collider c; returns null if no overlap. */
  static penetration(c, x, z, rad) {
    if (c.type === 'circle') {
      const dx = x - c.x, dz = z - c.z;
      const d2 = dx * dx + dz * dz, rr = c.r + rad;
      if (d2 >= rr * rr) return null;
      if (d2 < 1e-10) return { nx: 1, nz: 0, depth: rr }; // exactly at the centre: pick +X (BUG-101)
      const d = Math.sqrt(d2);
      return { nx: dx / d, nz: dz / d, depth: rr - d };
    }
    // box: to local space (rotation about Y). Local axes: X' = (cos, -sin), Z' = (sin, cos) for three.js rotY.
    const dx = x - c.x, dz = z - c.z;
    const lx = dx * c.cos - dz * c.sin;
    const lz = dx * c.sin + dz * c.cos;
    const cx = clamp(lx, -c.hw, c.hw), cz = clamp(lz, -c.hd, c.hd);
    let px = lx - cx, pz = lz - cz;
    let d2 = px * px + pz * pz;
    let nlx, nlz, depth;
    if (d2 > 1e-10) {
      if (d2 >= rad * rad) return null;
      const d = Math.sqrt(d2);
      nlx = px / d; nlz = pz / d; depth = rad - d;
    } else {
      // centre inside the box: push out along the axis of least penetration
      const ox = c.hw - Math.abs(lx), oz = c.hd - Math.abs(lz);
      if (ox < oz) { nlx = Math.sign(lx) || 1; nlz = 0; depth = ox + rad; } else { nlx = 0; nlz = Math.sign(lz) || 1; depth = oz + rad; }
    }
    // back to world: inverse rotation
    const nx = nlx * c.cos + nlz * c.sin;
    const nz = -nlx * c.sin + nlz * c.cos;
    return { nx, nz, depth };
  }

  /**
   * Pushes `pos` (Vector3-like, feet position) out of all colliders. Returns the last contact normal or null.
   * Entities standing above a prism top (within STEP) are not pushed sideways.
   */
  resolve(pos, radius, height, iterations = 3) {
    let contact = null;
    const near = this._near || (this._near = []);
    for (let it = 0; it < iterations; it++) {
      let any = false;
      this.query(pos.x, pos.z, radius + 0.5, near);
      for (const c of near) {
        if (pos.y + height < c.yMin || pos.y >= c.yMax - STEP) continue;
        const p = Colliders.penetration(c, pos.x, pos.z, radius);
        if (!p) continue;
        pos.x += p.nx * p.depth; pos.z += p.nz * p.depth;
        contact = { nx: p.nx, nz: p.nz, collider: c };
        any = true;
      }
      if (this.boundary) {
        const b = this.boundary;
        const dx = pos.x - b.x, dz = pos.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d > b.r - radius) {
          const k = (b.r - radius) / d;
          pos.x = b.x + dx * k; pos.z = b.z + dz * k;
          contact = { nx: -dx / d, nz: -dz / d, collider: 'boundary' };
          any = true;
        }
      }
      if (!any) break;
    }
    return contact;
  }

  /** Walkable ground height at (x,z) for an entity whose feet are at footY. */
  groundAt(x, z, footY = Infinity, radius = 0.3) {
    let h = this.heightFn(x, z);
    const near = this._nearG || (this._nearG = []);
    this.query(x, z, radius, near);
    for (const c of near) {
      if (c.yMax > 20) continue; // tall buildings are not standable
      if (footY < c.yMax - STEP) continue;
      const p = Colliders.penetration(c, x, z, radius * 0.5);
      if (p && c.yMax > h) h = c.yMax;
    }
    return h;
  }

  /** True if the point is inside any collider (with margin) — used for spawn/navigation sampling. */
  blocked(x, z, margin = 0.5) {
    const near = this.query(x, z, margin + 0.5, this._nearB || (this._nearB = []));
    for (const c of near) if (Colliders.penetration(c, x, z, margin)) return true;
    if (this.boundary && Math.hypot(x - this.boundary.x, z - this.boundary.z) > this.boundary.r - margin) return true;
    return false;
  }

  /**
   * Segment test for the camera: returns the smallest t in [0,1] where segment a->b enters a camera-blocking prism, or 1.
   */
  segmentT(a, b, pad = 0.25) {
    let best = 1;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    for (const c of this.list) {
      if (!c.camera) continue;
      // XZ interval [tmin, tmax] where the segment is inside the prism footprint, then intersected with the
      // vertical slab [yMin, yMax + pad], so entries through the top face are found too (BUG-102).
      let tmin = 0, tmax = 1;
      if (c.type === 'circle') {
        const fx = a.x - c.x, fz = a.z - c.z;
        const r = c.r + pad;
        const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - r * r;
        if (A < 1e-8) { if (C >= 0) continue; }
        else {
          const disc = B * B - 4 * A * C;
          if (disc < 0) continue;
          const sq = Math.sqrt(disc);
          tmin = Math.max(0, (-B - sq) / (2 * A)); tmax = Math.min(1, (-B + sq) / (2 * A));
          if (tmin > tmax) continue;
        }
      } else {
        // slab test in box local space (XZ), y handled after
        const ox = a.x - c.x, oz = a.z - c.z;
        const lox = ox * c.cos - oz * c.sin, loz = ox * c.sin + oz * c.cos;
        const ldx = dx * c.cos - dz * c.sin, ldz = dx * c.sin + dz * c.cos;
        for (const [o, d, h] of [[lox, ldx, c.hw + pad], [loz, ldz, c.hd + pad]]) {
          if (Math.abs(d) < 1e-8) { if (o < -h || o > h) { tmin = 2; break; } }
          else {
            let t1 = (-h - o) / d, t2 = (h - o) / d;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
            if (tmin > tmax) { tmin = 2; break; }
          }
        }
        if (tmin > 1) continue;
      }
      const top = c.yMax + pad;
      if (Math.abs(dy) < 1e-8) { if (a.y < c.yMin || a.y > top) continue; }
      else {
        let ty1 = (c.yMin - a.y) / dy, ty2 = (top - a.y) / dy;
        if (ty1 > ty2) [ty1, ty2] = [ty2, ty1];
        tmin = Math.max(tmin, ty1); tmax = Math.min(tmax, ty2);
        if (tmin > tmax) continue;
      }
      if (tmin < best) best = tmin;
    }
    return best;
  }
}
