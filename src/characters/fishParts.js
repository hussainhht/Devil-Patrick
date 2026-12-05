// Reusable procedural geometry builders & caches for cartoon fish NPCs.
// All cached geometries are pre-converted to non-indexed with smooth welded normals
// so mergeColored() is ultra-fast and inverted-hull outlines stay seamless.
import * as THREE from 'three';

const primCache = new Map();
const templateCache = new Map();
const _tmpCol = new THREE.Color();
const _m4 = new THREE.Matrix4();
const _m3 = new THREE.Matrix3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _v = new THREE.Vector3();

/**
 * Builds & caches a merged geometry template directly into flat Float32Arrays
 * (zero per-part clone/mergeGeometries overhead), recording vertex ranges per color slot
 * so per-fish instantiation only copies typed arrays and stamps per-fish colors.
 * `slotParts`: [{ geo, slot, fixedColor?, pos?, rot?, scale? }]
 */
export function getMeshTemplate(key, buildSlotParts) {
  let tpl = templateCache.get(key);
  if (tpl) return tpl;

  const slotParts = buildSlotParts();
  let totalVerts = 0;
  const ranges = [];
  for (let i = 0; i < slotParts.length; i++) {
    const p = slotParts[i];
    const count = p.geo.attributes.position.count;
    ranges.push([totalVerts, totalVerts + count, p.slot, p.fixedColor ?? null]);
    totalVerts += count;
  }

  const posArray = new Float32Array(totalVerts * 3);
  const normArray = new Float32Array(totalVerts * 3);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  let vOffset = 0;
  for (let i = 0; i < slotParts.length; i++) {
    const p = slotParts[i];
    const pAttr = p.geo.attributes.position.array;
    const nAttr = p.geo.attributes.normal.array;
    const count = p.geo.attributes.position.count;
    const hasXform = !!(p.pos || p.rot || p.scale !== undefined);

    if (!hasXform) {
      posArray.set(pAttr, vOffset * 3);
      normArray.set(nAttr, vOffset * 3);
      for (let k = 0; k < pAttr.length; k += 3) {
        const x = pAttr[k], y = pAttr[k + 1], z = pAttr[k + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    } else {
      const sc = p.scale === undefined ? [1, 1, 1]
        : (typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : p.scale);
      const r = p.rot || [0, 0, 0];
      const pos = p.pos || [0, 0, 0];
      _e.set(r[0], r[1], r[2]);
      _q.setFromEuler(_e);
      _m4.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(sc[0], sc[1], sc[2]));
      _m3.getNormalMatrix(_m4);

      for (let j = 0; j < count; j++) {
        const si = j * 3;
        const di = (vOffset + j) * 3;
        _v.set(pAttr[si], pAttr[si + 1], pAttr[si + 2]).applyMatrix4(_m4);
        const x = _v.x, y = _v.y, z = _v.z;
        posArray[di] = x; posArray[di + 1] = y; posArray[di + 2] = z;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

        _v.set(nAttr[si], nAttr[si + 1], nAttr[si + 2]).applyMatrix3(_m3).normalize();
        normArray[di] = _v.x; normArray[di + 1] = _v.y; normArray[di + 2] = _v.z;
      }
    }
    vOffset += count;
  }

  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
  const bsRadius = Math.hypot(maxX - cx, maxY - cy, maxZ - cz);
  const bsCenter = new THREE.Vector3(cx, cy, cz);

  tpl = { posArray, normArray, vertCount: totalVerts, ranges, bsCenter, bsRadius };
  templateCache.set(key, tpl);
  return tpl;
}

/**
 * Instantiates an independent, disposable BufferGeometry from a cached template,
 * stamping per-fish slot colors and optional uniform scale.
 */
export function instantiateTemplate(tpl, colors, scale = 1) {
  const pos = new Float32Array(tpl.posArray.length);
  if (scale === 1) {
    pos.set(tpl.posArray);
  } else {
    const src = tpl.posArray;
    for (let i = 0; i < src.length; i++) pos[i] = src[i] * scale;
  }
  const norm = new Float32Array(tpl.normArray);
  const col = new Float32Array(tpl.vertCount * 3);

  for (let r = 0; r < tpl.ranges.length; r++) {
    const [start, end, slot, fixed] = tpl.ranges[r];
    const hex = fixed !== null ? fixed : (colors[slot] ?? 0xffffff);
    _tmpCol.setHex(hex);
    const cr = _tmpCol.r, cg = _tmpCol.g, cb = _tmpCol.b;
    for (let v = start; v < end; v++) {
      const k = v * 3;
      col[k] = cr;
      col[k + 1] = cg;
      col[k + 2] = cb;
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.boundingSphere = new THREE.Sphere(tpl.bsCenter.clone().multiplyScalar(scale), tpl.bsRadius * scale);
  return g;
}
function cached(key, fn) {
  let g = primCache.get(key);
  if (!g) {
    g = fn();
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    primCache.set(key, g);
  }
  return g;
}

export function unitSphere(ws = 8, hs = 5) {
  return cached(`sph:${ws}:${hs}`, () => new THREE.SphereGeometry(1, ws, hs));
}

export function unitCyl(rt = 1, rb = 1, rs = 8, open = false) {
  return cached(`cyl:${rt.toFixed(3)}:${rb.toFixed(3)}:${rs}:${open ? 1 : 0}`, () =>
    new THREE.CylinderGeometry(rt, rb, 1, rs, 1, open));
}

export function unitBox() {
  return cached('box', () => new THREE.BoxGeometry(1, 1, 1));
}

export function unitTorus(r = 1, tube = 0.25, rs = 5, ts = 10, arc = Math.PI * 2) {
  return cached(`tor:${r.toFixed(2)}:${tube.toFixed(2)}:${rs}:${ts}:${arc.toFixed(2)}`, () =>
    new THREE.TorusGeometry(r, tube, rs, ts, arc));
}

/**
 * Fast allocation-free Catmull-Rom resampling of a 2D profile [[r, y], ...] into `divisions + 1` points.
 */
export function smoothProfile(points, divisions = 8) {
  const n = points.length - 1;
  const out = [];
  for (let i = 0; i <= divisions; i++) {
    const u = (i / divisions) * n;
    const seg = Math.min(n - 1, Math.floor(u));
    const t = u - seg;
    const p0 = points[Math.max(0, seg - 1)];
    const p1 = points[seg];
    const p2 = points[Math.min(n, seg + 1)];
    const p3 = points[Math.min(n, seg + 2)];
    const t2 = t * t, t3 = t2 * t;
    const r = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
    const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
    out.push([Math.max(0.0005, r), y]);
  }
  return out;
}

/**
 * Welds normals across the radial seam (col 0 === col cols) and collapsed poles.
 */
function weldGridNormals(geo, rows, cols) {
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const pos = geo.attributes.position;
  const stride = cols + 1;

  for (let i = 0; i <= rows; i++) {
    const a = i * stride;
    const b = i * stride + cols;
    const nx = norm.getX(a) + norm.getX(b);
    const ny = norm.getY(a) + norm.getY(b);
    const nz = norm.getZ(a) + norm.getZ(b);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(a, nx / len, ny / len, nz / len);
    norm.setXYZ(b, nx / len, ny / len, nz / len);
  }

  for (const row of [0, rows]) {
    let rMax = 0;
    for (let j = 0; j <= cols; j++) {
      const idx = row * stride + j;
      rMax = Math.max(rMax, Math.hypot(pos.getX(idx), pos.getZ(idx)));
    }
    if (rMax < 0.005) {
      const ny = row === 0 ? -1 : 1;
      for (let j = 0; j <= cols; j++) norm.setXYZ(row * stride + j, 0, ny, 0);
    }
  }
  norm.needsUpdate = true;
}

/**
 * Builds an indexed sculpted revolution grid with smooth seam-welded normals,
 * then splits its triangles into named color buckets (preserving exact smooth normals across seams!).
 */
const splitCache = new Map();
export function sculptedLatheBuckets(key, profile, radialSegs, deform, bucketFn) {
  let result = splitCache.get(key);
  if (result) return result;

  const rows = profile.length - 1;
  const cols = radialSegs;
  const stride = cols + 1;
  const vCount = (rows + 1) * stride;
  const positions = new Float32Array(vCount * 3);
  const tmp = [0, 0, 0];

  for (let i = 0; i <= rows; i++) {
    const [r, y] = profile[i];
    const v = i / rows;
    for (let j = 0; j <= cols; j++) {
      const theta = (j / cols) * Math.PI * 2;
      tmp[0] = Math.sin(theta) * r;
      tmp[1] = y;
      tmp[2] = Math.cos(theta) * r;
      if (deform) deform(tmp, v, theta);
      const k = (i * stride + j) * 3;
      positions[k] = tmp[0];
      positions[k + 1] = tmp[1];
      positions[k + 2] = tmp[2];
    }
  }

  const allIdx = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      allIdx.push(a, d, b, b, d, c);
    }
  }

  const full = new THREE.BufferGeometry();
  full.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  full.setIndex(allIdx);
  weldGridNormals(full, rows, cols);
  const normals = full.attributes.normal.array;

  const buckets = new Map();
  const pushTri = (bName, i0, i1, i2) => {
    let arr = buckets.get(bName);
    if (!arr) { arr = { p: [], n: [] }; buckets.set(bName, arr); }
    for (const idx of [i0, i1, i2]) {
      const k = idx * 3;
      arr.p.push(positions[k], positions[k + 1], positions[k + 2]);
      arr.n.push(normals[k], normals[k + 1], normals[k + 2]);
    }
  };

  for (let i = 0; i < rows; i++) {
    const vMid = (i + 0.5) / rows;
    for (let j = 0; j < cols; j++) {
      const thetaMid = ((j + 0.5) / cols) * Math.PI * 2;
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      const cx = (positions[a * 3] + positions[b * 3] + positions[c * 3] + positions[d * 3]) * 0.25;
      const cy = (positions[a * 3 + 1] + positions[b * 3 + 1] + positions[c * 3 + 1] + positions[d * 3 + 1]) * 0.25;
      const cz = (positions[a * 3 + 2] + positions[b * 3 + 2] + positions[c * 3 + 2] + positions[d * 3 + 2]) * 0.25;
      const bName = bucketFn ? bucketFn(vMid, thetaMid, cx, cy, cz) : 'main';
      pushTri(bName, a, d, b);
      pushTri(bName, b, d, c);
    }
  }

  full.dispose();
  result = {};
  for (const [bName, arr] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(arr.n, 3));
    result[bName] = g;
  }
  splitCache.set(key, result);
  return result;
}

