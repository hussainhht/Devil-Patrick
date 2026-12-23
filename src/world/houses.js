// Three original hero houses on Coral Row plus generic underwater-town buildings.
// All geometry is procedural and original (no imported models).
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, twoSidedPanel } from '../render/toon.js';
import { shellTexture, rayTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

const OUT = 0x2a1830;

function latheRadiusFn(points) {
  const pts = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(120);
  return (y) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) return a.x + (b.x - a.x) * ((y - a.y) / ((b.y - a.y) || 1e-6));
    }
    return 0;
  };
}

/** Position + orientation of an object stuck on a lathe surface at angle `a` (0 = +Z) and height y. */
function onSurface(rFn, a, y, out = 0) {
  const r = rFn(y) + out;
  const slope = (rFn(y + 0.1) - rFn(y - 0.1)) / 0.2; // dr/dy
  return { pos: new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r), tilt: Math.atan(slope) };
}

function archShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
  return s;
}

function porthole(frameColor = 0x6c8ea6, glassColor = 0x9fe3ff, r = 0.55) {
  return [
    { geo: new THREE.TorusGeometry(r, r * 0.24, 10, 28), color: frameColor },
    { geo: new THREE.CircleGeometry(r * 0.95, 24), color: glassColor, pos: [0, 0, -0.02] },
    { geo: new THREE.CircleGeometry(r * 0.32, 12), color: 0xffffff, pos: [-r * 0.32, r * 0.32, -0.01], scale: [1, 0.6, 1] },
  ];
}

function addParts(list, parts, pos, rotY, tilt = 0) {
  // transform parts into a parent frame (pos, rotY, tilt about local X)
  const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rotY, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  for (const p of parts) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...(p.pos || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot || [0, 0, 0]))),
      new THREE.Vector3(...(typeof p.scale === 'number' ? [p.scale, p.scale, p.scale] : p.scale || [1, 1, 1])));
    const g = p.geo.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, local));
    list.push({ geo: g, color: p.color });
  }
}

// ---------------------------------------------------------------------------
// Hero house 1: spiral conch-shell house (original design)
// ---------------------------------------------------------------------------
export function buildShellHouse(colliders, x, z, rotY = 0) {
  const group = new THREE.Group(); group.name = 'ShellHouse';
  const prof = [[0.0, -0.2], [3.1, -0.1], [3.85, 0.9], [4.05, 2.4], [3.75, 3.9], [3.05, 5.4], [2.25, 6.8], [1.45, 8.0], [0.75, 9.1], [0.25, 9.9], [0.0, 10.15]];
  const rFn = latheRadiusFn(prof);
  const pts = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(56).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  const bodyGeo = new THREE.LatheGeometry(pts, 56); bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, toonMat(0xffffff, { map: shellTexture() }));
  group.add(body); addOutline(body, 0.07, OUT);

  const parts = [];
  // spiral ridge with knobs following the whorls
  const helix = [];
  const turns = 4.2, y0 = 1.6, y1 = 9.7;
  for (let i = 0; i <= 160; i++) {
    const t = i / 160, y = y0 + (y1 - y0) * t, a = t * turns * Math.PI * 2 + 0.6;
    const r = rFn(y) + 0.06;
    helix.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  parts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 260, 0.2, 8, false), color: 0xe58a74 });
  for (let i = 8; i < 150; i += 13) {
    const p = helix[i], n = new THREE.Vector3(p.x, 0, p.z).normalize();
    const cone = new THREE.ConeGeometry(0.28, 0.9, 8); cone.translate(0, 0.45, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().add(new THREE.Vector3(0, 0.55, 0)).normalize());
    cone.applyQuaternion(q); cone.translate(p.x, p.y, p.z);
    parts.push({ geo: cone, color: 0xfff1df });
  }
  // flared lip around the round door
  const dPos = onSurface(rFn, 0, 1.3, -0.15).pos; dPos.y = 0.02;
  const doorParts = [
    { geo: new THREE.ExtrudeGeometry(archShape(1.8, 2.8), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 18 }), color: 0x3f7fa8 },
    { geo: new THREE.TorusGeometry(1.25, 0.28, 10, 30, Math.PI), color: 0xf7c2b0, pos: [0, 1.6, 0.35], scale: [1, 1.05, 1] },
    { geo: new THREE.SphereGeometry(0.11, 8, 6), color: 0xffd76a, pos: [0.55, 1.15, 0.4] },
  ];
  addParts(doorParts, porthole(0x2f5f86, 0xbff0ff, 0.3).map((p) => ({ ...p, pos: [(p.pos?.[0] || 0), 2.0 + (p.pos?.[1] || 0), 0.38 + (p.pos?.[2] || 0)] })), new THREE.Vector3(), 0);
  addParts(parts, doorParts, dPos, 0);
  for (const [a, y, r] of [[-0.55, 3.6, 0.62], [0.5, 5.3, 0.5], [-0.2, 7.0, 0.38]]) {
    const s = onSurface(rFn, a, y, 0.02);
    addParts(parts, porthole(0x6c8ea6, 0x9fe3ff, r), s.pos, a, s.tilt);
  }
  // shell-tile path to the road (+Z)
  for (let i = 0; i < 7; i++) parts.push({ geo: new THREE.CylinderGeometry(0.75, 0.8, 0.12, 10), color: i % 2 ? 0xf2c9c2 : 0xf9dcd2, pos: [Math.sin(i * 0.9) * 0.6, 0.04, 5.0 + i * 1.6] });
  const details = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(details); addOutline(details, 0.04, OUT);

  place(group, x, z, rotY);
  colliders.addCircle(x, z, 3.95, { yMax: 12, tag: 'shellhouse' });
  return group;
}

