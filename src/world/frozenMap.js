// Third permanent map: "The Frozen Night" — an eerie, festive snow-blanketed underwater Christmas village.
// All geometry, textures, and particle systems are procedural and original.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, applySway, applyCaustics, twoSidedPanel } from '../render/toon.js';
import { buildTerrain, ROAD, CROSS_ROAD } from './terrain.js';
import { textTexture, instancedMesh, buildSignPost } from './landmarks.js';
import { RNG } from '../core/rng.js';

const OUT_FROST = 0x10182c;
const texCache = new Map();

export const FROZEN_CORRIDORS = [
  { ax: -44, az: -52, bx: 44, bz: -52, halfWidth: 3.8 },   // North Kringle Ring Road
  { ax: 44, az: -52, bx: 44, bz: 46, halfWidth: 3.8 },     // East Workshop-to-Market Boulevard
  { ax: -44, az: 46, bx: 44, bz: 46, halfWidth: 3.8 },     // South Frost Ring Road
  { ax: 0, az: -52, bx: 0, bz: 46, halfWidth: 3.6 },       // Central Meridian Avenue
  { ax: 44, az: -14, bx: 64, bz: -34, halfWidth: 3.0 },    // Workshop Back Alley to Hidden Ice Cellar
  { ax: -44, az: 18, bx: -66, bz: 18, halfWidth: 3.0 },    // West Escape Spur to Underground Frost Vault
];

export const FROZEN_LOTS = [
  // Player Spawn (0, 7) — kept completely clear with r=10
  { x: 0, z: 7, r: 10 },
  // Central Frost Plaza & Giant Haunted Christmas Tree
  { x: 0, z: -18, r: 13 },
  // East: Toy Workshop Courtyard (Objective 1) & Abandoned Gift Workshop
  { x: 44, z: 2, r: 10 },
  { x: 52, z: -14, r: 12 },
  // North: Kringle Cabin Clearing (Objective 2) & Suspicious Kringle Cabin + rear present clearing
  { x: -12, z: -52, r: 10 },
  { x: -26, z: -58, r: 11 },
  { x: -34, z: -67, r: 5.5 },
  // Southwest: Frozen Lake & Pier (Objective 3)
  { x: -44, z: 44, r: 22 },
  { x: -44, z: 28, r: 9 },
  // Southeast: Abandoned Festive Market & eastern nook
  { x: 42, z: 46, r: 16 },
  { x: 56, z: 46, r: 5.5 },
  // West: Frozen Residential Street (3 winter cottages + back alleyway)
  { x: -58, z: -24, r: 8 },
  { x: -58, z: -10, r: 8 },
  { x: -58, z: 9.5, r: 8 },
  { x: -66, z: -17, r: 5.5 },
  // Secret Alcoves
  { x: 66, z: -34, r: 9 },
  { x: -68, z: 18, r: 9 },
];

export const FROZEN_OBJECTIVES = [
  { x: 44, z: 2, name: 'Toy Workshop Courtyard' },
  { x: -12, z: -52, name: 'Kringle Cabin Clearing' },
  { x: -44, z: 28, name: 'Frozen Lake Pier' },
];

export const FROZEN_VENTS = [
  { x: -12, z: -18 }, { x: 12, z: -18 },
  { x: 52, z: -4 }, { x: 64, z: -28 },
  { x: -22, z: -48 }, { x: -44, z: 44 },
  { x: 42, z: 46 }, { x: -62, z: 18 },
];

export const FROZEN_PRESENTS = [
  { id: 'present-ice-cellar', x: 66, z: -34, hint: 'Tucked inside the Hidden Ice Cellar behind the Toy Workshop' },
  { id: 'present-frost-vault', x: -68, z: 18, hint: 'Hidden beneath the Underground Frost Vault Archway in the west' },
  { id: 'present-frozen-lake', x: -44, z: 54, hint: 'Left out on the southern cracked ice of the Frozen Lake' },
  { id: 'present-kringle-back', x: -34, z: -67, hint: 'Dropped in the snowy clearing behind Suspicious Kringle Cabin' },
  { id: 'present-market-nook', x: 56, z: 46, hint: 'Stashed behind the eastern stalls of the Abandoned Festive Market' },
  { id: 'present-cottage-alley', x: -66, z: -17, hint: 'Tucked in the snowy alleyway behind Frozen Residential Street' },
];

// ---------------------------------------------------------------------------
// Helpers & Procedural Winter Textures (with headless Node DataTexture fallbacks)
// ---------------------------------------------------------------------------
function mergeClean(parts) {
  const geo = mergeColored(parts);
  const seen = new Set();
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i].geo;
    if (g && !seen.has(g)) {
      seen.add(g);
      g.dispose();
    }
  }
  return geo;
}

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

function makeFallbackTex(r, g, b, a = 255) {
  const dt = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  dt.needsUpdate = true;
  return dt;
}

function frostRoadTexture() {
  if (texCache.has('frost-road')) return texCache.get('frost-road');
  if (typeof document === 'undefined') {
    const dt = makeFallbackTex(150, 174, 204, 255);
    texCache.set('frost-road', dt);
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#5f7390';
  g.fillRect(0, 0, 256, 512);
  const rng = new RNG(1225);

  // Frosted cobblestone courses
  const rows = 16, rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 20;
    for (let x = -20; x < 260; x += 42) {
      g.fillStyle = rng.pick(['#697f9e', '#586c8a', '#748cab', '#617694']);
      g.fillRect(x + off + 2, r * rh + 2, 38, rh - 4);
    }
  }
  // Snowdrifts encroaching on both curbs
  for (let i = 0; i < 65; i++) {
    const side = i % 2 === 0 ? rng.float(0, 44) : rng.float(212, 256);
    const y = rng.float(0, 512);
    const rad = rng.float(14, 34);
    const grd = g.createRadialGradient(side, y, 2, side, y, rad);
    grd.addColorStop(0, 'rgba(232,244,255,0.88)');
    grd.addColorStop(1, 'rgba(232,244,255,0)');
    g.fillStyle = grd;
    g.fillRect(side - rad, y - rad, rad * 2, rad * 2);
  }
  // Crisp snow kerbs & icy-gold festive runner dashes
  g.fillStyle = '#d9ecff';
  g.fillRect(0, 0, 16, 512);
  g.fillRect(240, 0, 16, 512);
  g.fillStyle = '#8ec8ff';
  g.fillRect(16, 0, 4, 512);
  g.fillRect(236, 0, 4, 512);
  g.fillStyle = 'rgba(255,226,158,0.68)';
  for (let y = 24; y < 512; y += 128) g.fillRect(124, y, 8, 56);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set('frost-road', t);
  return t;
}

