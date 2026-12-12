// Shared procedural textures, two-sided signage, and expanded Coral Row districts, landmarks & outer reef props.
import * as THREE from 'three';
import { toonMat, addOutline, mergeColored, applySway, applyCaustics, twoSidedPanel } from '../render/toon.js';
import { rayTexture, glowTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

const OUT = 0x2a1830;
const texCache = new Map();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

export function textTexture(lines, {
  w = 512, h = 128, bg = '#2f8f4e', fg = '#fff', border = '#f3f3f3', font = 'Luckiest Guy', circle = false,
} = {}) {
  const key = `txt:${lines.join('|')}:${w}x${h}:${bg}:${fg}:${border}:${circle}`;
  if (texCache.has(key)) return texCache.get(key);
  const maxW = (circle ? 0.72 : 0.86) * w;
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([80, 160, 120, 255]), 1, 1);
    dt.needsUpdate = true;
    dt.userData.textFit = { lines, maxW, widest: maxW * 0.7 };
    texCache.set(key, dt);
    return dt;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (circle) {
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
    g.fillStyle = bg; g.fill(); g.lineWidth = 10; g.strokeStyle = border; g.stroke();
  } else {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.lineWidth = 12; g.strokeStyle = border; g.strokeRect(6, 6, w - 12, h - 12);
  }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.floor((h * 0.62) / lines.length);
  g.font = `${size}px "${font}", Impact, sans-serif`;
  // shrink the font until the widest line fits inside the border (AC-02 condition 3)
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  if (widest > maxW) {
    size = Math.floor((size * maxW) / widest);
    g.font = `${size}px "${font}", Impact, sans-serif`;
  }
  lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05 + size * 0.06));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.userData.textFit = { lines, maxW, widest: Math.max(...lines.map((l) => g.measureText(l).width)) };
  texCache.set(key, t);
  return t;
}

export function boardwalkTexture() {
  if (texCache.has('boardwalk')) return texCache.get('boardwalk');
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([168, 122, 74, 255]), 1, 1);
    dt.needsUpdate = true;
    texCache.set('boardwalk', dt);
    return dt;
  }
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#a87b4c'; g.fillRect(0, 0, 256, 256);
  const rng = new RNG(61);
  const planks = 8, ph = 256 / planks;
  for (let i = 0; i < planks; i++) {
    g.fillStyle = rng.pick(['#b58654', '#9e7143', '#ad7e4e', '#c0905d']);
    g.fillRect(0, i * ph + 2, 256, ph - 3);
    g.fillStyle = '#5c3f24';
    g.fillRect(0, i * ph, 256, 2);
    for (let k = 0; k < 18; k++) {
      g.fillStyle = 'rgba(70,45,22,0.18)';
      g.fillRect(rng.float(0, 256), i * ph + rng.float(4, ph - 5), rng.float(16, 60), 1.5);
    }
    for (const nx of [12, 124, 132, 244]) {
      g.fillStyle = '#473321';
      g.beginPath(); g.arc(nx, i * ph + 8, 2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(nx, i * ph + ph - 8, 2, 0, Math.PI * 2); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set('boardwalk', t);
  return t;
}

export function plazaMosaicTexture() {
  if (texCache.has('mosaic')) return texCache.get('mosaic');
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([210, 224, 228, 255]), 1, 1);
    dt.needsUpdate = true;
    texCache.set('mosaic', dt);
    return dt;
  }
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#d8e4e6'; g.fillRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  for (const [r, col] of [[248, '#7ab8c4'], [234, '#eef5f5'], [190, '#d8c39e'], [176, '#e7f1f2'], [112, '#64a8b8'], [96, '#f6efe0']]) {
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = col; g.fill();
  }
  // 8-point compass star in coral & gold
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a - 0.16) * 44, cy + Math.sin(a - 0.16) * 44);
    g.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
    g.lineTo(cx + Math.cos(a + 0.16) * 44, cy + Math.sin(a + 0.16) * 44);
    g.closePath();
    g.fillStyle = i % 2 === 0 ? '#e4836c' : '#e8b948';
    g.fill();
  }
  g.strokeStyle = 'rgba(80,110,120,0.35)'; g.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96);
    g.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set('mosaic', t);
  return t;
}

export function abyssRoadTexture() {
  if (texCache.has('abyss-road')) return texCache.get('abyss-road');
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([36, 48, 72, 255]), 1, 1);
    dt.needsUpdate = true;
    texCache.set('abyss-road', dt);
    return dt;
  }
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#232d45'; g.fillRect(0, 0, 256, 512);
  const rng = new RNG(19);
  // Dark bathysphere deck plates
  for (let y = 0; y < 512; y += 64) {
    g.fillStyle = (y / 64) % 2 ? '#27334e' : '#202a42';
    g.fillRect(16, y + 2, 224, 60);
    g.fillStyle = '#141a2b';
    g.fillRect(16, y, 224, 2);
    for (const rx of [26, 230]) {
      g.fillStyle = '#4c608a';
      g.beginPath(); g.arc(rx, y + 12, 3, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(rx, y + 52, 3, 0, Math.PI * 2); g.fill();
    }
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(12,18,32,0.45)' : 'rgba(84,112,160,0.3)';
    g.fillRect(rng.float(16, 240), rng.float(0, 512), rng.float(1, 3), rng.float(1, 3));
  }
  // Luminous cyan guide kerbs
  g.fillStyle = '#152036'; g.fillRect(0, 0, 16, 512); g.fillRect(240, 0, 16, 512);
  g.fillStyle = '#2cf5ff'; g.fillRect(11, 0, 5, 512); g.fillRect(240, 0, 5, 512);
  // Amber bioluminescent centre dashes
  g.fillStyle = '#ffb834';
  for (let y = 22; y < 512; y += 128) g.fillRect(123, y, 10, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set('abyss-road', t);
  return t;
}

export function instancedMesh(geo, mat, transforms, { outline = 0, outlineColor = OUT, shadow = true } = {}) {
  const count = transforms.length;
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.count = count;
  for (let i = 0; i < count; i++) {
    const t = transforms[i];
    _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0));
    _m.compose(_p.set(t.x, t.y || 0, t.z), _q, _s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1));
    mesh.setMatrixAt(i, _m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  if (count > 0) mesh.computeBoundingSphere();
  if (outline && count > 0) addOutline(mesh, outline, outlineColor);
  return mesh;
}

