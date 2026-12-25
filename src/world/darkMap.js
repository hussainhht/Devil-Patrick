// Second map: "The Dark" — an abyssal volcanic trench outpost with contrasting bioluminescent landmarks & flora.
// All geometry and textures are procedural and original.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, applySway, applyCaustics, twoSidedPanel } from '../render/toon.js';
import { rayTexture } from '../render/textures.js';
import { buildTerrain, ROAD, CROSS_ROAD } from './terrain.js';
import { abyssRoadTexture, textTexture, instancedMesh, buildSignPost } from './landmarks.js';
import { RNG } from '../core/rng.js';

const OUT_DARK = 0x090d1c;

export const DARK_CORRIDORS = [
  { ax: 42, az: -60, bx: 42, bz: 56, halfWidth: 3.8 },     // East Trench Causeway
  { ax: -45, az: -60, bx: 43, bz: -60, halfWidth: 4.0 },   // North Angler Causeway
  { ax: -45, az: 54, bx: 44, bz: 54, halfWidth: 3.8 },     // South Forge-to-Sonar Causeway
];

export const DARK_LOTS = [
  // Central Outpost & Spawn Plaza (0, 7)
  { x: 0, z: 7, r: 9 },
  { x: 0, z: -19, r: 9 }, { x: -21, z: -18, r: 8 }, { x: 21, z: -18, r: 8 },
  { x: 6, z: 23, r: 8.5 }, { x: -20, z: 22, r: 6 }, { x: 26, z: 22, r: 6 },
  // East: Biolume Jellyfish Dome (Objective 1 at 58, 0)
  { x: 58, z: 0, r: 12 }, { x: 75, z: 0, r: 11 }, { x: 63, z: -16, r: 5.5 }, { x: 63, z: 16, r: 5.5 },
  // North: Colossal Angler Maw Monolith (Objective 2 at -12, -60)
  { x: -12, z: -60, r: 13 }, { x: -12, z: -76, r: 10 }, { x: -30, z: -70, r: 6 }, { x: 6, z: -70, r: 6 },
  // Southwest: Hydrothermal Magma Forge (Objective 3 at -46, 50)
  { x: -46, z: 50, r: 12 }, { x: -64, z: 54, r: 10 }, { x: -58, z: 34, r: 6 },
  // Southeast: Sunken Research Sub & Sonar Array
  { x: 34, z: 54, r: 9 }, { x: 48, z: 60, r: 10 },
  // West Terminus: Abyssal Rift Obelisk
  { x: -76, z: 0, r: 10 },
];

export const DARK_OBJECTIVES = [
  { x: 58, z: 0, name: 'Biolume Dome Forecourt' },
  { x: -12, z: -60, name: 'Angler Lure Plaza' },
  { x: -46, z: 50, name: 'Thermal Forge Platform' },
];

export const DARK_VENTS = [
  { x: -64, z: 54 }, { x: -56, z: 36 }, { x: 58, z: -18 }, { x: 58, z: 18 },
  { x: -28, z: -68 }, { x: 10, z: -68 }, { x: -68, z: -18 }, { x: 38, z: 66 },
];