function frozenIceTexture() {
  if (texCache.has('frozen-ice')) return texCache.get('frozen-ice');
  if (typeof document === 'undefined') {
    const dt = makeFallbackTex(130, 210, 240, 255);
    texCache.set('frozen-ice', dt);
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const cx = 256, cy = 256;
  const grd = g.createRadialGradient(cx, cy, 18, cx, cy, 256);
  grd.addColorStop(0, '#5db8dc');
  grd.addColorStop(0.55, '#7fd0ec');
  grd.addColorStop(0.85, '#b6e6f8');
  grd.addColorStop(1, '#dceff8');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);

  const rng = new RNG(777);
  // Subtle frozen air pockets & specular frost sheen patches
  for (let i = 0; i < 90; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(0, 220);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = rng.float(8, 34);
    const p = g.createRadialGradient(x, y, 0, x, y, r);
    p.addColorStop(0, rng.chance(0.55) ? 'rgba(235,250,255,0.45)' : 'rgba(26,74,116,0.28)');
    p.addColorStop(1, 'rgba(200,240,255,0)');
    g.fillStyle = p;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Dramatic radial and spiderweb ice fractures
  for (let k = 0; k < 22; k++) {
    let x = cx + rng.float(-150, 150), y = cy + rng.float(-150, 150);
    let ang = rng.float(0, Math.PI * 2);
    g.beginPath();
    g.moveTo(x, y);
    const segs = rng.int(4, 9);
    for (let s = 0; s < segs; s++) {
      ang += rng.float(-0.65, 0.65);
      const len = rng.float(18, 46);
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      g.lineTo(x, y);
    }
    g.strokeStyle = 'rgba(22,62,102,0.58)';
    g.lineWidth = rng.float(2.2, 3.6);
    g.stroke();
    g.strokeStyle = 'rgba(236,252,255,0.82)';
    g.lineWidth = 1.2;
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set('frozen-ice', t);
  return t;
}

function candyStripeTexture() {
  if (texCache.has('candy-stripe')) return texCache.get('candy-stripe');
  if (typeof document === 'undefined') {
    const dt = makeFallbackTex(220, 48, 56, 255);
    texCache.set('candy-stripe', dt);
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f2f6fb';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#c82032';
  for (let i = -128; i < 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + 15, 0);
    g.lineTo(i + 143, 128); g.lineTo(i + 128, 128);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set('candy-stripe', t);
  return t;
}

function awningStripeTexture() {
  if (texCache.has('awning-stripe')) return texCache.get('awning-stripe');
  if (typeof document === 'undefined') {
    const dt = makeFallbackTex(205, 42, 52, 255);
    texCache.set('awning-stripe', dt);
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 === 0 ? '#b82230' : '#eef5fb';
    g.fillRect(i * 32, 0, 32, 128);
  }
  // Snow frosting along the upper half of awning
  const grd = g.createLinearGradient(0, 0, 0, 68);
  grd.addColorStop(0, 'rgba(236,247,255,0.92)');
  grd.addColorStop(1, 'rgba(236,247,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 70);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set('awning-stripe', t);
  return t;
}

function snowflakeTexture() {
  if (texCache.has('snowflake')) return texCache.get('snowflake');
  if (typeof document === 'undefined') {
    const dt = makeFallbackTex(240, 248, 255, 220);
    texCache.set('snowflake', dt);
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(220,242,255,0.85)');
  grd.addColorStop(1, 'rgba(200,232,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set('snowflake', t);
  return t;
}

// ---------------------------------------------------------------------------
// Snowfall Particle System (500 particles, zero per-frame allocations)
// ---------------------------------------------------------------------------
function buildSnowfall(parent, count = 500) {
  const rng = new RNG(1224);
  const positions = new Float32Array(count * 3);
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const pz = new Float32Array(count);
  const vy = new Float32Array(count);
  const drift = new Float32Array(count);
  const phase = new Float32Array(count);
  const span = 58;
  const span2 = span * 2;

  for (let i = 0; i < count; i++) {
    px[i] = rng.float(-span, span);
    py[i] = rng.float(0.2, 30);
    pz[i] = rng.float(-span, span);
    vy[i] = rng.float(1.15, 2.85);
    drift[i] = rng.float(0.35, 1.25);
    phase[i] = rng.float(0, Math.PI * 2);
    positions[i * 3] = px[i];
    positions[i * 3 + 1] = py[i];
    positions[i * 3 + 2] = pz[i];
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);
  geo.setDrawRange(0, count);

  const mat = new THREE.PointsMaterial({
    map: snowflakeTexture(),
    color: 0xeaf6ff,
    size: 0.42,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    sizeAttenuation: true,
    fog: true,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'snowfall';
  points.frustumCulled = false;
  points.userData.noShadow = true;
  parent.add(points);

  let activeCount = count;
  return {
    points,
    mat,
    count,
    setDensity(scale = 1) {
      const s = Math.max(0, Math.min(1, Number.isFinite(scale) ? scale : 1));
      activeCount = Math.round(count * s);
      geo.setDrawRange(0, activeCount);
    },
    update(dt, t, focus) {
      if (activeCount <= 0) return;
      const fx = focus?.x ?? 0;
      const fz = focus?.z ?? 0;
      const arr = posAttr.array;
      const clampedDt = dt > 0.1 ? 0.1 : dt;
      for (let i = 0; i < activeCount; i++) {
        let y = py[i] - vy[i] * clampedDt;
        if (y < 0.15) {
          y += 29.85;
        }
        py[i] = y;

        // Keep particles wrapped seamlessly around the focus position
        let dx = px[i] - fx;
        if (dx > span) px[i] -= span2;
        else if (dx < -span) px[i] += span2;

        let dz = pz[i] - fz;
        if (dz > span) pz[i] -= span2;
        else if (dz < -span) pz[i] += span2;

        const ph = phase[i];
        const dr = drift[i];
        arr[i * 3] = px[i] + Math.sin(t * 0.85 + ph + y * 0.18) * dr;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = pz[i] + Math.cos(t * 0.72 + ph * 1.3 + y * 0.15) * dr;
      }
      posAttr.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------
// Landmark 1: Central Frost Plaza & Giant Haunted Christmas Tree at (0, -18)
// ---------------------------------------------------------------------------
function buildGiantChristmasTree(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'GiantChristmasTree';

  const PINE_DARK = 0x16382c, PINE_MID = 0x1e4d3a, SNOW = 0xdfeffa, BARK = 0x3b261b;
  const parts = [
    // Snow-blanketed stone tree plinth & gnarled dark trunk
    { geo: new THREE.CylinderGeometry(4.1, 4.45, 0.72, 28), color: 0x3f4e66, pos: [0, 0.36, 0] },
    { geo: new THREE.TorusGeometry(4.15, 0.26, 8, 28), color: SNOW, pos: [0, 0.74, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.95, 1.35, 3.8, 14), color: BARK, pos: [0, 2.2, 0] },
  ];

  // 5 towering multi-tier snow-dusted spruce boughs
  const tiers = [
    { y: 4.9, r: 5.5, h: 4.5, col: PINE_DARK },
    { y: 7.9, r: 4.65, h: 4.2, col: PINE_MID },
    { y: 10.7, r: 3.75, h: 3.9, col: PINE_DARK },
    { y: 13.3, r: 2.8, h: 3.5, col: PINE_MID },
    { y: 15.6, r: 1.85, h: 3.1, col: PINE_DARK },
  ];
  for (let i = 0; i < tiers.length; i++) {
    const tr = tiers[i];
    parts.push({ geo: new THREE.ConeGeometry(tr.r, tr.h, 14), color: tr.col, pos: [0, tr.y, 0], rot: [0, i * 0.24, 0] });
    // Snow-dusted cap slightly elevated on each tier
    parts.push({ geo: new THREE.ConeGeometry(tr.r * 0.88, tr.h * 0.56, 14), color: SNOW, pos: [0, tr.y + tr.h * 0.22, 0], rot: [0, i * 0.24 + 0.12, 0] });
  }

  // Wrapped presents piled around the base (strictly inside r <= 3.9m collider)
  const giftColors = [
    [0xc82233, 0xf2c84b], [0x1c7a4e, 0xd82a3a], [0x2c68b8, 0xe8f4ff],
    [0x8a2878, 0xffd25a], [0xd45a22, 0xf2f6fa], [0x1f7e7a, 0xffcf56],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const dist = i % 2 === 0 ? 2.65 : 3.35;
    const bw = i % 3 === 0 ? 1.15 : 0.88;
    const bh = i % 2 === 0 ? 0.95 : 0.72;
    const [boxCol, ribCol] = giftColors[i % giftColors.length];
    const gx = Math.cos(a) * dist, gz = Math.sin(a) * dist;
    const gy = 0.72 + bh * 0.5;
    parts.push({ geo: new THREE.BoxGeometry(bw, bh, bw), color: boxCol, pos: [gx, gy, gz], rot: [0, a + 0.4, 0] });
    parts.push({ geo: new THREE.BoxGeometry(bw + 0.05, bh + 0.04, bw * 0.18), color: ribCol, pos: [gx, gy, gz], rot: [0, a + 0.4, 0] });
    parts.push({ geo: new THREE.BoxGeometry(bw * 0.18, bh + 0.04, bw + 0.05), color: ribCol, pos: [gx, gy, gz], rot: [0, a + 0.4, 0] });
  }

  const treeMesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(treeMesh, 0.055, OUT_FROST);
  group.add(treeMesh);

  // Giant metallic ornaments hanging around the boughs
  const ornParts = [];
  const ornCols = [0xe62b3b, 0xffca40, 0x38d9ff, 0xe8f2ff, 0xb83eff];
  for (let ti = 0; ti < tiers.length - 1; ti++) {
    const tr = tiers[ti];
    const n = 8 - ti;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + ti * 0.52;
      const rad = tr.r * 0.86;
      const oy = tr.y - tr.h * 0.34;
      ornParts.push({
        geo: new THREE.SphereGeometry(0.36 - ti * 0.03, 12, 10),
        color: ornCols[(ti * 3 + j) % ornCols.length],
        pos: [Math.cos(a) * rad, oy, Math.sin(a) * rad],
      });
    }
  }
  const ornMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x30242c, emissiveIntensity: 0.45, unique: true });
  lampMaterials.push({ mat: ornMat, base: 0.3, night: 0.65 });
  const ornMesh = new THREE.Mesh(mergeClean(ornParts), ornMat);
  addOutline(ornMesh, 0.02, OUT_FROST);
  group.add(ornMesh);

  // Spiraling glowing multi-color string lights (2 alternating banks for blink animation)
  const bankA = [], bankB = [];
  const bulbColsA = [0xff364a, 0xffd242];
  const bulbColsB = [0x36ff88, 0x4ae8ff];
  for (let i = 0; i < 64; i++) {
    const u = i / 63;
    const angle = u * Math.PI * 12;
    const y = 3.1 + u * 13.3;
    const r = (5.25 * (1 - u * 0.78)) + 0.16;
    const target = i % 2 === 0 ? bankA : bankB;
    const cols = i % 2 === 0 ? bulbColsA : bulbColsB;
    target.push({
      geo: new THREE.SphereGeometry(0.18, 8, 6),
      color: cols[(i >> 1) % cols.length],
      pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
    });
  }
  const lightMatA = toonMat(0xffffff, { vertexColors: true, emissive: 0xff6a3c, emissiveIntensity: 1.25, unique: true });
  const lightMatB = toonMat(0xffffff, { vertexColors: true, emissive: 0x38ffaa, emissiveIntensity: 1.25, unique: true });
  lampMaterials.push({ mat: lightMatA, base: 0.85, night: 1.45 });
  lampMaterials.push({ mat: lightMatB, base: 0.85, night: 1.45 });
  const meshA = new THREE.Mesh(mergeClean(bankA), lightMatA);
  const meshB = new THREE.Mesh(mergeClean(bankB), lightMatB);
  meshA.userData.noShadow = true;
  meshB.userData.noShadow = true;
  group.add(meshA, meshB);
  animated.push({ type: 'blink', obj: meshA, speed: 2.2, phase: 0 });
  animated.push({ type: 'blink', obj: meshB, speed: 2.2, phase: Math.PI });

  // Twisted eerie glowing golden star topper
  const starTopper = new THREE.Group();
  starTopper.position.set(0, 17.85, 0);
  const starParts = [
    { geo: new THREE.OctahedronGeometry(0.75, 0), color: 0xffe46b, pos: [0, 0, 0], rot: [0, 0, 0.14] },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    starParts.push({
      geo: new THREE.ConeGeometry(0.24, 1.35, 5),
      color: 0xffc832,
      pos: [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0],
      rot: [0, 0, a - Math.PI / 2 + 0.12],
    });
  }
  const starMat = toonMat(0xfff08a, { vertexColors: true, emissive: 0xffb422, emissiveIntensity: 1.35, unique: true });
  lampMaterials.push({ mat: starMat, base: 0.95, night: 1.6 });
  const starMesh = new THREE.Mesh(mergeClean(starParts), starMat);
  starMesh.userData.noShadow = true;
  starTopper.add(starMesh);

  // Outer twisted golden halo ring around the star
  const starHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.08, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffe27a }),
  );
  starHalo.rotation.x = 0.55;
  starHalo.rotation.z = 0.28;
  starHalo.userData.noShadow = true;
  starTopper.add(starHalo);
  group.add(starTopper);
  animated.push({ type: 'spin', obj: starTopper, axis: 'y', speed: 0.75 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 4.45, { yMax: 19.5, tag: 'christmastree' });

  // Candy-cane border posts circling the Frost Plaza (wide clear openings at N, S, E, W!)
  const caneGeo = candyCaneGeometry();
  const caneMat = toonMat(0xffffff, { vertexColors: true });
  const postAngles = [0.5, 1.07, 2.07, 2.64, 3.64, 4.21, 5.21, 5.78];
  const caneTransforms = [];
  for (const a of postAngles) {
    const px = x + Math.cos(a) * 10.6;
    const pz = z + Math.sin(a) * 10.6;
    caneTransforms.push({ x: px, y: 0, z: pz, ry: -a + Math.PI / 2, s: 1.15 });
    colliders.addCircle(px, pz, 0.34, { yMax: 3.4, tag: 'candycane', camera: false });
  }
  const plazaCanes = instancedMesh(caneGeo, caneMat, caneTransforms, { outline: 0.025, outlineColor: OUT_FROST });
  plazaCanes.position.set(-x, 0, -z); // counteract group offset so world coords match
  group.add(plazaCanes);

  return group;
}

// ---------------------------------------------------------------------------
// Landmark 2: Abandoned Gift Workshop at (52, -14)
// ---------------------------------------------------------------------------
function buildGiftWorkshop(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'GiftWorkshop';
  const TIMBER = 0x3a2620, DARK_WOOD = 0x251715, STONE = 0x4c5a70, ROOF = 0x233548, SNOW = 0xe4f3fc;

  // Main dark-timber hall + snow-laden gable roof + chimney + wooden crates & conveyor ramp
  const roofPrism = new THREE.CylinderGeometry(5.6, 5.6, 13.6, 3);
  roofPrism.rotateZ(Math.PI / 2);
  roofPrism.scale(1, 0.68, 1.04);

  const snowCap = new THREE.CylinderGeometry(5.85, 5.85, 13.8, 3);
  snowCap.rotateZ(Math.PI / 2);
  snowCap.scale(1, 0.52, 1.06);

  const parts = [
    // Stone foundation + timber body
    { geo: new THREE.BoxGeometry(13.2, 1.1, 9.2), color: STONE, pos: [0, 0.55, 0] },
    { geo: new THREE.BoxGeometry(12.6, 5.2, 8.6), color: TIMBER, pos: [0, 3.6, 0] },
    // Timber pilasters
    { geo: new THREE.BoxGeometry(0.45, 5.4, 8.85), color: DARK_WOOD, pos: [-6.15, 3.6, 0] },
    { geo: new THREE.BoxGeometry(0.45, 5.4, 8.85), color: DARK_WOOD, pos: [6.15, 3.6, 0] },
    { geo: new THREE.BoxGeometry(0.45, 5.4, 8.85), color: DARK_WOOD, pos: [-2.4, 3.6, 0] },
    { geo: new THREE.BoxGeometry(0.45, 5.4, 8.85), color: DARK_WOOD, pos: [2.4, 3.6, 0] },
    // Pitched roof + snow layer
    { geo: roofPrism, color: ROOF, pos: [0, 7.65, 0] },
    { geo: snowCap, color: SNOW, pos: [0, 8.35, 0] },
    // Tall stone chimney + snow crown
    { geo: new THREE.BoxGeometry(1.75, 5.6, 1.75), color: STONE, pos: [4.5, 9.5, -2.0] },
    { geo: new THREE.BoxGeometry(2.1, 0.45, 2.1), color: SNOW, pos: [4.5, 12.4, -2.0] },
    // Heavy double front workshop doors
    { geo: new THREE.BoxGeometry(3.2, 3.5, 0.35), color: 0x4b1d22, pos: [0, 2.55, 4.35] },
    { geo: new THREE.BoxGeometry(3.7, 0.55, 0.9), color: SNOW, pos: [0, 4.55, 4.55] },
    // Toy conveyor chute & wooden gift crates tucked along the front-west loading apron
    { geo: new THREE.BoxGeometry(2.4, 0.25, 3.8), color: 0x495366, pos: [-4.4, 1.4, 4.7], rot: [0.36, 0, 0] },
    { geo: new THREE.BoxGeometry(1.15, 1.15, 1.15), color: 0x8a5b32, pos: [-4.8, 0.65, 5.3], rot: [0, 0.2, 0] },
    { geo: new THREE.BoxGeometry(0.92, 0.92, 0.92), color: 0xc22834, pos: [-3.5, 0.52, 5.1], rot: [0, -0.35, 0] },
    { geo: new THREE.BoxGeometry(0.75, 0.75, 0.75), color: 0x227848, pos: [-4.6, 1.6, 5.2], rot: [0, 0.4, 0] },
    { geo: new THREE.BoxGeometry(1.2, 1.0, 1.1), color: 0x7c4e2a, pos: [4.4, 0.55, 5.0], rot: [0, -0.15, 0] },
  ];
  // Icicles dangling along front & back eaves
  for (let ix = -5.6; ix <= 5.6; ix += 1.4) {
    parts.push({ geo: new THREE.ConeGeometry(0.11, 0.75, 5), color: 0xbef0ff, pos: [ix, 5.9, 4.7], rot: [Math.PI, 0, 0] });
    parts.push({ geo: new THREE.ConeGeometry(0.11, 0.75, 5), color: 0xbef0ff, pos: [ix, 5.9, -4.7], rot: [Math.PI, 0, 0] });
  }
  const mainMesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mainMesh, 0.05, OUT_FROST);
  group.add(mainMesh);

  // Giant striped candy-cane columns flanking the front facade
  const colGeo = new THREE.CylinderGeometry(0.42, 0.46, 5.8, 14);
  const colTex = candyStripeTexture().clone();
  colTex.needsUpdate = true;
  colTex.repeat.set(1, 3);
  const colMat = toonMat(0xffffff, { map: colTex, unique: true });
  for (const cx of [-2.35, 2.35]) {
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(cx, 3.2, 4.65);
    addOutline(col, 0.03, OUT_FROST);
    group.add(col);
  }

  // Glowing alternating crimson & emerald workshop windows
  const winParts = [
    { geo: new THREE.BoxGeometry(2.1, 2.0, 0.2), color: 0x3dff88, pos: [-4.3, 3.6, 4.35] },
    { geo: new THREE.BoxGeometry(2.1, 2.0, 0.2), color: 0xff3d4e, pos: [4.3, 3.6, 4.35] },
    { geo: new THREE.BoxGeometry(2.1, 1.8, 0.2), color: 0xff5a3c, pos: [-4.3, 3.6, -4.35] },
    { geo: new THREE.BoxGeometry(2.1, 1.8, 0.2), color: 0x3dff88, pos: [4.3, 3.6, -4.35] },
    { geo: new THREE.BoxGeometry(0.2, 1.9, 2.2), color: 0xffd04a, pos: [-6.35, 3.6, 0] },
    { geo: new THREE.BoxGeometry(0.2, 1.9, 2.2), color: 0x45f2ff, pos: [6.35, 3.6, 0] },
  ];
  const winMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x88ff99, emissiveIntensity: 0.95, unique: true });
  lampMaterials.push({ mat: winMat, base: 0.65, night: 1.3 });
  const winMesh = new THREE.Mesh(mergeClean(winParts), winMat);
  winMesh.userData.noShadow = true;
  group.add(winMesh);

  // Festive rooftop sign: TOY WORKSHOP
  const signTex = textTexture(['TOY WORKSHOP'], { w: 1024, h: 256, bg: '#16422c', fg: '#fff2c2', border: '#d92836' });
  const signMat = toonMat(0xffffff, { map: signTex, emissive: 0x2a5232, emissiveIntensity: 0.55, unique: true });
  lampMaterials.push({ mat: signMat, base: 0.4, night: 0.85 });
  const sign = twoSidedPanel(new THREE.PlaneGeometry(7.2, 1.75), signMat);
  sign.position.set(0, 7.6, 4.7);
  group.add(sign);

  place(group, x, z, rotY);
  colliders.addBox(x, z, 6.7, 5.4, rotY, { yMax: 12.5, tag: 'workshop' });
  return group;
}

// ---------------------------------------------------------------------------
// Landmark 3: Frozen Lake / Pond at (-44, 44) & Wooden Winter Pier at (-44, 28)
// ---------------------------------------------------------------------------
function buildFrozenLakeAndPier(colliders, lakeX, lakeZ, pierX, pierZ, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'FrozenLakeAndPier';

  // Deep frozen bed & embedded glowing ornaments underneath translucent cracked ice
  const R = 16.5;
  const baseIce = new THREE.Mesh(
    new THREE.CircleGeometry(R, 48),
    toonMat(0xaadff5, { map: frozenIceTexture(), emissive: 0x164c6e, emissiveIntensity: 0.42, unique: true, steps: 4 }),
  );
  baseIce.material.polygonOffset = true;
  baseIce.material.polygonOffsetFactor = -3;
  baseIce.material.polygonOffsetUnits = -3;
  baseIce.rotation.x = -Math.PI / 2;
  baseIce.position.set(lakeX, 0.035, lakeZ);
  baseIce.receiveShadow = true;
  applyCaustics(baseIce.material, 0.14, [0.48, 0.92, 1.0], 0.55);
  group.add(baseIce);

  // Embedded glowing Christmas ornaments frozen beneath the glossy ice surface
  const rng = new RNG(314);
  const embParts = [];
  const embColors = [0xff3448, 0xffcc38, 0x36ff98, 0x52e8ff, 0xd85aff];
  for (let i = 0; i < 22; i++) {
    const a = rng.float(0, Math.PI * 2);
    const d = rng.float(2.5, R - 2.6);
    const ox = lakeX + Math.cos(a) * d;
    const oz = lakeZ + Math.sin(a) * d;
    embParts.push({
      geo: new THREE.SphereGeometry(rng.float(0.32, 0.62), 10, 8),
      color: embColors[i % embColors.length],
      pos: [ox, 0.02, oz],
      scale: [1, 0.22, 1],
    });
  }
  const embMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x62cfff, emissiveIntensity: 0.85, unique: true });
  lampMaterials.push({ mat: embMat, base: 0.55, night: 1.15 });
  const embMesh = new THREE.Mesh(mergeClean(embParts), embMat);
  embMesh.userData.noShadow = true;
  group.add(embMesh);

  // Glossy translucent top glaze over the embedded ornaments (flat & walkable!)
  const glaze = new THREE.Mesh(
    new THREE.CircleGeometry(R - 0.15, 48),
    new THREE.MeshBasicMaterial({ color: 0xb8ecff, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  glaze.rotation.x = -Math.PI / 2;
  glaze.position.set(lakeX, 0.085, lakeZ);
  glaze.userData.noShadow = true;
  group.add(glaze);

  // Snow-rimmed ice edge ring (purely visual, walkable across entire perimeter)
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(R - 0.5, R + 1.2, 48),
    toonMat(0xddf0fb, { steps: 3 }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(lakeX, 0.045, lakeZ);
  rim.receiveShadow = true;
  group.add(rim);

  // Wooden Winter Pier jutting from north shore (z = 22.5) across (-44, 28) to z = 33.5
  const pier = new THREE.Group();
  pier.name = 'FrozenLakePier';
  const WOOD = 0x5c3e2a, WOOD_DARK = 0x3a261a, SNOW = 0xe2f1fb;
  const pierParts = [
    // Low walkable timber deck (y = 0.10, no blocking collider on deck so player walks smoothly onto ice!)
    { geo: new THREE.BoxGeometry(5.8, 0.16, 11.4), color: WOOD, pos: [0, 0.08, 0] },
    { geo: new THREE.BoxGeometry(6.1, 0.18, 0.32), color: WOOD_DARK, pos: [0, 0.16, 5.55] },
    { geo: new THREE.BoxGeometry(6.1, 0.18, 0.32), color: WOOD_DARK, pos: [0, 0.16, -5.55] },
    // Snow strips along pier edges
    { geo: new THREE.BoxGeometry(0.65, 0.12, 11.2), color: SNOW, pos: [-2.65, 0.2, 0] },
    { geo: new THREE.BoxGeometry(0.65, 0.12, 11.2), color: SNOW, pos: [2.65, 0.2, 0] },
  ];
  // Plank grooves
  for (let pz = -5.0; pz <= 5.0; pz += 0.9) {
    pierParts.push({ geo: new THREE.BoxGeometry(5.5, 0.03, 0.08), color: WOOD_DARK, pos: [0, 0.17, pz] });
  }
  // 6 wooden lantern pilings on outer edges (x = ±2.95, leaving 5.4m wide center lane around (-44, 28)!)
  const lanternParts = [];
  for (const sx of [-2.95, 2.95]) {
    for (const sz of [-4.6, 0.2, 5.0]) {
      const postH = sz === 5.0 ? 3.2 : 2.85;
      pierParts.push({ geo: new THREE.CylinderGeometry(0.2, 0.24, postH, 8), color: WOOD_DARK, pos: [sx, postH * 0.5, sz] });
      pierParts.push({ geo: new THREE.SphereGeometry(0.24, 8, 6), color: SNOW, pos: [sx, postH + 0.06, sz] });
      // Crossarm extending inward slightly for hanging frosted lantern
      const dir = sx < 0 ? 1 : -1;
      pierParts.push({ geo: new THREE.BoxGeometry(0.65, 0.1, 0.1), color: 0x243044, pos: [sx + dir * 0.32, postH - 0.25, sz] });
      lanternParts.push({ geo: new THREE.CylinderGeometry(0.18, 0.14, 0.42, 8), color: 0x9cf0ff, pos: [sx + dir * 0.56, postH - 0.58, sz] });
      colliders.addCircle(pierX + sx, pierZ + sz, 0.24, { yMax: postH + 0.3, tag: 'pierpost', camera: false });
    }
  }
  const pierMesh = new THREE.Mesh(mergeClean(pierParts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(pierMesh, 0.03, OUT_FROST);
  pier.add(pierMesh);

  const lanternMat = toonMat(0xb8f8ff, { vertexColors: true, emissive: 0x4ae0ff, emissiveIntensity: 1.1, unique: true });
  lampMaterials.push({ mat: lanternMat, base: 0.75, night: 1.4 });
  const lanternMesh = new THREE.Mesh(mergeClean(lanternParts), lanternMat);
  lanternMesh.userData.noShadow = true;
  pier.add(lanternMesh);

  place(pier, pierX, pierZ, 0);
  group.add(pier);

  return group;
}

// ---------------------------------------------------------------------------
// Landmark 4: Suspicious Kringle Cabin at (-26, -58)
// ---------------------------------------------------------------------------
function buildKringleCabin(colliders, x, z, rotY, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'KringleCabin';
  const LOG = 0x2c1e1a, LOG_ALT = 0x3b2822, ROOF = 0x1e2538, SNOW = 0xdfeefb, BRASS = 0x9c8248;

  const roofGeo = new THREE.CylinderGeometry(4.9, 4.9, 9.6, 3);
  roofGeo.rotateZ(Math.PI / 2);
  roofGeo.scale(1, 0.72, 1.0);

  const snowRoof = new THREE.CylinderGeometry(5.1, 5.1, 9.8, 3);
  snowRoof.rotateZ(Math.PI / 2);
  snowRoof.scale(1, 0.54, 1.02);

  const parts = [
    // Foundation & crooked dark log cabin walls
    { geo: new THREE.BoxGeometry(8.8, 0.85, 7.2), color: 0x394458, pos: [0, 0.42, 0] },
    { geo: new THREE.BoxGeometry(8.4, 4.2, 6.8), color: LOG, pos: [0, 2.85, 0], rot: [0, 0, 0.045] },
    // Horizontal log accents
    { geo: new THREE.BoxGeometry(8.7, 0.35, 7.05), color: LOG_ALT, pos: [0, 1.5, 0], rot: [0, 0, 0.04] },
    { geo: new THREE.BoxGeometry(8.7, 0.35, 7.05), color: LOG_ALT, pos: [0, 3.0, 0], rot: [0, 0, 0.05] },
    { geo: new THREE.BoxGeometry(8.7, 0.35, 7.05), color: LOG_ALT, pos: [0, 4.4, 0], rot: [0, 0, 0.06] },
    // Crooked snow-piled pitched roof
    { geo: roofGeo, color: ROOF, pos: [-0.15, 6.35, 0], rot: [0, 0, -0.055] },
    { geo: snowRoof, color: SNOW, pos: [-0.18, 7.0, 0], rot: [0, 0, -0.055] },
    // Leaning stone chimney
    { geo: new THREE.BoxGeometry(1.45, 5.2, 1.45), color: 0x3b4454, pos: [3.2, 7.2, -1.6], rot: [0.06, 0, -0.11] },
    { geo: new THREE.BoxGeometry(1.75, 0.38, 1.75), color: SNOW, pos: [3.48, 9.8, -1.46], rot: [0.06, 0, -0.11] },
    // Creepy front porch deck & crooked awning posts
    { geo: new THREE.BoxGeometry(4.6, 0.36, 1.8), color: LOG_ALT, pos: [0, 0.35, 4.2] },
    { geo: new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), color: LOG, pos: [-2.0, 2.1, 4.85], rot: [0, 0, -0.06] },
    { geo: new THREE.CylinderGeometry(0.14, 0.16, 3.4, 8), color: LOG, pos: [2.0, 2.1, 4.85], rot: [0, 0, 0.05] },
    { geo: new THREE.BoxGeometry(4.8, 0.35, 2.1), color: SNOW, pos: [0, 3.85, 4.3], rot: [0.16, 0, 0.04] },
    // Dark front door
    { geo: new THREE.BoxGeometry(1.65, 2.9, 0.25), color: 0x3d1418, pos: [0, 1.9, 3.46] },
    // Lopsided holiday wreath above door
    { geo: new THREE.TorusGeometry(0.68, 0.18, 8, 18), color: 0x1b5230, pos: [0.08, 3.15, 3.68], rot: [0, 0, 0.24] },
    { geo: new THREE.BoxGeometry(0.45, 0.25, 0.18), color: 0xc81e2e, pos: [0.22, 2.52, 3.82], rot: [0, 0, 0.28] },
    // Hanging tarnished brass bells under porch eaves
    { geo: new THREE.ConeGeometry(0.26, 0.44, 10), color: BRASS, pos: [-1.15, 3.32, 4.75], rot: [0, 0, 0.12] },
    { geo: new THREE.ConeGeometry(0.26, 0.44, 10), color: BRASS, pos: [1.15, 3.32, 4.75], rot: [0, 0, -0.14] },
  ];
  const cabinMesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(cabinMesh, 0.05, OUT_FROST);
  group.add(cabinMesh);

  // Eerie crimson/amber windows & porch lanterns
  const glowParts = [
    { geo: new THREE.BoxGeometry(1.5, 1.4, 0.18), color: 0xff5a2e, pos: [-2.6, 2.6, 3.45], rot: [0, 0, 0.04] },
    { geo: new THREE.BoxGeometry(1.5, 1.4, 0.18), color: 0xff3b3b, pos: [2.6, 2.6, 3.45], rot: [0, 0, 0.04] },
    { geo: new THREE.BoxGeometry(0.18, 1.4, 1.6), color: 0xff9238, pos: [-4.25, 2.7, 0] },
    { geo: new THREE.BoxGeometry(0.18, 1.4, 1.6), color: 0xff4238, pos: [4.25, 2.7, 0] },
    // Porch lanterns
    { geo: new THREE.SphereGeometry(0.24, 10, 8), color: 0xff7038, pos: [-2.0, 3.3, 5.15] },
    { geo: new THREE.SphereGeometry(0.24, 10, 8), color: 0xff3b3b, pos: [2.0, 3.3, 5.15] },
  ];
  const glowMat = toonMat(0xff9a6e, { vertexColors: true, emissive: 0xff361e, emissiveIntensity: 1.1, unique: true });
  lampMaterials.push({ mat: glowMat, base: 0.75, night: 1.45 });
  const glowMesh = new THREE.Mesh(mergeClean(glowParts), glowMat);
  glowMesh.userData.noShadow = true;
  group.add(glowMesh);

  // Glowing red chimney smoke-rings floating above the leaning chimney
  const smokeGroup = new THREE.Group();
  smokeGroup.position.set(3.65, 10.9, -1.4);
  const smokeMat = toonMat(0xff5242, { emissive: 0xd81c28, emissiveIntensity: 1.15, transparent: true, opacity: 0.78, unique: true });
  lampMaterials.push({ mat: smokeMat, base: 0.8, night: 1.4 });
  const smokeMesh = new THREE.Mesh(
    mergeClean([
      { geo: new THREE.TorusGeometry(0.62, 0.18, 8, 20), color: 0xff4838, pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: new THREE.TorusGeometry(0.95, 0.2, 8, 20), color: 0xc82230, pos: [0.18, 1.15, 0.1], rot: [Math.PI / 2 + 0.12, 0, 0] },
      { geo: new THREE.TorusGeometry(1.25, 0.16, 8, 20), color: 0x8a1828, pos: [-0.15, 2.3, -0.1], rot: [Math.PI / 2 - 0.1, 0, 0] },
    ]),
    smokeMat,
  );
  smokeMesh.userData.noShadow = true;
  smokeGroup.add(smokeMesh);
  group.add(smokeGroup);
  animated.push({ type: 'bob', obj: smokeGroup, baseY: 10.9, amp: 0.5, speed: 1.45, spinY: 0.45 });

  place(group, x, z, rotY);
  colliders.addBox(x, z, 4.8, 5.1, rotY, { yMax: 10.5, tag: 'kringlecabin' });
  return group;
}

// ---------------------------------------------------------------------------
// Landmark 5: Abandoned Festive Market at (42, 46)
// ---------------------------------------------------------------------------
function buildMarketStall(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'FestiveMarketStall';
  const WOOD = 0x523624, DARK = 0x321f14, SNOW = 0xe3f2fc;

  const parts = [
    // Counter base & four corner posts
    { geo: new THREE.BoxGeometry(4.8, 1.35, 2.2), color: WOOD, pos: [0, 0.68, 0] },
    { geo: new THREE.BoxGeometry(5.05, 0.18, 2.45), color: DARK, pos: [0, 1.42, 0] },
    { geo: new THREE.BoxGeometry(0.22, 3.6, 0.22), color: DARK, pos: [-2.25, 1.8, -0.95] },
    { geo: new THREE.BoxGeometry(0.22, 3.6, 0.22), color: DARK, pos: [2.25, 1.8, -0.95] },
    { geo: new THREE.BoxGeometry(0.22, 3.1, 0.22), color: DARK, pos: [-2.25, 1.55, 0.95] },
    { geo: new THREE.BoxGeometry(0.22, 3.1, 0.22), color: DARK, pos: [2.25, 1.55, 0.95] },
    // Stacked gift boxes on counter
    { geo: new THREE.BoxGeometry(0.85, 0.72, 0.85), color: 0xc82436, pos: [-1.35, 1.85, 0], rot: [0, 0.25, 0] },
    { geo: new THREE.BoxGeometry(0.7, 0.62, 0.7), color: 0x1e7e4e, pos: [-0.3, 1.8, 0.1], rot: [0, -0.2, 0] },
    { geo: new THREE.BoxGeometry(0.58, 0.55, 0.58), color: 0xf2c238, pos: [-1.25, 2.48, 0], rot: [0, -0.35, 0] },
    { geo: new THREE.BoxGeometry(0.9, 0.76, 0.8), color: 0x2c6eb8, pos: [1.3, 1.88, -0.05], rot: [0, 0.15, 0] },
    // Snow mound along awning ridge
    { geo: new THREE.BoxGeometry(5.4, 0.22, 0.7), color: SNOW, pos: [0, 3.68, -0.95] },
  ];
  const mesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.035, OUT_FROST);
  group.add(mesh);

  // Striped red/white snow-covered slanted awning
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.18, 3.2),
    toonMat(0xffffff, { map: awningStripeTexture() }),
  );
  awning.position.set(0, 3.38, 0.05);
  awning.rotation.x = 0.24;
  addOutline(awning, 0.025, OUT_FROST);
  group.add(awning);

  // Hanging fairy-light garland across the front eaves
  const garlandParts = [];
  const bulbCols = [0xff4858, 0xffd84c, 0x4cff94, 0x6cecff];
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const gx = -2.2 + u * 4.4;
    const sag = Math.sin(u * Math.PI) * 0.34;
    garlandParts.push({
      geo: new THREE.SphereGeometry(0.13, 8, 6),
      color: bulbCols[i % bulbCols.length],
      pos: [gx, 2.95 - sag, 1.48],
    });
  }
  const gMat = toonMat(0xffffff, { vertexColors: true, emissive: 0xffc862, emissiveIntensity: 1.1, unique: true });
  lampMaterials.push({ mat: gMat, base: 0.75, night: 1.4 });
  const gm = new THREE.Mesh(mergeClean(garlandParts), gMat);
  gm.userData.noShadow = true;
  group.add(gm);

  place(group, x, z, rotY);
  colliders.addBox(x, z, 2.65, 1.55, rotY, { yMax: 4.2, tag: 'marketstall' });
  return group;
}

function buildCandyCaneArchway(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'MarketCandyArchway';
  const colTex = candyStripeTexture().clone();
  colTex.needsUpdate = true;
  colTex.repeat.set(1, 4);
  const stripeMat = toonMat(0xffffff, { map: colTex, unique: true });

  // Twin side pillars spanning 9.6m clear opening across the road
  const spanHalf = 4.8;
  for (const sx of [-spanHalf, spanHalf]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 5.4, 14), stripeMat);
    pillar.position.set(sx, 2.7, 0);
    addOutline(pillar, 0.03, OUT_FROST);
    group.add(pillar);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(spanHalf, 0.44, 10, 28, Math.PI), stripeMat);
  arch.position.set(0, 5.3, 0);
  addOutline(arch, 0.03, OUT_FROST);
  group.add(arch);

  // Hanging tarnished bells & glowing holly bulbs along the arch
  const decParts = [];
  for (let i = -2; i <= 2; i++) {
    const ang = Math.PI / 2 + i * 0.34;
    const bx = Math.cos(ang) * (spanHalf - 0.52);
    const by = 5.3 + Math.sin(ang) * (spanHalf - 0.52);
    decParts.push({ geo: new THREE.ConeGeometry(0.28, 0.52, 10), color: 0xb8964c, pos: [bx, by - 0.3, 0] });
  }
  const bellMesh = new THREE.Mesh(mergeClean(decParts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(bellMesh, 0.02, OUT_FROST);
  group.add(bellMesh);

  const glowParts = [];
  for (let i = 0; i <= 10; i++) {
    const ang = (i / 10) * Math.PI;
    glowParts.push({
      geo: new THREE.SphereGeometry(0.18, 8, 6),
      color: i % 2 === 0 ? 0xff4654 : 0x4cff94,
      pos: [Math.cos(ang) * (spanHalf + 0.46), 5.3 + Math.sin(ang) * (spanHalf + 0.46), 0],
    });
  }
  const gMat = toonMat(0xffffff, { vertexColors: true, emissive: 0xffd274, emissiveIntensity: 1.1, unique: true });
  lampMaterials.push({ mat: gMat, base: 0.75, night: 1.4 });
  const gm = new THREE.Mesh(mergeClean(glowParts), gMat);
  gm.userData.noShadow = true;
  group.add(gm);

  place(group, x, z, rotY);
  // Colliders ONLY on the two outer pillars — archway interior is 100% open!
  const cos = Math.cos(rotY), sin = Math.sin(rotY);
  for (const sx of [-spanHalf, spanHalf]) {
    colliders.addCircle(x + sx * cos, z - sx * sin, 0.58, { yMax: 6.5, tag: 'archpillar' });
  }
  return group;
}

// ---------------------------------------------------------------------------
// Landmark 6: Frozen Residential Street Cottages at (-58, -24 / -10 / 9.5)
// ---------------------------------------------------------------------------
function buildWinterCottage(colliders, x, z, rotY, { wall = 0x3b4860, trim = 0x263042, winCol = 0xffc668 } = {}, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'WinterCottage';
  const SNOW = 0xe4f3fc;

  const roof = new THREE.CylinderGeometry(3.85, 3.85, 7.1, 3);
  roof.rotateZ(Math.PI / 2);
  roof.scale(1, 0.72, 1.0);
  const snowCap = new THREE.CylinderGeometry(4.02, 4.02, 7.3, 3);
  snowCap.rotateZ(Math.PI / 2);
  snowCap.scale(1, 0.52, 1.02);

  const parts = [
    { geo: new THREE.BoxGeometry(6.8, 0.7, 6.2), color: 0x354052, pos: [0, 0.35, 0] },
    { geo: new THREE.BoxGeometry(6.4, 3.8, 5.8), color: wall, pos: [0, 2.5, 0] },
    { geo: new THREE.BoxGeometry(0.32, 3.9, 6.0), color: trim, pos: [-3.1, 2.5, 0] },
    { geo: new THREE.BoxGeometry(0.32, 3.9, 6.0), color: trim, pos: [3.1, 2.5, 0] },
    { geo: roof, color: trim, pos: [0, 5.55, 0] },
    { geo: snowCap, color: SNOW, pos: [0, 6.1, 0] },
    // Chimney + snow cap
    { geo: new THREE.BoxGeometry(1.1, 3.4, 1.1), color: 0x444e60, pos: [-1.8, 7.1, -1.2] },
    { geo: new THREE.BoxGeometry(1.32, 0.3, 1.32), color: SNOW, pos: [-1.8, 8.9, -1.2] },
    // Front door + festive wreath + snow-dusted step
    { geo: new THREE.BoxGeometry(1.3, 2.35, 0.22), color: 0x522024, pos: [0, 1.75, 2.94] },
    { geo: new THREE.TorusGeometry(0.42, 0.12, 6, 14), color: 0x1e6038, pos: [0, 2.25, 3.1] },
    { geo: new THREE.BoxGeometry(2.1, 0.28, 0.9), color: SNOW, pos: [0, 0.22, 3.35] },
  ];
  const mesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.045, OUT_FROST);
  group.add(mesh);

  const winParts = [
    { geo: new THREE.BoxGeometry(1.25, 1.25, 0.16), color: winCol, pos: [-1.95, 2.55, 2.95] },
    { geo: new THREE.BoxGeometry(1.25, 1.25, 0.16), color: winCol, pos: [1.95, 2.55, 2.95] },
    { geo: new THREE.BoxGeometry(0.16, 1.2, 1.3), color: winCol, pos: [-3.26, 2.55, 0] },
    { geo: new THREE.BoxGeometry(0.16, 1.2, 1.3), color: winCol, pos: [3.26, 2.55, 0] },
  ];
  const winMat = toonMat(winCol, { vertexColors: true, emissive: winCol, emissiveIntensity: 0.95, unique: true });
  lampMaterials.push({ mat: winMat, base: 0.6, night: 1.3 });
  const wm = new THREE.Mesh(mergeClean(winParts), winMat);
  wm.userData.noShadow = true;
  group.add(wm);

  place(group, x, z, rotY);
  colliders.addBox(x, z, 3.5, 3.35, rotY, { yMax: 9.2, tag: 'wintercottage' });
  return group;
}

// ---------------------------------------------------------------------------
// Landmark 7: Secret Ice Alcoves (Ice Cellar at 66,-34 & Frost Vault at -68,18)
// Walkable open entrances — colliders ONLY on side & back walls!
// ---------------------------------------------------------------------------
function buildIceAlcove(colliders, x, z, rotY, { name = 'IceAlcove', crystalCol = 0x52e8ff, isVault = false } = {}, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = name;
  const ICE_DARK = isVault ? 0x263854 : 0x2d4460;
  const ICE_WALL = isVault ? 0x4e7aa0 : 0x6296bc;
  const SNOW = 0xe2f2fc;

  const parts = [
    // Frosted floor slab
    { geo: new THREE.BoxGeometry(8.6, 0.14, 8.6), color: ICE_DARK, pos: [0, 0.05, 0] },
    // Left wall, right wall, back wall (center 6.7m wide is completely clear!)
    { geo: new THREE.BoxGeometry(1.5, 4.4, 8.4), color: ICE_WALL, pos: [-4.2, 2.2, 0] },
    { geo: new THREE.BoxGeometry(1.5, 4.4, 8.4), color: ICE_WALL, pos: [4.2, 2.2, 0] },
    { geo: new THREE.BoxGeometry(9.8, 4.6, 1.5), color: ICE_DARK, pos: [0, 2.3, -4.2] },
    // Arched ice roof canopy overhead (above y = 4.2, no blocking collider on entrance!)
    { geo: new THREE.TorusGeometry(4.2, 0.65, 8, 22, Math.PI), color: 0x8cc9ec, pos: [0, 4.1, 3.6] },
    { geo: new THREE.TorusGeometry(4.2, 0.55, 8, 22, Math.PI), color: 0x74b2dc, pos: [0, 4.1, 0.2] },
    { geo: new THREE.TorusGeometry(4.2, 0.55, 8, 22, Math.PI), color: 0x629bc8, pos: [0, 4.1, -3.2] },
    // Snowdrifts crowning the walls
    { geo: new THREE.BoxGeometry(1.8, 0.5, 8.6), color: SNOW, pos: [-4.2, 4.55, 0] },
    { geo: new THREE.BoxGeometry(1.8, 0.5, 8.6), color: SNOW, pos: [4.2, 4.55, 0] },
    { geo: new THREE.BoxGeometry(10.0, 0.6, 1.9), color: SNOW, pos: [0, 4.8, -4.2] },
  ];
  // Hanging icicles framing the arched mouth
  for (let i = -3; i <= 3; i++) {
    const ang = Math.PI / 2 + i * 0.28;
    parts.push({
      geo: new THREE.ConeGeometry(0.16, 1.15, 6),
      color: 0xc2f2ff,
      pos: [Math.cos(ang) * 3.7, 4.1 + Math.sin(ang) * 3.7 - 0.55, 3.6],
      rot: [Math.PI, 0, 0],
    });
  }
  const mesh = new THREE.Mesh(mergeClean(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.045, OUT_FROST);
  group.add(mesh);

  // Glowing frost crystals embedded along the inner walls + hovering overhead lantern wisp
  const cryParts = [
    { geo: new THREE.ConeGeometry(0.45, 2.2, 6), color: crystalCol, pos: [-3.3, 1.4, 2.8], rot: [0, 0, -0.35] },
    { geo: new THREE.ConeGeometry(0.45, 2.2, 6), color: crystalCol, pos: [3.3, 1.4, 2.8], rot: [0, 0, 0.35] },
    { geo: new THREE.ConeGeometry(0.52, 2.5, 6), color: crystalCol, pos: [-2.8, 1.6, -3.2], rot: [0.3, 0, -0.25] },
    { geo: new THREE.ConeGeometry(0.52, 2.5, 6), color: crystalCol, pos: [2.8, 1.6, -3.2], rot: [0.3, 0, 0.25] },
  ];
  const cryMat = toonMat(crystalCol, { vertexColors: true, emissive: crystalCol, emissiveIntensity: 1.05, unique: true });
  lampMaterials.push({ mat: cryMat, base: 0.7, night: 1.35 });
  const cm = new THREE.Mesh(mergeClean(cryParts), cryMat);
  cm.userData.noShadow = true;
  group.add(cm);

  // Floating eerie frost beacon high under the arch (y = 5.1, out of player reach, marks alcove)
  const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), cryMat);
  wisp.position.set(0, 5.1, 0.4);
  wisp.userData.noShadow = true;
  group.add(wisp);
  animated.push({ type: 'bob', obj: wisp, baseY: 5.1, amp: 0.28, speed: 1.9, spinY: 1.1 });

  place(group, x, z, rotY);

  // Place 3 separate wall colliders in world space so the entrance & center (x, z) remain 100% walkable!
  const cos = Math.cos(rotY), sin = Math.sin(rotY);
  const toWorld = (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
  const [lwx, lwz] = toWorld(-4.2, 0);
  const [rwx, rwz] = toWorld(4.2, 0);
  const [bwx, bwz] = toWorld(0, -4.2);
  colliders.addBox(lwx, lwz, 0.85, 4.2, rotY, { yMax: 5.5, tag: 'alcovewall' });
  colliders.addBox(rwx, rwz, 0.85, 4.2, rotY, { yMax: 5.5, tag: 'alcovewall' });
  colliders.addBox(bwx, bwz, 4.8, 0.85, rotY, { yMax: 5.5, tag: 'alcovewall' });

  return group;
}

// ---------------------------------------------------------------------------
// Instanced Winter Props: Pines, Snowmen, Candy Canes, Street Lamps, Presents, Ice Rocks, Flora
// ---------------------------------------------------------------------------
function candyCaneGeometry() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    parts.push({
      geo: new THREE.CylinderGeometry(0.18, 0.18, 0.42, 10),
      color: i % 2 === 0 ? 0xd22234 : 0xf4f8fc,
      pos: [0, 0.21 + i * 0.42, 0],
    });
  }
  for (let i = 0; i < 6; i++) {
    const am = ((i + 0.5) / 6) * Math.PI;
    parts.push({
      geo: new THREE.SphereGeometry(0.19, 8, 6),
      color: i % 2 === 0 ? 0xd22234 : 0xf4f8fc,
      pos: [0.44 - Math.cos(am) * 0.44, 2.52 + Math.sin(am) * 0.44, 0],
    });
  }
  return mergeClean(parts);
}