/**
 * Lightweight smooth tapered limb hanging DOWN along -Y from y=0 with a plush rounded
 * top shoulder/hip dome so joints stay seamless and rounded from every angle.
 * Shared across left & right sides (bendX=0; mirror/angle via rotation in mergeColored).
 */
export function taperedLimbBuckets(key, rTop, rMid, rBot, length, radialSegs, bendZ, sleeveFlare, bucketFn) {
  const fl = sleeveFlare ? 1.16 : 1.0;
  const profile = [
    [0.0005, -length - rBot * 0.48],
    [rBot * 0.80, -length - rBot * 0.20],
    [rBot, -length * 0.90],
    [rMid, -length * 0.48],
    [rTop * 0.98 * fl, -length * 0.24],
    [rTop * fl, -length * 0.02],
    [rTop * 0.90 * fl, rTop * 0.30],
    [rTop * 0.56 * fl, rTop * 0.62],
    [0.0005, rTop * 0.80],
  ];
  return sculptedLatheBuckets(`limb3:${key}`, profile, radialSegs, (p) => {
    const t = Math.max(0, Math.min(1, -p[1] / Math.max(0.01, length)));
    p[2] += Math.sin(t * Math.PI) * bendZ;
  }, bucketFn);
}

/**
 * Smooth lenticular 3D cartoon fin blade in the YZ plane (thickness along X).
 * Guarantees outward-facing normals on both +X and -X sides!
 */