export function buildSignPost(colliders, x, z, rotY, lines, opts = {}) {
  const group = new THREE.Group();
  const h = opts.height ?? 3.3;
  const boardW = opts.boardW ?? 3.1;
  const boardH = opts.boardH ?? 0.82;
  const postColor = opts.postColor ?? 0x6c7684;
  const post = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.CylinderGeometry(0.14, 0.18, 0.35, 10), color: postColor, pos: [0, 0.17, 0] },
      { geo: new THREE.CylinderGeometry(0.085, 0.085, h, 8), color: postColor, pos: [0, h / 2, 0] },
      { geo: new THREE.SphereGeometry(0.13, 8, 6), color: opts.capColor ?? 0xf2b630, pos: [0, h + boardH * 0.56, 0] },
    ]),
    toonMat(0xffffff, { vertexColors: true }),
  );
  post.castShadow = true; post.receiveShadow = true;
  addOutline(post, 0.025, opts.outlineColor ?? OUT);
  group.add(post);

  const tex = textTexture(lines, {
    w: opts.texW ?? 512,
    h: opts.texH ?? 128,
    bg: opts.bg ?? '#247a8c',
    fg: opts.fg ?? '#ffffff',
    border: opts.border ?? '#fff2c6',
    circle: !!opts.circle,
  });
  const panelMat = opts.emissive
    ? toonMat(0xffffff, { map: tex, emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity ?? 0.35 })
    : toonMat(0xffffff, { map: tex });
  const geo = opts.circle ? new THREE.CircleGeometry(boardW * 0.5, 24) : new THREE.PlaneGeometry(boardW, boardH);
  const panel = twoSidedPanel(geo, panelMat);
  panel.position.set(0, h, 0);
  group.add(panel);

  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  colliders.addCircle(x, z, 0.22, { yMax: h + boardH, tag: 'sign', camera: false });
  return group;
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