function frostedPineGeometry(foliageCol, snowCol = 0xe0f0fb) {
  return mergeClean([
    { geo: new THREE.CylinderGeometry(0.24, 0.38, 1.8, 8), color: 0x3b261c, pos: [0, 0.9, 0] },
    { geo: new THREE.ConeGeometry(2.15, 2.9, 10), color: foliageCol, pos: [0, 2.8, 0] },
    { geo: new THREE.ConeGeometry(1.88, 1.55, 10), color: snowCol, pos: [0, 3.52, 0] },
    { geo: new THREE.ConeGeometry(1.62, 2.6, 10), color: foliageCol, pos: [0, 4.7, 0] },
    { geo: new THREE.ConeGeometry(1.38, 1.4, 10), color: snowCol, pos: [0, 5.36, 0] },
    { geo: new THREE.ConeGeometry(1.05, 2.2, 10), color: foliageCol, pos: [0, 6.45, 0] },
    { geo: new THREE.ConeGeometry(0.84, 1.25, 10), color: snowCol, pos: [0, 6.95, 0] },
  ]);
}

function eerieSnowmanGeometry() {
  const SNOW = 0xe8f4fc, HAT = 0x1b2030, SCARF = 0xb81e30, TWIG = 0x3a2418;
  return mergeClean([
    { geo: new THREE.SphereGeometry(0.88, 14, 10), color: SNOW, pos: [0, 0.78, 0] },
    { geo: new THREE.SphereGeometry(0.62, 14, 10), color: SNOW, pos: [0.04, 1.92, 0] },
    { geo: new THREE.SphereGeometry(0.42, 12, 10), color: SNOW, pos: [-0.04, 2.78, 0] },
    // Crooked red scarf
    { geo: new THREE.TorusGeometry(0.42, 0.1, 6, 14), color: SCARF, pos: [0, 2.42, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.BoxGeometry(0.2, 0.65, 0.1), color: SCARF, pos: [0.34, 2.15, 0.25], rot: [0.15, 0, -0.25] },
    // Crooked top hat
    { geo: new THREE.CylinderGeometry(0.56, 0.56, 0.08, 12), color: HAT, pos: [-0.05, 3.16, 0], rot: [0, 0, 0.18] },
    { geo: new THREE.CylinderGeometry(0.36, 0.34, 0.62, 12), color: HAT, pos: [-0.1, 3.48, 0], rot: [0, 0, 0.18] },
    { geo: new THREE.CylinderGeometry(0.37, 0.37, 0.12, 12), color: SCARF, pos: [-0.06, 3.24, 0], rot: [0, 0, 0.18] },
    // Carrot nose
    { geo: new THREE.ConeGeometry(0.08, 0.45, 7), color: 0xe86c22, pos: [-0.04, 2.75, 0.48], rot: [Math.PI / 2, 0, 0] },
    // Twig arms reaching out eerily
    { geo: new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5), color: TWIG, pos: [-0.88, 2.15, 0.18], rot: [0.25, 0, 1.1] },
    { geo: new THREE.CylinderGeometry(0.04, 0.05, 1.15, 5), color: TWIG, pos: [0.92, 2.22, 0.18], rot: [0.25, 0, -1.0] },
  ]);
}

