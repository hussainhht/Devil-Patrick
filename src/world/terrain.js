// Analytic terrain for Coral Row and The Dark: flat avenues/plazas, map-specific dunes or caldera ridges, and outer rim walls.
import * as THREE from 'three';
import { smoothstep, RNG } from '../core/rng.js';
import { toonMat, applyCaustics } from '../render/toon.js';
import { sandTexture } from '../render/textures.js';

export const MAP_RADIUS = 96;      // expanded playable boundary
export const ROAD = { z: 0, halfWidth: 4.6, xMin: -98, xMax: 98 };
export const CROSS_ROAD = { x: -44, halfWidth: 4, zMin: -88, zMax: 88 };

/** Circular flat zones (house lots, landmark plazas). Populated for the active map before building/swapping. */
export const flatZones = [];
/** Linear flat corridors { ax, az, bx, bz, halfWidth, blend } for district avenues & ring roads. */
export const roadCorridors = [];

let activeMap = 'coral';

export function setTerrainState(map = 'coral', zones = null, corridors = null) {
  activeMap = map === 'dark' ? 'dark' : map === 'frozen' ? 'frozen' : 'coral';
  if (zones) {
    flatZones.length = 0;
    for (let i = 0; i < zones.length; i++) flatZones.push(zones[i]);
  }
  if (corridors) {
    roadCorridors.length = 0;
    for (let i = 0; i < corridors.length; i++) roadCorridors.push(corridors[i]);
  }
}

export function getTerrainMap() {
  return activeMap;
}

function segmentDistanceXZ(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const l2 = vx * vx + vz * vz;
  if (l2 < 1e-6) return Math.hypot(px - ax, pz - az);
  let t = ((px - ax) * vx + (pz - az) * vz) / l2;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const ang = Math.atan2(z, x);
  let h;
  if (activeMap === 'dark') {
    // Abyssal caldera terraces and radial volcanic channels (bounded <= ~1.4 m inside playable area)
    h = 0.64 * Math.cos(x * 0.068 - 0.9) * Math.sin(z * 0.072 + 0.5)
      + 0.36 * Math.sin(r * 0.135 - 1.1) * Math.cos(ang * 4 + 0.4)
      + 0.20 * Math.cos(x * 0.23 + z * 0.19);
    h = Math.max(h, -0.32) + 0.32;
  } else if (activeMap === 'frozen') {
    // Soft winter snowdrifts + frost ridges (gentle enough for crisp chases & navPoints <= 1.5 m)
    h = 0.52 * Math.sin(x * 0.062 - 0.4) * Math.cos(z * 0.074 + 0.8)
      + 0.34 * Math.cos(r * 0.11 + 0.6) * Math.sin(ang * 5 - 0.3)
      + 0.16 * Math.sin(x * 0.21 + z * 0.17);
    h = Math.max(h, -0.22) + 0.22;
  } else {
    // Sunny reef sand dunes
    h = 0.56 * Math.sin(x * 0.078 + 0.6) * Math.cos(z * 0.066 - 0.3)
      + 0.35 * Math.sin(x * 0.16 + z * 0.05 + 1.3) * Math.sin(z * 0.125 + 0.7)
      + 0.18 * Math.sin(x * 0.30 - z * 0.26);
    h = Math.max(h, -0.25) + 0.25;
  }

  // Flatten near primary roads, district corridors, and landmark lots
  let flat = 0;
  const dMain = segmentDistanceXZ(x, z, ROAD.xMin, ROAD.z, ROAD.xMax, ROAD.z);
  flat = Math.max(flat, 1 - smoothstep(ROAD.halfWidth + 1.5, ROAD.halfWidth + 7, dMain));
  const dCross = segmentDistanceXZ(x, z, CROSS_ROAD.x, CROSS_ROAD.zMin, CROSS_ROAD.x, CROSS_ROAD.zMax);
  flat = Math.max(flat, 1 - smoothstep(CROSS_ROAD.halfWidth + 1.5, CROSS_ROAD.halfWidth + 6, dCross));

  for (let i = 0; i < roadCorridors.length; i++) {
    const c = roadCorridors[i];
    const hw = c.halfWidth ?? 3.6;
    const blend = c.blend ?? 5.5;
    const d = segmentDistanceXZ(x, z, c.ax, c.az, c.bx, c.bz);
    flat = Math.max(flat, 1 - smoothstep(hw + 1.2, hw + blend, d));
  }
  for (let i = 0; i < flatZones.length; i++) {
    const f = flatZones[i];
    const d = Math.hypot(x - f.x, z - f.z);
    flat = Math.max(flat, 1 - smoothstep(f.r, f.r + 5, d));
  }
  h *= 1 - flat;

  // Rim ridge outside playable radius (starts at MAP_RADIUS - 8 = 88 so edge spawns r in [78, 88] stay flat)
  const ridge = smoothstep(MAP_RADIUS - 8, MAP_RADIUS + 16, r);
  if (activeMap === 'dark') {
    h += ridge * (8.4 + 3.1 * Math.sin(ang * 9 + 0.4) + 2.0 * Math.cos(ang * 17 - 0.8));
  } else if (activeMap === 'frozen') {
    h += ridge * (7.8 + 2.8 * Math.cos(ang * 8 + 0.5) + 1.9 * Math.sin(ang * 15 - 0.3));
  } else {
    h += ridge * (6.2 + 2.3 * Math.sin(ang * 7) + 1.6 * Math.sin(ang * 13 + 1));
  }
  return h;
}