function place(group, x, z, rotY = 0) {
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  group.traverse((o) => {
    if (o.isMesh && !o.userData.isOutline && !o.userData.noShadow) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function safeRay() {
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([255, 255, 255, 180]), 1, 1);
    dt.needsUpdate = true;
    return dt;
  }
  return rayTexture();
}

// ---------------------------------------------------------------------------
// Central North Hero 1: The Eye of the Deep (Abyssal Watchtower) at (0, -19)
// ---------------------------------------------------------------------------
function buildAbyssWatchtower(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'AbyssWatchtower';
  const IRON = 0x26324a, DARK = 0x171f32, BRASS = 0x8c7248;
  const parts = [
    { geo: new THREE.CylinderGeometry(3.3, 3.65, 1.3, 28), color: DARK, pos: [0, 0.65, 0] },
    { geo: new THREE.TorusGeometry(3.35, 0.22, 8, 32), color: BRASS, pos: [0, 1.32, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(2.35, 3.1, 8.6, 28), color: IRON, pos: [0, 5.6, 0] },
    { geo: new THREE.CylinderGeometry(2.95, 2.5, 0.7, 28), color: DARK, pos: [0, 10.1, 0] },
    { geo: new THREE.TorusGeometry(2.95, 0.14, 8, 32), color: BRASS, pos: [0, 10.5, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.ConeGeometry(2.3, 2.4, 24), color: DARK, pos: [0, 14.2, 0] },
    { geo: new THREE.CylinderGeometry(0.14, 0.2, 2.2, 10), color: BRASS, pos: [0, 16.0, 0] },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push({ geo: new THREE.BoxGeometry(0.28, 8.4, 0.45), color: DARK, pos: [Math.sin(a) * 2.75, 5.5, Math.cos(a) * 2.75], rot: [0, a, 0] });
    parts.push({ geo: new THREE.BoxGeometry(0.14, 2.5, 0.14), color: BRASS, pos: [Math.sin(a) * 2.0, 11.7, Math.cos(a) * 2.0] });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  // Glowing cyan slit windows + beacon rings
  const glowParts = [
    { geo: new THREE.TorusGeometry(2.78, 0.11, 8, 32), color: 0x3ef7ff, pos: [0, 4.4, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(2.52, 0.11, 8, 32), color: 0x3ef7ff, pos: [0, 7.6, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.SphereGeometry(0.32, 12, 8), color: 0x52fff7, pos: [0, 17.1, 0] },
  ];
  const glowMat = toonMat(0x78ffff, { vertexColors: true, emissive: 0x1ee8ff, emissiveIntensity: 1.0, unique: true });
  lampMaterials.push({ mat: glowMat, base: 0.75, night: 1.3 });
  const glowMesh = new THREE.Mesh(mergeColored(glowParts), glowMat);
  glowMesh.userData.noShadow = true;
  group.add(glowMesh);

  // Rotating twin-beam cyan searchlight lantern
  const lantern = new THREE.Group();
  lantern.position.y = 11.7;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 12), new THREE.MeshBasicMaterial({ color: 0xbaffff }));
  core.userData.noShadow = true;
  lantern.add(core);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x36f7ff, map: safeRay(), transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  for (const dir of [-1, 1]) {
    const bg = new THREE.ConeGeometry(1.65, 11.5, 20, 1, true);
    bg.translate(0, -5.75, 0);
    bg.rotateZ(dir * (Math.PI / 2));
    const bm = new THREE.Mesh(bg, beamMat);
    bm.userData.noShadow = true;
    lantern.add(bm);
  }
  group.add(lantern);
  animated.push({ type: 'spin', obj: lantern, axis: 'y', speed: 0.65 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 3.6, { yMax: 17, tag: 'watchtower' });
  return group;
}

// ---------------------------------------------------------------------------
// Central North Flanks: Bathysphere Pod & Leviathan Rib Reliquary
// ---------------------------------------------------------------------------
function buildBathyspherePod(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'BathyspherePod';
  const HULL = 0x2e3b56, LEG = 0x1b2338, COPPER = 0xa86f3e;
  const parts = [
    { geo: new THREE.SphereGeometry(3.6, 28, 20), color: HULL, pos: [0, 3.9, 0] },
    { geo: new THREE.TorusGeometry(3.62, 0.2, 8, 32), color: COPPER, pos: [0, 3.9, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(3.62, 0.16, 8, 32), color: COPPER, pos: [0, 3.9, 0] },
    { geo: new THREE.CylinderGeometry(1.3, 1.45, 1.6, 20), color: COPPER, pos: [0, 2.7, 3.2], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.8, 1.1, 1.4, 16), color: LEG, pos: [0, 7.8, 0] },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push({
      geo: new THREE.CylinderGeometry(0.28, 0.42, 3.6, 10),
      color: LEG,
      pos: [Math.sin(a) * 2.9, 1.5, Math.cos(a) * 2.9],
      rot: [Math.cos(a) * -0.45, 0, Math.sin(a) * 0.45],
    });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  const glowParts = [
    { geo: new THREE.CircleGeometry(1.05, 20), color: 0xffcf5c, pos: [0, 2.7, 4.02] },
    { geo: new THREE.SphereGeometry(0.55, 14, 10), color: 0xffb83c, pos: [-2.6, 4.4, 2.2] },
    { geo: new THREE.SphereGeometry(0.55, 14, 10), color: 0xffb83c, pos: [2.6, 4.4, 2.2] },
    { geo: new THREE.SphereGeometry(0.42, 12, 8), color: 0x3ef7ff, pos: [0, 8.7, 0] },
  ];
  const glowMat = toonMat(0xffd978, { vertexColors: true, emissive: 0xff9a22, emissiveIntensity: 1.0, unique: true });
  lampMaterials.push({ mat: glowMat, base: 0.75, night: 1.3 });
  const gm = new THREE.Mesh(mergeColored(glowParts), glowMat);
  gm.userData.noShadow = true;
  group.add(gm);

  place(group, x, z, rotY);
  colliders.addCircle(x, z, 4.1, { yMax: 9.2, tag: 'bathysphere' });
  return group;
}

function buildLeviathanReliquary(colliders, x, z, rotY, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'LeviathanReliquary';
  const BONE = 0xd6d0c2, BASALT = 0x1e253a;
  const parts = [
    { geo: new THREE.CylinderGeometry(4.0, 4.4, 0.9, 24), color: BASALT, pos: [0, 0.45, 0] },
    { geo: new THREE.CylinderGeometry(1.3, 1.8, 1.8, 12), color: 0x29324d, pos: [0, 1.5, 0] },
  ];
  // Giant curving bone ribs framing the crystal core
  for (let i = -2; i <= 2; i++) {
    const zOff = i * 1.15;
    const r = 3.5 - Math.abs(i) * 0.35;
    for (const s of [-1, 1]) {
      parts.push({
        geo: new THREE.TorusGeometry(r, 0.24, 8, 20, Math.PI * 0.56),
        color: BONE,
        pos: [s * 0.35, 1.0, zOff],
        rot: [0, s < 0 ? Math.PI : 0, 0.12],
      });
    }
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  const crystalMat = toonMat(0xe89eff, { emissive: 0xb838ff, emissiveIntensity: 1.05, unique: true });
  lampMaterials.push({ mat: crystalMat, base: 0.75, night: 1.35 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), crystalMat);
  crystal.scale.set(0.85, 1.65, 0.85);
  crystal.position.set(0, 4.2, 0);
  addOutline(crystal, 0.035, OUT_DARK);
  group.add(crystal);
  animated.push({ type: 'bob', obj: crystal, baseY: 4.2, amp: 0.32, speed: 1.9, spinY: 0.9 });

  place(group, x, z, rotY);
  colliders.addCircle(x, z, 4.3, { yMax: 8.5, tag: 'reliquary' });
  return group;
}

function buildDeepCanteen(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'DeepCanteen';
  const hull = new THREE.CapsuleGeometry(2.65, 7.2, 8, 24);
  hull.rotateZ(Math.PI / 2);
  hull.scale(1, 0.86, 1);
  const parts = [
    { geo: hull, color: 0x26324d, pos: [0, 2.35, 0] },
    { geo: new THREE.CylinderGeometry(2.72, 2.72, 7.0, 24, 1, true, Math.PI * 0.55, Math.PI * 0.9), color: 0x61286e, pos: [0, 2.35, 0], rot: [0, 0, Math.PI / 2], scale: [1, 0.87, 1] },
    { geo: new THREE.CylinderGeometry(0.85, 1.0, 1.8, 16), color: 0x1b2338, pos: [0, 4.8, 0] },
    { geo: new THREE.CylinderGeometry(0.14, 0.14, 2.3, 8), color: 0x566a8a, pos: [-2.2, 5.5, 0] },
    { geo: new THREE.CylinderGeometry(0.14, 0.14, 2.3, 8), color: 0x566a8a, pos: [2.2, 5.5, 0] },
  ];
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  const glowParts = [];
  for (let i = -2; i <= 2; i++) {
    glowParts.push({ geo: new THREE.SphereGeometry(0.38, 12, 8), color: 0xff6ee0, pos: [i * 1.45, 2.55, 2.15] });
    glowParts.push({ geo: new THREE.SphereGeometry(0.38, 12, 8), color: 0xff6ee0, pos: [i * 1.45, 2.55, -2.15] });
  }
  glowParts.push({ geo: new THREE.TorusGeometry(4.4, 0.09, 8, 28), color: 0x36f5ff, pos: [0, 4.35, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.45, 1] });
  const glowMat = toonMat(0xff94ec, { vertexColors: true, emissive: 0xff2ec4, emissiveIntensity: 1.0, unique: true });
  lampMaterials.push({ mat: glowMat, base: 0.75, night: 1.35 });
  const gm = new THREE.Mesh(mergeColored(glowParts), glowMat);
  gm.userData.noShadow = true;
  group.add(gm);

  const signTex = textTexture(['DEEP CANTEEN'], { w: 1024, h: 256, bg: '#3b1554', fg: '#78fbff', border: '#ff52d4' });
  const signMat = toonMat(0xffffff, { map: signTex, emissive: 0x501c70, emissiveIntensity: 0.55 });
  const sign = twoSidedPanel(new THREE.PlaneGeometry(6.2, 1.6), signMat);
  sign.position.set(0, 6.95, 0);
  group.add(sign);

  place(group, x, z, rotY);
  colliders.addBox(x, z, 5.3, 2.6, rotY, { yMax: 8.2, tag: 'canteen' });
  return group;
}

function buildPressureSilo(colliders, x, z, { body = 0x26344e, glow = 0x32f5ff, height = 8.5, radius = 2.4 } = {}, lampMaterials) {
  const group = new THREE.Group();
  const parts = [
    { geo: new THREE.CylinderGeometry(radius, radius * 1.08, height, 24), color: body, pos: [0, height / 2, 0] },
    { geo: new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), color: 0x192238, pos: [0, height, 0] },
  ];
  for (let y = 1.6; y < height; y += 2.6) {
    parts.push({ geo: new THREE.TorusGeometry(radius + 0.06, 0.11, 6, 28), color: 0x4b5f82, pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.045, OUT_DARK);
  group.add(mesh);

  const gParts = [
    { geo: new THREE.TorusGeometry(radius + 0.07, 0.09, 6, 28), color: glow, pos: [0, height * 0.55, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.SphereGeometry(0.45, 12, 8), color: glow, pos: [0, height + radius + 0.25, 0] },
  ];
  const gMat = toonMat(glow, { vertexColors: true, emissive: glow, emissiveIntensity: 0.95, unique: true });
  lampMaterials.push({ mat: gMat, base: 0.7, night: 1.3 });
  const gm = new THREE.Mesh(mergeColored(gParts), gMat);
  gm.userData.noShadow = true;
  group.add(gm);

  place(group, x, z, 0);
  colliders.addCircle(x, z, radius + 0.15, { yMax: height + radius + 1, tag: 'silo' });
  return group;
}

// ---------------------------------------------------------------------------
// East Landmark (Objective 1): Grand Biolume Jellyfish Dome at (75, 0)
// ---------------------------------------------------------------------------
function buildBiolumeDome(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'BiolumeDome';
  const R = 6.0;
  const parts = [
    { geo: new THREE.CylinderGeometry(R + 0.3, R + 0.7, 1.4, 32), color: 0x1b243b, pos: [0, 0.7, 0] },
    { geo: new THREE.TorusGeometry(R + 0.25, 0.24, 8, 36), color: 0x3b4f73, pos: [0, 1.45, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(2.2, 2.8, 1.6, 20), color: 0x24304c, pos: [0, 1.8, 0] },
  ];
  // Geodesic iron ribs arching to apex spire
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({
      geo: new THREE.TorusGeometry(R, 0.18, 8, 26, Math.PI / 2),
      color: 0x2d3c5c,
      pos: [0, 1.4, 0],
      rot: [0, a, 0],
    });
  }
  parts.push({ geo: new THREE.CylinderGeometry(0.25, 0.85, 3.6, 12), color: 0x2d3c5c, pos: [0, R + 3.0, 0] });
  const frame = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(frame, 0.05, OUT_DARK);
  group.add(frame);

  // Translucent cyan glass canopy
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(R - 0.15, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x2cf2ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  );
  glass.position.y = 1.4;
  glass.userData.noShadow = true;
  group.add(glass);

  // Colossal pulsing Magenta & Cyan Elder Medusoid Core inside dome
  const jelly = new THREE.Group();
  jelly.position.set(0, 5.2, 0);
  const bellMat = toonMat(0xff6ee4, { emissive: 0xff28c2, emissiveIntensity: 1.1, unique: true });
  lampMaterials.push({ mat: bellMat, base: 0.85, night: 1.35 });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(2.35, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), bellMat);
  jelly.add(bell);
  const tendrilParts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    tendrilParts.push({ geo: new THREE.CylinderGeometry(0.09, 0.03, 2.4, 6), color: 0x48fbff, pos: [Math.sin(a) * 1.25, -1.2, Math.cos(a) * 1.25] });
  }
  const tendrilMat = toonMat(0x7affff, { vertexColors: true, emissive: 0x24f0ff, emissiveIntensity: 1.05, unique: true });
  lampMaterials.push({ mat: tendrilMat, base: 0.8, night: 1.35 });
  const tendrils = new THREE.Mesh(mergeColored(tendrilParts), tendrilMat);
  tendrils.userData.noShadow = true;
  jelly.add(tendrils);
  group.add(jelly);
  animated.push({ type: 'bob', obj: jelly, baseY: 5.2, amp: 0.42, speed: 1.6, spinY: 0.45 });

  // Orbiting exterior plasma ring
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(R + 1.1, 0.14, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0x48fbff }),
  );
  halo.position.y = 5.4;
  halo.rotation.x = Math.PI * 0.38;
  halo.userData.noShadow = true;
  group.add(halo);
  animated.push({ type: 'spin', obj: halo, axis: 'y', speed: -0.8 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, R + 0.55, { yMax: 15, tag: 'biolumedome' });
  return group;
}

// ---------------------------------------------------------------------------
// North Landmark (Objective 2): Colossal Angler Maw Monolith at (-12, -76)
// ---------------------------------------------------------------------------
function buildAnglerMonolith(colliders, x, z, rotY, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'AnglerMonolith';
  const BASALT = 0x1c2238, SLATE = 0x2b3452, BONE = 0xe8e0cf;
  const parts = [
    { geo: new THREE.CylinderGeometry(5.3, 5.8, 1.3, 24), color: BASALT, pos: [0, 0.65, 0] },
    // Sculpted angler cranium & jaw walls
    { geo: new THREE.SphereGeometry(4.6, 24, 18), color: SLATE, pos: [0, 4.6, -0.6], scale: [1.0, 1.05, 1.1] },
    { geo: new THREE.TorusGeometry(2.9, 0.65, 10, 24, Math.PI * 1.15), color: BASALT, pos: [0, 3.6, 3.1], rot: [0.18, 0, -0.22] },
    // Dorsal spine & sweeping illicium lure stalk arching forward (+Z) over plaza
    { geo: new THREE.ConeGeometry(0.8, 4.2, 10), color: BASALT, pos: [0, 10.2, -1.5], rot: [-0.3, 0, 0] },
    { geo: new THREE.TorusGeometry(4.8, 0.24, 8, 28, Math.PI * 0.68), color: SLATE, pos: [0, 8.8, 2.6], rot: [0, Math.PI / 2, 0.35] },
  ];
  // Glowing ivory fangs around the jaw
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const fx = i * 0.78;
    parts.push({ geo: new THREE.ConeGeometry(0.24, 1.35, 8), color: BONE, pos: [fx, 1.85, 3.65], rot: [-0.2, 0, 0] });
    parts.push({ geo: new THREE.ConeGeometry(0.22, 1.15, 8), color: BONE, pos: [fx * 0.92, 5.4, 3.5], rot: [Math.PI + 0.2, 0, 0] });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.055, OUT_DARK);
  group.add(mesh);

  // Blazing golden eyes & dangling Angler Lure Sun-Orb
  const eyeMat = toonMat(0xffd85a, { vertexColors: true, emissive: 0xff9d1c, emissiveIntensity: 1.15, unique: true });
  lampMaterials.push({ mat: eyeMat, base: 0.85, night: 1.4 });
  const eyes = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.SphereGeometry(0.68, 14, 10), color: 0xffe27a, pos: [-2.55, 6.1, 2.75] },
      { geo: new THREE.SphereGeometry(0.68, 14, 10), color: 0xffe27a, pos: [2.55, 6.1, 2.75] },
      { geo: new THREE.SphereGeometry(1.4, 16, 12), color: 0xff9f2e, pos: [0, 3.2, 1.6] },
    ]),
    eyeMat,
  );
  eyes.userData.noShadow = true;
  group.add(eyes);

  const lure = new THREE.Group();
  lure.position.set(0, 10.6, 7.1);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff099 }));
  const aura = new THREE.Mesh(
    new THREE.SphereGeometry(1.95, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0xffaa24, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  orb.userData.noShadow = true; aura.userData.noShadow = true;
  lure.add(orb, aura);
  group.add(lure);
  animated.push({ type: 'bob', obj: lure, baseY: 10.6, amp: 0.35, speed: 2.2 });

  place(group, x, z, rotY);
  colliders.addCircle(x, z, 5.7, { yMax: 15, tag: 'anglermonolith' });
  return group;
}

// ---------------------------------------------------------------------------
// Southwest Landmark (Objective 3): Hydrothermal Magma Forge at (-64, 54)
// ---------------------------------------------------------------------------
function buildThermalForge(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'ThermalForge';
  const IRON = 0x262d42, DARK = 0x171b2b;
  const parts = [
    { geo: new THREE.CylinderGeometry(5.0, 5.5, 1.5, 24), color: DARK, pos: [0, 0.75, 0] },
    { geo: new THREE.CylinderGeometry(3.1, 4.0, 9.6, 20), color: IRON, pos: [0, 6.2, 0] },
    { geo: new THREE.TorusGeometry(3.75, 0.28, 8, 28), color: DARK, pos: [0, 4.2, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(3.35, 0.28, 8, 28), color: DARK, pos: [0, 8.4, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(2.3, 3.2, 2.6, 20), color: DARK, pos: [0, 12.2, 0] },
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push({
      geo: new THREE.CylinderGeometry(0.45, 0.6, 9.4, 10),
      color: 0x3a4663,
      pos: [Math.sin(a) * 3.85, 5.5, Math.cos(a) * 3.85],
    });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  // Molten magma cauldron ring & lime-plasma vents
  const magmaMat = toonMat(0xff9436, { vertexColors: true, emissive: 0xff5514, emissiveIntensity: 1.15, unique: true });
  lampMaterials.push({ mat: magmaMat, base: 0.85, night: 1.4 });
  const magma = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.TorusGeometry(4.65, 0.32, 8, 32), color: 0xff7b24, pos: [0, 1.58, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(2.0, 2.0, 0.4, 20), color: 0xffb03a, pos: [0, 13.55, 0] },
      { geo: new THREE.TorusGeometry(3.55, 0.16, 8, 28), color: 0x6dff8e, pos: [0, 6.3, 0], rot: [Math.PI / 2, 0, 0] },
    ]),
    magmaMat,
  );
  magma.userData.noShadow = true;
  group.add(magma);

  // Spinning 6-blade hydro-turbine rotor near crown
  const rotor = new THREE.Group();
  rotor.position.y = 11.2;
  const bladeParts = [{ geo: new THREE.CylinderGeometry(2.6, 2.6, 0.35, 20), color: 0x455475 }];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bladeParts.push({
      geo: new THREE.BoxGeometry(0.32, 0.75, 2.3),
      color: i % 2 ? 0xff8a2b : 0x5eff8a,
      pos: [Math.sin(a) * 3.3, 0, Math.cos(a) * 3.3],
      rot: [0.35, a, 0],
    });
  }
  const rotorMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x3a6e4c, emissiveIntensity: 0.55, unique: true });
  lampMaterials.push({ mat: rotorMat, base: 0.45, night: 0.95 });
  const rotorMesh = new THREE.Mesh(mergeColored(bladeParts), rotorMat);
  addOutline(rotorMesh, 0.035, OUT_DARK);
  rotor.add(rotorMesh);
  group.add(rotor);
  animated.push({ type: 'spin', obj: rotor, axis: 'y', speed: 1.45 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 5.3, { yMax: 15.5, tag: 'thermalforge' });
  return group;
}