// ---------------------------------------------------------------------------
// East District: Anchor Pier Boardwalk & Sea-Star Ferris Wheel
// ---------------------------------------------------------------------------
function buildFerrisPier(colliders, x, z, rotY, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'FerrisPier';

  // Support A-frame & boarding platform
  const baseParts = [
    { geo: new THREE.BoxGeometry(5.6, 0.9, 10.2), color: 0x8d623b, pos: [0, 0.45, 0] },
    { geo: new THREE.BoxGeometry(6.0, 0.22, 10.6), color: 0xb88450, pos: [0, 0.96, 0] },
  ];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      baseParts.push({
        geo: new THREE.CylinderGeometry(0.26, 0.36, 10.8, 10),
        color: 0xe25648,
        pos: [sx * 1.85, 5.6, sz * 3.1],
        rot: [0, 0, sx * 0.17],
      });
    }
    baseParts.push({ geo: new THREE.CylinderGeometry(0.55, 0.65, 0.7, 16), color: 0xf2b630, pos: [0, 10.6, sz * 3.1], rot: [Math.PI / 2, 0, 0] });
  }
  baseParts.push({ geo: new THREE.CylinderGeometry(0.32, 0.32, 7.2, 14), color: 0x455a70, pos: [0, 10.6, 0], rot: [Math.PI / 2, 0, 0] });
  const frameMesh = new THREE.Mesh(mergeColored(baseParts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(frameMesh, 0.05, OUT);
  group.add(frameMesh);

  // Rotating wheel (rotates around local Z axis so wheel plane faces along X/Z cleanly)
  const wheel = new THREE.Group();
  wheel.position.set(0, 10.6, 0);
  const wheelParts = [];
  const R = 6.4;
  for (const sz of [-1.25, 1.25]) {
    wheelParts.push({ geo: new THREE.TorusGeometry(R, 0.2, 10, 40), color: 0xfff1c9, pos: [0, 0, sz] });
    wheelParts.push({ geo: new THREE.TorusGeometry(R * 0.56, 0.14, 8, 32), color: 0x48b8d0, pos: [0, 0, sz] });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      wheelParts.push({
        geo: new THREE.CylinderGeometry(0.1, 0.1, R, 8),
        color: i % 2 ? 0xf2b630 : 0xff7b9c,
        pos: [Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, sz],
        rot: [0, 0, a - Math.PI / 2],
      });
    }
  }
  // Starfish hub
  wheelParts.push({ geo: new THREE.CylinderGeometry(1.1, 1.1, 2.9, 18), color: 0xe25648, rot: [Math.PI / 2, 0, 0] });
  // 8 shell gondolas
  const podColors = [0xff7aa8, 0x56d2ff, 0xffca48, 0x9c72f5];
  const bulbParts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gx = Math.cos(a) * R, gy = Math.sin(a) * R;
    wheelParts.push({ geo: new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), color: 0xf2b630, pos: [gx, gy, 0], rot: [Math.PI / 2, 0, 0] });
    wheelParts.push({ geo: new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), color: podColors[i % 4], pos: [gx, gy - 0.55, 0] });
    wheelParts.push({ geo: new THREE.ConeGeometry(0.82, 0.55, 12), color: 0xfff5dc, pos: [gx, gy + 0.25, 0] });
    bulbParts.push({ geo: new THREE.SphereGeometry(0.24, 10, 8), color: 0xfff0a6, pos: [gx, gy, 1.38] });
    bulbParts.push({ geo: new THREE.SphereGeometry(0.24, 10, 8), color: 0xfff0a6, pos: [gx, gy, -1.38] });
  }
  const wheelMesh = new THREE.Mesh(mergeColored(wheelParts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(wheelMesh, 0.04, OUT);
  wheel.add(wheelMesh);

  const bulbMat = toonMat(0xffeaa0, { vertexColors: true, emissive: 0xffb838, emissiveIntensity: 0.7, unique: true });
  lampMaterials.push({ mat: bulbMat, base: 0.45, night: 1.25 });
  const bulbs = new THREE.Mesh(mergeColored(bulbParts), bulbMat);
  bulbs.userData.noShadow = true;
  wheel.add(bulbs);

  group.add(wheel);
  animated.push({ type: 'spin', obj: wheel, axis: 'z', speed: 0.38 });

  place(group, x, z, rotY);
  colliders.addBox(x, z, 3.1, 5.3, rotY, { yMax: 18, tag: 'ferris' });
  return group;
}

function buildCarnivalKiosk(colliders, x, z, rotY, { stripeA = 0xff6b6b, stripeB = 0xfff3d6, base = 0x5ab5c9 } = {}) {
  const group = new THREE.Group();
  const parts = [
    { geo: new THREE.CylinderGeometry(2.3, 2.45, 1.25, 16), color: base, pos: [0, 0.62, 0] },
    { geo: new THREE.TorusGeometry(2.36, 0.14, 8, 24), color: 0xf7d688, pos: [0, 1.26, 0], rot: [Math.PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 2.3, 8), color: 0xf6efe0, pos: [Math.sin(a) * 2.0, 2.35, Math.cos(a) * 2.0] });
  }
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    parts.push({
      geo: new THREE.ConeGeometry(3.1, 2.1, 12, 1, false, a0, (Math.PI * 2) / 12),
      color: i % 2 ? stripeA : stripeB,
      pos: [0, 4.45, 0],
    });
  }
  parts.push({ geo: new THREE.SphereGeometry(0.32, 12, 8), color: 0xf2b630, pos: [0, 5.6, 0] });
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.04, OUT);
  group.add(mesh);
  place(group, x, z, rotY);
  colliders.addCircle(x, z, 2.55, { yMax: 5.8, tag: 'kiosk' });
  return group;
}

function buildAnchorGate(colliders, x, z, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'AnchorGate';
  const span = 8.4; // pillars at z = -8.4 and +8.4, keeping road z = -4.6..4.6 wide open!
  const parts = [];
  for (const sz of [-1, 1]) {
    const pz = sz * span;
    parts.push({ geo: new THREE.CylinderGeometry(1.15, 1.35, 1.1, 14), color: 0x4c6278, pos: [0, 0.55, pz] });
    parts.push({ geo: new THREE.CylinderGeometry(0.65, 0.85, 7.6, 14), color: 0xe66452, pos: [0, 4.5, pz] });
    parts.push({ geo: new THREE.TorusGeometry(0.82, 0.16, 8, 20), color: 0xf2b630, pos: [0, 4.2, pz], rot: [Math.PI / 2, 0, 0] });
    parts.push({ geo: new THREE.TorusGeometry(0.75, 0.16, 8, 20), color: 0xf2b630, pos: [0, 7.6, pz], rot: [Math.PI / 2, 0, 0] });
    // Anchor fluke ornament on outer face
    parts.push({ geo: new THREE.TorusGeometry(1.1, 0.18, 8, 18, Math.PI), color: 0x3b4e63, pos: [0, 2.5, pz + sz * 0.75], rot: [0, Math.PI / 2, Math.PI] });
    colliders.addCircle(x, z + pz, 1.35, { yMax: 9.5, tag: 'archpillar' });
  }
  // Overhead archway beam (visual-only above y = 8.2 m so players, camera & patrol bubbles pass freely underneath)
  parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, span * 2 + 0.8, 12), color: 0xf2b630, pos: [0, 8.3, 0], rot: [Math.PI / 2, 0, 0] });
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.04, OUT);
  group.add(mesh);

  const bulbParts = [];
  for (let bz = -span + 1.2; bz <= span - 1.2; bz += 2.2) {
    bulbParts.push({ geo: new THREE.SphereGeometry(0.22, 10, 8), color: 0xffe89c, pos: [0, 7.95, bz] });
  }
  const bulbMat = toonMat(0xffeaa0, { vertexColors: true, emissive: 0xffaa30, emissiveIntensity: 0.7, unique: true });
  lampMaterials.push({ mat: bulbMat, base: 0.45, night: 1.25 });
  const bulbs = new THREE.Mesh(mergeColored(bulbParts), bulbMat);
  bulbs.userData.noShadow = true;
  group.add(bulbs);

  const signTex = textTexture(['ANCHOR PIER'], { w: 512, h: 128, bg: '#1e6e8c', border: '#ffe596' });
  const sign = twoSidedPanel(new THREE.PlaneGeometry(5.6, 1.35), toonMat(0xffffff, { map: signTex }));
  sign.position.set(0, 9.15, 0);
  sign.rotation.y = Math.PI / 2;
  group.add(sign);

  return place(group, x, z, 0);
}