const terrainTexCache = new Map();

function getCoralSandTexture() {
  if (terrainTexCache.has('coral-sand')) return terrainTexCache.get('coral-sand');
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([235, 209, 147, 255]), 1, 1);
    fallback.needsUpdate = true;
    terrainTexCache.set('coral-sand', fallback);
    return fallback;
  }
  const t = sandTexture().clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(38, 38);
  t.needsUpdate = true;
  terrainTexCache.set('coral-sand', t);
  return t;
}

function getAbyssTerrainTextures() {
  if (terrainTexCache.has('dark-pair')) return terrainTexCache.get('dark-pair');
  if (typeof document === 'undefined') {
    const base = new THREE.DataTexture(new Uint8Array([32, 44, 72, 255]), 1, 1);
    const em = new THREE.DataTexture(new Uint8Array([8, 36, 48, 255]), 1, 1);
    base.needsUpdate = true; em.needsUpdate = true;
    const pair = { base, emissive: em };
    terrainTexCache.set('dark-pair', pair);
    return pair;
  }
  // Base dark basalt seafloor with slate plates and ash grit
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#24304a';
  g.fillRect(0, 0, 512, 512);
  const rng = new RNG(909);
  for (let i = 0; i < 85; i++) {
    const x = rng.float(0, 512), y = rng.float(0, 512), r = rng.float(22, 74);
    const col = rng.chance(0.5) ? '22,30,50' : '52,68,104';
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, `rgba(${col},0.42)`);
      grd.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grd;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = rng.chance(0.55) ? 'rgba(14,19,34,0.55)' : 'rgba(92,118,168,0.38)';
    g.fillRect(rng.float(0, 512), rng.float(0, 512), rng.float(1, 2.8), rng.float(1, 2.8));
  }

  // Seamless bioluminescent mineral veins (drawn onto both albedo and emissive canvas)
  const ec = document.createElement('canvas');
  ec.width = 256; ec.height = 256;
  const eg = ec.getContext('2d');
  eg.fillStyle = '#000000';
  eg.fillRect(0, 0, 256, 256);

  const veinRng = new RNG(404);
  for (let i = 0; i < 26; i++) {
    const x0 = veinRng.float(0, 256), y0 = veinRng.float(0, 256);
    const a = veinRng.float(0, Math.PI * 2), len = veinRng.float(24, 68);
    const xm = x0 + Math.cos(a + 0.35) * len * 0.5, ym = y0 + Math.sin(a + 0.35) * len * 0.5;
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    const cyan = veinRng.chance(0.72);
    const glowStroke = cyan ? 'rgba(46,245,255,0.65)' : 'rgba(182,88,255,0.6)';
    const coreStroke = cyan ? 'rgba(185,255,255,0.9)' : 'rgba(240,185,255,0.85)';
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      eg.lineCap = 'round';
      eg.strokeStyle = glowStroke; eg.lineWidth = 4.2;
      eg.beginPath(); eg.moveTo(x0 + ox, y0 + oy); eg.quadraticCurveTo(xm + ox, ym + oy, x1 + ox, y1 + oy); eg.stroke();
      eg.strokeStyle = coreStroke; eg.lineWidth = 1.5;
      eg.beginPath(); eg.moveTo(x0 + ox, y0 + oy); eg.quadraticCurveTo(xm + ox, ym + oy, x1 + ox, y1 + oy); eg.stroke();

      g.lineCap = 'round';
      g.strokeStyle = cyan ? 'rgba(54,225,245,0.38)' : 'rgba(165,92,245,0.34)';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo((x0 + ox) * 2, (y0 + oy) * 2);
      g.quadraticCurveTo((xm + ox) * 2, (ym + oy) * 2, (x1 + ox) * 2, (y1 + oy) * 2);
      g.stroke();
    }
  }

  const base = new THREE.CanvasTexture(c);
  base.colorSpace = THREE.SRGBColorSpace;
  base.wrapS = base.wrapT = THREE.RepeatWrapping;
  base.repeat.set(34, 34);
  base.anisotropy = 4;

  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  emissive.repeat.set(34, 34);
  emissive.anisotropy = 2;

  const pair = { base, emissive };
  terrainTexCache.set('dark-pair', pair);
  return pair;
}