// ---------------------------------------------------------------------------
// Southeast & West Landmarks: Sunken Research Sub & Abyssal Rift Obelisk
// ---------------------------------------------------------------------------
function buildSonarSub(colliders, x, z, rotY, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'SonarSub';
  const hull = new THREE.CapsuleGeometry(2.5, 7.6, 8, 22);
  hull.rotateX(Math.PI / 2);
  const parts = [
    { geo: hull, color: 0x24344d, pos: [0, 2.2, 0], rot: [0.06, 0, -0.1] },
    { geo: new THREE.BoxGeometry(1.9, 2.8, 3.2), color: 0x1a263b, pos: [0, 4.4, -0.4] },
    { geo: new THREE.CylinderGeometry(0.28, 0.35, 2.2, 12), color: 0x3d5475, pos: [0, 6.6, -0.4] },
  ];
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT_DARK);
  group.add(mesh);

  // Rotating emerald sonar dish
  const dish = new THREE.Group();
  dish.position.set(0, 7.8, -0.4);
  const dishMesh = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.SphereGeometry(1.75, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), color: 0x2f4868, rot: [Math.PI * 0.65, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 1.3, 8), color: 0x6dff9c, pos: [0, 0.3, 0.75], rot: [Math.PI * 0.4, 0, 0] },
      { geo: new THREE.SphereGeometry(0.26, 10, 8), color: 0x88ffb2, pos: [0, 0.55, 1.35] },
    ]),
    toonMat(0xffffff, { vertexColors: true, emissive: 0x22c868, emissiveIntensity: 0.7, unique: true }),
  );
  dish.add(dishMesh);
  group.add(dish);
  animated.push({ type: 'spin', obj: dish, axis: 'y', speed: 1.1 });

  const portMat = toonMat(0x7effaa, { emissive: 0x25e86e, emissiveIntensity: 1.05, unique: true });
  lampMaterials.push({ mat: portMat, base: 0.75, night: 1.35 });
  const ports = new THREE.Mesh(
    mergeColored([-3, -1, 1, 3].map((pz) => ({ geo: new THREE.SphereGeometry(0.36, 10, 8), color: 0x7effaa, pos: [-2.4, 2.4, pz] }))),
    portMat,
  );
  ports.userData.noShadow = true;
  group.add(ports);

  place(group, x, z, rotY);
  colliders.addBox(x, z, 3.1, 6.2, rotY, { yMax: 10.5, tag: 'sonarsub' });
  return group;
}

