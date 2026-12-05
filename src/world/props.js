// Instanced environment props (coral trees, kelp, sea grass, rocks, shells) and street furniture.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, applySway } from '../render/toon.js';
import { RNG } from '../core/rng.js';

const OUT = 0x2a1830;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

function instanced(geo, mat, transforms, { outline = 0, shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  transforms.forEach((t, i) => {
    _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0));
    _m.compose(_p.set(t.x, t.y || 0, t.z), _q, _s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));
    mesh.setMatrixAt(i, _m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  if (outline) addOutline(mesh, outline, OUT);
  return mesh;
}

/** Cartoon coral tree: branching tubes with puffy round caps. */
function coralTreeGeometry(seed, trunkColor, capColor) {
  const rng = new RNG(seed);
  const parts = [];
  const branch = (from, dir, len, rad, depth) => {
    const to = from.clone().addScaledVector(dir, len);
    const mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(rng.float(-0.2, 0.2), 0, rng.float(-0.2, 0.2)));
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    parts.push({ geo: new THREE.TubeGeometry(curve, 6, rad, 8, false), color: trunkColor });
    if (depth <= 0) {
      parts.push({ geo: new THREE.SphereGeometry(rad * 2.4 + rng.float(0.1, 0.3), 12, 9), color: capColor, pos: [to.x, to.y, to.z], scale: [1, 0.8, 1] });
      return;
    }
    const n = depth === 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = rng.float(0, Math.PI * 2) + (i * Math.PI * 2) / n;
      const nd = new THREE.Vector3(Math.cos(a) * 0.65, 0.85, Math.sin(a) * 0.65).normalize();
      branch(to, nd, len * rng.float(0.6, 0.8), rad * 0.72, depth - 1);
    }
  };
  branch(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 1, 0), 1.8, 0.28, 2);
  return mergeColored(parts);
}

function kelpGeometry(height = 6, width = 0.55) {
  const g = new THREE.PlaneGeometry(width, height, 1, 14);
  g.translate(0, height / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / height;
    p.setX(i, p.getX(i) * (0.6 + 0.6 * Math.sin(t * Math.PI)) + Math.sin(t * 9) * 0.12);
    p.setZ(i, Math.sin(t * 5) * 0.15);
  }
  g.computeVertexNormals();
  // two crossed blades
  const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  return mergeColored([{ geo: g, color: 0x3f9e4a }, { geo: g2, color: 0x4cb257 }]);
}

function grassGeometry() {
  const parts = [];
  const rng = new RNG(4);
  for (let i = 0; i < 7; i++) {
    const h = rng.float(0.5, 1.1);
    const blade = new THREE.ConeGeometry(0.06, h, 4, 3);
    blade.translate(0, h / 2, 0);
    parts.push({ geo: blade, color: rng.pick([0x58b85a, 0x6cc96a, 0x48a650]), pos: [rng.float(-0.3, 0.3), 0, rng.float(-0.3, 0.3)], rot: [rng.float(-0.3, 0.3), 0, rng.float(-0.3, 0.3)] });
  }
  return mergeColored(parts);
}

function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const rng = new RNG(seed);
  const k1 = rng.float(1, 3), k2 = rng.float(2, 5);
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = 1 + 0.18 * Math.sin(v.x * k1 + v.y * 2) * Math.cos(v.z * k2) + 0.1 * Math.sin(v.y * 5);
    v.multiplyScalar(n); v.y = v.y * 0.7;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function tubeCoralGeometry(color) {
  const parts = [];
  const rng = new RNG(color & 0xff);
  for (let i = 0; i < 5; i++) {
    const h = rng.float(0.6, 1.6), r = rng.float(0.12, 0.22);
    parts.push({ geo: new THREE.CylinderGeometry(r, r * 0.8, h, 10, 1, true), color, pos: [rng.float(-0.4, 0.4), h / 2, rng.float(-0.4, 0.4)] });
    parts.push({ geo: new THREE.TorusGeometry(r, 0.04, 6, 12), color: 0xffffff, pos: [0, 0, 0] }); // placeholder replaced below
    parts.pop();
  }
  return mergeColored(parts);
}