function getFrozenSnowTexture() {
  if (terrainTexCache.has('frozen-snow')) return terrainTexCache.get('frozen-snow');
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([215, 232, 248, 255]), 1, 1);
    fallback.needsUpdate = true;
    terrainTexCache.set('frozen-snow', fallback);
    return fallback;
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#cfe1f2';
  g.fillRect(0, 0, 512, 512);
  const rng = new RNG(1225);
  // Soft wind-sculpted snow drift bands & frost patches
  for (let i = 0; i < 75; i++) {
    const x = rng.float(0, 512), y = rng.float(0, 512), r = rng.float(24, 80);
    const col = rng.chance(0.55) ? '240,248,255' : '165,196,228';
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      grd.addColorStop(0, `rgba(${col},0.46)`);
      grd.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grd;
      g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  // Subtle icy sparkle specks & frost ripples
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = rng.chance(0.6) ? 'rgba(255,255,255,0.65)' : 'rgba(130,170,215,0.38)';
    g.fillRect(rng.float(0, 512), rng.float(0, 512), rng.float(1, 2.5), rng.float(1, 2.5));
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(34, 34);
  t.anisotropy = 4;
  terrainTexCache.set('frozen-snow', t);
  return t;
}

export function buildTerrain(map = activeMap) {
  const prev = activeMap;
  activeMap = map === 'dark' ? 'dark' : map === 'frozen' ? 'frozen' : 'coral';
  const size = 320, seg = 160;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  let mat;
  if (activeMap === 'dark') {
    const { base, emissive } = getAbyssTerrainTextures();
    mat = toonMat(0xa8bce0, { map: base, emissive: 0xffffff, emissiveIntensity: 0.52, unique: true, steps: 4 });
    mat.emissiveMap = emissive;
    applyCaustics(mat, 0.25, [0.24, 0.92, 1.0], 0.55);
  } else if (activeMap === 'frozen') {
    const tex = getFrozenSnowTexture();
    mat = toonMat(0xdceeff, { map: tex, emissive: 0x162640, emissiveIntensity: 0.28, unique: true, steps: 4 });
    applyCaustics(mat, 0.22, [0.58, 0.85, 1.0], 0.35);
  } else {
    const tex = getCoralSandTexture();
    // slight warm multiply + softer caustics: the untone-mapped sand clipped to near-white in sunlit areas
    mat = toonMat(0xeee0c4, { map: tex, unique: true, steps: 4 });
    applyCaustics(mat, 0.3, undefined, 0.75);
  }
  activeMap = prev;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