// ---------------------------------------------------------------------------
// North District: Neptune's Crown Conservatory & Pearl Geyser Fountain
// ---------------------------------------------------------------------------
function buildNeptuneRotunda(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'NeptuneRotunda';
  const parts = [
    { geo: new THREE.CylinderGeometry(5.7, 6.1, 0.8, 32), color: 0xd9e4e6, pos: [0, 0.4, 0] },
    { geo: new THREE.CylinderGeometry(5.1, 5.4, 0.6, 32), color: 0xecf3f4, pos: [0, 1.0, 0] },
    { geo: new THREE.CylinderGeometry(3.8, 4.0, 5.6, 28), color: 0x7ac5d4, pos: [0, 4.0, 0] },
    { geo: new THREE.CylinderGeometry(5.2, 5.3, 0.65, 32), color: 0xd9e4e6, pos: [0, 6.9, 0] },
    { geo: new THREE.TorusGeometry(5.22, 0.16, 8, 36), color: 0xf2be38, pos: [0, 7.22, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.SphereGeometry(4.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), color: 0x3fa8c4, pos: [0, 7.2, 0] },
    // Golden trident spire
    { geo: new THREE.CylinderGeometry(0.16, 0.22, 3.4, 10), color: 0xf4be32, pos: [0, 12.8, 0] },
    { geo: new THREE.TorusGeometry(0.85, 0.13, 8, 18, Math.PI), color: 0xf4be32, pos: [0, 13.7, 0], rot: [0, 0, Math.PI] },
    { geo: new THREE.ConeGeometry(0.24, 0.9, 8), color: 0xffe27a, pos: [0, 14.8, 0] },
    { geo: new THREE.ConeGeometry(0.2, 0.75, 8), color: 0xffe27a, pos: [-0.85, 14.1, 0] },
    { geo: new THREE.ConeGeometry(0.2, 0.75, 8), color: 0xffe27a, pos: [0.85, 14.1, 0] },
  ];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const px = Math.sin(a) * 4.75, pz = Math.cos(a) * 4.75;
    parts.push({ geo: new THREE.CylinderGeometry(0.32, 0.38, 5.5, 12), color: 0xf4f7f7, pos: [px, 4.0, pz] });
    parts.push({ geo: new THREE.CylinderGeometry(0.46, 0.46, 0.3, 12), color: 0xe4b84a, pos: [px, 6.6, pz] });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT);
  group.add(mesh);

  const glowParts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    glowParts.push({ geo: new THREE.SphereGeometry(0.44, 12, 8), color: 0x9ef9ff, pos: [Math.sin(a) * 3.85, 4.2, Math.cos(a) * 3.85] });
  }
  const glowMat = toonMat(0x9ef9ff, { vertexColors: true, emissive: 0x3ae8ff, emissiveIntensity: 0.75, unique: true });
  lampMaterials.push({ mat: glowMat, base: 0.45, night: 1.2 });
  group.add(new THREE.Mesh(mergeColored(glowParts), glowMat));

  place(group, x, z, rotY);
  colliders.addCircle(x, z, 5.9, { yMax: 15, tag: 'neptunerotunda' });
  return group;
}

function buildPearlFountain(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'PearlFountain';
  const parts = [
    { geo: new THREE.CylinderGeometry(3.4, 3.6, 0.75, 28), color: 0xd8e5e8, pos: [0, 0.38, 0] },
    { geo: new THREE.TorusGeometry(3.4, 0.22, 10, 32), color: 0x7ac5d4, pos: [0, 0.78, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.CylinderGeometry(3.15, 3.15, 0.25, 24), color: 0x56cfe8, pos: [0, 0.7, 0] },
    { geo: new THREE.CylinderGeometry(0.75, 1.05, 1.9, 16), color: 0xe9f0f2, pos: [0, 1.6, 0] },
    { geo: new THREE.CylinderGeometry(1.85, 1.2, 0.55, 22), color: 0xf4c2b2, pos: [0, 2.55, 0] },
    { geo: new THREE.CylinderGeometry(0.45, 0.65, 1.3, 14), color: 0xe9f0f2, pos: [0, 3.3, 0] },
  ];
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.04, OUT);
  group.add(mesh);

  const orbMat = toonMat(0xdfffff, { emissive: 0x48f2ff, emissiveIntensity: 0.9, unique: true });
  lampMaterials.push({ mat: orbMat, base: 0.65, night: 1.35 });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 14), orbMat);
  orb.position.set(0, 4.7, 0);
  addOutline(orb, 0.035, OUT);
  group.add(orb);
  animated.push({ type: 'bob', obj: orb, baseY: 4.7, amp: 0.28, speed: 1.8 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 3.55, { yMax: 5.5, tag: 'fountain' });
  return group;
}