export function puffyFinGeo(key, contourYZ, centerYZ, halfThick = 0.03) {
  return cached(`fin:${key}`, () => {
    const n = contourYZ.length;
    const [cy, cz] = centerYZ;
    const verts = [];
    const pushV = (x, y, z) => { verts.push(x, y, z); return verts.length / 3 - 1; };

    const cPos = pushV(halfThick, cy, cz);
    const cNeg = pushV(-halfThick, cy, cz);
    const midPos = [];
    const midNeg = [];
    const rim = [];

    for (let i = 0; i < n; i++) {
      const [py, pz] = contourYZ[i];
      midPos.push(pushV(halfThick * 0.76, cy + (py - cy) * 0.62, cz + (pz - cz) * 0.62));
      midNeg.push(pushV(-halfThick * 0.76, cy + (py - cy) * 0.62, cz + (pz - cz) * 0.62));
      rim.push(pushV(0, py, pz));
    }

    let signedArea = 0;
    for (let i = 0; i < n; i++) {
      const [y0, z0] = contourYZ[i];
      const [y1, z1] = contourYZ[(i + 1) % n];
      signedArea += (y0 - cy) * (z1 - cz) - (z0 - cz) * (y1 - cy);
    }
    const flip = signedArea < 0;

    const idx = [];
    const addTri = (a, b, c) => { if (flip) idx.push(a, c, b); else idx.push(a, b, c); };

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      addTri(cPos, midPos[i], midPos[j]);
      addTri(midPos[i], rim[i], rim[j]);
      addTri(midPos[i], rim[j], midPos[j]);
      addTri(cNeg, midNeg[j], midNeg[i]);
      addTri(midNeg[i], rim[j], rim[i]);
      addTri(midNeg[i], midNeg[j], rim[j]);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

export function dorsalFinGeo(style = 'swept') {
  return cached(`dorsal_u:${style}`, () => {
    let pts, ctr, thick;
    if (style === 'tall') {
      pts = [
        [0, 0.34], [0.58, 0.16], [1.18, -0.16],
        [1.26, -0.54], [0.72, -0.48], [0.40, -0.72],
        [0.0, -0.52], [-0.06, -0.08],
      ];
      ctr = [0.44, -0.16];
      thick = 0.14;
    } else if (style === 'scallop') {
      pts = [
        [0, 0.44], [0.48, 0.32], [0.64, 0.06],
        [0.46, -0.06], [0.68, -0.28], [0.48, -0.54],
        [0.22, -0.66], [-0.05, -0.48], [-0.06, 0],
      ];
      ctr = [0.28, -0.08];
      thick = 0.15;
    } else if (style === 'shark') {
      pts = [
        [0, 0.45], [0.72, 0.12], [1.22, -0.42],
        [0.62, -0.36], [0.24, -0.70], [-0.06, -0.44],
        [-0.06, 0.06],
      ];
      ctr = [0.40, -0.14];
      thick = 0.17;
    } else if (style === 'small') {
      pts = [
        [0, 0.36], [0.44, 0.18], [0.66, -0.24],
        [0.38, -0.48], [-0.04, -0.36], [-0.05, 0.06],
      ];
      ctr = [0.26, -0.08];
      thick = 0.16;
    } else {
      pts = [
        [0, 0.44], [0.56, 0.26], [0.94, -0.12],
        [0.82, -0.58], [0.44, -0.50], [0.20, -0.70],
        [-0.05, -0.46], [-0.05, 0.04],
      ];
      ctr = [0.36, -0.14];
      thick = 0.15;
    }
    return puffyFinGeo(`du_${style}`, pts, ctr, thick);
  });
}

export function caudalFinGeo(style = 'fork') {
  return cached(`tail_u:${style}`, () => {
    let pts, ctr, thick;
    if (style === 'fan') {
      pts = [
        [0.12, 0.05], [0.58, -0.48], [0.68, -0.94],
        [0.32, -1.05], [0, -0.98], [-0.32, -1.05],
        [-0.68, -0.94], [-0.58, -0.48], [-0.12, 0.05],
      ];
      ctr = [0, -0.52];
      thick = 0.12;
    } else {
      pts = [
        [0.12, 0.05], [0.52, -0.42], [0.72, -1.02],
        [0.32, -0.80], [0, -0.54], [-0.32, -0.80],
        [-0.72, -1.02], [-0.52, -0.42], [-0.12, 0.05],
      ];
      ctr = [0, -0.38];
      thick = 0.13;
    }
    return puffyFinGeo(`tu_${style}`, pts, ctr, thick);
  });
}

export function cheekFinGeo() {
  return cached('cheek_u', () => {
    const pts = [
      [0.36, 0.12], [0.58, -0.52], [0.14, -0.90],
      [-0.40, -0.72], [-0.34, -0.02],
    ];
    return puffyFinGeo('cku', pts, [0.05, -0.36], 0.18);
  });
}

export function finHandGeo() {
  return cached('hand_u', () => {
    const pts = [
      [0.14, 0.24],
      [-0.22, 0.62],
      [-0.48, 0.44],
      [-0.94, 0.30],
      [-1.08, 0.0],
      [-0.90, -0.34],
      [-0.36, -0.42],
      [0.14, -0.24],
    ];
    return puffyFinGeo('hdu', pts, [-0.46, 0.02], 0.28);
  });
}

/**
 * Unit-size single-piece smooth cartoon shoe (len=1, width=1, height=1, bottom at y=0).
 * Cached ONCE globally and scaled per archetype in mergeColored!
 */
export function cartoonShoeBuckets() {
  const profile = [
    [0.001, 0.0],
    [0.74, 0.05],
    [0.97, 0.16],
    [1.00, 0.34],
    [0.94, 0.58],
    [0.72, 0.86],
    [0.50, 1.00],
    [0.001, 1.04],
  ];
  return sculptedLatheBuckets('shoe_u', profile, 8, (p, v) => {
    const zf = p[2] > 0 ? 0.66 : 0.34;
    const xf = p[2] > 0 ? 0.55 : 0.45;
    p[0] *= xf;
    p[2] = p[2] * zf + 0.14;
    if (p[2] > 0.22 && v > 0.52) {
      p[1] -= (p[2] - 0.22) * 0.18;
    }
  }, (vMid) => (vMid < 0.42 ? 'sole' : 'upper'));
}

/**
 * Unit-width plump cartoon lip arc (halfW=1, thick=0.20, bowZ=0.30), cached per mood!
 */
export function lipArcGeo(mood = 'smile') {
  return cached(`lip_u:${mood}`, () => {
    const bendY = mood === 'smile' ? 0.19 : mood === 'frown' ? -0.26 : mood === 'openUp' ? -0.16 : 0.14;
    const segs = 6;
    const radSegs = 5;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = (i / segs) * 2 - 1;
      pts.push(new THREE.Vector3(t, (t * t - 0.5) * bendY, (1 - t * t) * 0.30));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, segs, 0.20, radSegs, false);
    const pos = tube.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const t = Math.min(1, Math.abs(x));
      const taper = 1 - 0.40 * t * t;
      const c = curve.getPoint(Math.max(0, Math.min(1, (x + 1) * 0.5)));
      pos.setY(i, c.y + (pos.getY(i) - c.y) * taper);
      pos.setZ(i, c.z + (pos.getZ(i) - c.z) * taper);
    }
    tube.computeVertexNormals();
    return tube;
  });
}

/**
 * Generates slot-tagged parts[] for hats, hair bun+bow, glasses, shades, and police cap.
 */
export function buildHeadAccessorySlotParts(accessory, headSpec) {
  const parts = [];
  const { headR, headH, headDepth, eyeY, eyeZ, eyeSep } = headSpec;
  const topY = headH * 0.92;
  const sph = unitSphere(8, 5);
  const sphSm = unitSphere(6, 4);
  const cyl8 = unitCyl(1, 1, 8);
  const box = unitBox();

  if (accessory === 'cap') {
    const domeR = headR * 0.88;
    parts.push({
      geo: sph, slot: 'hatMain',
      pos: [0, topY - domeR * 0.24, headDepth * 0.04],
      rot: [-0.14, 0, 0],
      scale: [domeR, domeR * 0.62, domeR * 1.02],
    });
    parts.push({
      geo: sphSm, slot: 'hatTrim',
      pos: [0, topY - domeR * 0.28, headDepth * 0.56 + domeR * 0.34],
      rot: [0.08, 0, 0],
      scale: [domeR * 0.84, domeR * 0.14, domeR * 0.68],
    });
    parts.push({
      geo: sphSm, slot: 'hatTrim',
      pos: [0, topY + domeR * 0.37, headDepth * 0.02],
      scale: [domeR * 0.14, domeR * 0.09, domeR * 0.14],
    });
  } else if (accessory === 'sailor') {
    const r = headR * 0.72;
    const y0 = topY - r * 0.10;
    parts.push({
      geo: sph, fixedColor: 0xf7fbff,
      pos: [0, y0 + r * 0.24, headDepth * 0.04],
      rot: [-0.12, 0, 0],
      scale: [r * 0.92, r * 0.58, r * 0.95],
    });
    parts.push({
      geo: unitTorus(1, 0.30, 5, 10), fixedColor: 0xeaf3ff,
      pos: [0, y0 + r * 0.06, headDepth * 0.05],
      rot: [Math.PI / 2 - 0.12, 0, 0],
      scale: [r * 0.88, r * 0.90, r * 0.66],
    });
    parts.push({
      geo: unitCyl(1.02, 1.02, 8, true), fixedColor: 0x1d4087,
      pos: [0, y0 + r * 0.04, headDepth * 0.05],
      rot: [-0.12, 0, 0],
      scale: [r * 0.98, r * 0.16, r * 1.00],
    });
  } else if (accessory === 'bun_bow') {
    const bunR = headR * 0.44;
    const by = topY + bunR * 0.52;
    const bz = -headDepth * 0.10;
    parts.push({
      geo: sph, slot: 'hair',
      pos: [0, topY - headR * 0.25, -headDepth * 0.02],
      scale: [headR * 0.88, headR * 0.48, headDepth * 0.88],
    });
    parts.push({
      geo: sph, slot: 'hair',
      pos: [0, by, bz],
      scale: [bunR, bunR * 0.95, bunR],
    });
    const bowY = by - bunR * 0.22;
    const bowZ = bz + bunR * 0.86;
    parts.push({
      geo: sphSm, slot: 'hatMain',
      pos: [bunR * 0.62, bowY + 0.02, bowZ],
      rot: [0, 0.22, 0.32],
      scale: [bunR * 0.64, bunR * 0.38, bunR * 0.22],
    });
    parts.push({
      geo: sphSm, slot: 'hatMain',
      pos: [-bunR * 0.62, bowY + 0.02, bowZ],
      rot: [0, -0.22, -0.32],
      scale: [bunR * 0.64, bunR * 0.38, bunR * 0.22],
    });
    parts.push({
      geo: sphSm, slot: 'hatTrim',
      pos: [0, bowY, bowZ + bunR * 0.08],
      scale: [bunR * 0.26, bunR * 0.24, bunR * 0.20],
    });
  } else if (accessory === 'police_cap') {
    const r = headR * 0.90;
    const y0 = topY - r * 0.18;
    parts.push({
      geo: cyl8, fixedColor: 0x162b52,
      pos: [0, y0, headDepth * 0.02],
      rot: [-0.08, 0, 0],
      scale: [r * 0.88, r * 0.34, r * 0.92],
    });
    parts.push({
      geo: unitCyl(1.16, 0.88, 10), fixedColor: 0x20478a,
      pos: [0, y0 + r * 0.26, headDepth * 0.01],
      rot: [-0.10, 0, 0],
      scale: [r * 0.92, r * 0.38, r * 0.96],
    });
    parts.push({
      geo: sphSm, fixedColor: 0x255099,
      pos: [0, y0 + r * 0.42, 0],
      rot: [-0.10, 0, 0],
      scale: [r * 1.04, r * 0.16, r * 1.08],
    });
    parts.push({
      geo: unitCyl(1.02, 1.02, 8, true), fixedColor: 0xffcf33,
      pos: [0, y0 - r * 0.06, headDepth * 0.04],
      rot: [-0.08, 0, 0],
      scale: [r * 0.89, r * 0.11, r * 0.93],
    });
    parts.push({
      geo: sphSm, fixedColor: 0x101828,
      pos: [0, y0 - r * 0.15, headDepth * 0.56 + r * 0.30],
      rot: [0.16, 0, 0],
      scale: [r * 0.82, r * 0.11, r * 0.56],
    });
    parts.push({
      geo: box, fixedColor: 0xffd53d,
      pos: [0, y0 + r * 0.22, headDepth * 0.04 + r * 0.92],
      rot: [-0.12, 0, Math.PI / 4],
      scale: [r * 0.34, r * 0.34, r * 0.12],
    });
  } else if (accessory === 'glasses') {
    const gr = headSpec.eyeR * 1.18;
    const gz = eyeZ + headSpec.eyeR * 0.72;
    for (const s of [-1, 1]) {
      parts.push({
        geo: unitTorus(1, 0.15, 5, 10), slot: 'glassesFrame',
        pos: [s * eyeSep, eyeY, gz],
        scale: [gr, gr * 1.05, gr * 0.65],
      });
      parts.push({
        geo: box, slot: 'glassesFrame',
        pos: [s * (eyeSep + gr * 0.95), eyeY + gr * 0.12, gz - headDepth * 0.44],
        rot: [0, s * 0.12, 0],
        scale: [gr * 0.16, gr * 0.15, headDepth * 0.92],
      });
    }
    parts.push({
      geo: box, slot: 'glassesFrame',
      pos: [0, eyeY + gr * 0.18, gz + gr * 0.04],
      scale: [eyeSep * 0.85, gr * 0.16, gr * 0.16],
    });
  } else if (accessory === 'shades') {
    const gr = headSpec.eyeR * 1.26;
    const gz = eyeZ + headSpec.eyeR * 0.76;
    for (const s of [-1, 1]) {
      parts.push({
        geo: box, fixedColor: 0x161622,
        pos: [s * eyeSep, eyeY + 0.005, gz],
        rot: [0, s * -0.14, s * -0.05],
        scale: [gr * 1.9, gr * 1.25, gr * 0.22],
      });
      parts.push({
        geo: box, fixedColor: 0x5d7aa0,
        pos: [s * eyeSep + gr * 0.25, eyeY + gr * 0.22, gz + gr * 0.12],
        rot: [0, s * -0.14, 0.45],
        scale: [gr * 0.34, gr * 0.72, gr * 0.06],
      });
      parts.push({
        geo: box, fixedColor: 0x161622,
        pos: [s * (eyeSep + gr * 0.96), eyeY + gr * 0.18, gz - headDepth * 0.46],
        scale: [gr * 0.16, gr * 0.22, headDepth * 0.94],
      });
    }
    parts.push({
      geo: box, fixedColor: 0x161622,
      pos: [0, eyeY + gr * 0.24, gz + gr * 0.02],
      scale: [eyeSep * 1.2, gr * 0.26, gr * 0.2],
    });
  }

  return parts;
}

/**
 * Builds slot-tagged parts[] for the fish's face (~360–440 tris), cached per (bodyType, expr)!
 */
export function buildFaceSlotParts(headSpec, expr = 'normal') {
  const parts = [];
  const { eyeY, eyeZ, eyeSep, eyeR, eyeHScale, mouthY, mouthZ, mouthW, lipThick, toughBrow, elderlyLids } = headSpec;
  const sph = unitSphere(8, 5);
  const sphSm = unitSphere(6, 4);
  const sphXs = unitSphere(5, 3);
  const box = unitBox();

  const scleraCol = 0xfafcff;
  const pupilCol = 0x12131d;
  const rimCol = 0x1c1c2e;
  const mouthDark = 0x4a1220;
  const tongueCol = 0xff6b94;

  const isScared = expr === 'scared';
  const isAngry = expr === 'angry';
  const isHurt = expr === 'hurt';
  const isDead = expr === 'dead';
  const isBlink = expr === 'blink';

  const eScale = isScared ? 1.24 : isHurt ? 0.92 : 1.0;
  const erX = eyeR * eScale;
  const erY = eyeR * eyeHScale * eScale;
  const erZ = eyeR * 0.80 * eScale;

  for (const s of [-1, 1]) {
    const ex = s * eyeSep;

    if (isBlink) {
      parts.push({
        geo: sph, slot: 'lid',
        pos: [ex, eyeY, eyeZ],
        scale: [erX * 1.02, erY * 0.94, erZ * 0.96],
      });
      parts.push({
        geo: box, fixedColor: pupilCol,
        pos: [ex, eyeY - erY * 0.12, eyeZ + erZ * 0.88],
        rot: [0, s * -0.14, s * 0.06],
        scale: [erX * 1.65, erY * 0.18, erZ * 0.20],
      });
      continue;
    }

    if (isHurt) {
      parts.push({
        geo: sph, slot: 'lid',
        pos: [ex, eyeY, eyeZ],
        scale: [erX * 1.02, erY * 0.92, erZ * 0.92],
      });
      const zf = eyeZ + erZ * 0.92;
      parts.push({
        geo: box, fixedColor: pupilCol,
        pos: [ex, eyeY + erY * 0.16, zf],
        rot: [0, 0, s * 0.36],
        scale: [erX * 1.35, erY * 0.22, erZ * 0.20],
      });
      parts.push({
        geo: box, fixedColor: pupilCol,
        pos: [ex, eyeY - erY * 0.16, zf],
        rot: [0, 0, -s * 0.36],
        scale: [erX * 1.35, erY * 0.22, erZ * 0.20],
      });
      continue;
    }

    parts.push({
      geo: sphSm, fixedColor: rimCol,
      pos: [ex, eyeY, eyeZ - erZ * 0.10],
      scale: [erX * 1.10, erY * 1.10, erZ * 0.95],
    });
    parts.push({
      geo: sph, fixedColor: scleraCol,
      pos: [ex, eyeY, eyeZ],
      scale: [erX, erY, erZ],
    });

    if (isDead) {
      const zf = eyeZ + erZ * 0.95;
      parts.push({
        geo: box, fixedColor: pupilCol,
        pos: [ex, eyeY, zf],
        rot: [0, s * -0.10, 0.78],
        scale: [erX * 1.42, erY * 0.28, erZ * 0.22],
      });
      parts.push({
        geo: box, fixedColor: pupilCol,
        pos: [ex, eyeY, zf],
        rot: [0, s * -0.10, -0.78],
        scale: [erX * 1.42, erY * 0.28, erZ * 0.22],
      });
    } else {
      const pMul = isScared ? 0.22 : 0.44;
      const px = ex - s * erX * 0.08;
      const py = eyeY + (isScared ? 0 : -erY * 0.04);
      const pz = eyeZ + erZ * 0.84;
      parts.push({
        geo: sphXs, fixedColor: pupilCol,
        pos: [px, py, pz],
        scale: [erX * pMul, erY * pMul * 0.92, erZ * 0.26],
      });
      if (!isAngry) {
        parts.push({
          geo: box, fixedColor: 0xffffff,
          pos: [px + erX * pMul * 0.34, py + erY * pMul * 0.32, pz + erZ * 0.22],
          rot: [0, 0, Math.PI / 4],
          scale: [erX * pMul * 0.40, erY * pMul * 0.36, erZ * 0.14],
        });
      }

      if (isAngry || (toughBrow && expr === 'normal')) {
        const ang = isAngry ? 0.42 : 0.26;
        parts.push({
          geo: box, slot: 'fin',
          pos: [ex - s * erX * 0.06, eyeY + erY * 0.66, eyeZ + erZ * 0.64],
          rot: [0.08, s * -0.14, s * ang],
          scale: [erX * 1.88, erY * 0.44, erZ * 0.64],
        });
      } else if (isScared) {
        parts.push({
          geo: box, slot: 'fin',
          pos: [ex, eyeY + erY * 1.12, eyeZ + erZ * 0.42],
          rot: [0, 0, -s * 0.30],
          scale: [erX * 1.35, erY * 0.20, erZ * 0.30],
        });
      } else if (elderlyLids) {
        parts.push({
          geo: sphSm, slot: 'lid',
          pos: [ex, eyeY + erY * 0.56, eyeZ + erZ * 0.20],
          scale: [erX * 1.07, erY * 0.54, erZ * 0.94],
        });
      } else {
        parts.push({
          geo: sphSm, slot: 'lid',
          pos: [ex, eyeY + erY * 0.72, eyeZ + erZ * 0.16],
          scale: [erX * 1.05, erY * 0.34, erZ * 0.88],
        });
      }
    }
  }

  const mw = mouthW;
  const lt = lipThick;
  const bow = mw * 0.30;
  const lipSc = (wMul, tMul) => [mw * wMul, (lt * tMul) / 0.20, mw * wMul];

  if (isScared) {
    const oh = mw * 0.88;
    const ow = mw * 0.70;
    parts.push({
      geo: sphSm, fixedColor: mouthDark,
      pos: [0, mouthY - oh * 0.12, mouthZ - lt * 0.30],
      scale: [ow * 0.88, oh * 0.88, lt * 1.2],
    });
    parts.push({
      geo: unitTorus(1, 0.34, 5, 10), slot: 'lips',
      pos: [0, mouthY - oh * 0.12, mouthZ + lt * 0.28],
      scale: [ow, oh, lt * 1.35],
    });
    parts.push({
      geo: sphXs, fixedColor: tongueCol,
      pos: [0, mouthY - oh * 0.54, mouthZ + lt * 0.14],
      scale: [ow * 0.46, oh * 0.28, lt * 0.85],
    });
  } else if (isDead) {
    const ow = mw * 0.78;
    const oh = mw * 0.42;
    parts.push({
      geo: sphSm, fixedColor: mouthDark,
      pos: [0, mouthY - oh * 0.1, mouthZ - lt * 0.25],
      scale: [ow * 0.92, oh * 0.85, lt * 1.2],
    });
    parts.push({
      geo: lipArcGeo('openUp'), slot: 'lips',
      pos: [0, mouthY + oh * 0.54, mouthZ], scale: lipSc(0.86, 0.95),
    });
    parts.push({
      geo: lipArcGeo('openDown'), slot: 'lips',
      pos: [0, mouthY - oh * 0.54, mouthZ], scale: lipSc(0.82, 0.95),
    });
    parts.push({
      geo: sphSm, fixedColor: tongueCol,
      pos: [mw * 0.24, mouthY - oh * 0.96, mouthZ + lt * 1.55],
      rot: [0.58, 0.18, -0.35],
      scale: [mw * 0.36, mw * 0.68, lt * 0.76],
    });
    parts.push({
      geo: box, fixedColor: 0xcc3f6a,
      pos: [mw * 0.24, mouthY - oh * 0.85, mouthZ + lt * 1.94],
      rot: [0.58, 0.18, -0.35],
      scale: [mw * 0.06, mw * 0.44, lt * 0.26],
    });
  } else if (isAngry) {
    parts.push({ geo: lipArcGeo('frown'), slot: 'lips', pos: [0, mouthY + lt * 0.75, mouthZ], scale: lipSc(0.96, 1.05) });
    parts.push({ geo: lipArcGeo('frown'), slot: 'lips', pos: [0, mouthY - lt * 0.85, mouthZ], scale: lipSc(0.90, 1.05) });
    parts.push({
      geo: box, fixedColor: 0xf7f7f0,
      pos: [0, mouthY - lt * 0.05, mouthZ + bow * 0.52],
      scale: [mw * 1.22, lt * 0.82, lt * 0.80],
    });
  } else if (isHurt) {
    parts.push({ geo: lipArcGeo('frown'), slot: 'lips', pos: [0, mouthY + lt * 0.54, mouthZ], scale: lipSc(0.88, 0.95) });
    parts.push({ geo: lipArcGeo('openDown'), slot: 'lips', pos: [0, mouthY - lt * 0.64, mouthZ], scale: lipSc(0.84, 0.95) });
    parts.push({
      geo: sphXs, fixedColor: mouthDark,
      pos: [0, mouthY - lt * 0.05, mouthZ + bow * 0.35],
      scale: [mw * 0.56, lt * 0.60, lt * 0.68],
    });
  } else {
    const mood = toughBrow ? 'openUp' : 'smile';
    parts.push({ geo: lipArcGeo(mood), slot: 'lips', pos: [0, mouthY + lt * 0.66, mouthZ + lt * 0.10], scale: lipSc(1.0, 1.06) });
    parts.push({ geo: lipArcGeo(mood), slot: 'lips', pos: [0, mouthY - lt * 0.72, mouthZ + lt * 0.02], scale: lipSc(0.90, 1.12) });
    parts.push({
      geo: box, fixedColor: rimCol,
      pos: [0, mouthY - lt * 0.03, mouthZ + bow * 0.54],
      scale: [mw * 1.38, lt * 0.34, lt * 0.95],
    });
  }

  return parts;
}