// ---------------------------------------------------------------------------
// Hero house 2: striped buoy lighthouse with a rotating lamp (original design)
// ---------------------------------------------------------------------------
export function buildBuoyHouse(colliders, x, z, rotY = 0) {
  const group = new THREE.Group(); group.name = 'BuoyHouse';
  const parts = [];
  const RED = 0xe2483c, WHITE = 0xf6f1e6, DARK = 0x3d5266;
  parts.push({ geo: new THREE.CylinderGeometry(3.15, 3.5, 1.1, 36), color: DARK, pos: [0, 0.55, 0] });
  parts.push({ geo: new THREE.TorusGeometry(3.2, 0.32, 10, 40), color: 0xf2b630, pos: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0] });
  const H = 7.2, r0 = 2.95, r1 = 2.15, bands = 5;
  for (let i = 0; i < bands; i++) {
    const ya = 1.1 + (H / bands) * i, yb = ya + H / bands;
    const ra = r0 + (r1 - r0) * (i / bands), rb = r0 + (r1 - r0) * ((i + 1) / bands);
    parts.push({ geo: new THREE.CylinderGeometry(rb, ra, H / bands, 36, 1, true), color: i % 2 ? WHITE : RED, pos: [0, (ya + yb) / 2, 0] });
  }
  const top = 1.1 + H;
  parts.push({ geo: new THREE.CylinderGeometry(2.75, 2.75, 0.3, 36), color: DARK, pos: [0, top + 0.15, 0] });
  parts.push({ geo: new THREE.TorusGeometry(2.65, 0.06, 6, 40), color: WHITE, pos: [0, top + 1.05, 0], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), color: WHITE, pos: [Math.sin(a) * 2.65, top + 0.75, Math.cos(a) * 2.65] }); }
  parts.push({ geo: new THREE.CylinderGeometry(1.45, 1.45, 0.25, 24), color: DARK, pos: [0, top + 0.42, 0] });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push({ geo: new THREE.BoxGeometry(0.1, 1.7, 0.1), color: DARK, pos: [Math.sin(a) * 1.42, top + 1.4, Math.cos(a) * 1.42] }); }
  parts.push({ geo: new THREE.ConeGeometry(1.85, 1.3, 24), color: RED, pos: [0, top + 2.9, 0] });
  parts.push({ geo: new THREE.SphereGeometry(0.28, 12, 8), color: 0xf2b630, pos: [0, top + 3.65, 0] });
  // door + portholes
  addParts(parts, [{ geo: new THREE.ExtrudeGeometry(archShape(1.5, 2.5), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 16 }), color: 0x2f6f9f },
    { geo: new THREE.SphereGeometry(0.1, 8, 6), color: 0xffd76a, pos: [0.48, 1.1, 0.45] }], new THREE.Vector3(0, 1.0, r0 - 0.2), 0);
  windowRing(parts, (r0 + r1) / 2 + 0.06, 5.4, 4, 0.78, Math.PI * 2, 0.5);
  windowRing(parts, r1 + 0.2, 7.4, 3, -0.5, Math.PI * 2, 0.4);
  // front steps
  for (let i = 0; i < 3; i++) parts.push({ geo: new THREE.BoxGeometry(2.2, 0.3, 0.7), color: 0x8ea3b5, pos: [0, 0.15 + i * 0.3, 4.4 - i * 0.55] });
  for (let i = 0; i < 6; i++) parts.push({ geo: new THREE.BoxGeometry(1.3, 0.12, 1.1), color: i % 2 ? 0xa9b6c4 : 0xbac6d2, pos: [0, 0.05, 5.6 + i * 1.5] });
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(mesh); addOutline(mesh, 0.05, OUT);
  // lantern glass + rotating lamp beam
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = top + 1.4; group.add(glass);
  const lamp = new THREE.Group(); lamp.position.y = top + 1.4;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff7c8 }));
  lamp.add(bulb);
  const beamGeo = new THREE.ConeGeometry(1.4, 9, 20, 1, true); beamGeo.translate(0, -4.5, 0); beamGeo.rotateZ(Math.PI / 2);
  const safeRay = typeof document === 'undefined' ? null : rayTexture();
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff2a8, map: safeRay, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  lamp.add(beam);
  group.add(lamp);
  group.userData.spinner = lamp;
  place(group, x, z, rotY);
  glass.castShadow = false; bulb.castShadow = false; beam.castShadow = false; beam.receiveShadow = false;
  colliders.addCircle(x, z, 3.3, { yMax: 12, tag: 'buoyhouse' });
  return group;
}