function snowmanEyesGeometry() {
  return mergeClean([
    { geo: new THREE.SphereGeometry(0.065, 6, 6), color: 0xff3b3b, pos: [-0.19, 2.86, 0.37] },
    { geo: new THREE.SphereGeometry(0.065, 6, 6), color: 0xff3b3b, pos: [0.11, 2.88, 0.37] },
  ]);
}

function wrappedPresentGeometry(boxCol, ribCol) {
  return mergeClean([
    { geo: new THREE.BoxGeometry(0.9, 0.8, 0.9), color: boxCol, pos: [0, 0.4, 0] },
    { geo: new THREE.BoxGeometry(0.95, 0.84, 0.16), color: ribCol, pos: [0, 0.4, 0] },
    { geo: new THREE.BoxGeometry(0.16, 0.84, 0.95), color: ribCol, pos: [0, 0.4, 0] },
    { geo: new THREE.TorusGeometry(0.16, 0.055, 6, 12), color: ribCol, pos: [-0.14, 0.88, 0], rot: [0, 0, 0.4] },
    { geo: new THREE.TorusGeometry(0.16, 0.055, 6, 12), color: ribCol, pos: [0.14, 0.88, 0], rot: [0, 0, -0.4] },
  ]);
}

function frostBoulderGeometry(seed) {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 1 + 0.2 * Math.sin(v.x * 2.6 + seed) * Math.cos(v.z * 2.3);
    v.x *= k; v.z *= k; v.y = v.y * 0.8 + 0.18;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function iceCrystalSpireGeometry() {
  return mergeClean([
    { geo: new THREE.ConeGeometry(0.42, 2.8, 6), color: 0x76d6ff, pos: [0, 1.35, 0] },
    { geo: new THREE.ConeGeometry(0.28, 1.85, 6), color: 0x9ce8ff, pos: [0.46, 0.85, 0.18], rot: [0.15, 0, -0.28] },
    { geo: new THREE.ConeGeometry(0.26, 1.65, 6), color: 0x54b8ee, pos: [-0.42, 0.78, -0.2], rot: [-0.18, 0, 0.26] },
  ]);
}

function winterFernGeometry() {
  const rng = new RNG(303);
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const h = rng.float(0.55, 1.15);
    const blade = new THREE.ConeGeometry(0.065, h, 4, 2);
    blade.translate(0, h / 2, 0);
    parts.push({
      geo: blade,
      color: rng.pick([0x88d4f4, 0xc8ebfc, 0x589ec2]),
      pos: [rng.float(-0.28, 0.28), 0, rng.float(-0.28, 0.28)],
      rot: [rng.float(-0.3, 0.3), 0, rng.float(-0.3, 0.3)],
    });
  }
  return mergeClean(parts);
}

