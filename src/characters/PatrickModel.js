// Player character: original cartoon sea-brawler with switchable skins ("Patrick" is only the project's working name).
// Default skin ("ember"): tangerine sea star with a V-shaped torso, crimson luchador mask, purple flame trunks,
// red boxing gloves and red boots. Alternate skins include "pink" (original round jelly/axolotl silhouette),
// "tide" (ocean reef wrestler), "gold" (championship gold wrestler), "star" (five-ray celestial rose star knight
// in navy armor), "crab" (wealthy merchant crab), "sponge" (cheerful sea-sponge diver), and "squirrel"
// (squirrel-inspired space diver). Faces +Z, feet at y = 0.
import * as THREE from 'three';
import { toonMat, addOutline, outlineMaterial, mergeColored, limbGeometry } from '../render/toon.js';
import { angleDiff, damp, clamp } from '../core/rng.js';
import { SKINS, DEFAULT_SKIN_ID, getSkinConfig, getSkinTrunksTexture } from './skins.js';
import { buildExtraSkinGeometries, EXTRA_SKIN_META } from './skinGeometries.js';
import { createAccessoryAttachment } from './skinAccessories.js';

export { SKINS, DEFAULT_SKIN_ID };

const HIP_Y = 0.5;
const STAR_Z_SQUASH = 0.86;
const JELLY_Z_SQUASH = 0.94;

// Star body profile relative to the hips pivot: [radius, y]. Broad chest, narrow waist (wrestler V-shape).
const STAR_PROFILE = [
  [0.0, -0.1], [0.3, -0.085], [0.44, -0.02], [0.49, 0.12], [0.48, 0.28], [0.54, 0.46], [0.6, 0.62],
  [0.56, 0.78], [0.45, 0.95], [0.34, 1.1], [0.235, 1.25], [0.135, 1.39], [0.055, 1.5], [0.0, 1.55],
];

// Pink jelly/axolotl profile: plump round body with a smooth rounded dome head (distinctly non-star).
const JELLY_PROFILE = [
  [0.0, -0.10], [0.32, -0.08], [0.47, 0.02], [0.53, 0.22], [0.55, 0.44],
  [0.53, 0.64], [0.50, 0.80], [0.52, 0.96], [0.50, 1.12], [0.41, 1.25],
  [0.26, 1.34], [0.10, 1.38], [0.0, 1.39],
];

function makeProfileHelper(profile, zSquash) {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(80);
  function radiusAt(y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) {
        const t = (y - a.y) / ((b.y - a.y) || 1e-6);
        return a.x + (b.x - a.x) * t;
      }
    }
    return 0;
  }
  function surfacePoint(y, ang = 0, inset = 0) {
    const r = radiusAt(y) - inset;
    return new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r * zSquash);
  }
  function bandGeometry(y0, y1, offset, steps = 16, closeBottom = false) {
    const prof = [];
    for (let i = 0; i <= steps; i++) {
      const y = y0 + (i / steps) * (y1 - y0);
      prof.push(new THREE.Vector2(Math.max(0.001, radiusAt(y) + offset), y));
    }
    if (closeBottom) { prof[0].x = 0.06; prof[0].y = y0 - 0.015; }
    const g = new THREE.LatheGeometry(prof, 40);
    g.scale(1, 1, zSquash);
    g.computeVertexNormals();
    return g;
  }
  function bodyGeometry() {
    const bodyPts = curve.getPoints(40).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
    const g = new THREE.LatheGeometry(bodyPts, 40);
    g.scale(1, 1, zSquash);
    g.computeVertexNormals();
    return g;
  }
  return { radiusAt, surfacePoint, bandGeometry, bodyGeometry };
}

const starHelper = makeProfileHelper(STAR_PROFILE, STAR_Z_SQUASH);
const jellyHelper = makeProfileHelper(JELLY_PROFILE, JELLY_Z_SQUASH);