function buildRiftObelisk(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'RiftObelisk';
  const base = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.CylinderGeometry(3.4, 3.9, 1.2, 8), color: 0x181f33, pos: [0, 0.6, 0] },
      { geo: new THREE.ConeGeometry(2.2, 12.6, 6), color: 0x232b46, pos: [0, 7.4, 0] },
    ]),
    toonMat(0xffffff, { vertexColors: true }),
  );
  addOutline(base, 0.05, OUT_DARK);
  group.add(base);

  const shards = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    shards.push({
      geo: new THREE.ConeGeometry(0.45, 3.2, 6),
      color: i % 2 ? 0x38f7ff : 0xc654ff,
      pos: [Math.sin(a) * 2.4, 2.6 + (i % 3) * 1.4, Math.cos(a) * 2.4],
      rot: [Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28],
    });
  }
  const shardMat = toonMat(0x9ef8ff, { vertexColors: true, emissive: 0x5c7aff, emissiveIntensity: 1.0, unique: true });
  lampMaterials.push({ mat: shardMat, base: 0.8, night: 1.35 });
  group.add(new THREE.Mesh(mergeColored(shards), shardMat));

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.14, 8, 32), new THREE.MeshBasicMaterial({ color: 0x46fbff }));
  ring.position.y = 8.6;
  ring.rotation.x = 0.45;
  ring.userData.noShadow = true;
  group.add(ring);
  animated.push({ type: 'spin', obj: ring, axis: 'y', speed: 1.2 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 3.85, { yMax: 14.5, tag: 'obelisk' });
  return group;
}