function buildWinterStreetLamps(parent, colliders, heightAt, spots, lampMaterials) {
  const IRON = 0x1b2438, SNOW = 0xe4f3fc, BOW = 0xc82234;
  const postGeo = mergeClean([
    { geo: new THREE.CylinderGeometry(0.26, 0.36, 0.55, 8), color: IRON, pos: [0, 0.28, 0] },
    { geo: new THREE.CylinderGeometry(0.09, 0.13, 3.85, 8), color: IRON, pos: [0, 2.25, 0] },
    // Holiday red bow near collar
    { geo: new THREE.BoxGeometry(0.46, 0.22, 0.22), color: BOW, pos: [0, 3.2, 0] },
    // Lantern frame & snow-capped top
    { geo: new THREE.CylinderGeometry(0.42, 0.2, 0.18, 6), color: IRON, pos: [0, 4.18, 0] },
    { geo: new THREE.ConeGeometry(0.52, 0.45, 6), color: IRON, pos: [0, 4.98, 0] },
    { geo: new THREE.ConeGeometry(0.48, 0.28, 6), color: SNOW, pos: [0, 5.14, 0] },
  ]);
  const glassGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.62, 6);
  glassGeo.translate(0, 4.54, 0);

  const ts = spots.map(([x, z, ry = 0]) => {
    const y = heightAt(x, z);
    colliders.addCircle(x, z, 0.28, { yMax: y + 5.3, tag: 'winterlamp', camera: false });
    return { x, y, z, ry };
  });
  parent.add(instancedMesh(postGeo, toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.02, outlineColor: OUT_FROST }));
  const glassMat = toonMat(0xffe29c, { emissive: 0xffb442, emissiveIntensity: 1.2, unique: true });
  lampMaterials.push({ mat: glassMat, base: 0.8, night: 1.5 });
  parent.add(instancedMesh(glassGeo, glassMat, ts, { shadow: false }));
}