// ---------------------------------------------------------------------------
// Hero house 3 (player's home): spiny sea-urchin dome with an igloo porch (original design)
// ---------------------------------------------------------------------------
export function buildUrchinHouse(colliders, x, z, rotY = 0) {
  const group = new THREE.Group(); group.name = 'UrchinHouse';
  const R = 4.7, SY = 0.78;
  const dome = new THREE.SphereGeometry(R, 56, 22, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, SY, 1); dome.computeVertexNormals();
  const domeMesh = new THREE.Mesh(dome, toonMat(0x8b55c9));
  group.add(domeMesh); addOutline(domeMesh, 0.07, OUT);

  const parts = [];
  const rng = new RNG(5);
  const up = new THREE.Vector3(0, 1, 0);
  // spines + tubercle bumps distributed on the dome (keep the front porch area clear)
  for (let i = 0; i < 120; i++) {
    const u = (i + 0.5) / 120;
    const phi = Math.acos(1 - u * 0.92);            // polar angle from the top
    const theta = i * 2.39996 + 0.3;                 // golden-angle spiral
    const nx = Math.sin(phi) * Math.sin(theta), ny = Math.cos(phi), nz = Math.sin(phi) * Math.cos(theta);
    const p = new THREE.Vector3(nx * R, ny * R * SY, nz * R);
    if (nz > 0.55 && ny < 0.62 && Math.abs(nx) < 0.55) continue; // porch
    const n = new THREE.Vector3(nx, ny / SY, nz).normalize();
    if (i % 2 === 0) {
      const len = rng.float(1.0, 1.8);
      const cone = new THREE.ConeGeometry(0.13, len, 6); cone.translate(0, len / 2, 0);
      cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n)); cone.translate(p.x, p.y, p.z);
      parts.push({ geo: cone, color: rng.pick([0x5e2f8e, 0x6c39a3, 0x4d2878]) });
    } else {
      parts.push({ geo: new THREE.SphereGeometry(rng.float(0.16, 0.26), 8, 6), color: 0xc9a2f0, pos: [p.x, p.y, p.z] });
    }
  }
  // igloo-style porch with a round door
  const porch = new THREE.ExtrudeGeometry(archShape(2.6, 3.0), { depth: 1.6, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3, curveSegments: 20 });
  parts.push({ geo: porch, color: 0x9a66d6, pos: [0, 0, R - 1.2] });
  addParts(parts, [{ geo: new THREE.ExtrudeGeometry(archShape(1.6, 2.4), { depth: 0.2, bevelEnabled: false, curveSegments: 16 }), color: 0xf2b630 },
    { geo: new THREE.SphereGeometry(0.1, 8, 6), color: 0x5e2f8e, pos: [0.5, 1.1, 0.25] }], new THREE.Vector3(0, 0.02, R + 0.45), 0);
  for (const s of [-1, 1]) {
    const a = s * 0.95, y = 1.7;
    const rr = R * Math.sqrt(1 - Math.pow(y / (R * SY), 2));
    addParts(parts, porthole(0x4d2878, 0xffe9a8, 0.55), new THREE.Vector3(Math.sin(a) * (rr + 0.12), y, Math.cos(a) * (rr + 0.12)), a, -0.35);
  }
  // little tube-coral chimney
  parts.push({ geo: new THREE.CylinderGeometry(0.35, 0.45, 1.6, 12), color: 0xf28a5b, pos: [1.6, R * SY - 0.2, -1.2] });
  parts.push({ geo: new THREE.TorusGeometry(0.38, 0.1, 8, 16), color: 0xd86a3f, pos: [1.6, R * SY + 0.6, -1.2], rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 9; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(5.4, 7);
    parts.push({ geo: new THREE.IcosahedronGeometry(rng.float(0.25, 0.5), 1), color: rng.pick([0x9b8fb0, 0xb4a6c9, 0x7d6f94]), pos: [Math.cos(a) * d, 0.1, Math.sin(a) * d], scale: [1, 0.6, 1] });
  }
  const details = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(details); addOutline(details, 0.03, OUT);
  place(group, x, z, rotY);
  colliders.addCircle(x, z, 4.7, { yMax: R * SY, tag: 'urchinhouse' });
  // porch sits at local +Z; rotate its centre with the house (CR-015)
  colliders.addBox(x + Math.sin(rotY) * (R + 0.1), z + Math.cos(rotY) * (R + 0.1), 1.45, 0.9, rotY, { yMax: 3.2, tag: 'urchinporch' });
  return group;
}