// ---------------------------------------------------------------------------
// Abyssal Flora, Crystals, Smokers & Angler Streetlamps (Instanced)
// ---------------------------------------------------------------------------
function jellyMushroomGeometry(capColor, stemColor) {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.18, 0.34, 2.6, 10), color: stemColor, pos: [0, 1.3, 0] },
    { geo: new THREE.SphereGeometry(1.35, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), color: capColor, pos: [0, 2.35, 0] },
    { geo: new THREE.TorusGeometry(1.22, 0.09, 6, 20), color: 0xffffff, pos: [0, 2.22, 0], rot: [Math.PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.04, 0.02, 1.1, 5), color: capColor, pos: [Math.sin(a) * 0.7, 1.75, Math.cos(a) * 0.7] });
  }
  return mergeColored(parts);
}

function crystalClusterGeometry(crystalColor) {
  const rng = new RNG(crystalColor & 0xfff);
  const parts = [{ geo: new THREE.CylinderGeometry(0.85, 1.05, 0.45, 7), color: 0x1a2238, pos: [0, 0.2, 0] }];
  for (let i = 0; i < 5; i++) {
    const h = i === 0 ? 2.5 : rng.float(1.1, 2.0);
    const r = i === 0 ? 0.36 : rng.float(0.18, 0.28);
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const d = i === 0 ? 0 : rng.float(0.32, 0.56);
    parts.push({
      geo: new THREE.ConeGeometry(r, h, 6),
      color: crystalColor,
      pos: [Math.cos(a) * d, 0.3 + h * 0.46, Math.sin(a) * d],
      rot: [i === 0 ? 0 : Math.sin(a) * 0.24, a, i === 0 ? 0 : -Math.cos(a) * 0.24],
    });
  }
  return mergeColored(parts);
}