function buildFrozenProps(parent, colliders, heightAt, avoid, lampMaterials) {
  const rng = new RNG(12250);
  const ok = (x, z, m) => !avoid(x, z, m);

  // 1. Snow-draped Frosted Pines (encircling Frozen Lake + foresting districts & rim)
  const lakePines = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    // Leave north pier approach (a ~ -PI/2) and east road opening (a ~ 0) wide open
    const px = -44 + Math.cos(a) * 20.5;
    const pz = 44 + Math.sin(a) * 20.5;
    if (pz < 31 || (px > -27 && Math.abs(pz - 46) < 8)) continue;
    if (Math.hypot(px, pz) > 88) continue;
    if (colliders.blocked(px, pz, 1.2)) continue;
    const s = rng.float(0.95, 1.42);
    const y = heightAt(px, pz);
    lakePines.push({ x: px, y, z: pz, ry: rng.float(0, 6.28), s });
    colliders.addCircle(px, pz, 0.55 * s, { yMax: y + 7.2 * s, tag: 'frostedpine', camera: false });
  }

  for (const [idx, col] of [[0, 0x1a3e32], [1, 0x224c4a]]) {
    const ts = idx === 0 ? lakePines : [];
    let tries = 0;
    const target = idx === 0 ? 48 : 34;
    while (ts.length < target && tries++ < 500) {
      const a = rng.float(0, Math.PI * 2);
      const d = ts.length < 22 ? rng.float(72, 91) : rng.float(15, 76);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.4)) continue;
      const s = d > 74 ? rng.float(1.15, 1.75) : rng.float(0.85, 1.38);
      const y = heightAt(x, z);
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      colliders.addCircle(x, z, 0.55 * s, { yMax: y + 7.2 * s, tag: 'frostedpine', camera: false });
    }
    parent.add(instancedMesh(frostedPineGeometry(col), toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.03, outlineColor: OUT_FROST }));
  }

  // 2. Eerie Snowmen with glowing red eyes
  const snowmen = [];
  let sTries = 0;
  while (snowmen.length < 16 && sTries++ < 360) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(14, 78);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 2.2)) continue;
    const s = rng.float(0.85, 1.25);
    const y = heightAt(x, z);
    snowmen.push({ x, y, z, ry: Math.atan2(-x, -z) + rng.float(-0.5, 0.5), s });
    colliders.addCircle(x, z, 0.72 * s, { yMax: y + 3.6 * s, tag: 'snowman', camera: false });
  }
  parent.add(instancedMesh(eerieSnowmanGeometry(), toonMat(0xffffff, { vertexColors: true }), snowmen, { outline: 0.025, outlineColor: OUT_FROST }));
  const eyeMat = toonMat(0xff4242, { vertexColors: true, emissive: 0xff1e24, emissiveIntensity: 1.3, unique: true });
  lampMaterials.push({ mat: eyeMat, base: 0.85, night: 1.6 });
  parent.add(instancedMesh(snowmanEyesGeometry(), eyeMat, snowmen, { shadow: false }));

  // 3. Giant Scattered Candy Canes
  const canes = [];
  let cTries = 0;
  while (canes.length < 22 && cTries++ < 360) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(15, 82);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 1.8)) continue;
    const s = rng.float(0.9, 1.35);
    const y = heightAt(x, z);
    canes.push({ x, y, z, ry: rng.float(0, 6.28), s });
    colliders.addCircle(x, z, 0.28 * s, { yMax: y + 3.0 * s, tag: 'candycane', camera: false });
  }
  parent.add(instancedMesh(candyCaneGeometry(), toonMat(0xffffff, { vertexColors: true }), canes, { outline: 0.02, outlineColor: OUT_FROST }));

  // 4. Decorative Wrapped Present Clusters (non-objective scenic snow-side accents)
  for (const [boxCol, ribCol] of [[0xc82234, 0xffd24a], [0x1c7848, 0xe8323e], [0x2a66b4, 0xe8f4ff]]) {
    const ts = [];
    for (let i = 0; i < 12; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(15, 74);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 1.6)) continue;
      const s = rng.float(0.7, 1.15);
      ts.push({ x, y: heightAt(x, z), z, ry: rng.float(0, 6.28), s });
    }
    parent.add(instancedMesh(wrappedPresentGeometry(boxCol, ribCol), toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.02, outlineColor: OUT_FROST }));
  }

  // 5. Glowing Ice Crystal Spires
  const crystals = [];
  for (let i = 0; i < 24; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(22, 88);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 2.0)) continue;
    const s = rng.float(0.85, 1.55);
    const y = heightAt(x, z);
    crystals.push({ x, y, z, ry: rng.float(0, 6.28), s });
    colliders.addCircle(x, z, 0.72 * s, { yMax: y + 2.8 * s, tag: 'icecrystal', camera: false });
  }
  const cryMat = toonMat(0x9ceeff, { vertexColors: true, emissive: 0x38bfff, emissiveIntensity: 0.72, unique: true });
  lampMaterials.push({ mat: cryMat, base: 0.5, night: 1.05 });
  parent.add(instancedMesh(iceCrystalSpireGeometry(), cryMat, crystals, { outline: 0.025, outlineColor: OUT_FROST }));

  // 6. Snow-capped Frost Boulders around perimeter & outcrops
  for (const [seed, col] of [[51, 0x4b5e78], [52, 0xcfe4f5]]) {
    const ts = [];
    for (let i = 0; i < 28; i++) {
      const a = rng.float(0, Math.PI * 2), d = i < 14 ? rng.float(82, 93) : rng.float(18, 80);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.3)) continue;
      const s = d > 80 ? rng.float(1.7, 3.1) : rng.float(0.65, 1.5);
      const y = heightAt(x, z);
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      if (s > 0.9) colliders.addCircle(x, z, s * 0.88, { yMax: y + s * 0.85, tag: 'frostrock', camera: s > 2.0 });
    }
    parent.add(instancedMesh(frostBoulderGeometry(seed), toonMat(col), ts, { outline: 0.035, outlineColor: OUT_FROST }));
  }

  // 7. Swaying Frosted Underwater Winter Ferns (no colliders)
  const fernMat = applySway(toonMat(0xffffff, { vertexColors: true, emissive: 0x225a7c, emissiveIntensity: 0.45, unique: true }), 0.18, 1.45);
  const ferns = [];
  for (let i = 0; i < 240; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(10, 88);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 0.8)) continue;
    ferns.push({ x, y: heightAt(x, z) - 0.02, z, ry: rng.float(0, 6.28), s: rng.float(0.85, 1.55) });
  }
  parent.add(instancedMesh(winterFernGeometry(), fernMat, ferns, { shadow: false }));
}