export function buildProps(scene, colliders, heightAt, rng, { avoid }) {
  const groups = new THREE.Group(); groups.name = 'Props';
  const ok = (x, z, margin) => !avoid(x, z, margin);

  // ---- coral trees ----
  const coralVariants = [[0xc05aa0, 0xf27ac0], [0x8a5ac8, 0xb28af0], [0x3aa6a0, 0x6fdcc8], [0xd8703a, 0xffa860]];
  const coralMat = toonMat(0xffffff, { vertexColors: true });
  coralVariants.forEach(([trunk, cap], vi) => {
    const geo = coralTreeGeometry(100 + vi, trunk, cap);
    const ts = [];
    let tries = 0;
    while (ts.length < 9 && tries++ < 400) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(12, 66);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 3)) continue;
      const s = rng.float(1.1, 1.9);
      ts.push({ x, z, y: heightAt(x, z), ry: rng.float(0, 6.28), s });
      colliders.addCircle(x, z, 0.45 * s, { yMax: 3 * s, tag: 'coral', camera: false });
    }
    groups.add(instanced(geo, coralMat, ts, { outline: 0.035 }));
  });

  // ---- tube corals & brain corals ----
  const tubeMat = toonMat(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
  for (const c of [0xff7a59, 0xf05aa0, 0xffd34d]) {
    const ts = [];
    for (let i = 0; i < 14; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(10, 68);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 1.5)) continue;
      ts.push({ x, z, y: heightAt(x, z), ry: rng.float(0, 6.28), s: rng.float(0.8, 1.4) });
    }
    groups.add(instanced(tubeCoralGeometry(c), tubeMat, ts));
  }
  const brainGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const bp = brainGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(bp, i);
    const k = 1 + 0.06 * Math.sin(v.x * 14) * Math.sin(v.z * 14 + v.y * 6);
    bp.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  brainGeo.computeVertexNormals();
  const brains = [];
  for (let i = 0; i < 16; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(10, 66);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 1.5)) continue;
    const s = rng.float(0.5, 1.0);
    brains.push({ x, z, y: heightAt(x, z) - 0.05, s });
    if (s > 0.7) colliders.addCircle(x, z, s * 0.9, { yMax: s * 0.9, tag: 'brain', camera: false });
  }
  groups.add(instanced(brainGeo, toonMat(0xe98aa8), brains, { outline: 0.03 }));

  // ---- rocks ----
  const rockMat = toonMat(0xffffff, { vertexColors: false });
  for (const [seed, col] of [[1, 0x8d8aa8], [2, 0x9a8f86], [3, 0x7f7a9a]]) {
    const ts = [];
    for (let i = 0; i < 16; i++) {
      const a = rng.float(0, Math.PI * 2), d = i < 6 ? rng.float(64, 72) : rng.float(10, 64);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2)) continue;
      const s = d > 62 ? rng.float(1.8, 3.4) : rng.float(0.5, 1.5);
      ts.push({ x, z, y: heightAt(x, z) + s * 0.1, ry: rng.float(0, 6), s });
      if (s > 0.8) colliders.addCircle(x, z, s * 0.9, { yMax: s * 0.75, tag: 'rock', camera: s > 2 });
    }
    const m = toonMat(col);
    groups.add(instanced(rockGeometry(seed), m, ts, { outline: 0.04 }));
  }
  void rockMat;

  // ---- kelp (swaying) ----
  const kelpMat = applySway(toonMat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, unique: true }), 0.11, 1.1);
  const kelp = [];
  for (let i = 0; i < 90; i++) {
    const a = rng.float(0, Math.PI * 2);
    const d = i < 55 ? rng.float(58, 74) : rng.float(14, 58);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 1)) continue;
    kelp.push({ x, z, y: heightAt(x, z) - 0.1, ry: rng.float(0, 6.28), s: d > 56 ? rng.float(1.2, 2.0) : rng.float(0.7, 1.2) });
  }
  groups.add(instanced(kelpGeometry(), kelpMat, kelp, { shadow: false }));

  // ---- sea grass tufts (swaying) ----
  const grassMat = applySway(toonMat(0xffffff, { vertexColors: true, unique: true }), 0.25, 1.8);
  const grass = [];
  for (let i = 0; i < 260; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(7, 70);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 0.6)) continue;
    grass.push({ x, z, y: heightAt(x, z) - 0.02, ry: rng.float(0, 6.28), s: rng.float(0.8, 1.6) });
  }
  groups.add(instanced(grassGeometry(), grassMat, grass, { shadow: false }));

  // ---- shells & starfish (tiny, no collision) ----
  const shellGeo = mergeColored([{ geo: new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xf6c9c0, scale: [1, 0.5, 1.2] }]);
  const starShape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2; const r = i % 2 ? 0.09 : 0.22; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  starGeo.rotateX(-Math.PI / 2);
  const shells = [], stars = [];
  for (let i = 0; i < 70; i++) {
    const x = rng.float(-65, 65), z = rng.float(-65, 65);
    if (Math.hypot(x, z) > 68 || !ok(x, z, 0.3)) continue;
    (i % 3 === 0 ? stars : shells).push({ x, z, y: heightAt(x, z) + 0.02, ry: rng.float(0, 6.28), s: rng.float(0.8, 1.4) });
  }
  groups.add(instanced(shellGeo, toonMat(0xffffff, { vertexColors: true }), shells, { shadow: false }));
  groups.add(instanced(starGeo, toonMat(0xff9a5a), stars, { shadow: false }));

  scene.add(groups);
  return groups;
}