function blackSmokerGeometry() {
  return mergeColored([
    { geo: new THREE.ConeGeometry(1.35, 3.1, 10, 1, true), color: 0x1c2235, pos: [0, 1.5, 0] },
    { geo: new THREE.CylinderGeometry(0.48, 0.95, 1.2, 10), color: 0x262e45, pos: [0, 2.7, 0] },
    { geo: new THREE.TorusGeometry(0.48, 0.14, 6, 14), color: 0xff6e24, pos: [0, 3.3, 0], rot: [Math.PI / 2, 0, 0] },
  ]);
}

function abyssVineGeometry() {
  const height = 6.2, width = 0.52;
  const g = new THREE.PlaneGeometry(width, height, 1, 14);
  g.translate(0, height / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / height;
    p.setX(i, p.getX(i) * (0.65 + 0.5 * Math.sin(t * Math.PI)) + Math.sin(t * 8) * 0.14);
    p.setZ(i, Math.cos(t * 5) * 0.15);
  }
  g.computeVertexNormals();
  const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  return mergeColored([{ geo: g, color: 0x1f6e7c }, { geo: g2, color: 0x2ec7b8 }]);
}

function glowReedGeometry() {
  const rng = new RNG(17);
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const h = rng.float(0.6, 1.25);
    const blade = new THREE.ConeGeometry(0.06, h, 4, 2);
    blade.translate(0, h / 2, 0);
    parts.push({
      geo: blade,
      color: rng.pick([0x2cf2d0, 0x3ec8ff, 0x8a64ff]),
      pos: [rng.float(-0.3, 0.3), 0, rng.float(-0.3, 0.3)],
      rot: [rng.float(-0.28, 0.28), 0, rng.float(-0.28, 0.28)],
    });
  }
  return mergeColored(parts);
}

function basaltCragGeometry(seed) {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const p = g.attributes.position;
  const rng = new RNG(seed);
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 1 + 0.22 * Math.sin(v.x * 2.5 + seed) * Math.cos(v.z * 2.7);
    v.x *= k; v.z *= k; v.y = v.y * 0.85 + 0.15;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function buildAnglerStreetlamps(parent, colliders, heightAt, lampSpots, lampMaterials) {
  const stalkGeo = mergeColored([
    { geo: new THREE.CylinderGeometry(0.24, 0.34, 0.45, 8), color: 0x1b2338, pos: [0, 0.22, 0] },
    { geo: new THREE.CylinderGeometry(0.09, 0.14, 3.7, 8), color: 0x2a3652, pos: [0, 2.05, 0] },
    { geo: new THREE.TorusGeometry(0.55, 0.07, 8, 16, Math.PI * 1.1), color: 0x2a3652, pos: [0.55, 3.85, 0] },
  ]);
  const orbGeo = new THREE.SphereGeometry(0.34, 12, 10);
  orbGeo.translate(1.1, 3.55, 0);

  const ts = lampSpots.map(([x, z, ry = 0]) => {
    const y = heightAt(x, z);
    colliders.addCircle(x, z, 0.25, { yMax: y + 4.3, tag: 'anglerlamp', camera: false });
    return { x, y, z, ry };
  });
  parent.add(instancedMesh(stalkGeo, toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.02, outlineColor: OUT_DARK }));
  const orbMat = toonMat(0x8effff, { emissive: 0x24f0ff, emissiveIntensity: 1.05, unique: true });
  lampMaterials.push({ mat: orbMat, base: 0.8, night: 1.35 });
  parent.add(instancedMesh(orbGeo, orbMat, ts, { shadow: false }));
}