// ---------------------------------------------------------------------------
// Southwest District: Sunken Galleon "The Jolly Barnacle"
// ---------------------------------------------------------------------------
function buildSunkenGalleon(colliders, x, z, rotY, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'SunkenGalleon';
  const tilt = new THREE.Group();
  tilt.rotation.set(-0.12, 0, 0.16);

  const WOOD = 0x7c4e2b, WOOD_LT = 0x9c663b, TRIM = 0xdba438, SAIL = 0x4ca87a;
  const hull = new THREE.CapsuleGeometry(3.0, 9.2, 8, 20);
  hull.rotateX(Math.PI / 2);
  hull.scale(1.05, 0.78, 1);
  const parts = [
    { geo: hull, color: WOOD, pos: [0, 1.9, 0] },
    { geo: new THREE.BoxGeometry(5.6, 1.8, 4.4), color: WOOD_LT, pos: [0, 3.6, -3.6] },
    { geo: new THREE.BoxGeometry(6.0, 0.3, 4.8), color: TRIM, pos: [0, 4.55, -3.6] },
    // Bowsprit
    { geo: new THREE.CylinderGeometry(0.14, 0.32, 6.2, 10), color: WOOD_LT, pos: [0, 3.5, 8.6], rot: [1.18, 0, 0] },
    // Mainmast + foremast + yardarms
    { geo: new THREE.CylinderGeometry(0.22, 0.36, 12.5, 12), color: WOOD_LT, pos: [0, 7.6, 0.4] },
    { geo: new THREE.CylinderGeometry(0.95, 0.72, 0.85, 12), color: WOOD, pos: [0, 11.4, 0.4] },
    { geo: new THREE.CylinderGeometry(0.14, 0.14, 7.4, 10), color: WOOD_LT, pos: [0, 9.2, 0.4], rot: [0, 0, Math.PI / 2] },
    { geo: new THREE.BoxGeometry(6.6, 3.4, 0.16), color: SAIL, pos: [0, 7.3, 0.65], rot: [0.1, 0, 0] },
    { geo: new THREE.CylinderGeometry(0.16, 0.26, 8.8, 10), color: WOOD_LT, pos: [0, 5.9, -4.0] },
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 5.0, 8), color: WOOD_LT, pos: [0, 7.4, -4.0], rot: [0, 0, Math.PI / 2] },
    // Giant iron anchor leaning against bow
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 3.4, 8), color: 0x3b4859, pos: [2.7, 1.8, 4.8], rot: [0, 0, -0.3] },
    { geo: new THREE.TorusGeometry(0.95, 0.18, 8, 16, Math.PI), color: 0x3b4859, pos: [2.9, 0.7, 4.8], rot: [0, 0.4, Math.PI] },
  ];
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT);
  tilt.add(mesh);

  const lampParts = [];
  for (const sx of [-1, 1]) {
    for (let pz = -4; pz <= 4; pz += 2.6) {
      lampParts.push({ geo: new THREE.SphereGeometry(0.32, 10, 8), color: 0xffdf88, pos: [sx * 2.95, 2.3, pz] });
    }
  }
  lampParts.push({ geo: new THREE.SphereGeometry(0.45, 12, 8), color: 0xffcf6e, pos: [0, 5.2, -6.1] });
  const lampMat = toonMat(0xffe699, { vertexColors: true, emissive: 0xff9e2c, emissiveIntensity: 0.85, unique: true });
  lampMaterials.push({ mat: lampMat, base: 0.5, night: 1.35 });
  tilt.add(new THREE.Mesh(mergeColored(lampParts), lampMat));

  group.add(tilt);
  place(group, x, z, rotY);
  colliders.addBox(x, z, 3.6, 7.6, rotY, { yMax: 14, tag: 'galleon' });
  return group;
}

// ---------------------------------------------------------------------------
// South & West Landmarks: Starfish Bubbledome & West Tidal Clock Tower
// ---------------------------------------------------------------------------
function buildStarfishDome(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'StarfishDome';
  const parts = [
    { geo: new THREE.CylinderGeometry(5.0, 5.3, 1.4, 28), color: 0xe6889e, pos: [0, 0.7, 0] },
    { geo: new THREE.TorusGeometry(5.05, 0.2, 8, 32), color: 0xf4c44e, pos: [0, 1.45, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.SphereGeometry(4.7, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), color: 0x6fd8ea, pos: [0, 1.4, 0] },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.34, 4.2, 10), color: 0xfff0dc, pos: [Math.sin(a) * 4.85, 2.1, Math.cos(a) * 4.85], rot: [Math.cos(a) * -0.25, 0, Math.sin(a) * 0.25] });
  }
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT);
  group.add(mesh);

  // Rotating golden starfish crown
  const starShape = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.65 : 1.65;
    const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy); else starShape.lineTo(sx, sy);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  starGeo.center();
  const starMat = toonMat(0xffd24c, { emissive: 0xff9a1f, emissiveIntensity: 0.65, unique: true });
  lampMaterials.push({ mat: starMat, base: 0.4, night: 1.25 });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.set(0, 7.6, 0);
  addOutline(star, 0.04, OUT);
  group.add(star);
  animated.push({ type: 'spin', obj: star, axis: 'y', speed: 0.75 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 5.3, { yMax: 10, tag: 'starfishdome' });
  return group;
}