// ---------------------------------------------------------------------------
// Main Map Builder: buildFrozenMap({ colliders, heightAt, playerStart })
// ---------------------------------------------------------------------------
export function buildFrozenMap({ colliders, heightAt, playerStart }) {
  const root = new THREE.Group();
  root.name = 'FrozenNightMap';
  const animated = [];
  const lampMaterials = [];

  // ---- Terrain ----
  const terrain = buildTerrain('frozen');
  root.add(terrain);

  // ---- Frosted Cobblestone Roads & Loop Corridors ----
  const roadMat = (len, y) => {
    const t = frostRoadTexture().clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, len / 9);
    const m = toonMat(0xffffff, { map: t, emissive: 0x102238, emissiveIntensity: 0.32, unique: true, steps: 4 });
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2 + Math.round((0.03 - y) * 1000) * 2; // crossing roads are a few mm apart: push the lower one back
    return applyCaustics(m, 0.14, [0.52, 0.86, 1.0], 0.42);
  };
  const addPath = (ax, az, bx, bz, hw, y = 0.024) => {
    const len = Math.hypot(bx - ax, bz - az);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, len), roadMat(len, y));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(bx - ax, bz - az);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((ax + bx) / 2, y, (az + bz) / 2);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  // Primary avenues (stopping neatly at Frozen Lake edge so the pond stays pure ice!)
  addPath(-76, ROAD.z, 66, ROAD.z, ROAD.halfWidth, 0.03);
  addPath(CROSS_ROAD.x, -64, CROSS_ROAD.x, 24, CROSS_ROAD.halfWidth, 0.025);
  // District ring corridors & secret alcove spurs
  addPath(-44, -52, 44, -52, 3.6, 0.023);
  addPath(44, -52, 44, 46, 3.6, 0.022);
  addPath(-26, 46, 44, 46, 3.6, 0.022);
  addPath(0, -52, 0, 46, 3.4, 0.024);
  addPath(44, -14, 62, -31, 2.8, 0.021);
  addPath(-44, 18, -64, 18, 2.8, 0.021);

  // Festive Frost Plaza discs at Central Tree & Mission Objectives 1 & 2
  for (const [px, pz, rad, ringCol] of [
    [0, -18, 11.4, 0xffd25a],
    [44, 2, 8.8, 0xe83242],
    [-12, -52, 8.8, 0x3dff96],
  ]) {
    const pad = new THREE.Mesh(
      new THREE.CircleGeometry(rad, 36),
      toonMat(0x5a708f, { emissive: 0x162942, emissiveIntensity: 0.35, steps: 4 }),
    );
    pad.material.polygonOffset = true;
    pad.material.polygonOffsetFactor = -3;
    pad.material.polygonOffsetUnits = -3;
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(px, 0.036, pz);
    pad.receiveShadow = true;
    root.add(pad);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad - 0.65, rad - 0.16, 40),
      new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, 0.046, pz);
    ring.userData.noShadow = true;
    root.add(ring);
  }

  // ---- Central Frost Plaza & Giant Haunted Christmas Tree ----
  const giantTreeGroup = buildGiantChristmasTree(colliders, 0, -18, animated, lampMaterials);
  root.add(giantTreeGroup);
  root.add(buildSignPost(colliders, -11.5, 6.2, 0.15, ['FROZEN NIGHT'], {
    bg: '#142a46', fg: '#e8f6ff', border: '#d92836', postColor: 0x26344a, capColor: 0xffd24a,
    outlineColor: OUT_FROST, emissive: 0x1a385c, emissiveIntensity: 0.55,
  }));

  // ---- East District: Abandoned Gift Workshop & Toy Workshop Courtyard (Objective 1 at 44, 2) ----
  root.add(buildGiftWorkshop(colliders, 52, -14, 0, lampMaterials));
  root.add(buildSignPost(colliders, 35.5, 7.2, -0.35, ['TOY WORKSHOP'], {
    bg: '#18442c', fg: '#fff2c2', border: '#d92836', postColor: 0x26344a, capColor: 0xd92836,
    outlineColor: OUT_FROST, emissive: 0x1d4d32, emissiveIntensity: 0.55,
  }));

  // ---- North District: Suspicious Kringle Cabin & Clearing (Objective 2 at -12, -52) ----
  root.add(buildKringleCabin(colliders, -26, -58, 0.42, animated, lampMaterials));
  root.add(buildSignPost(colliders, -3.5, -45.5, 0.2, ['KRINGLE CABIN'], {
    bg: '#42151c', fg: '#ffe5c2', border: '#ff5238', postColor: 0x26344a, capColor: 0xff5238,
    outlineColor: OUT_FROST, emissive: 0x561a20, emissiveIntensity: 0.55,
  }));

  // ---- Southwest District: Frozen Lake & Wooden Winter Pier (Objective 3 at -44, 28) ----
  root.add(buildFrozenLakeAndPier(colliders, -44, 44, -44, 28, lampMaterials));
  root.add(buildSignPost(colliders, -37.5, 22.5, -0.3, ['FROZEN LAKE'], {
    bg: '#123854', fg: '#ccf4ff', border: '#66dcff', postColor: 0x26344a, capColor: 0x66dcff,
    outlineColor: OUT_FROST, emissive: 0x164a6e, emissiveIntensity: 0.55,
  }));

  // ---- Southeast District: Abandoned Festive Market (42, 46) ----
  root.add(buildMarketStall(colliders, 33, 38, 0.78, lampMaterials));
  root.add(buildMarketStall(colliders, 51, 38, -0.78, lampMaterials));
  root.add(buildMarketStall(colliders, 33, 54, 2.35, lampMaterials));
  root.add(buildMarketStall(colliders, 51, 54, -2.35, lampMaterials));
  root.add(buildCandyCaneArchway(colliders, 44, 32, 0, lampMaterials));
  root.add(buildSignPost(colliders, 35.5, 31.5, 0.3, ['WINTER MARKET'], {
    bg: '#521822', fg: '#fff4d2', border: '#ffd24a', postColor: 0x26344a, capColor: 0xffd24a,
    outlineColor: OUT_FROST, emissive: 0x5c1d28, emissiveIntensity: 0.55,
  }));

  // ---- West District: Frozen Residential Street (3 snow-draped cottages + side alleys) ----
  root.add(buildWinterCottage(colliders, -58, -24, Math.PI / 2, { wall: 0x3b4a66, trim: 0x243044, winCol: 0xffcb6e }, lampMaterials));
  root.add(buildWinterCottage(colliders, -58, -10, Math.PI / 2, { wall: 0x4c3654, trim: 0x2c1d34, winCol: 0xff8c5a }, lampMaterials));
  root.add(buildWinterCottage(colliders, -58, 9.5, Math.PI / 2, { wall: 0x2d4a46, trim: 0x1c302e, winCol: 0xffe082 }, lampMaterials));
  root.add(buildSignPost(colliders, -50.2, -5.8, 0.4, ['FROST LANE'], {
    bg: '#1c2c48', fg: '#dff2ff', border: '#8ec8ff', postColor: 0x26344a, capColor: 0x8ec8ff,
    outlineColor: OUT_FROST, emissive: 0x203a5e, emissiveIntensity: 0.55,
  }));

  // ---- Secret Alcoves: Hidden Ice Cellar (66, -34) & Underground Frost Vault (-68, 18) ----
  root.add(buildIceAlcove(colliders, 66, -34, -Math.PI / 4, { name: 'HiddenIceCellar', crystalCol: 0x52f2ff, isVault: false }, animated, lampMaterials));
  root.add(buildIceAlcove(colliders, -68, 18, Math.PI / 2, { name: 'UndergroundFrostVault', crystalCol: 0xa478ff, isVault: true }, animated, lampMaterials));

  // ---- Winter Street Lamps along avenues & residential street ----
  buildWinterStreetLamps(root, colliders, heightAt, [
    [-26, -6.4], [26, -6.4], [-18, 6.4], [18, 6.4],
    [54, 6.4], [-34, 6.4],
    [-50.4, -20], [-50.4, -12], [-50.4, 12],
    [-38.2, -24], [-38.2, -40], [-38.2, 12],
    [38.2, -26], [38.2, -42], [38.2, 18],
    [-24, -46.2], [18, -46.2],
    [5.8, -36], [5.8, 22], [5.8, 38],
    [-16, 40.4], [18, 40.4],
  ], lampMaterials);

  // ---- Instanced Winter Props (strictly avoiding roads, lots, spawn, objectives, presents & colliders) ----
  const segDist = (px, pz, ax, az, bx, bz) => {
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    let t = l2 > 1e-6 ? ((px - ax) * vx + (pz - az) * vz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
  };
  const avoid = (x, z, margin) => {
    if (Math.abs(z - ROAD.z) < ROAD.halfWidth + 2.2 + margin) return true;
    if (Math.abs(x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth + 2.0 + margin) return true;
    for (let i = 0; i < FROZEN_CORRIDORS.length; i++) {
      const rc = FROZEN_CORRIDORS[i];
      if (segDist(x, z, rc.ax, rc.az, rc.bx, rc.bz) < rc.halfWidth + 2.0 + margin) return true;
    }
    for (let i = 0; i < FROZEN_LOTS.length; i++) {
      const f = FROZEN_LOTS[i];
      if (Math.hypot(x - f.x, z - f.z) < f.r + margin) return true;
    }
    if (playerStart && Math.hypot(x - playerStart.x, z - playerStart.z) < 10.0 + margin) return true;
    for (let i = 0; i < FROZEN_OBJECTIVES.length; i++) {
      const o = FROZEN_OBJECTIVES[i];
      if (Math.hypot(x - o.x, z - o.z) < 6.5 + margin) return true;
    }
    for (let i = 0; i < FROZEN_PRESENTS.length; i++) {
      const p = FROZEN_PRESENTS[i];
      if (Math.hypot(x - p.x, z - p.z) < 4.0 + margin) return true;
    }
    return colliders.blocked(x, z, margin);
  };
  buildFrozenProps(root, colliders, heightAt, avoid, lampMaterials);

  // ---- Snowfall Particle System ----
  const snowfall = buildSnowfall(root, 500);

  return {
    group: root,
    terrain,
    animated,
    lampMaterials,
    objectives: FROZEN_OBJECTIVES,
    vents: FROZEN_VENTS,
    heroRefs: { urchin: null, buoy: null, shell: null, tree: giantTreeGroup },
    snowfall,
  };
}