function buildDarkProps(parent, colliders, heightAt, avoid, lampMaterials) {
  const rng = new RNG(4096);
  const ok = (x, z, m) => !avoid(x, z, m);

  // 1. Giant Bioluminescent Jelly-Mushrooms
  for (const [cap, stem, em] of [
    [0x3cf5ff, 0x233452, 0x14c8e8],
    [0xff54d8, 0x2d2248, 0xd81ca8],
    [0x9a66ff, 0x222544, 0x6c32e8],
  ]) {
    const ts = [];
    let tries = 0;
    while (ts.length < 13 && tries++ < 360) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(14, 88);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.8)) continue;
      const s = rng.float(0.95, 1.65);
      const y = heightAt(x, z);
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      colliders.addCircle(x, z, 0.45 * s, { yMax: y + 2.8 * s, tag: 'jellyshroom', camera: false });
    }
    const mat = toonMat(0xffffff, { vertexColors: true, emissive: em, emissiveIntensity: 0.62, unique: true });
    lampMaterials.push({ mat, base: 0.5, night: 0.9 });
    parent.add(instancedMesh(jellyMushroomGeometry(cap, stem), mat, ts, { outline: 0.03, outlineColor: OUT_DARK }));
  }

  // 2. Luminous Abyssal Crystal Clusters (cyan, magenta, angler-gold)
  for (const col of [0x32f7ff, 0xff48cc, 0xffbe36]) {
    const ts = [];
    for (let i = 0; i < 22; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(13, 90);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.0)) continue;
      const s = rng.float(0.85, 1.55);
      const y = heightAt(x, z);
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      colliders.addCircle(x, z, 0.72 * s, { yMax: y + 2.4 * s, tag: 'crystal', camera: false });
    }
    const mat = toonMat(0xffffff, { vertexColors: true, emissive: col, emissiveIntensity: 0.75, unique: true });
    lampMaterials.push({ mat, base: 0.6, night: 1.1 });
    parent.add(instancedMesh(crystalClusterGeometry(col), mat, ts, { outline: 0.025, outlineColor: OUT_DARK }));
  }

  // 3. Hydrothermal Black-Smoker Chimneys
  const smokers = [];
  for (let i = 0; i < 16; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(24, 88);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 2.4)) continue;
    const s = rng.float(0.85, 1.35);
    const y = heightAt(x, z);
    smokers.push({ x, y, z, ry: rng.float(0, 6.28), s });
    colliders.addCircle(x, z, 1.0 * s, { yMax: y + 3.2 * s, tag: 'smoker', camera: false });
  }
  const smokerMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x6e2408, emissiveIntensity: 0.55, unique: true });
  parent.add(instancedMesh(blackSmokerGeometry(), smokerMat, smokers, { outline: 0.035, outlineColor: OUT_DARK }));

  // 4. Volcanic Basalt Crags
  for (const [seed, col] of [[21, 0x27314a], [22, 0x1e2538]]) {
    const ts = [];
    for (let i = 0; i < 28; i++) {
      const a = rng.float(0, Math.PI * 2), d = i < 12 ? rng.float(84, 94) : rng.float(15, 84);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.3)) continue;
      const s = d > 82 ? rng.float(1.8, 3.3) : rng.float(0.65, 1.55);
      const y = heightAt(x, z) + s * 0.05;
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      if (s > 0.85) colliders.addCircle(x, z, s * 0.9, { yMax: y + s * 0.8, tag: 'basalt', camera: s > 2.1 });
    }
    parent.add(instancedMesh(basaltCragGeometry(seed), toonMat(col), ts, { outline: 0.04, outlineColor: OUT_DARK }));
  }

  // 5. Swaying Abyssal Ribbon-Vines & Bioluminescent Glow-Reeds
  const vineMat = applySway(toonMat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, emissive: 0x0d5c62, emissiveIntensity: 0.5, unique: true }), 0.12, 1.05);
  const vines = [];
  for (let i = 0; i < 125; i++) {
    const a = rng.float(0, Math.PI * 2), d = i < 75 ? rng.float(72, 94) : rng.float(18, 72);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 1.1)) continue;
    vines.push({ x, y: heightAt(x, z) - 0.1, z, ry: rng.float(0, 6.28), s: d > 72 ? rng.float(1.2, 2.0) : rng.float(0.75, 1.25) });
  }
  parent.add(instancedMesh(abyssVineGeometry(), vineMat, vines, { shadow: false }));

  const reedMat = applySway(toonMat(0xffffff, { vertexColors: true, emissive: 0x18888e, emissiveIntensity: 0.65, unique: true }), 0.22, 1.65);
  const reeds = [];
  for (let i = 0; i < 280; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(9, 90);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 0.7)) continue;
    reeds.push({ x, y: heightAt(x, z) - 0.02, z, ry: rng.float(0, 6.28), s: rng.float(0.85, 1.65) });
  }
  parent.add(instancedMesh(glowReedGeometry(), reedMat, reeds, { shadow: false }));
}