function buildTidalClockTower(colliders, x, z, animated, lampMaterials) {
  const group = new THREE.Group();
  group.name = 'TidalClockTower';
  const parts = [
    { geo: new THREE.CylinderGeometry(3.3, 3.7, 1.4, 24), color: 0x6f879c, pos: [0, 0.7, 0] },
    { geo: new THREE.CylinderGeometry(2.5, 3.0, 8.2, 24), color: 0x8cc9b8, pos: [0, 5.5, 0] },
    { geo: new THREE.TorusGeometry(2.75, 0.18, 8, 28), color: 0xf2b630, pos: [0, 6.2, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(2.58, 0.18, 8, 28), color: 0xf2b630, pos: [0, 9.5, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.ConeGeometry(3.1, 3.2, 24), color: 0xd85a4e, pos: [0, 11.2, 0] },
    { geo: new THREE.SphereGeometry(0.38, 12, 8), color: 0xf2b630, pos: [0, 13.0, 0] },
  ];
  const mesh = new THREE.Mesh(mergeColored(parts), toonMat(0xffffff, { vertexColors: true }));
  addOutline(mesh, 0.05, OUT);
  group.add(mesh);

  const dialMat = toonMat(0xfff7d6, { emissive: 0xffc857, emissiveIntensity: 0.7, unique: true });
  lampMaterials.push({ mat: dialMat, base: 0.4, night: 1.2 });
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.25, 24), dialMat);
  dial.rotation.z = Math.PI / 2;
  dial.position.set(2.55, 7.9, 0);
  group.add(dial);

  const hand = new THREE.Group();
  hand.position.set(2.72, 7.9, 0);
  const handMesh = new THREE.Mesh(
    mergeColored([
      { geo: new THREE.BoxGeometry(0.08, 1.05, 0.14), color: 0x2a1830, pos: [0, 0.42, 0] },
      { geo: new THREE.SphereGeometry(0.14, 8, 6), color: 0xe25648, pos: [0, 0, 0] },
    ]),
    toonMat(0xffffff, { vertexColors: true }),
  );
  hand.add(handMesh);
  group.add(hand);
  animated.push({ type: 'spin', obj: hand, axis: 'x', speed: -0.5 });

  place(group, x, z, 0);
  colliders.addCircle(x, z, 3.7, { yMax: 13.5, tag: 'clocktower' });
  return group;
}

// ---------------------------------------------------------------------------
// Reef Streetlamps & Outer Perimeter Instanced Props (r = 62..92)
// ---------------------------------------------------------------------------
function buildReefLamps(parent, colliders, heightAt, lampPositions, lampMaterials) {
  const postGeo = mergeColored([
    { geo: new THREE.CylinderGeometry(0.22, 0.3, 0.45, 10), color: 0x4c687c, pos: [0, 0.22, 0] },
    { geo: new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8), color: 0x5c7c92, pos: [0, 2.0, 0] },
    { geo: new THREE.TorusGeometry(0.42, 0.07, 8, 16, Math.PI), color: 0x5c7c92, pos: [0.42, 3.8, 0] },
  ]);
  const bulbGeo = new THREE.SphereGeometry(0.32, 12, 10);
  bulbGeo.translate(0.84, 3.65, 0);

  const ts = lampPositions.map(([x, z, ry = 0]) => {
    const y = heightAt(x, z);
    colliders.addCircle(x, z, 0.24, { yMax: y + 4.1, tag: 'lamp', camera: false });
    return { x, y, z, ry };
  });

  const posts = instancedMesh(postGeo, toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.02 });
  const bulbMat = toonMat(0xfff2b8, { emissive: 0xffb83c, emissiveIntensity: 0.75, unique: true });
  lampMaterials.push({ mat: bulbMat, base: 0.35, night: 1.3 });
  const bulbs = instancedMesh(bulbGeo, bulbMat, ts, { shadow: false });
  parent.add(posts, bulbs);
}

function seaFanGeometry(colorA, colorB) {
  const parts = [{ geo: new THREE.CylinderGeometry(0.14, 0.22, 0.7, 8), color: colorA, pos: [0, 0.3, 0] }];
  const rng = new RNG(colorA & 0xfff);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.24;
    const len = 2.2 - Math.abs(i) * 0.2;
    parts.push({
      geo: new THREE.CylinderGeometry(0.05, 0.09, len, 6),
      color: i % 2 ? colorA : colorB,
      pos: [Math.sin(a) * len * 0.45, 0.6 + Math.cos(a) * len * 0.45, rng.float(-0.08, 0.08)],
      rot: [0, 0, -a],
    });
  }
  for (let i = -2; i <= 2; i++) {
    parts.push({ geo: new THREE.TorusGeometry(0.95 + (2 - Math.abs(i)) * 0.25, 0.045, 6, 18, Math.PI * 0.85), color: colorB, pos: [0, 0.75 + Math.abs(i) * 0.25, 0], rot: [0, 0, Math.PI * 0.075] });
  }
  return mergeColored(parts);
}

function outerRockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const rng = new RNG(seed);
  const k1 = rng.float(1.2, 3.1), k2 = rng.float(2.0, 4.6);
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const n = 1 + 0.2 * Math.sin(v.x * k1 + v.y * 2) * Math.cos(v.z * k2);
    v.multiplyScalar(n); v.y *= 0.72;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function outerKelpGeometry() {
  const height = 6.5, width = 0.6;
  const g = new THREE.PlaneGeometry(width, height, 1, 14);
  g.translate(0, height / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / height;
    p.setX(i, p.getX(i) * (0.6 + 0.6 * Math.sin(t * Math.PI)) + Math.sin(t * 9) * 0.14);
    p.setZ(i, Math.sin(t * 5) * 0.16);
  }
  g.computeVertexNormals();
  const g2 = g.clone(); g2.rotateY(Math.PI / 2);
  return mergeColored([{ geo: g, color: 0x3a9b52 }, { geo: g2, color: 0x4bb664 }]);
}

