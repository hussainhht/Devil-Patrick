// Analytic terrain: flat neighbourhood core, gentle dunes outside, ridge at the map edge.
import * as THREE from 'three';
import { smoothstep } from '../core/rng.js';
import { toonMat, applyCaustics } from '../render/toon.js';
import { sandTexture } from '../render/textures.js';

export const MAP_RADIUS = 72;      // playable boundary
export const ROAD = { z: 0, halfWidth: 4.6, xMin: -90, xMax: 90 };
export const CROSS_ROAD = { x: -44, halfWidth: 4, zMin: -60, zMax: 60 };

/** Circular flat zones (house lots, plazas). Filled by World before the terrain mesh is built. */
export const flatZones = [];

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  // dunes
  let h = 0.55 * Math.sin(x * 0.085 + 0.6) * Math.cos(z * 0.07 - 0.3)
        + 0.35 * Math.sin(x * 0.17 + z * 0.05 + 1.3) * Math.sin(z * 0.13 + 0.7)
        + 0.18 * Math.sin(x * 0.31 - z * 0.27);
  h = Math.max(h, -0.25) + 0.25;
  // flatten near roads and lots
  let flat = 0;
  flat = Math.max(flat, 1 - smoothstep(ROAD.halfWidth + 1.5, ROAD.halfWidth + 7, Math.abs(z - ROAD.z)));
  flat = Math.max(flat, 1 - smoothstep(CROSS_ROAD.halfWidth + 1.5, CROSS_ROAD.halfWidth + 6, Math.abs(x - CROSS_ROAD.x)));
  for (const f of flatZones) {
    const d = Math.hypot(x - f.x, z - f.z);
    flat = Math.max(flat, 1 - smoothstep(f.r, f.r + 5, d));
  }
  h *= 1 - flat;
  // rim ridge (outside the playable radius)
  const ridge = smoothstep(MAP_RADIUS - 8, MAP_RADIUS + 14, r);
  h += ridge * (5.5 + 2.2 * Math.sin(Math.atan2(z, x) * 7) + 1.5 * Math.sin(Math.atan2(z, x) * 13 + 1));
  return h;
}

export function buildTerrain() {
  const size = 230, seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const tex = sandTexture();
  // slight warm multiply + softer caustics: the untone-mapped sand clipped to near-white in sunlit areas
  const mat = toonMat(0xeee0c4, { map: tex, unique: true, steps: 4 });
  applyCaustics(mat, 0.3, undefined, 0.75);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