export function buildDarkMap({ colliders, heightAt, playerStart }) {
  const root = new THREE.Group();
  root.name = 'TheDarkMap';
  const animated = [];
  const lampMaterials = [];

  // ---- Terrain ----
  const terrain = buildTerrain('dark');
  root.add(terrain);

  // ---- Causeway Roads & Glowing Objective Forecourt Rings ----
  const causewayMat = (len, y) => {
    const t = abyssRoadTexture().clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, len / 9);
    const m = toonMat(0xffffff, { map: t, emissive: 0x0b2a36, emissiveIntensity: 0.48, unique: true, steps: 4 });
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2 + Math.round((0.03 - y) * 1000) * 2; // crossing roads are a few mm apart: push the lower one back
    return applyCaustics(m, 0.16, [0.22, 0.94, 1.0], 0.5);
  };
  const addCauseway = (ax, az, bx, bz, hw, y = 0.024) => {
    const len = Math.hypot(bx - ax, bz - az);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, len), causewayMat(len, y));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(bx - ax, bz - az);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((ax + bx) / 2, y, (az + bz) / 2);
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  addCauseway(ROAD.xMin + 8, ROAD.z, ROAD.xMax - 8, ROAD.z, ROAD.halfWidth, 0.03);
  addCauseway(CROSS_ROAD.x, CROSS_ROAD.zMin + 6, CROSS_ROAD.x, CROSS_ROAD.zMax - 6, CROSS_ROAD.halfWidth, 0.024);
  addCauseway(42, -60, 42, 56, 3.6, 0.022);
  addCauseway(-45, -60, 43, -60, 3.8, 0.023);
  addCauseway(-45, 54, 44, 54, 3.6, 0.022);

  // Luminous basalt plaza discs at the 3 mission objectives & central spawn plaza
  for (const [px, pz, rad, col] of [
    [58, 0, 10.5, 0x32f5ff],
    [-12, -60, 11.5, 0xffb832],
    [-46, 50, 10.5, 0xff6e28],
  ]) {
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(rad, 36),
      toonMat(0x212c46, { emissive: 0x0a162a, emissiveIntensity: 0.4, steps: 4 }),
    );
    pad.material.polygonOffset = true; pad.material.polygonOffsetFactor = -3; pad.material.polygonOffsetUnits = -3;
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.034, pz);
    pad.receiveShadow = true;
    root.add(pad);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad - 0.75, rad - 0.2, 40),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, 0.044, pz);
    ring.userData.noShadow = true;
    root.add(ring);
  }

  // ---- Central District Landmarks ----
  const watchtower = buildAbyssWatchtower(colliders, 0, -19, animated, lampMaterials);
  const pod = buildBathyspherePod(colliders, -21, -18, 0.2, lampMaterials);
  const reliquary = buildLeviathanReliquary(colliders, 21, -18, -0.2, animated, lampMaterials);
  root.add(watchtower, pod, reliquary);
  root.add(buildDeepCanteen(colliders, 6, 23, Math.PI, lampMaterials));
  root.add(buildPressureSilo(colliders, -20, 22, { body: 0x25334e, glow: 0x36f5ff, height: 8.8 }, lampMaterials));
  root.add(buildPressureSilo(colliders, 26, 22, { body: 0x2c2748, glow: 0xd254ff, height: 7.8, radius: 2.2 }, lampMaterials));
  root.add(buildSignPost(colliders, -9.5, 6.5, 0, ['THE DARK'], {
    bg: '#141e38', fg: '#62fbff', border: '#2ce8ff', postColor: 0x2a3652, capColor: 0x32f5ff,
    outlineColor: OUT_DARK, emissive: 0x103c4e, emissiveIntensity: 0.55,
  }));

  // ---- East District: Biolume Jellyfish Dome (Objective 1 at 58, 0) ----
  root.add(buildBiolumeDome(colliders, 75, 0, animated, lampMaterials));
  root.add(buildPressureSilo(colliders, 63, -16, { body: 0x242e4b, glow: 0xff48d2, height: 7.2, radius: 2.0 }, lampMaterials));
  root.add(buildPressureSilo(colliders, 63, 16, { body: 0x242e4b, glow: 0x38f7ff, height: 7.2, radius: 2.0 }, lampMaterials));
  root.add(buildSignPost(colliders, 49, -6.8, -0.35, ['BIOLUME DOME'], {
    bg: '#2c1248', fg: '#78fbff', border: '#ff4ad4', postColor: 0x2a3652, capColor: 0xff4ad4,
    outlineColor: OUT_DARK, emissive: 0x3c1256, emissiveIntensity: 0.55,
  }));

  // ---- North District: Colossal Angler Maw Monolith (Objective 2 at -12, -60) ----
  root.add(buildAnglerMonolith(colliders, -12, -76, 0, animated, lampMaterials));
  root.add(buildPressureSilo(colliders, -30, -70, { body: 0x262942, glow: 0xffbe32, height: 8.0, radius: 2.1 }, lampMaterials));
  root.add(buildPressureSilo(colliders, 6, -70, { body: 0x262942, glow: 0xffbe32, height: 8.0, radius: 2.1 }, lampMaterials));
  root.add(buildSignPost(colliders, -1.5, -52.5, 0, ['ANGLER SHRINE'], {
    bg: '#36210c', fg: '#ffe794', border: '#ffae2b', postColor: 0x2a3652, capColor: 0xffb832,
    outlineColor: OUT_DARK, emissive: 0x4e2d0c, emissiveIntensity: 0.55,
  }));

  // ---- Southwest District: Hydrothermal Magma Forge (Objective 3 at -46, 50) ----
  root.add(buildThermalForge(colliders, -64, 54, animated, lampMaterials));
  root.add(buildPressureSilo(colliders, -58, 34, { body: 0x2b2436, glow: 0xff7626, height: 7.5, radius: 2.1 }, lampMaterials));
  root.add(buildSignPost(colliders, -37.5, 43.5, -0.45, ['THERMAL FORGE'], {
    bg: '#3d160c', fg: '#ffd98e', border: '#ff6e24', postColor: 0x2a3652, capColor: 0xff6e24,
    outlineColor: OUT_DARK, emissive: 0x521b0c, emissiveIntensity: 0.55,
  }));

  // ---- Southeast District: Sunken Research Sub & Sonar Array ----
  root.add(buildSonarSub(colliders, 48, 60, -0.48, animated, lampMaterials));
  root.add(buildSignPost(colliders, 33, 47.5, 0.35, ['SONAR ARRAY'], {
    bg: '#0f3324', fg: '#92ffbe', border: '#38e884', postColor: 0x2a3652, capColor: 0x38e884,
    outlineColor: OUT_DARK, emissive: 0x10442c, emissiveIntensity: 0.55,
  }));

  // ---- West Terminus: Abyssal Rift Obelisk ----
  root.add(buildRiftObelisk(colliders, -82, 0, animated, lampMaterials));
  root.add(buildSignPost(colliders, -68, 6.8, 0.25, ['RIFT OBELISK'], {
    bg: '#1c1642', fg: '#9ef8ff', border: '#9c58ff', postColor: 0x2a3652, capColor: 0x9c58ff,
    outlineColor: OUT_DARK, emissive: 0x2a1a5e, emissiveIntensity: 0.55,
  }));

  // ---- Angler-Lure Streetlamps along Causeways ----
  buildAnglerStreetlamps(root, colliders, heightAt, [
    [-28, -6.4, -Math.PI / 2], [28, -6.4, -Math.PI / 2],
    [-16, 6.4, Math.PI / 2], [16, 6.4, Math.PI / 2],
    [46, -6.4, -Math.PI / 2], [46, 6.4, Math.PI / 2],
    [-58, -6.4, -Math.PI / 2], [-58, 6.4, Math.PI / 2],
    [-38.2, -22, Math.PI], [-38.2, -44, Math.PI], [-38.2, 22, Math.PI], [-38.2, 36, Math.PI],
    [47.4, -22, 0], [47.4, -44, 0], [47.4, 22, 0], [47.4, 38, 0],
    [-26, -54.2, Math.PI / 2], [16, -54.2, Math.PI / 2],
    [-20, 48.4, -Math.PI / 2], [16, 48.4, -Math.PI / 2],
  ], lampMaterials);

  // ---- Natural Abyssal Props (strictly avoiding causeways, lots, colliders, pearls & spawn) ----
  const segDist = (px, pz, ax, az, bx, bz) => {
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    let t = l2 > 1e-6 ? ((px - ax) * vx + (pz - az) * vz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
  };
  const avoid = (x, z, margin) => {
    if (Math.abs(z - ROAD.z) < ROAD.halfWidth + 2.2 + margin) return true;
    if (Math.abs(x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth + 2.0 + margin) return true;
    for (const rc of DARK_CORRIDORS) {
      if (segDist(x, z, rc.ax, rc.az, rc.bx, rc.bz) < rc.halfWidth + 2.0 + margin) return true;
    }
    for (const f of DARK_LOTS) {
      if (Math.hypot(x - f.x, z - f.z) < f.r + margin) return true;
    }
    if (Math.hypot(x - playerStart.x, z - playerStart.z) < 7.5 + margin) return true;
    return colliders.blocked(x, z, margin);
  };
  buildDarkProps(root, colliders, heightAt, avoid, lampMaterials);

  return {
    group: root,
    terrain,
    animated,
    lampMaterials,
    objectives: DARK_OBJECTIVES,
    vents: DARK_VENTS,
    heroRefs: { urchin: pod, buoy: watchtower, shell: reliquary },
  };
}