function buildOuterCoralProps(parent, colliders, heightAt, avoid) {
  const rng = new RNG(2027);
  const ok = (x, z, m) => !avoid(x, z, m);

  // Giant sea fans in the outer districts (r = 56..90)
  for (const [ca, cb] of [[0xe85a9c, 0xff94c2], [0xff8642, 0xffbe6b], [0x3eb8b0, 0x82ede0]]) {
    const ts = [];
    for (let i = 0; i < 24; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(52, 90);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.0)) continue;
      const s = rng.float(0.95, 1.55);
      const y = heightAt(x, z);
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      colliders.addCircle(x, z, 0.55 * s, { yMax: y + 2.6 * s, tag: 'seafan', camera: false });
    }
    if (ts.length) parent.add(instancedMesh(seaFanGeometry(ca, cb), toonMat(0xffffff, { vertexColors: true }), ts, { outline: 0.03 }));
  }

  // Outer perimeter reef boulders (r = 72..94)
  for (const [seed, col] of [[11, 0x8986a6], [12, 0x9b9088]]) {
    const ts = [];
    for (let i = 0; i < 24; i++) {
      const a = rng.float(0, Math.PI * 2), d = i < 12 ? rng.float(86, 95) : rng.float(66, 86);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!ok(x, z, 2.5)) continue;
      const s = d > 85 ? rng.float(1.9, 3.4) : rng.float(0.7, 1.6);
      const y = heightAt(x, z) + s * 0.08;
      ts.push({ x, y, z, ry: rng.float(0, 6.28), s });
      if (s > 0.85) colliders.addCircle(x, z, s * 0.9, { yMax: y + s * 0.65, tag: 'rock', camera: s > 2.1 });
    }
    if (ts.length) parent.add(instancedMesh(outerRockGeometry(seed), toonMat(col), ts, { outline: 0.04 }));
  }

  // Outer kelp forest ring (r = 74..95)
  const kelpMat = applySway(toonMat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, unique: true }), 0.11, 1.1);
  const kelp = [];
  for (let i = 0; i < 110; i++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(72, 95);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ok(x, z, 1.2)) continue;
    kelp.push({ x, y: heightAt(x, z) - 0.1, z, ry: rng.float(0, 6.28), s: rng.float(1.1, 2.1) });
  }
  if (kelp.length) parent.add(instancedMesh(outerKelpGeometry(), kelpMat, kelp, { shadow: false }));
}

export const CORAL_EXTRA_CORRIDORS = [
  { ax: 40, az: -64, bx: 40, bz: 0, halfWidth: 3.6 },      // East Promenade (bypasses backyard fence at z=-30, x<=34.6)
  { ax: -45, az: -63, bx: 41, bz: -63, halfWidth: 3.8 },   // North Neptune Crescent
  { ax: 33, az: 0, bx: 33, bz: 56, halfWidth: 3.5 },       // Southeast Avenue
  { ax: -45, az: 56, bx: 34, bz: 56, halfWidth: 3.6 },     // South Market & Harbor Boulevard
];

export const CORAL_EXTRA_LOTS = [
  // East: Anchor Pier & Ferris Boardwalk
  { x: 60, z: 0, r: 12 }, { x: 77, z: 0, r: 11 }, { x: 64, z: -17, r: 6 }, { x: 64, z: 17, r: 6 },
  // North: Neptune Fountain Gardens & Rotunda
  { x: 0, z: -63, r: 14 }, { x: 0, z: -77, r: 10 }, { x: 0, z: -49, r: 7 }, { x: -24, z: -71, r: 6 }, { x: 24, z: -71, r: 6 },
  // Southwest: Shipwreck Quay & Sunken Galleon
  { x: -53, z: 42, r: 11 }, { x: -70, z: 45, r: 11 }, { x: -60, z: 62, r: 6 },
  // South: Starfish Arena & Reef Market
  { x: 12, z: 56, r: 11 }, { x: 12, z: 72, r: 9 }, { x: -8, z: 64, r: 5.5 }, { x: 29, z: 64, r: 5.5 },
  // West: Tidal Clock Roundabout
  { x: -76, z: 0, r: 10 },
];

export const CORAL_OBJECTIVES = [
  { x: 60, z: 0, name: 'Anchor Pier Plaza' },
  { x: 0, z: -63, name: 'Neptune Fountain Courtyard' },
  { x: -53, z: 42, name: 'Shipwreck Quay' },
];