let cachedGeo = null;
function buildGeometries() {
  if (cachedGeo) return cachedGeo;

  // ---------------- star silhouette ----------------
  const starBody = starHelper.bodyGeometry();
  const starTrunks = starHelper.bandGeometry(-0.1, 0.24, 0.028, 14, true);
  // Mask: covers the upper star point down to just below the eyes, open at the very tip.
  const mask = starHelper.bandGeometry(0.86, 1.47, 0.018, 18);

  const arm = limbGeometry(0.22, 0.12, 0.6, 16);
  arm.translate(0, -0.06, 0);
  const leg = limbGeometry(0.22, 0.15, 0.42, 16);

  // Boot (split by material role so skin swaps recolor boots and trim without rebuilding geometry).
  const bootMain = mergeColored([
    { geo: new THREE.CylinderGeometry(0.175, 0.19, 0.26, 18), color: 0xffffff, pos: [0, 0.33, 0] },
  ]);
  const bootSole = mergeColored([
    { geo: new THREE.CylinderGeometry(0.215, 0.215, 0.07, 18), color: 0x2a1a24, pos: [0, 0.465, 0] },
  ]);
  const bootTrim = mergeColored([
    { geo: new THREE.TorusGeometry(0.182, 0.022, 6, 20), color: 0xffffff, pos: [0, 0.23, 0], rot: [Math.PI / 2, 0, 0] },
  ]);

  // Boxing glove (split into main glove + cuff trim for per-skin tinting).
  const gloveMain = mergeColored([
    { geo: new THREE.SphereGeometry(0.175, 18, 14), color: 0xffffff, scale: [1, 1.12, 1.05] },
    { geo: new THREE.SphereGeometry(0.075, 10, 8), color: 0xffffff, pos: [0.12, -0.04, 0.07] },
  ]);
  const gloveCuff = mergeColored([
    { geo: new THREE.CylinderGeometry(0.13, 0.15, 0.1, 16), color: 0xffffff, pos: [0, -0.17, 0] },
  ]);

  // Star eyes (whites + gold irises + pupils) and mask trim.
  const starEyeY = 1.05;
  const starEyeParts = [];
  for (const s of [-1, 1]) {
    const p = starHelper.surfacePoint(starEyeY, s * 0.27, 0.0);
    starEyeParts.push({ geo: new THREE.SphereGeometry(1, 18, 14), color: 0xffffff, pos: [p.x, p.y, p.z], scale: [0.09, 0.115, 0.05], rot: [0, s * 0.27, 0] });
    const ip = starHelper.surfacePoint(starEyeY - 0.015, s * 0.245, -0.035);
    starEyeParts.push({ geo: new THREE.SphereGeometry(1, 12, 10), color: 0xf2b630, pos: [ip.x, ip.y, ip.z], scale: [0.042, 0.05, 0.02] });
    const pp = starHelper.surfacePoint(starEyeY - 0.015, s * 0.245, -0.048);
    starEyeParts.push({ geo: new THREE.SphereGeometry(1, 10, 8), color: 0x111111, pos: [pp.x, pp.y, pp.z], scale: [0.022, 0.028, 0.012] });
  }
  const starEyes = mergeColored(starEyeParts);

  const trimParts = [];
  for (const s of [-1, 1]) {
    const p = starHelper.surfacePoint(starEyeY, s * 0.27, -0.012);
    trimParts.push({ geo: new THREE.TorusGeometry(1, 0.16, 6, 24), color: 0xffffff, pos: [p.x, p.y, p.z], rot: [0, s * 0.27, 0], scale: [0.115, 0.14, 0.12] });
  }
  const stripePts = [];
  for (let i = 0; i <= 12; i++) {
    const y = 1.24 + (i / 12) * 0.22;
    stripePts.push(starHelper.surfacePoint(y, 0, -0.026));
  }
  trimParts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripePts), 20, 0.028, 6, false), color: 0xffffff });
  const lowPts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    lowPts.push(starHelper.surfacePoint(0.875, a, -0.024));
  }
  trimParts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowPts, true), 60, 0.018, 5, true), color: 0xffffff });
  const starTrim = mergeColored(trimParts);

  const starXParts = [];
  for (const s of [-1, 1]) {
    const p = starHelper.surfacePoint(starEyeY, s * 0.27, -0.04);
    for (const r of [0.75, -0.75]) {
      starXParts.push({ geo: new THREE.BoxGeometry(0.15, 0.03, 0.02), color: 0x111111, pos: [p.x, p.y, p.z], rot: [0, s * 0.27, r] });
    }
  }
  const starXeyes = mergeColored(starXParts);

  // Star speckles (white vertex color tinted by speckleMat).
  const starSpots = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) {
    const y = 0.3 + rnd() * 0.52;
    const a = rnd() * Math.PI * 2;
    if (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.32 && y > 0.6) continue;
    const p = starHelper.surfacePoint(y, a, 0.004);
    const r = 0.022 + rnd() * 0.018;
    starSpots.push({ geo: new THREE.SphereGeometry(r, 7, 5), color: 0xffffff, pos: [p.x, p.y, p.z] });
  }
  const starSpeckles = mergeColored(starSpots);

  // Tide Reef hydro-crest fin along the back of the star mask.
  const tideCrestParts = [];
  for (let i = 0; i < 3; i++) {
    const y = 1.04 + i * 0.14;
    const p = starHelper.surfacePoint(y, Math.PI, -0.01);
    const len = 0.19 - i * 0.025;
    tideCrestParts.push({
      geo: new THREE.ConeGeometry(0.052 - i * 0.007, len, 6),
      color: 0xffffff,
      pos: [0, p.y + 0.02, p.z - len * 0.42],
      rot: [-Math.PI * 0.36, 0, 0],
      scale: [0.45, 1, 1.1],
    });
  }
  const tideCrest = mergeColored(tideCrestParts);

  // Gold Champ compact crown-crest emblem on the upper mask brow.
  const crownBase = starHelper.surfacePoint(1.31, 0, -0.028);
  const goldCrest = mergeColored([
    { geo: new THREE.ConeGeometry(0.044, 0.14, 5), color: 0xffffff, pos: [0, crownBase.y + 0.04, crownBase.z + 0.02], rot: [-0.32, 0, 0], scale: [0.85, 1, 0.55] },
    { geo: new THREE.ConeGeometry(0.034, 0.11, 5), color: 0xffffff, pos: [0.062, crownBase.y + 0.015, crownBase.z - 0.005], rot: [-0.28, 0.25, -0.45], scale: [0.8, 1, 0.55] },
    { geo: new THREE.ConeGeometry(0.034, 0.11, 5), color: 0xffffff, pos: [-0.062, crownBase.y + 0.015, crownBase.z - 0.005], rot: [-0.28, -0.25, 0.45], scale: [0.8, 1, 0.55] },
    { geo: new THREE.SphereGeometry(0.032, 10, 8), color: 0xd92042, pos: [0, crownBase.y - 0.01, crownBase.z + 0.03], scale: [1, 1.15, 0.6] },
  ]);

  // ---------------- pink jelly / axolotl silhouette (distinctly non-star) ----------------
  const jellyBody = jellyHelper.bodyGeometry();
  const jellyTrunks = jellyHelper.bandGeometry(-0.1, 0.25, 0.028, 14, true);

  // 3 pairs of soft feathery axolotl gill fronds fanning from the round head sides.
  const gillParts = [];
  const gillRows = [
    { y: 1.13, ang: 1.38, tiltZ: -0.92, tiltY: -0.22, len: 0.22 },
    { y: 1.01, ang: 1.44, tiltZ: -1.32, tiltY: -0.18, len: 0.25 },
    { y: 0.89, ang: 1.40, tiltZ: -1.66, tiltY: -0.15, len: 0.21 },
  ];
  for (const s of [-1, 1]) {
    for (const row of gillRows) {
      const base = jellyHelper.surfacePoint(row.y, s * row.ang, 0.03);
      const stalk = limbGeometry(0.038, 0.022, row.len, 10);
      gillParts.push({
        geo: stalk,
        color: 0xffffff,
        pos: [base.x, base.y, base.z],
        rot: [0, s * row.tiltY, s * row.tiltZ],
      });
      // Soft feathery gill-tuft pods along the frond
      const dirX = Math.sin(-s * row.tiltZ);
      const dirY = Math.cos(-s * row.tiltZ);
      for (const f of [0.55, 0.92]) {
        const fx = base.x + dirX * row.len * f;
        const fy = base.y + dirY * row.len * f;
        gillParts.push({
          geo: new THREE.SphereGeometry(0.044 - f * 0.008, 10, 8),
          color: 0xffffff,
          pos: [fx, fy, base.z - 0.015],
          scale: [1.1, 0.85, 0.85],
        });
      }
    }
  }
  const jellyGills = mergeColored(gillParts);

  // Glossy jelly bubble-spots scattered over the round dome crown and back.
  const jellySpotParts = [];
  let jSeed = 31;
  const jRnd = () => { jSeed = (jSeed * 16807) % 2147483647; return jSeed / 2147483647; };
  for (let i = 0; i < 30; i++) {
    const y = 0.55 + jRnd() * 0.76;
    const a = jRnd() * Math.PI * 2;
    const frontDiff = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI);
    if (frontDiff < 0.72 && y > 0.65 && y < 1.24) continue; // keep the cute face completely clear
    const p = jellyHelper.surfacePoint(y, a, 0.004);
    const r = 0.026 + jRnd() * 0.024;
    jellySpotParts.push({ geo: new THREE.SphereGeometry(r, 8, 6), color: 0xffffff, pos: [p.x, p.y, p.z], scale: [1, 0.78, 1] });
  }
  const jellySpots = mergeColored(jellySpotParts);

  // Rosy oval cheek blushes sitting flush under the jelly eyes.
  const cheekParts = [];
  for (const s of [-1, 1]) {
    const cp = jellyHelper.surfacePoint(0.89, s * 0.46, -0.004);
    cheekParts.push({
      geo: new THREE.SphereGeometry(1, 14, 10),
      color: 0xffffff,
      pos: [cp.x, cp.y, cp.z],
      rot: [0, s * 0.46, 0],
      scale: [0.088, 0.048, 0.026],
    });
  }
  const jellyCheeks = mergeColored(cheekParts);

  // Cute round axolotl/jelly paddle tail (shown in normal mode on pink, swaps cleanly for devil tail).
  const jTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, -0.02, -0.18),
    new THREE.Vector3(0, 0.07, -0.34),
    new THREE.Vector3(0, 0.16, -0.44),
  ]);
  const jellyTail = mergeColored([
    { geo: new THREE.TubeGeometry(jTailCurve, 16, 0.052, 10, false), color: 0xffffff },
    { geo: new THREE.SphereGeometry(0.11, 14, 10), color: 0xffffff, pos: [0, 0.17, -0.46], scale: [0.42, 1.15, 1.35] },
  ]);

  // Jelly face eyes: wide, glossy, dark-irised cartoon critter eyes with bright sparkle catchlights.
  const jellyEyeY = 1.02;
  const jellyEyeParts = [];
  for (const s of [-1, 1]) {
    const p = jellyHelper.surfacePoint(jellyEyeY, s * 0.30, 0.002);
    jellyEyeParts.push({ geo: new THREE.SphereGeometry(1, 18, 14), color: 0xffffff, pos: [p.x, p.y, p.z], scale: [0.092, 0.105, 0.046], rot: [0, s * 0.30, 0] });
    const ip = jellyHelper.surfacePoint(jellyEyeY - 0.008, s * 0.285, -0.032);
    jellyEyeParts.push({ geo: new THREE.SphereGeometry(1, 14, 10), color: 0x261438, pos: [ip.x, ip.y, ip.z], scale: [0.056, 0.066, 0.024], rot: [0, s * 0.285, 0] });
    const sp = jellyHelper.surfacePoint(jellyEyeY + 0.022, s * 0.265, -0.048);
    jellyEyeParts.push({ geo: new THREE.SphereGeometry(1, 10, 8), color: 0xffffff, pos: [sp.x, sp.y, sp.z], scale: [0.022, 0.022, 0.012] });
  }
  const jellyEyes = mergeColored(jellyEyeParts);

  const jellyXParts = [];
  for (const s of [-1, 1]) {
    const p = jellyHelper.surfacePoint(jellyEyeY, s * 0.30, -0.04);
    for (const r of [0.75, -0.75]) {
      jellyXParts.push({ geo: new THREE.BoxGeometry(0.15, 0.03, 0.02), color: 0x111111, pos: [p.x, p.y, p.z], rot: [0, s * 0.30, r] });
    }
  }
  const jellyXeyes = mergeColored(jellyXParts);

  // ---------------- shared facial & devil geometries ----------------
  const brow = new THREE.CapsuleGeometry(0.03, 0.11, 4, 8);
  brow.rotateZ(Math.PI / 2);

  const mouth = mergeColored([
    { geo: new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), color: 0x4a0d1c, scale: [0.17, 0.12, 0.06] },
    { geo: new THREE.SphereGeometry(1, 14, 8), color: 0xff7a8a, pos: [0, -0.075, 0.012], scale: [0.08, 0.03, 0.03] },
    { geo: new THREE.BoxGeometry(0.25, 0.034, 0.024), color: 0xffffff, pos: [0, -0.012, 0.032] },
    { geo: new THREE.BoxGeometry(0.008, 0.034, 0.03), color: 0xd9d2c8, pos: [-0.05, -0.012, 0.034] },
    { geo: new THREE.BoxGeometry(0.008, 0.034, 0.03), color: 0xd9d2c8, pos: [0.05, -0.012, 0.034] },
  ]);

  const horn = limbGeometry(0.06, 0.006, 0.26, 10);
  horn.rotateZ(-0.35);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.05, -0.25), new THREE.Vector3(0, 0.15, -0.5), new THREE.Vector3(0, 0.45, -0.58),
  ]);
  const tail = mergeColored([
    { geo: new THREE.TubeGeometry(tailCurve, 20, 0.03, 8, false), color: 0xc4102c },
    { geo: new THREE.ConeGeometry(0.09, 0.18, 4), color: 0xc4102c, pos: [0, 0.52, -0.58], rot: [0, Math.PI / 4, 0], scale: [1, 1, 0.4] },
  ]);

  cachedGeo = {
    starBody, starTrunks, mask, starTrim, starEyes, starXeyes, starSpeckles, tideCrest, goldCrest,
    jellyBody, jellyTrunks, jellyGills, jellySpots, jellyCheeks, jellyTail, jellyEyes, jellyXeyes,
    arm, leg, bootMain, bootSole, bootTrim, gloveMain, gloveCuff, brow, mouth, horn, tail,
  };
  return cachedGeo;
}