// ---------------------------------------------------------------------------
// Generic neighbourhood buildings
// ---------------------------------------------------------------------------
function windowRing(list, r, y, count, a0 = 0, span = Math.PI * 2, size = 0.45) {
  for (let i = 0; i < count; i++) {
    const a = a0 + (i / count) * span;
    addParts(list, porthole(0x55707f, 0x9fe3ff, size), new THREE.Vector3(Math.sin(a) * (r + 0.02), y, Math.cos(a) * (r + 0.02)), a);
  }
}

export function buildTower(colliders, x, z, rotY, { color = 0x9fb4c2, band = 0x6f8695, height = 9, radius = 2.4 } = {}) {
  const group = new THREE.Group(); group.name = 'Tower';
  const parts = [
    { geo: new THREE.CylinderGeometry(radius, radius * 1.05, height, 28), color, pos: [0, height / 2, 0] },
    { geo: new THREE.SphereGeometry(radius, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), color: band, pos: [0, height, 0] },
    { geo: new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), color: band, pos: [0, height + radius + 0.6, 0] },
  ];
  for (let y = 1.2; y < height; y += 2.6) parts.push({ geo: new THREE.TorusGeometry(radius + 0.04, 0.09, 6, 36), color: band, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
  for (let y = 3; y < height - 0.8; y += 2.6) windowRing(parts, radius, y, 4, 0.3);
  const door = new THREE.ExtrudeGeometry(archShape(1.3, 2.3), { depth: 0.3, bevelEnabled: false, curveSegments: 12 });
  addParts(parts, [{ geo: door, color: 0x6c5a8c }], new THREE.Vector3(0, 0, radius - 0.12), 0);
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(mesh); addOutline(mesh, 0.05, OUT);
  place(group, x, z, rotY);
  colliders.addCircle(x, z, radius + 0.05, { yMax: height + radius, tag: 'tower' });
  return group;
}

export function buildBarrelHouse(colliders, x, z, rotY, { wood = 0xb07a45, roof = 0xc0503a } = {}) {
  const group = new THREE.Group(); group.name = 'BarrelHouse';
  const R = 3.0, H = 5.2;
  const parts = [];
  const barrelProfile = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; barrelProfile.push(new THREE.Vector2(R * (0.9 + 0.12 * Math.sin(t * Math.PI)), t * H)); }
  parts.push({ geo: new THREE.LatheGeometry(barrelProfile, 30), color: wood });
  for (const y of [0.6, H - 0.6, H / 2]) parts.push({ geo: new THREE.TorusGeometry(R * (0.9 + 0.12 * Math.sin((y / H) * Math.PI)) + 0.03, 0.12, 6, 36), color: 0x5d5560, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
  parts.push({ geo: new THREE.ConeGeometry(R * 1.2, 2.6, 28), color: roof, pos: [0, H + 1.25, 0] });
  windowRing(parts, R * 1.0, 3.2, 3, 0.9, Math.PI * 1.4, 0.5);
  addParts(parts, [{ geo: new THREE.ExtrudeGeometry(archShape(1.3, 2.3), { depth: 0.3, bevelEnabled: false, curveSegments: 12 }), color: 0x5a3a20 }], new THREE.Vector3(0, 0, R * 0.92), 0);
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(mesh); addOutline(mesh, 0.05, OUT);
  place(group, x, z, rotY);
  colliders.addCircle(x, z, R * 1.05, { yMax: 9, tag: 'barrel' });
  return group;
}

export function buildDiner(colliders, x, z, rotY, signTex) {
  const group = new THREE.Group(); group.name = 'Diner';
  const parts = [];
  const hull = new THREE.CapsuleGeometry(2.6, 7, 8, 24); hull.rotateZ(Math.PI / 2); hull.scale(1, 0.85, 1);
  parts.push({ geo: hull, color: 0xe8e2d0, pos: [0, 2.3, 0] });
  parts.push({ geo: new THREE.CylinderGeometry(2.66, 2.66, 7.0, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9), color: 0xd8443a, pos: [0, 2.3, 0], rot: [0, 0, Math.PI / 2], scale: [1, 0.86, 1] });
  for (let i = -2; i <= 2; i++) addParts(parts, porthole(0x55707f, 0xffe9a8, 0.42), new THREE.Vector3(i * 1.4, 2.6, 2.2), 0);
  addParts(parts, [{ geo: new THREE.ExtrudeGeometry(archShape(1.2, 2.0), { depth: 0.3, bevelEnabled: false }), color: 0x3a6ea5 }], new THREE.Vector3(4.6, 0.05, 1.2), Math.PI / 2.4);
  parts.push({ geo: new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), color: 0x777777, pos: [-2, 5.4, 0] });
  parts.push({ geo: new THREE.CylinderGeometry(0.12, 0.12, 2.4, 8), color: 0x777777, pos: [2, 5.4, 0] });
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(mesh); addOutline(mesh, 0.05, OUT);
  if (signTex) {
    const sign = twoSidedPanel(new THREE.PlaneGeometry(6, 1.6), toonMat(0xffffff, { map: signTex }));
    sign.position.set(0, 6.9, 0.05); group.add(sign);
  }
  place(group, x, z, rotY);
  colliders.addBox(x, z, 5.2, 2.5, rotY, { yMax: 8, tag: 'diner' });
  return group;
}

export function buildTiki(colliders, x, z, rotY) {
  const group = new THREE.Group(); group.name = 'TikiHut';
  const parts = [
    { geo: new THREE.CylinderGeometry(2.2, 2.4, 3.6, 18), color: 0xc8a165, pos: [0, 1.8, 0] },
    { geo: new THREE.ConeGeometry(3.4, 3.0, 18), color: 0xe0c070, pos: [0, 4.9, 0] },
    { geo: new THREE.ConeGeometry(3.0, 2.6, 18), color: 0xcfa954, pos: [0, 5.3, 0] },
  ];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; parts.push({ geo: new THREE.BoxGeometry(0.12, 3.6, 0.1), color: 0x9a7444, pos: [Math.sin(a) * 2.32, 1.8, Math.cos(a) * 2.32], rot: [0, a, 0] }); }
  addParts(parts, [{ geo: new THREE.ExtrudeGeometry(archShape(1.1, 2.1), { depth: 0.25, bevelEnabled: false }), color: 0x4a2e18 }], new THREE.Vector3(0, 0, 2.25), 0);
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  group.add(mesh); addOutline(mesh, 0.05, OUT);
  place(group, x, z, rotY);
  colliders.addCircle(x, z, 2.5, { yMax: 7, tag: 'tiki' });
  return group;
}

function place(group, x, z, rotY) {
  group.position.set(x, 0, z); group.rotation.y = rotY;
  group.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });
}