export function buildCoralExpansion({ parent, colliders, heightAt, roadMat, avoid, animated, lampMaterials }) {
  const district = new THREE.Group();
  district.name = 'CoralExpansion';

  // ---- District avenue & plaza surfaces ----
  const addRoadStrip = (ax, az, bx, bz, hw, y = 0.022) => {
    const len = Math.hypot(bx - ax, bz - az);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, len), roadMat(len));
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(bx - ax, bz - az);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((ax + bx) / 2, y, (az + bz) / 2);
    mesh.receiveShadow = true;
    district.add(mesh);
  };
  addRoadStrip(40, -64, 40, 0, 3.4, 0.021);
  addRoadStrip(-45, -63, 41, -63, 3.6, 0.022);
  addRoadStrip(33, 0, 33, 56, 3.3, 0.021);
  addRoadStrip(-45, 56, 34, 56, 3.4, 0.022);

  // Boardwalk timber decks at Anchor Pier (East) & Shipwreck Quay (Southwest)
  const makeDeck = (x, z, w, d) => {
    const t = boardwalkTexture().clone();
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(w / 5, d / 5);
    const m = toonMat(0xffffff, { map: t, unique: true, steps: 4 });
    m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    applyCaustics(m, 0.2);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(x, 0.035, z);
    deck.receiveShadow = true;
    district.add(deck);
  };
  makeDeck(68, 0, 24, 22);
  makeDeck(-55, 43, 18, 20);

  // Circular mosaic courtyard at Neptune Fountain Plaza (North) & Starfish Plaza (South)
  const mosaicMat = toonMat(0xffffff, { map: plazaMosaicTexture(), unique: true, steps: 4 });
  mosaicMat.polygonOffset = true; mosaicMat.polygonOffsetFactor = -3; mosaicMat.polygonOffsetUnits = -3;
  applyCaustics(mosaicMat, 0.22);
  for (const [px, pz, rad] of [[0, -63, 12.5], [12, 56, 9.5]]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(rad, 40), mosaicMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(px, 0.032, pz);
    disc.receiveShadow = true;
    district.add(disc);
  }

  // ---- East District: Anchor Pier & Ferris Wheel ----
  district.add(buildAnchorGate(colliders, 55, 0, lampMaterials));
  district.add(buildFerrisPier(colliders, 77, 0, -Math.PI / 2, animated, lampMaterials));
  district.add(buildCarnivalKiosk(colliders, 64, -17, 0, { stripeA: 0xff6464, stripeB: 0xfff5dc, base: 0x4db5cc }));
  district.add(buildCarnivalKiosk(colliders, 64, 17, Math.PI, { stripeA: 0x56c7a8, stripeB: 0xfff5dc, base: 0xe6849e }));

  // ---- North District: Neptune Conservatory & Pearl Fountain ----
  district.add(buildNeptuneRotunda(colliders, 0, -77, 0, lampMaterials));
  district.add(buildPearlFountain(colliders, 0, -49, animated, lampMaterials));
  district.add(buildCarnivalKiosk(colliders, -24, -71, 0.4, { stripeA: 0x62b8d4, stripeB: 0xf4f8f9, base: 0x8a6fd6 }));
  district.add(buildCarnivalKiosk(colliders, 24, -71, -0.4, { stripeA: 0x62b8d4, stripeB: 0xf4f8f9, base: 0x8a6fd6 }));
  district.add(buildSignPost(colliders, 11.5, -56, 0, ['NEPTUNE PLAZA'], { bg: '#23788f', border: '#ffe8a2' }));

  // ---- Southwest District: Shipwreck Quay & Sunken Galleon ----
  district.add(buildSunkenGalleon(colliders, -70, 45, 0.35, lampMaterials));
  district.add(buildCarnivalKiosk(colliders, -60, 62, 2.5, { stripeA: 0xc97b42, stripeB: 0xf4e4c8, base: 0x5c7288 }));
  district.add(buildSignPost(colliders, -48.5, 34, 0.45, ['SHIPWRECK QUAY'], { bg: '#7a4a2a', border: '#ffe19c' }));

  // ---- South District: Starfish Bubbledome & Reef Market ----
  district.add(buildStarfishDome(colliders, 12, 72, animated, lampMaterials));
  district.add(buildCarnivalKiosk(colliders, -8, 64, 0.3, { stripeA: 0xf07aa6, stripeB: 0xfff3d8, base: 0x5cb8b2 }));
  district.add(buildCarnivalKiosk(colliders, 29, 64, -0.3, { stripeA: 0xf2a84b, stripeB: 0xfff3d8, base: 0x6b7fd6 }));
  district.add(buildSignPost(colliders, 3.5, 49.5, 0, ['REEF MARKET'], { bg: '#b84b7c', border: '#fff0b8' }));

  // ---- West Gate: Tidal Clock Tower ----
  district.add(buildTidalClockTower(colliders, -82, 0, animated, lampMaterials));
  district.add(buildSignPost(colliders, -68, -6.5, 0.3, ['TIDAL CLOCK'], { bg: '#2e7d6f', border: '#ffe9a8' }));

  // ---- Streetlamps along avenues ----
  buildReefLamps(district, colliders, heightAt, [
    [-32, -6.2, -Math.PI / 2], [32, -6.2, -Math.PI / 2], [48, -6.2, -Math.PI / 2], [48, 6.2, Math.PI / 2],
    [-60, -6.2, -Math.PI / 2], [-60, 6.2, Math.PI / 2],
    [-38.5, -24, Math.PI], [-38.5, -48, Math.PI], [-38.5, 24, Math.PI],
    [45.2, -24, 0], [45.2, -48, 0],
    [-16, -57.5, Math.PI / 2], [16, -57.5, Math.PI / 2],
    [-16, 50.5, -Math.PI / 2], [22, 50.5, -Math.PI / 2],
  ], lampMaterials);

  // ---- Outer Reef Instanced Flora & Rocks ----
  buildOuterCoralProps(district, colliders, heightAt, avoid);

  parent.add(district);
  return district;
}

export { rayTexture, glowTexture };