const REST_L = new THREE.Vector3(0.8, -0.6, 0.02).normalize();
const REST_R = new THREE.Vector3(-0.8, -0.6, 0.02).normalize();
const _up = new THREE.Vector3(0, 1, 0);

function setMeshVis(obj, visible) {
  obj.visible = visible;
  for (const child of obj.children) setMeshVis(child, visible);
}

export function createPatrick(skinOrOpts) {
  const initialSkinId = typeof skinOrOpts === 'string' ? skinOrOpts : skinOrOpts?.skin;
  const initCfg = getSkinConfig(initialSkinId);
  const g = buildGeometries();
  const eg = buildExtraSkinGeometries();

  // Per-instance unique materials so skins update live and dispose cleanly without leaking.
  const bodyMat = toonMat(initCfg.body, { unique: true });
  const trunksMat = toonMat(0xffffff, { map: getSkinTrunksTexture(initCfg.id), unique: true });
  const maskMat = toonMat(initCfg.mask, { unique: true });
  const trimMat = toonMat(initCfg.trim, { unique: true });
  const browMat = toonMat(initCfg.brow, { unique: true });
  const gloveMat = toonMat(initCfg.glove, { unique: true });
  const bootMat = toonMat(initCfg.boot ?? initCfg.glove, { unique: true });
  const speckleMat = toonMat(initCfg.speckles, { vertexColors: true, unique: true });
  const gillMat = toonMat(initCfg.gill, { unique: true });
  const cheekMat = toonMat(initCfg.cheek, { unique: true });
  const jellyTailMat = toonMat(initCfg.jellyTail, { unique: true });
  const crestMat = toonMat(initCfg.crestColor, { vertexColors: true, unique: true });
  const furMat = toonMat(initCfg.fur ?? initCfg.body, { unique: true });
  const domeMat = toonMat(initCfg.dome ?? 0xa6f2ff, {
    transparent: true, opacity: 0.34, emissive: 0x38b6ff, emissiveIntensity: 0.32, unique: true,
  });
  domeMat.depthWrite = false;
  const detailMat = toonMat(0xffffff, { vertexColors: true });
  const devilMat = toonMat(0xffffff, { vertexColors: true, emissive: 0x550000, emissiveIntensity: 0.6, tag: 'devil' });

  const instanceMaterials = [
    bodyMat, trunksMat, maskMat, trimMat, browMat, gloveMat, bootMat, speckleMat,
    gillMat, cheekMat, jellyTailMat, crestMat, furMat, domeMat,
  ];
  const outlines = [];
  const outline = (mesh, width) => {
    const o = addOutline(mesh, width, initCfg.outline);
    outlines.push({ mesh: o, width });
    return o;
  };

  const root = new THREE.Group();
  root.name = 'PlayerSeaStar';
  const hips = new THREE.Object3D();
  hips.position.y = HIP_Y;
  root.add(hips);

  // ---------------- star meshes ----------------
  const starBodyMesh = new THREE.Mesh(g.starBody, bodyMat);
  hips.add(starBodyMesh);
  outline(starBodyMesh, 0.022);

  const starTrunksMesh = new THREE.Mesh(g.starTrunks, trunksMat);
  hips.add(starTrunksMesh);
  outline(starTrunksMesh, 0.02);

  const maskMesh = new THREE.Mesh(g.mask, maskMat);
  hips.add(maskMesh);

  const starSpeckles = new THREE.Mesh(g.starSpeckles, speckleMat);
  hips.add(starSpeckles);

  const tideCrestMesh = new THREE.Mesh(g.tideCrest, crestMat);
  hips.add(tideCrestMesh);
  outline(tideCrestMesh, 0.012);

  const goldCrestMesh = new THREE.Mesh(g.goldCrest, crestMat);
  hips.add(goldCrestMesh);
  outline(goldCrestMesh, 0.01);

  const starFace = new THREE.Group();
  hips.add(starFace);
  const starTrimMesh = new THREE.Mesh(g.starTrim, trimMat);
  starFace.add(starTrimMesh);
  const starEyesMesh = new THREE.Mesh(g.starEyes, detailMat);
  starFace.add(starEyesMesh);
  const starEyePivot = starHelper.surfacePoint(1.05, 0);
  const starXeyesMesh = new THREE.Mesh(g.starXeyes, detailMat);
  starXeyesMesh.visible = false;
  starFace.add(starXeyesMesh);

  const starBrowL = new THREE.Mesh(g.brow, browMat);
  const starBrowR = new THREE.Mesh(g.brow, browMat);
  const starBL = starHelper.surfacePoint(1.205, 0.28, -0.02);
  const starBR = starHelper.surfacePoint(1.205, -0.28, -0.02);
  starBrowL.position.copy(starBL);
  starBrowR.position.copy(starBR);
  starBrowL.rotation.set(0, 0.25, -0.1);
  starBrowR.rotation.set(0, -0.25, 0.1);
  starFace.add(starBrowL, starBrowR);

  const starMP = starHelper.surfacePoint(0.74, 0, 0.0);
  const starMouthMesh = new THREE.Mesh(g.mouth, detailMat);
  starMouthMesh.position.copy(starMP);
  starMouthMesh.position.z -= 0.035;
  starFace.add(starMouthMesh);

  // ---------------- pink jelly / axolotl meshes ----------------
  const jellyBodyMesh = new THREE.Mesh(g.jellyBody, bodyMat);
  hips.add(jellyBodyMesh);
  outline(jellyBodyMesh, 0.022);

  const jellyTrunksMesh = new THREE.Mesh(g.jellyTrunks, trunksMat);
  hips.add(jellyTrunksMesh);
  outline(jellyTrunksMesh, 0.02);

  const jellyGillsMesh = new THREE.Mesh(g.jellyGills, gillMat);
  hips.add(jellyGillsMesh);
  outline(jellyGillsMesh, 0.014);

  const jellySpotsMesh = new THREE.Mesh(g.jellySpots, speckleMat);
  hips.add(jellySpotsMesh);

  const jellyTailMesh = new THREE.Mesh(g.jellyTail, jellyTailMat);
  jellyTailMesh.position.set(0, 0.06, -0.44);
  hips.add(jellyTailMesh);
  outline(jellyTailMesh, 0.014);

  const jellyFace = new THREE.Group();
  hips.add(jellyFace);
  const jellyCheeksMesh = new THREE.Mesh(g.jellyCheeks, cheekMat);
  jellyFace.add(jellyCheeksMesh);
  const jellyEyesMesh = new THREE.Mesh(g.jellyEyes, detailMat);
  jellyFace.add(jellyEyesMesh);
  const jellyEyePivot = jellyHelper.surfacePoint(1.02, 0);
  const jellyXeyesMesh = new THREE.Mesh(g.jellyXeyes, detailMat);
  jellyXeyesMesh.visible = false;
  jellyFace.add(jellyXeyesMesh);

  const jellyBrowL = new THREE.Mesh(g.brow, browMat);
  const jellyBrowR = new THREE.Mesh(g.brow, browMat);
  const jellyBL = jellyHelper.surfacePoint(1.16, 0.30, -0.022);
  const jellyBR = jellyHelper.surfacePoint(1.16, -0.30, -0.022);
  jellyBrowL.position.copy(jellyBL);
  jellyBrowR.position.copy(jellyBR);
  jellyBrowL.rotation.set(0, 0.28, -0.1);
  jellyBrowR.rotation.set(0, -0.28, 0.1);
  jellyFace.add(jellyBrowL, jellyBrowR);

  const jellyMP = jellyHelper.surfacePoint(0.80, 0, -0.005);
  const jellyMouthMesh = new THREE.Mesh(g.mouth, detailMat);
  jellyMouthMesh.position.copy(jellyMP);
  jellyMouthMesh.position.z -= 0.032;
  jellyFace.add(jellyMouthMesh);

  // Helper to assemble standard facial rigs for the 4 extra silhouettes
  function buildExtraFace(eyesGeo, xeyesGeo, meta, extraChild = null) {
    const group = new THREE.Group();
    hips.add(group);
    if (extraChild) group.add(extraChild);
    const eyesMesh = new THREE.Mesh(eyesGeo, detailMat);
    group.add(eyesMesh);
    const xeyesMesh = new THREE.Mesh(xeyesGeo, detailMat);
    xeyesMesh.visible = false;
    group.add(xeyesMesh);

    const browL = new THREE.Mesh(g.brow, browMat);
    const browR = new THREE.Mesh(g.brow, browMat);
    browL.position.set(...meta.browL);
    browR.position.set(...meta.browR);
    browL.rotation.set(0, meta.browYaw, -0.1);
    browR.rotation.set(0, -meta.browYaw, 0.1);
    if (meta.mouthScale < 0.8) {
      browL.scale.setScalar(0.82);
      browR.scale.setScalar(0.82);
    }
    group.add(browL, browR);

    const mouthMesh = new THREE.Mesh(g.mouth, detailMat);
    mouthMesh.position.set(...meta.mouthPos);
    group.add(mouthMesh);

    return {
      group, eyesMesh, xeyesMesh, browL, browR, mouthMesh,
      eyeY: meta.eyeY,
      browLY: meta.browL[1], browRY: meta.browR[1], browYaw: meta.browYaw,
      mouthBase: meta.mouthScale,
    };
  }

  // ---------------- Star Knight ("star") meshes ----------------
  const knightBodyMesh = new THREE.Mesh(eg.knightBody, bodyMat);
  hips.add(knightBodyMesh);
  outline(knightBodyMesh, 0.022);

  const knightTrunksMesh = new THREE.Mesh(eg.knightTrunks, trunksMat);
  hips.add(knightTrunksMesh);
  outline(knightTrunksMesh, 0.02);

  const knightArmorMesh = new THREE.Mesh(eg.knightArmor, maskMat);
  hips.add(knightArmorMesh);
  outline(knightArmorMesh, 0.015);

  const knightCapePivot = new THREE.Object3D();
  knightCapePivot.position.set(0, 0.72, -0.25);
  hips.add(knightCapePivot);
  const knightCapeMesh = new THREE.Mesh(eg.knightCape, maskMat);
  knightCapePivot.add(knightCapeMesh);
  outline(knightCapeMesh, 0.014);

  const knightTrimMesh = new THREE.Mesh(eg.knightTrim, trimMat);
  hips.add(knightTrimMesh);
  outline(knightTrimMesh, 0.01);

  const knightCheeksMesh = new THREE.Mesh(eg.knightCheeks, cheekMat);
  const knightFaceRig = buildExtraFace(eg.knightEyes, eg.knightXeyes, EXTRA_SKIN_META.starKnight, knightCheeksMesh);

  // ---------------- Baron Crab ("crab") meshes ----------------
  const crabBodyMesh = new THREE.Mesh(eg.crabBody, bodyMat);
  hips.add(crabBodyMesh);
  outline(crabBodyMesh, 0.022);

  const crabTrunksMesh = new THREE.Mesh(eg.crabTrunks, trunksMat);
  hips.add(crabTrunksMesh);
  outline(crabTrunksMesh, 0.02);

  const crabCoatMesh = new THREE.Mesh(eg.crabCoat, maskMat);
  hips.add(crabCoatMesh);
  outline(crabCoatMesh, 0.018);

  const crabTrimMesh = new THREE.Mesh(eg.crabTrim, trimMat);
  hips.add(crabTrimMesh);

  const crabDetailMesh = new THREE.Mesh(eg.crabDetail, detailMat);
  hips.add(crabDetailMesh);

  const crabFaceRig = buildExtraFace(eg.crabEyes, eg.crabXeyes, EXTRA_SKIN_META.crab);

  // ---------------- Sponge Diver ("sponge") meshes ----------------
  const spongeBodyMesh = new THREE.Mesh(eg.spongeBody, bodyMat);
  hips.add(spongeBodyMesh);
  outline(spongeBodyMesh, 0.022);

  const spongeTrunksMesh = new THREE.Mesh(eg.spongeTrunks, trunksMat);
  hips.add(spongeTrunksMesh);
  outline(spongeTrunksMesh, 0.02);

  const spongePoresMesh = new THREE.Mesh(eg.spongePores, speckleMat);
  hips.add(spongePoresMesh);

  const spongeGearMesh = new THREE.Mesh(eg.spongeGear, maskMat);
  hips.add(spongeGearMesh);
  outline(spongeGearMesh, 0.012);

  const spongeBrassMesh = new THREE.Mesh(eg.spongeBrass, trimMat);
  hips.add(spongeBrassMesh);
  outline(spongeBrassMesh, 0.014);

  const spongeDetailMesh = new THREE.Mesh(eg.spongeDetail, detailMat);
  hips.add(spongeDetailMesh);

  const spongeTanksPivot = new THREE.Object3D();
  spongeTanksPivot.position.set(0, 0.48, -0.49);
  hips.add(spongeTanksPivot);
  const spongeTanksMesh = new THREE.Mesh(eg.spongeTanks, detailMat);
  spongeTanksPivot.add(spongeTanksMesh);
  outline(spongeTanksMesh, 0.014);

  const spongeCheeksMesh = new THREE.Mesh(eg.spongeCheeks, cheekMat);
  const spongeFaceRig = buildExtraFace(eg.spongeEyes, eg.spongeXeyes, EXTRA_SKIN_META.sponge, spongeCheeksMesh);

  // ---------------- Astro Squirrel ("squirrel") meshes ----------------
  const squirrelBodyMesh = new THREE.Mesh(eg.squirrelBody, bodyMat);
  hips.add(squirrelBodyMesh);
  outline(squirrelBodyMesh, 0.022);

  const squirrelTrunksMesh = new THREE.Mesh(eg.squirrelTrunks, trunksMat);
  hips.add(squirrelTrunksMesh);
  outline(squirrelTrunksMesh, 0.02);

  const squirrelSuitMesh = new THREE.Mesh(eg.squirrelSuit, maskMat);
  hips.add(squirrelSuitMesh);
  outline(squirrelSuitMesh, 0.015);

  const squirrelDetailMesh = new THREE.Mesh(eg.squirrelDetail, detailMat);
  hips.add(squirrelDetailMesh);

  const squirrelHeadMesh = new THREE.Mesh(eg.squirrelHead, furMat);
  hips.add(squirrelHeadMesh);
  outline(squirrelHeadMesh, 0.014);

  const squirrelDomeRimMesh = new THREE.Mesh(eg.squirrelDomeRim, trimMat);
  hips.add(squirrelDomeRimMesh);
  outline(squirrelDomeRimMesh, 0.012);

  const squirrelDomeMesh = new THREE.Mesh(eg.squirrelDome, domeMat);
  squirrelDomeMesh.renderOrder = 2;
  squirrelDomeMesh.userData.noShadow = true;
  hips.add(squirrelDomeMesh);

  const squirrelDomeGlintMesh = new THREE.Mesh(eg.squirrelDomeGlint, detailMat);
  squirrelDomeGlintMesh.renderOrder = 3;
  squirrelDomeGlintMesh.userData.noShadow = true;
  hips.add(squirrelDomeGlintMesh);

  const squirrelTailPivot = new THREE.Object3D();
  squirrelTailPivot.position.set(0, 0.16, -0.34);
  hips.add(squirrelTailPivot);
  const squirrelTailMesh = new THREE.Mesh(eg.squirrelTail, furMat);
  squirrelTailPivot.add(squirrelTailMesh);
  outline(squirrelTailMesh, 0.016);
  const squirrelTailStripeMesh = new THREE.Mesh(eg.squirrelTailStripe, detailMat);
  squirrelTailPivot.add(squirrelTailStripeMesh);
  const squirrelTailRingPivot = new THREE.Object3D();
  squirrelTailRingPivot.position.set(0, 0.48, -0.45);
  squirrelTailRingPivot.rotation.set(0.72, 0, 0);
  squirrelTailPivot.add(squirrelTailRingPivot);
  const squirrelTailRingMesh = new THREE.Mesh(eg.squirrelTailRing, detailMat);
  squirrelTailRingPivot.add(squirrelTailRingMesh);
  outline(squirrelTailRingMesh, 0.01);

  const squirrelFaceRig = buildExtraFace(eg.squirrelEyes, eg.squirrelXeyes, EXTRA_SKIN_META.squirrel);

  // Unified facial rig table across all 6 silhouettes
  const faceRigs = {
    star: {
      group: starFace, eyesMesh: starEyesMesh, xeyesMesh: starXeyesMesh,
      browL: starBrowL, browR: starBrowR, mouthMesh: starMouthMesh,
      eyeY: starEyePivot.y, browLY: starBL.y, browRY: starBR.y, browYaw: 0.25, mouthBase: 1.0,
    },
    jelly: {
      group: jellyFace, eyesMesh: jellyEyesMesh, xeyesMesh: jellyXeyesMesh,
      browL: jellyBrowL, browR: jellyBrowR, mouthMesh: jellyMouthMesh,
      eyeY: jellyEyePivot.y, browLY: jellyBL.y, browRY: jellyBR.y, browYaw: 0.28, mouthBase: 0.92,
    },
    starKnight: knightFaceRig,
    crab: crabFaceRig,
    sponge: spongeFaceRig,
    squirrel: squirrelFaceRig,
  };

  // ---------------- shared limbs, gloves/gauntlets/claws, boots ----------------
  const mkLimb = (geo, pos, mat, outlineW) => {
    const pivot = new THREE.Object3D();
    pivot.position.copy(pos);
    hips.add(pivot);
    const m = new THREE.Mesh(geo, mat);
    pivot.add(m);
    outline(m, outlineW);
    return { pivot, mesh: m };
  };

  const armL = mkLimb(g.arm, new THREE.Vector3(0.4, 0.64, 0), bodyMat, 0.02);
  const armR = mkLimb(g.arm, new THREE.Vector3(-0.4, 0.64, 0), bodyMat, 0.02);
  const handAttachments = { glove: [], gauntlet: [], claw: [] };
  const crabClawMeshes = [];
  for (const [arm, isLeft] of [[armL, true], [armR, false]]) {
    // Classic boxing glove + cuff
    const gl = new THREE.Mesh(g.gloveMain, gloveMat);
    gl.position.y = 0.6;
    arm.pivot.add(gl);
    outline(gl, 0.018);
    const cuff = new THREE.Mesh(g.gloveCuff, trimMat);
    cuff.position.y = 0.6;
    arm.pivot.add(cuff);
    outline(cuff, 0.014);
    handAttachments.glove.push(gl, cuff);

    // Armored knight gauntlet + celestial trim ("star")
    const gaunt = new THREE.Mesh(eg.knightGauntletMain, gloveMat);
    gaunt.position.y = 0.58;
    if (!isLeft) gaunt.scale.x = -1;
    arm.pivot.add(gaunt);
    outline(gaunt, 0.016);
    const gTrim = new THREE.Mesh(eg.knightGauntletTrim, trimMat);
    gTrim.position.y = 0.58;
    if (!isLeft) gTrim.scale.x = -1;
    arm.pivot.add(gTrim);
    outline(gTrim, 0.01);
    handAttachments.gauntlet.push(gaunt, gTrim);

    // Giant articulated crimson crab pincer claw + gold cuff ("crab")
    const claw = new THREE.Mesh(isLeft ? eg.crabClawL : eg.crabClawR, bodyMat);
    claw.position.y = 0.54;
    arm.pivot.add(claw);
    outline(claw, 0.018);
    const clawCuff = new THREE.Mesh(eg.crabCuff, trimMat);
    clawCuff.position.y = 0.54;
    arm.pivot.add(clawCuff);
    outline(clawCuff, 0.012);
    handAttachments.claw.push(claw, clawCuff);
    crabClawMeshes.push(claw);
  }

  const legL = mkLimb(g.leg, new THREE.Vector3(0.24, 0.0, 0), bodyMat, 0.02);
  const legR = mkLimb(g.leg, new THREE.Vector3(-0.24, 0.0, 0), bodyMat, 0.02);
  // Legs hang down: geometry grows +Y, so flip the mesh.
  legL.mesh.rotation.z = Math.PI + 0.22;
  legR.mesh.rotation.z = Math.PI - 0.22;
  for (const leg of [legL, legR]) {
    const boot = new THREE.Mesh(g.bootMain, bootMat);
    boot.rotation.copy(leg.mesh.rotation);
    leg.pivot.add(boot);
    outline(boot, 0.015);
    const sole = new THREE.Mesh(g.bootSole, detailMat);
    sole.rotation.copy(leg.mesh.rotation);
    leg.pivot.add(sole);
    outline(sole, 0.014);
    const trim = new THREE.Mesh(g.bootTrim, trimMat);
    trim.rotation.copy(leg.mesh.rotation);
    leg.pivot.add(trim);
  }

  // ---------------- skin accessory attachment cache (18 unlockable/shop skins) ----------------
  const accessoryGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false });
  instanceMaterials.push(accessoryGlowMat);
  const accessoryCache = new Map();
  let activeAccessory = null;

  // ---------------- devil mode horns & tail ----------------
  const hornL = new THREE.Mesh(g.horn, devilMat);
  const hornR = new THREE.Mesh(g.horn, devilMat);
  hornL.position.set(0.1, 1.33, 0.02);
  hornR.position.set(-0.1, 1.33, 0.02);
  hornR.scale.x = -1;
  hornL.visible = hornR.visible = false;
  hips.add(hornL, hornR);
  const tail = new THREE.Mesh(g.tail, devilMat);
  tail.position.set(0, 0.05, -0.42);
  tail.visible = false;
  hips.add(tail);

  root.traverse((o) => {
    if (o.isMesh && !o.userData.isOutline && !o.userData.noShadow) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // ---------------- animation & skin state ----------------
  const st = {
    skinId: initCfg.id,
    silhouette: initCfg.silhouette,
    devilOn: false,
    phase: 0, t: 0, blinkT: 2, squash: 0, devilAmt: 0, expression: 'happy', flash: 0,
    armL: REST_L.clone(), armR: REST_R.clone(),
    legLx: 0, legRx: 0, hipY: 0, hipRX: 0, hipRZ: 0, spinY: 0, lean: 0,
    drop: 0, stepY: 0, breathe: 0,
  };

  const bodyC = new THREE.Color(initCfg.body);
  const devilC = new THREE.Color(initCfg.devilBody);
  const maskC = new THREE.Color(initCfg.mask);
  const maskDevilC = new THREE.Color(initCfg.devilMask);
  const gillC = new THREE.Color(initCfg.gill);
  const gillDevilC = new THREE.Color(initCfg.devilGill);
  const furC = new THREE.Color(initCfg.fur ?? initCfg.body);
  const furDevilC = new THREE.Color(initCfg.devilFur ?? initCfg.devilBody);

  function applyColors() {
    bodyMat.color.copy(bodyC).lerp(devilC, st.devilAmt * 0.75);
    maskMat.color.copy(maskC).lerp(maskDevilC, st.devilAmt * 0.8);
    gillMat.color.copy(gillC).lerp(gillDevilC, st.devilAmt * 0.75);
    furMat.color.copy(furC).lerp(furDevilC, st.devilAmt * 0.75);
    bodyMat.emissive.setRGB(st.flash + st.devilAmt * 0.18, st.flash * 0.9, st.flash * 0.9);
    furMat.emissive.setRGB(st.flash + st.devilAmt * 0.16, st.flash * 0.9, st.flash * 0.9);
  }

  function applyExpression(name) {
    const angry = name === 'angry' || name === 'devil';
    const hurt = name === 'hurt';
    const dead = name === 'dead';
    const open = name === 'angry' || name === 'devil' || name === 'shout';
    const activeSil = st.silhouette;

    for (const [sil, rig] of Object.entries(faceRigs)) {
      const isActive = sil === activeSil;
      rig.browL.rotation.set(0, rig.browYaw, angry ? 0.42 : hurt ? -0.42 : -0.1);
      rig.browR.rotation.set(0, -rig.browYaw, angry ? -0.42 : hurt ? 0.42 : 0.1);
      rig.browL.position.y = rig.browLY - (angry ? 0.022 : 0);
      rig.browR.position.y = rig.browRY - (angry ? 0.022 : 0);
      const mb = rig.mouthBase;
      rig.mouthMesh.scale.set(
        (hurt ? 0.55 : 1) * mb,
        (open ? 1.24 : hurt ? 0.88 : dead ? 0.48 : 0.60) * mb,
        mb,
      );
      // Explicitly set visibility on each eye mesh so bounding-box traversals never see inactive faces
      rig.eyesMesh.visible = isActive && !dead;
      rig.xeyesMesh.visible = isActive && dead;
    }
  }

  function setExpression(name) {
    if (st.expression === name) return;
    st.expression = name;
    applyExpression(name);
  }

  function _applyDevilProps(on, force = false) {
    const active = !!on;
    if (!force && active === st.devilOn) return;
    st.devilOn = active;
    hornL.visible = hornR.visible = tail.visible = active;
    setMeshVis(jellyTailMesh, st.silhouette === 'jelly' && !active);
    setMeshVis(squirrelTailPivot, st.silhouette === 'squirrel' && !active);
  }

  function setDevil(on) {
    const active = !!on;
    st.devilAmt = active ? 1 : 0;
    _applyDevilProps(active, true);
    applyColors();
  }

  function setSkin(id) {
    const cfg = getSkinConfig(id);
    const sil = cfg.silhouette;
    st.skinId = cfg.id;
    st.silhouette = sil;
    const isStar = sil === 'star';
    const isJelly = sil === 'jelly';
    const isKnight = sil === 'starKnight';
    const isCrab = sil === 'crab';
    const isSponge = sil === 'sponge';
    const isSquirrel = sil === 'squirrel';

    bodyC.setHex(cfg.body);
    devilC.setHex(cfg.devilBody);
    maskC.setHex(cfg.mask);
    maskDevilC.setHex(cfg.devilMask);
    gillC.setHex(cfg.gill);
    gillDevilC.setHex(cfg.devilGill);
    furC.setHex(cfg.fur ?? cfg.body);
    furDevilC.setHex(cfg.devilFur ?? cfg.devilBody);

    trunksMat.map = getSkinTrunksTexture(cfg.id);
    trunksMat.needsUpdate = true;
    trimMat.color.setHex(cfg.trim);
    browMat.color.setHex(cfg.brow);
    gloveMat.color.setHex(cfg.glove);
    bootMat.color.setHex(cfg.boot ?? cfg.glove);
    speckleMat.color.setHex(cfg.speckles);
    cheekMat.color.setHex(cfg.cheek);
    jellyTailMat.color.setHex(cfg.jellyTail);
    crestMat.color.setHex(cfg.crestColor);
    domeMat.color.setHex(cfg.dome ?? 0xa6f2ff);

    // Toggle modular 3D accessory attachment for the 18 unlockable/shop skins (lazy & leak-free)
    if (activeAccessory) {
      setMeshVis(activeAccessory.group, false);
      activeAccessory = null;
    }
    if (cfg.accessory) {
      let att = accessoryCache.get(cfg.accessory);
      if (!att) {
        att = createAccessoryAttachment(cfg.accessory, {
          detailMat,
          glowMat: accessoryGlowMat,
          outline,
          outlineColor: cfg.outline,
          emissiveColor: cfg.emissiveAccent,
        });
        if (att) {
          hips.add(att.group);
          accessoryCache.set(cfg.accessory, att);
        }
      }
      if (att) {
        setMeshVis(att.group, true);
        activeAccessory = att;
      }
    }

    for (const o of outlines) {
      o.mesh.material = outlineMaterial(o.width, cfg.outline);
    }

    // Toggle classic star meshes
    setMeshVis(starBodyMesh, isStar);
    setMeshVis(starTrunksMesh, isStar);
    maskMesh.visible = isStar && cfg.hasMask;
    starSpeckles.visible = isStar;
    setMeshVis(tideCrestMesh, isStar && cfg.crest === 'tide');
    setMeshVis(goldCrestMesh, isStar && cfg.crest === 'gold');
    starFace.visible = isStar;
    starTrimMesh.visible = isStar && cfg.hasMask;
    starBrowL.visible = isStar;
    starBrowR.visible = isStar;
    starMouthMesh.visible = isStar;

    // Toggle pink jelly / axolotl meshes
    setMeshVis(jellyBodyMesh, isJelly);
    setMeshVis(jellyTrunksMesh, isJelly);
    setMeshVis(jellyGillsMesh, isJelly);
    jellySpotsMesh.visible = isJelly;
    jellyFace.visible = isJelly;
    jellyCheeksMesh.visible = isJelly;
    jellyBrowL.visible = isJelly;
    jellyBrowR.visible = isJelly;
    jellyMouthMesh.visible = isJelly;

    // Toggle Star Knight ("star") meshes
    setMeshVis(knightBodyMesh, isKnight);
    setMeshVis(knightTrunksMesh, isKnight);
    setMeshVis(knightArmorMesh, isKnight);
    setMeshVis(knightCapePivot, isKnight);
    setMeshVis(knightTrimMesh, isKnight);
    setMeshVis(knightFaceRig.group, isKnight);

    // Toggle Baron Crab ("crab") meshes
    setMeshVis(crabBodyMesh, isCrab);
    setMeshVis(crabTrunksMesh, isCrab);
    setMeshVis(crabCoatMesh, isCrab);
    crabTrimMesh.visible = isCrab;
    crabDetailMesh.visible = isCrab;
    setMeshVis(crabFaceRig.group, isCrab);

    // Toggle Sponge Diver ("sponge") meshes
    setMeshVis(spongeBodyMesh, isSponge);
    setMeshVis(spongeTrunksMesh, isSponge);
    spongePoresMesh.visible = isSponge;
    setMeshVis(spongeGearMesh, isSponge);
    setMeshVis(spongeBrassMesh, isSponge);
    spongeDetailMesh.visible = isSponge;
    setMeshVis(spongeTanksPivot, isSponge);
    setMeshVis(spongeFaceRig.group, isSponge);

    // Toggle Astro Squirrel ("squirrel") meshes
    setMeshVis(squirrelBodyMesh, isSquirrel);
    setMeshVis(squirrelTrunksMesh, isSquirrel);
    setMeshVis(squirrelSuitMesh, isSquirrel);
    squirrelDetailMesh.visible = isSquirrel;
    setMeshVis(squirrelHeadMesh, isSquirrel);
    setMeshVis(squirrelDomeRimMesh, isSquirrel);
    squirrelDomeMesh.visible = isSquirrel;
    squirrelDomeGlintMesh.visible = isSquirrel;
    setMeshVis(squirrelFaceRig.group, isSquirrel);

    // Toggle hand style (gloves vs knight gauntlets vs crab pincer claws) & shoulder/leg placement
    const meta = EXTRA_SKIN_META[sil] || null;
    const handStyle = meta ? meta.handStyle : 'glove';
    for (const [style, meshes] of Object.entries(handAttachments)) {
      const show = style === handStyle;
      for (const m of meshes) setMeshVis(m, show);
    }
    if (meta) {
      armL.pivot.position.set(meta.armPos[0], meta.armPos[1], meta.armPos[2]);
      armR.pivot.position.set(-meta.armPos[0], meta.armPos[1], meta.armPos[2]);
      legL.pivot.position.set(meta.legX, 0, 0);
      legR.pivot.position.set(-meta.legX, 0, 0);
      hornL.position.set(...meta.hornL);
      hornR.position.set(...meta.hornR);
      tail.position.set(0, 0.05, meta.tailZ);
    } else {
      armL.pivot.position.set(0.4, 0.64, 0);
      armR.pivot.position.set(-0.4, 0.64, 0);
      legL.pivot.position.set(0.24, 0, 0);
      legR.pivot.position.set(-0.24, 0, 0);
      if (isJelly) {
        hornL.position.set(0.20, 1.27, 0.04);
        hornR.position.set(-0.20, 1.27, 0.04);
      } else {
        hornL.position.set(0.10, 1.33, 0.02);
        hornR.position.set(-0.10, 1.33, 0.02);
      }
      tail.position.set(0, 0.05, -0.42);
    }

    // Reset blink transform cleanly on every face so mid-blink skin swaps never leave squinted eyes
    for (const rig of Object.values(faceRigs)) {
      rig.eyesMesh.scale.y = 1;
      rig.eyesMesh.position.y = 0;
    }

    // Re-apply active expression and devil visual state immediately (live preview + mid-devil swaps)
    applyExpression(st.expression);
    _applyDevilProps(st.devilOn, true);
    applyColors();
    return st.skinId;
  }

  // Initialize exact visibility and colors for the starting skin
  setSkin(initCfg.id);

  /** Write the blended pose in `st` to the rig. */
  function applyPose() {
    armL.pivot.quaternion.setFromUnitVectors(_up, st.armL);
    armR.pivot.quaternion.setFromUnitVectors(_up, st.armR);
    legL.pivot.rotation.x = st.legLx; legR.pivot.rotation.x = st.legRx;
    hips.position.y = HIP_Y + st.hipY + st.drop + st.stepY;
    hips.rotation.set(st.hipRX, st.spinY, st.hipRZ, 'YXZ');
    const sq = st.squash;
    hips.scale.set(1 + sq * 0.25, 1 - sq * 0.3 + st.breathe, 1 + sq * 0.25);
  }

  /** Snap to the standing idle pose: no blend left over from a knockout, slam or devil mode. */
  function resetPose() {
    Object.assign(st, { phase: 0, squash: 0, devilAmt: 0, flash: 0, blinkT: 3, hipY: 0, hipRX: 0, hipRZ: 0, spinY: 0, legLx: 0, legRx: 0, stepY: 0 });
    animate(1, { speed: 0, grounded: true, vy: 0 });
  }

  /** Run `fn` with the rig in its idle pose, then put the live pose back (skin portraits). */
  function withIdlePose(fn) {
    const saved = { ...st, armL: st.armL.clone(), armR: st.armR.clone() };
    try { resetPose(); fn(); } finally {
      const { skinId, silhouette, expression, devilOn, armL: aL, armR: aR, ...pose } = saved;
      Object.assign(st, pose); st.armL.copy(aL); st.armR.copy(aR);
      setExpression(expression); _applyDevilProps(devilOn); applyColors(); applyPose();
    }
  }

  /**
   * s: { speed, maxSpeed, grounded, vy, action, actionT, devil, dead, hurtT }
   * action: null | 'punchL' | 'punchR' | 'haymaker' | 'spin' | 'slam' | 'slamLand' | 'transform'
   */
  function animate(dt, s) {
    st.t += dt;
    const k = 1 - Math.exp(-20 * dt);
    const speedN = clamp(s.speed / 8, 0, 1.2);
    st.phase += dt * (4 + s.speed * 1.55);
    const ph = st.phase;
    const moving = s.grounded && s.speed > 0.3;

    // ---- targets ----
    const aL = _tmpL.copy(REST_L), aR = _tmpR.copy(REST_R);
    let tLegL = 0, tLegR = 0, hipY = 0, hipRX = 0, hipRZ = 0, lean = 0;
    const breathe = Math.sin(st.t * 2.2) * 0.012;

    if (moving) {
      const amp = 0.35 + speedN * 0.45;
      tLegL = Math.sin(ph) * amp; tLegR = -Math.sin(ph) * amp;
      hipY = Math.abs(Math.cos(ph)) * (0.035 + speedN * 0.06);
      hipRZ = Math.sin(ph) * (0.06 + speedN * 0.05);
      lean = speedN * 0.22;
      rotX(aL, Math.sin(ph) * (0.5 + speedN * 0.6)); rotX(aR, -Math.sin(ph) * (0.5 + speedN * 0.6));
    } else if (s.grounded) {
      // boxer's idle: gloves up a little, gentle bounce
      aL.set(0.62, -0.35, 0.7).normalize(); aR.set(-0.62, -0.35, 0.7).normalize();
      rotX(aL, Math.sin(st.t * 3.2) * 0.08); rotX(aR, Math.sin(st.t * 3.2 + 1.2) * 0.08);
      hipY = Math.abs(Math.sin(st.t * 3.2)) * 0.02;
      hipRZ = Math.sin(st.t * 1.1) * 0.025;
    } else {
      // airborne
      const up = s.vy > 0;
      aL.set(0.75, up ? 0.62 : 0.25, 0.1).normalize(); aR.set(-0.75, up ? 0.62 : 0.25, 0.1).normalize();
      if (!up) { aL.y += Math.sin(st.t * 30) * 0.15; aR.y -= Math.sin(st.t * 30) * 0.15; aL.normalize(); aR.normalize(); }
      tLegL = up ? -0.5 : 0.25; tLegR = up ? 0.3 : -0.25;
    }

    const a = s.action, at = s.actionT || 0;
    if (a !== 'spin') st.spinY = angleDiff(0, st.spinY); // drop the full turns of a finished spin, or it unwinds backwards
    if (a === 'punchL' || a === 'punchR') {
      const fwd = at < 0.25 ? -0.2 : 1;
      const dir = _tmpP.set(a === 'punchL' ? 0.18 : -0.18, 0.08, fwd).normalize();
      if (a === 'punchL') aL.copy(dir); else aR.copy(dir);
      lean += 0.12;
      st.spinY = damp(st.spinY, a === 'punchL' ? -0.35 : 0.35, 25, dt);
    } else if (a === 'haymaker') {
      if (at < 0.35) { aR.set(-0.6, 0.55, -0.6).normalize(); aL.set(0.7, 0.1, 0.6).normalize(); st.spinY = damp(st.spinY, 0.7, 18, dt); }
      else { aR.set(0.15, 0.15, 1).normalize(); aL.set(0.8, -0.3, -0.4).normalize(); st.spinY = damp(st.spinY, -0.6, 30, dt); lean += 0.3; }
    } else if (a === 'spin') {
      aL.set(1, 0.12, 0).normalize(); aR.set(-1, 0.12, 0).normalize();
      st.spinY = at * Math.PI * 4;
    } else if (a === 'slam') {
      hipRX = 1.35; aL.set(0.5, 0.1, 0.85).normalize(); aR.set(-0.5, 0.1, 0.85).normalize(); tLegL = -0.6; tLegR = -0.6;
    } else if (a === 'slamLand') {
      hipRX = 1.42 * (1 - at); hipY = -0.15 * (1 - at); aL.set(1, -0.1, 0.3).normalize(); aR.set(-1, -0.1, 0.3).normalize();
    } else if (a === 'transform') {
      aL.set(0.55, 0.8, 0.1).normalize(); aR.set(-0.55, 0.8, 0.1).normalize(); hipY = Math.sin(at * Math.PI) * 0.25;
    } else {
      st.spinY = damp(st.spinY, 0, 14, dt);
    }
    if (s.hurtT > 0) { lean -= 0.35 * s.hurtT; hipRX -= 0.2 * s.hurtT; }
    if (s.dead) {
      hipRX = -1.5; hipY = -0.18; aL.set(1, 0.2, 0).normalize(); aR.set(-1, 0.2, 0).normalize(); tLegL = -0.4; tLegR = 0.3;
    }

    // ---- blend ----
    st.armL.lerp(aL, k).normalize(); st.armR.lerp(aR, k).normalize();
    st.legLx += (tLegL - st.legLx) * k; st.legRx += (tLegR - st.legRx) * k;
    st.hipY += (hipY - st.hipY) * k; st.hipRX += (hipRX + lean - st.hipRX) * (s.dead ? k * 0.35 : k); st.hipRZ += (hipRZ - st.hipRZ) * k;
    st.drop = s.dead ? -0.1 : 0; st.stepY = s.stepY || 0; st.breathe = breathe;

    // squash & stretch
    st.squash = damp(st.squash, 0, 9, dt);
    applyPose();

    // subtle organic secondary motion per silhouette
    if (st.silhouette === 'jelly') {
      const wag = Math.sin(st.t * (moving ? 9 : 3.2));
      jellyGillsMesh.rotation.z = wag * 0.035;
      jellyTailMesh.rotation.y = wag * (moving ? 0.28 : 0.12);
    } else if (st.silhouette === 'starKnight') {
      const flutter = Math.sin(st.t * (moving ? 10 : 3.0));
      knightCapePivot.rotation.x = 0.14 + (moving ? 0.34 * speedN : 0) + (!s.grounded ? 0.35 : 0) + flutter * 0.06;
      knightCapePivot.rotation.z = Math.cos(st.t * (moving ? 7 : 2.2)) * 0.05;
    } else if (st.silhouette === 'crab') {
      const snap = Math.sin(st.t * (a ? 18 : moving ? 8 : 3.6));
      crabClawMeshes[0].rotation.y = snap * (a ? 0.22 : 0.08);
      crabClawMeshes[1].rotation.y = -snap * (a ? 0.22 : 0.08);
    } else if (st.silhouette === 'sponge') {
      const bob = Math.sin(st.t * (moving ? 10 : 3.2));
      spongeTanksPivot.rotation.z = bob * (moving ? 0.06 : 0.02);
    } else if (st.silhouette === 'squirrel') {
      const wag = Math.sin(st.t * (moving ? 9 : 3.4));
      squirrelTailPivot.rotation.y = wag * (moving ? 0.24 : 0.11);
      squirrelTailPivot.rotation.x = (moving ? -0.14 * speedN : 0) + Math.cos(st.t * 3.0) * 0.05;
      squirrelTailRingPivot.rotation.z = st.t * 2.2;
    }

    if (activeAccessory?.animatedPivot) {
      activeAccessory.animatedPivot.rotation.y += dt * 1.45;
    }

    // blink on active face
    st.blinkT -= dt;
    if (st.blinkT < 0) { st.blinkT = 2 + Math.random() * 3; }
    const blinking = st.blinkT < 0.11;
    const activeFace = faceRigs[st.silhouette] || faceRigs.star;
    activeFace.eyesMesh.scale.y = blinking ? 0.15 : 1;
    activeFace.eyesMesh.position.y = blinking ? activeFace.eyeY * 0.85 : 0;

    // devil tint + flash (always lerps cleanly back to active skin colors when devil ends)
    st.devilAmt = damp(st.devilAmt, s.devil ? 1 : 0, 4, dt);
    st.flash = Math.max(0, st.flash - dt * 6);
    applyColors();
    _applyDevilProps(st.devilAmt > 0.5);

    let expr = 'happy';
    if (s.dead) expr = 'dead';
    else if (s.hurtT > 0.3) expr = 'hurt';
    else if (s.devil) expr = 'devil';
    else if (a) expr = 'angry';
    setExpression(expr);
  }

  return {
    root, hips, height: 2.05, radius: 0.62,
    pivots: { hips, armL: armL.pivot, armR: armR.pivot, legL: legL.pivot, legR: legR.pivot },
    animate,
    impulse(name) { if (name === 'land') st.squash = 0.55; if (name === 'jump') st.squash = -0.35; if (name === 'hit') st.flash = 0.8; },
    resetPose,
    withIdlePose,
    setExpression,
    setDevil,
    setSkin,
    getSkin() { return st.skinId; },
    get skin() { return st.skinId; },
    /** Used by the model viewer: idle pose. */
    update(dt) { animate(dt, { speed: 0, grounded: true, vy: 0 }); },
    dispose() { for (const m of instanceMaterials) m.dispose(); },
  };
}

const _tmpL = new THREE.Vector3(), _tmpR = new THREE.Vector3(), _tmpP = new THREE.Vector3();
function rotX(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const y = v.y * c - v.z * s, z = v.y * s + v.z * c;
  v.y = y; v.z = z;
  return v;
}