/** Street furniture: benches, mailboxes, signs, fences, bus stop. */
export function buildStreetFurniture(scene, colliders, { signTex, busTex }) {
  const group = new THREE.Group(); group.name = 'Furniture';
  const parts = [];
  const addBench = (x, z, ry) => {
    const lp = [
      { geo: new THREE.BoxGeometry(2.4, 0.12, 0.6), color: 0xb5793e, pos: [0, 0.55, 0] },
      { geo: new THREE.BoxGeometry(2.4, 0.5, 0.1), color: 0xb5793e, pos: [0, 0.9, -0.28] },
      { geo: new THREE.BoxGeometry(0.1, 0.55, 0.55), color: 0x555a66, pos: [-1.05, 0.27, 0] },
      { geo: new THREE.BoxGeometry(0.1, 0.55, 0.55), color: 0x555a66, pos: [1.05, 0.27, 0] },
    ];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    for (const p of lp) { const g = p.geo.clone(); g.translate(...p.pos); g.applyMatrix4(m); parts.push({ geo: g, color: p.color }); }
    colliders.addBox(x, z, 1.25, 0.35, ry, { yMax: 0.62, tag: 'bench', camera: false });
  };
  const addMailbox = (x, z, color) => {
    parts.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), color: 0x6b4a2a, pos: [x, 0.55, z] });
    parts.push({ geo: new THREE.CapsuleGeometry(0.22, 0.45, 4, 10), color, pos: [x, 1.2, z], rot: [Math.PI / 2, 0, 0] });
    parts.push({ geo: new THREE.BoxGeometry(0.04, 0.25, 0.12), color: 0xe03a3a, pos: [x + 0.24, 1.35, z] });
    colliders.addCircle(x, z, 0.25, { yMax: 1.4, tag: 'mailbox', camera: false });
  };
  for (const [x, z] of [[-26, 10.5], [-14, 10.5], [22, 10.5], [36, 26], [-30, 26]]) addBench(x, z, Math.PI);
  addMailbox(-14.5, -6.2, 0x7aa0c8); addMailbox(4.2, -6.2, 0x5e8fb8); addMailbox(25.8, -6.2, 0x6c8ea6);
  // fence along the back of the lots
  for (let x = -34; x <= 34; x += 2.2) {
    parts.push({ geo: new THREE.BoxGeometry(0.22, 1.3, 0.12), color: 0xd9c7a0, pos: [x, 0.65, -30] });
    parts.push({ geo: new THREE.ConeGeometry(0.16, 0.25, 4), color: 0xd9c7a0, pos: [x, 1.42, -30], rot: [0, Math.PI / 4, 0] });
  }
  parts.push({ geo: new THREE.BoxGeometry(69, 0.14, 0.08), color: 0xc4b089, pos: [0, 0.95, -30] });
  parts.push({ geo: new THREE.BoxGeometry(69, 0.14, 0.08), color: 0xc4b089, pos: [0, 0.45, -30] });
  colliders.addBox(0, -30, 34.6, 0.2, 0, { yMax: 1.35, tag: 'fence', camera: false });
  // sign posts
  parts.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), color: 0x777f88, pos: [-9, 1.6, 6.2] });
  parts.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), color: 0x777f88, pos: [12, 1.5, 6.2] });
  colliders.addCircle(-9, 6.2, 0.15, { yMax: 3.2, tag: 'sign', camera: false });
  colliders.addCircle(12, 6.2, 0.15, { yMax: 3.2, tag: 'sign', camera: false });
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); addOutline(mesh, 0.025, OUT);
  if (signTex) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.7), toonMat(0xffffff, { map: signTex, side: THREE.DoubleSide }));
    s.position.set(-9, 3.25, 6.2); group.add(s);
  }
  if (busTex) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), toonMat(0xffffff, { map: busTex, side: THREE.DoubleSide }));
    b.position.set(12, 3.2, 6.25); group.add(b);
  }
  scene.add(group);
  return group;
}
