// Original procedural 3D Christmas monster rigs & festive enemy gear for "The Frozen Night".
// Matches the exact 8-pivot rig contract, toon shading, outlines, emissive flash/telegraph API,
// and zero-leak ownedGeometries()/dispose() semantics used by RaidModels.js and NPC.js.
import * as THREE from 'three';
import { toonMat, addOutline, setShadows } from '../render/toon.js';
import { RNG } from '../core/rng.js';
import {
  unitSphere, unitCyl, unitBox, unitTorus,
  smoothProfile, sculptedLatheBuckets, taperedLimbBuckets,
  puffyFinGeo, cartoonShoeBuckets,
  getMeshTemplate, instantiateTemplate,
} from './fishParts.js';

export const CHRISTMAS_ARCHETYPES = Object.freeze([
  'frost_brute',
  'jingle_stalker',
  'haunted_snowman',
  'gift_mimic',
  'frost_regent',
]);

export function isChristmasType(type) {
  return (
    type === 'frost_brute' ||
    type === 'jingle_stalker' ||
    type === 'haunted_snowman' ||
    type === 'gift_mimic' ||
    type === 'frost_regent'
  );
}

// ---------------------------------------------------------------------------
// Module-level Cached Shared Base Primitives (zero per-instance leaks)
// ---------------------------------------------------------------------------
const xmasPrimCache = new Map();

function cachedPrim(key, buildFn) {
  let g = xmasPrimCache.get(key);
  if (!g) {
    g = buildFn();
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    xmasPrimCache.set(key, g);
  }
  return g;
}

function unitCone(rs = 8) {
  return cachedPrim(`cone:${rs}`, () => new THREE.ConeGeometry(1, 1, rs));
}

function unitOcta(detail = 0) {
  return cachedPrim(`octa:${detail}`, () => new THREE.OctahedronGeometry(1, detail));
}

function iceShardGeo() {
  return puffyFinGeo('xmas_ice_shard', [
    [0.0, 0.22], [0.55, 0.14], [1.18, -0.04],
    [0.72, -0.22], [0.18, -0.26], [-0.04, -0.05],
  ], [0.38, -0.02], 0.16);
}

function impClawGeo() {
  return puffyFinGeo('xmas_imp_claw', [
    [0.10, 0.06], [0.22, -0.18], [-0.28, -0.34],
    [-1.08, -0.16], [-0.62, 0.16], [-0.08, 0.14],
  ], [-0.26, -0.06], 0.08);
}

function impTailSpadeGeo() {
  return puffyFinGeo('xmas_imp_tail', [
    [0.08, 0.05], [0.52, -0.34], [0.18, -0.96],
    [0.0, -1.18], [-0.18, -0.96], [-0.52, -0.34], [-0.08, 0.05],
  ], [0.0, -0.45], 0.10);
}

function bowLoopGeo() {
  return puffyFinGeo('xmas_bow_loop', [
    [0.0, 0.0], [0.38, 0.26], [0.84, 0.44],
    [1.06, 0.12], [0.92, -0.30], [0.46, -0.24], [0.04, -0.06],
  ], [0.48, 0.04], 0.14);
}

function regentCapePanelGeo() {
  return puffyFinGeo('xmas_regent_cape', [
    [0.10, 0.05], [0.26, -0.30], [-0.18, -0.92],
    [-0.96, -1.24], [-1.18, -0.78], [-0.94, -0.32], [-0.46, -0.08],
  ], [-0.40, -0.50], 0.085);
}

function crownStarSpireGeo() {
  return puffyFinGeo('xmas_crown_spire', [
    [0.0, 0.18], [0.55, 0.06], [1.28, -0.10],
    [0.54, -0.22], [0.0, -0.18],
  ], [0.44, -0.06], 0.12);
}

function halberdBladeGeo() {
  return puffyFinGeo('xmas_halberd_blade', [
    [0.04, 0.18], [0.48, 0.36], [0.96, 0.18],
    [1.14, -0.18], [0.84, -0.68], [0.34, -0.82],
    [0.06, -0.42], [-0.10, -0.10],
  ], [0.46, -0.16], 0.10);
}

function candyCaneShaftBuckets() {
  const prof = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const v = i / steps;
    const r = i === 0 || i === steps ? 0.001 : 0.042;
    prof.push([r, (v - 0.5) * 1.95]);
  }
  return sculptedLatheBuckets('xmas_candy_shaft', prof, 10, null, (v, theta) => {
    const stripe = Math.floor((v * 5.5 + (theta / (Math.PI * 2)) * 2.0) * 2);
    return (((stripe % 2) + 2) % 2 === 0) ? 'candyRed' : 'candyWhite';
  });
}

function lumpySnowballBuckets(key, rx, ry, rz, seedOffset) {
  const prof = smoothProfile([
    [0.001, -ry],
    [0.64, -ry * 0.86],
    [0.98, -ry * 0.42],
    [1.04, 0.0],
    [0.95, ry * 0.48],
    [0.60, ry * 0.88],
    [0.001, ry],
  ], 10);
  return sculptedLatheBuckets(`xmas_snowball:${key}`, prof, 12, (p, v, theta) => {
    const lump = 1 + 0.055 * Math.sin(theta * 3 + seedOffset) * Math.sin(v * Math.PI)
      + 0.035 * Math.cos(theta * 5 - v * 4 + seedOffset);
    p[0] *= rx * lump;
    p[2] *= rz * lump;
  }, (v) => (v < 0.28 ? 'snowShade' : 'snow'));
}

function floppyHoodBuckets(key, len, baseR, droopX, droopZ) {
  const prof = smoothProfile([
    [baseR * 1.02, 0.0],
    [baseR * 0.94, len * 0.22],
    [baseR * 0.70, len * 0.52],
    [baseR * 0.36, len * 0.80],
    [baseR * 0.14, len * 0.96],
    [0.001, len],
  ], 8);
  return sculptedLatheBuckets(`xmas_hood:${key}`, prof, 10, (p, v) => {
    const bend = v * v;
    p[0] += bend * droopX;
    p[2] += bend * droopZ;
    p[1] -= bend * bend * len * 0.28;
  }, (v) => (v < 0.18 ? 'furTrim' : 'hood'));
}

// ---------------------------------------------------------------------------
// Palettes & Archetype Specs
// ---------------------------------------------------------------------------
export const CHRISTMAS_PALETTES = Object.freeze({
  frost_brute: {
    body: 0x4b7fa8,
    belly: 0x89bad9,
    snow: 0xeaf5ff,
    snowShade: 0xb9d9f0,
    ice: 0x92e6ff,
    iron: 0x202d40,
    ironTrim: 0x3f5470,
    antler: 0x452d1f,
    wire: 0x16241d,
    pelt: 0x2a3b52,
    buckle: 0xdba53b,
    bulbRed: 0xff2b47,
    bulbGold: 0xffd23b,
    bulbCyan: 0x2ef2ff,
    glow: 0x38e8ff,
    glowAlt: 0xffc83d,
    baseEmissive: 0x0a1826,
    outline: 0x0b1628,
  },
  jingle_stalker: {
    body: 0x3a1921,
    belly: 0x5c2934,
    soot: 0x1c1219,
    hood: 0xb8182e,
    furTrim: 0xd8d4cc,
    bell: 0xf2c138,
    horn: 0x241614,
    wire: 0x11241a,
    claw: 0x62f7ff,
    clawCore: 0xd4ffff,
    bulbRed: 0xff2b52,
    bulbGreen: 0x2ef28a,
    bulbGold: 0xffd53d,
    bulbCyan: 0x33ddff,
    glow: 0x5ef6ff,
    glowAlt: 0xff3b5c,
    baseEmissive: 0x1a070d,
    outline: 0x12060c,
  },
  haunted_snowman: {
    snow: 0xeef6ff,
    snowShade: 0xc4ddf2,
    coal: 0x171920,
    hat: 0x1c1f28,
    hatBand: 0xb81c2e,
    carrot: 0xff6b1a,
    scarf: 0xc71f38,
    scarfStripe: 0xf5ebd8,
    twig: 0x4a2f1d,
    frost: 0x9ce8ff,
    ember: 0xff3d14,
    emberHot: 0xffba29,
    glow: 0xff451a,
    glowAlt: 0xffbe33,
    baseEmissive: 0x0d1422,
    outline: 0x132036,
  },
  gift_mimic: {
    paper: 0xc61832,
    paperDark: 0x941125,
    ribbon: 0xf0bc24,
    ribbonBright: 0xffe066,
    mawDark: 0x170712,
    tooth: 0xfff3d9,
    limb: 0x2b1222,
    springStripe: 0xd9263e,
    boot: 0x185230,
    bootTrim: 0xf0bc24,
    eyeGlow: 0xff2f4f,
    eyeHot: 0xffe44d,
    glow: 0xff3355,
    glowAlt: 0xffe04d,
    baseEmissive: 0x1b070e,
    outline: 0x190710,
  },
  frost_regent: {
    armor: 0x1b294a,
    armorMid: 0x2c4270,
    silver: 0xaad8ff,
    skin: 0xc4e8ff,
    capeOuter: 0x7c1228,
    capeInner: 0x36142e,
    fur: 0xf2f8ff,
    pine: 0x174d32,
    gold: 0xffd24d,
    ice: 0x8ef0ff,
    candyRed: 0xe61c38,
    candyWhite: 0xf7fbff,
    glow: 0x5cf2ff,
    glowAlt: 0xff2b4f,
    baseEmissive: 0x120d24,
    outline: 0x090f22,
  },
});

const CHRISTMAS_SPECS = {
  frost_brute: {
    uScale: 1.18,
    legLen: 0.56, legSpacing: 0.26, legR: 0.135,
    shoeLen: 0.38, shoeW: 0.22, shoeH: 0.16,
    hipW: 0.44, hipD: 0.36, hipH: 0.28,
    torsoH: 0.96, waistW: 0.42, chestW: 0.70, torsoD: 0.46, hunch: 0.13,
    headH: 0.52, headR: 0.34, headD: 0.36,
    armLen: 0.78, armRTop: 0.16, armRBot: 0.135, handSize: 0.25, armFlare: 0.20,
    shoulderIn: 0.90,
    radius: 0.66, // * 1.18 => ~0.78
    extraHeight: 0.58,
  },
  jingle_stalker: {
    uScale: 1.02,
    legLen: 0.62, legSpacing: 0.145, legR: 0.066,
    shoeLen: 0.28, shoeW: 0.12, shoeH: 0.11,
    hipW: 0.22, hipD: 0.20, hipH: 0.20,
    torsoH: 0.66, waistW: 0.18, chestW: 0.30, torsoD: 0.22, hunch: 0.14,
    headH: 0.46, headR: 0.22, headD: 0.26,
    armLen: 0.64, armRTop: 0.064, armRBot: 0.048, handSize: 0.16, armFlare: 0.18,
    shoulderIn: 0.88,
    radius: 0.47, // * 1.02 => ~0.48
    extraHeight: 0.38,
  },
  haunted_snowman: {
    uScale: 1.04,
    legLen: 0.18, legSpacing: 0.20, legR: 0.11,
    hipW: 0.48, hipD: 0.48, hipH: 0.58,
    torsoH: 0.62, waistW: 0.40, chestW: 0.40, torsoD: 0.40, hunch: 0.0,
    headH: 0.48, headR: 0.29, headD: 0.29,
    armLen: 0.62, armRTop: 0.042, armRBot: 0.024, handSize: 0.16, armFlare: 0.44,
    shoulderIn: 0.88,
    radius: 0.56, // * 1.04 => ~0.58
    extraHeight: 0.48,
  },
  gift_mimic: {
    uScale: 1.00,
    legLen: 0.42, legSpacing: 0.24, legR: 0.072,
    shoeLen: 0.32, shoeW: 0.15, shoeH: 0.12,
    hipW: 0.36, hipD: 0.36, hipH: 0.16,
    torsoH: 0.84, waistW: 0.48, chestW: 0.48, torsoD: 0.48, hunch: 0.0,
    headH: 0.24, headR: 0.52, headD: 0.52,
    armLen: 0.64, armRTop: 0.068, armRBot: 0.050, handSize: 0.18, armFlare: 0.26,
    shoulderIn: 0.96,
    radius: 0.56, // ~0.56
    extraHeight: 0.40,
  },
  frost_regent: {
    uScale: 1.24,
    legLen: 0.72, legSpacing: 0.18, legR: 0.090,
    shoeLen: 0.35, shoeW: 0.16, shoeH: 0.14,
    hipW: 0.32, hipD: 0.28, hipH: 0.28,
    torsoH: 0.90, waistW: 0.26, chestW: 0.48, torsoD: 0.32, hunch: 0.0,
    headH: 0.56, headR: 0.26, headD: 0.28,
    armLen: 0.70, armRTop: 0.090, armRBot: 0.068, handSize: 0.18, armFlare: 0.16,
    shoulderIn: 0.90,
    radius: 0.58, // * 1.24 => ~0.72
    extraHeight: 0.68,
  },
};

// ---------------------------------------------------------------------------
// 1. FROST BRUTE (Cursed Frost Yeti / Winter Guardian)
// ---------------------------------------------------------------------------
function getBruteHipsTpl(spec) {
  return getMeshTemplate('xmas_t_hips:frost_brute', () => {
    const prof = smoothProfile([
      [0.001, -0.15],
      [0.92, -0.12],
      [1.05, spec.hipH * 0.25],
      [1.02, spec.hipH * 0.78],
      [0.001, spec.hipH * 0.92],
    ], 5);
    const buckets = sculptedLatheBuckets('xmas_hips:frost_brute', prof, 10, (p) => {
      p[0] *= spec.hipW;
      p[2] *= spec.hipD;
    }, (v) => (v > 0.64 ? 'iron' : 'pelt'));
    const parts = [];
    if (buckets.pelt) parts.push({ geo: buckets.pelt, slot: 'pelt' });
    if (buckets.iron) parts.push({ geo: buckets.iron, slot: 'iron' });
    parts.push({
      geo: unitBox(), slot: 'buckle',
      pos: [0, spec.hipH * 0.68, spec.hipD * 1.03],
      scale: [0.16, 0.12, 0.05],
    });
    // Hanging icicles around belt
    const cone = unitCone(6);
    for (const s of [-1, 1]) {
      parts.push({
        geo: cone, slot: 'ice',
        pos: [s * spec.hipW * 0.72, spec.hipH * 0.22, spec.hipD * 0.66],
        rot: [Math.PI, 0, s * 0.12],
        scale: [0.06, 0.22, 0.06],
      });
    }
    return parts;
  });
}

function getBruteTorsoTpl(spec) {
  return getMeshTemplate('xmas_t_torso:frost_brute', () => {
    const { torsoH, waistW, chestW, torsoD, hunch } = spec;
    const prof = smoothProfile([
      [0.001, -0.05],
      [0.88, 0.0],
      [1.04, torsoH * 0.22],
      [1.08, torsoH * 0.56],
      [0.98, torsoH * 0.84],
      [0.64, torsoH * 1.02],
      [0.001, torsoH * 1.12],
    ], 8);
    const buckets = sculptedLatheBuckets('xmas_torso:frost_brute', prof, 12, (p, v) => {
      const w = waistW + (chestW - waistW) * Math.pow(v, 0.68);
      p[0] *= w;
      p[2] *= torsoD * (1.0 - 0.06 * v);
      if (p[2] > 0) p[2] += Math.sin(v * Math.PI) * 0.08;
      p[2] += v * v * hunch;
    }, (v, theta) => {
      if (v > 0.72) return 'snow';
      if (Math.cos(theta) > 0.42 && v > 0.15 && v < 0.72) return 'belly';
      return 'body';
    });

    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow' });

    // Snow-crusted shoulder ridge mounds
    const sph = unitSphere(7, 5);
    for (const s of [-1, 1]) {
      parts.push({
        geo: sph, slot: 'snow',
        pos: [s * chestW * 0.62, torsoH * 0.88, hunch * 0.65],
        scale: [0.30, 0.20, 0.28],
      });
    }

    // Back jagged ice spine shards
    const shard = iceShardGeo();
    for (let i = 0; i < 3; i++) {
      const yF = 0.34 + i * 0.24;
      parts.push({
        geo: shard, slot: 'ice',
        pos: [0, torsoH * yF, -torsoD * 0.90 + hunch * yF * yF],
        rot: [-0.62 - i * 0.12, 0, 0],
        scale: 0.30 + (i === 1 ? 0.08 : 0),
      });
    }

    // Diagonal tangled light wire draped across chest
    parts.push({
      geo: unitTorus(1, 0.035, 5, 14), slot: 'wire',
      pos: [0, torsoH * 0.56, hunch * 0.35],
      rot: [Math.PI / 2 + 0.32, 0.28, 0.25],
      scale: [chestW * 0.94, torsoD * 1.12, 1.0],
    });
    return parts;
  });
}

function getBruteTorsoGlowTpl(spec, group) {
  return getMeshTemplate(`xmas_t_torso_glow:frost_brute:${group}`, () => {
    const { torsoH, chestW, torsoD, hunch } = spec;
    const sph = unitSphere(6, 4);
    const bulbs = [
      { pos: [-chestW * 0.58, torsoH * 0.72, torsoD * 0.88 + hunch * 0.50], slot: 'bulbRed', g: 0 },
      { pos: [-chestW * 0.22, torsoH * 0.62, torsoD * 1.05 + hunch * 0.42], slot: 'bulbGold', g: 1 },
      { pos: [chestW * 0.18, torsoH * 0.52, torsoD * 1.04 + hunch * 0.36], slot: 'bulbCyan', g: 0 },
      { pos: [chestW * 0.54, torsoH * 0.44, torsoD * 0.86 + hunch * 0.28], slot: 'bulbRed', g: 1 },
      { pos: [-chestW * 0.32, torsoH * 0.68, -torsoD * 0.95 + hunch * 0.45], slot: 'bulbCyan', g: 1 },
      { pos: [chestW * 0.34, torsoH * 0.54, -torsoD * 0.96 + hunch * 0.32], slot: 'bulbGold', g: 0 },
    ];
    return bulbs
      .filter((b) => b.g === group)
      .map((b) => ({ geo: sph, slot: b.slot, pos: b.pos, scale: [0.068, 0.088, 0.068] }));
  });
}

function getBruteHeadTpl(spec) {
  return getMeshTemplate('xmas_t_head:frost_brute', () => {
    const { headH, headR, headD } = spec;
    const prof = smoothProfile([
      [0.001, -0.04],
      [0.64, 0.0],
      [1.04, headH * 0.32],
      [1.08, headH * 0.66],
      [0.86, headH * 0.92],
      [0.001, headH * 1.06],
    ], 7);
    const buckets = sculptedLatheBuckets('xmas_head:frost_brute', prof, 12, (p, v) => {
      p[0] *= headR * (v > 0.45 ? 1.10 : 1.0);
      p[2] *= headD;
      if (p[2] > 0 && v < 0.45) p[2] += 0.08;
    }, (v) => (v > 0.72 ? 'snow' : 'body'));

    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow' });

    // Heavy frosted brow ridge & icicle fangs
    const box = unitBox();
    const cone = unitCone(6);
    const cyl = unitCyl(0.55, 1.0, 6);
    parts.push({
      geo: box, slot: 'snow',
      pos: [0, headH * 0.76, headD * 0.82],
      rot: [0.12, 0, 0],
      scale: [headR * 1.95, headH * 0.24, headD * 0.72],
    });
    for (const s of [-1, 1]) {
      // Lower jaw icicle tusks
      parts.push({
        geo: cone, slot: 'ice',
        pos: [s * 0.13, headH * 0.28, headD * 1.12],
        rot: [0.18, 0, -s * 0.12],
        scale: [0.045, 0.14, 0.045],
      });
      // Twisted festive antlers (main trunk + 2 forks per side)
      parts.push({
        geo: cyl, slot: 'antler',
        pos: [s * headR * 0.78, headH * 1.16, -0.02],
        rot: [-0.22, 0, -s * 0.56],
        scale: [0.055, 0.48, 0.055],
      });
      parts.push({
        geo: cyl, slot: 'antler',
        pos: [s * (headR * 0.78 + 0.28), headH * 1.48, -0.10],
        rot: [-0.12, 0, -s * 0.28],
        scale: [0.042, 0.42, 0.042],
      });
      parts.push({
        geo: cyl, slot: 'antler',
        pos: [s * (headR * 0.78 + 0.14), headH * 1.38, 0.08],
        rot: [0.35, 0, -s * 0.42],
        scale: [0.032, 0.26, 0.032],
      });
      parts.push({
        geo: cyl, slot: 'antler',
        pos: [s * (headR * 0.78 + 0.40), headH * 1.56, -0.12],
        rot: [-0.18, 0, -s * 0.82],
        scale: [0.030, 0.26, 0.030],
      });
    }
    // Wire strung between antlers
    parts.push({
      geo: unitTorus(1, 0.04, 5, 12, Math.PI), slot: 'wire',
      pos: [0, headH * 1.38, -0.06],
      rot: [0, 0, Math.PI],
      scale: [0.46, 0.16, 0.20],
    });
    return parts;
  });
}

function getBruteHeadGlowTpl(spec, group) {
  return getMeshTemplate(`xmas_t_head_glow:frost_brute:${group}`, () => {
    const { headH, headR } = spec;
    const sph = unitSphere(6, 4);
    const bulbs = [
      { pos: [-headR * 0.78 - 0.34, headH * 1.62, -0.12], slot: 'bulbRed', g: 0 },
      { pos: [-headR * 0.78 - 0.12, headH * 1.30, 0.06], slot: 'bulbGold', g: 1 },
      { pos: [-0.20, headH * 1.24, -0.05], slot: 'bulbCyan', g: 0 },
      { pos: [0.0, headH * 1.21, -0.05], slot: 'bulbRed', g: 1 },
      { pos: [0.20, headH * 1.24, -0.05], slot: 'bulbGold', g: 0 },
      { pos: [headR * 0.78 + 0.12, headH * 1.30, 0.06], slot: 'bulbCyan', g: 1 },
      { pos: [headR * 0.78 + 0.34, headH * 1.62, -0.12], slot: 'bulbGold', g: 0 },
    ];
    return bulbs
      .filter((b) => b.g === group)
      .map((b) => ({ geo: sph, slot: b.slot, pos: b.pos, scale: [0.065, 0.085, 0.065] }));
  });
}

function getBruteFaceTpl(spec, expr) {
  return getMeshTemplate(`xmas_t_face:frost_brute:${expr}`, () => {
    const { headH, headD } = spec;
    const box = unitBox();
    const sph = unitSphere(6, 4);
    const parts = [];
    const ez = headD * 1.05;
    const ey = headH * 0.58;
    const eyeCol = expr === 'dead' ? 0x1a2638 : expr === 'hurt' ? 0xffffff : 0x54f5ff;
    for (const s of [-1, 1]) {
      if (expr === 'dead') {
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.14, ey, ez], rot: [0, 0, 0.78], scale: [0.12, 0.03, 0.03] });
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.14, ey, ez], rot: [0, 0, -0.78], scale: [0.12, 0.03, 0.03] });
      } else {
        parts.push({
          geo: sph, fixedColor: 0x0b1628,
          pos: [s * 0.14, ey, ez - 0.01],
          scale: [0.075, 0.055, 0.04],
        });
        parts.push({
          geo: box, fixedColor: eyeCol,
          pos: [s * 0.14, ey, ez + 0.015],
          rot: [0, 0, expr === 'scared' ? -s * 0.15 : s * 0.24],
          scale: [0.11, expr === 'scared' ? 0.07 : 0.048, 0.03],
        });
      }
    }
    // Snarl mouth cavity
    parts.push({
      geo: box, fixedColor: 0x160f24,
      pos: [0, headH * 0.26, headD * 1.06],
      scale: [0.28, expr === 'scared' ? 0.13 : 0.075, 0.04],
    });
    return parts;
  });
}

function getBruteArmTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm:frost_brute:${side}`, () => {
    const { armLen, armRTop, armRBot, handSize, armFlare } = spec;
    const buckets = taperedLimbBuckets(
      'xmas_a_brute', armRTop, armRTop * 1.08, armRBot, armLen, 10, 0.04, true,
      (v) => (v > 0.72 ? 'snow' : v < 0.34 ? 'iron' : 'body')
    );
    const armRot = [0, 0, side * armFlare];
    const parts = [];
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow', rot: armRot });
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body', rot: armRot });
    if (buckets.iron) parts.push({ geo: buckets.iron, slot: 'iron', rot: armRot });

    // Jagged ice shoulder shards bursting outward/upward
    const shard = iceShardGeo();
    parts.push({
      geo: shard, slot: 'ice',
      pos: [side * 0.10, 0.12, 0.0],
      rot: [0.10, side * 0.25, -side * 0.42],
      scale: 0.42,
    });
    parts.push({
      geo: shard, slot: 'ice',
      pos: [side * 0.18, 0.02, -0.06],
      rot: [-0.22, side * 0.40, -side * 0.85],
      scale: 0.30,
    });

    // Heavy icy iron gauntlet
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    const box = unitBox();
    const octa = unitOcta(0);
    parts.push({
      geo: box, slot: 'ironTrim',
      pos: [wristX, wristY - 0.05, 0.03],
      rot: [0, 0, side * armFlare],
      scale: [handSize * 1.40, handSize * 1.28, handSize * 1.48],
    });
    for (let k = -1; k <= 1; k++) {
      parts.push({
        geo: octa, slot: 'ice',
        pos: [wristX + k * 0.085, wristY - 0.08, 0.03 + handSize * 0.74],
        scale: [0.055, 0.055, 0.085],
      });
    }
    return parts;
  });
}

function getBruteArmGlowTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm_glow:frost_brute:${side}`, () => {
    const { armLen, handSize, armFlare } = spec;
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    return [
      {
        geo: unitBox(), slot: 'glow',
        pos: [wristX + side * 0.02, wristY + 0.12, 0.06],
        rot: [0, 0, side * armFlare],
        scale: [handSize * 0.92, 0.055, handSize * 0.92],
      },
    ];
  });
}

function getBruteLegTpl(spec, side) {
  return getMeshTemplate(`xmas_t_leg:frost_brute:${side}`, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH } = spec;
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.7);
    const buckets = taperedLimbBuckets(
      'xmas_l_brute', legR * 1.12, legR * 1.0, legR * 0.92, shaftLen, 8, 0.02, false,
      (v) => (v < 0.30 ? 'iron' : 'body')
    );
    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.iron) parts.push({ geo: buckets.iron, slot: 'iron' });
    const shoeB = cartoonShoeBuckets();
    const sc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'ironTrim', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'iron', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    return parts;
  });
}

function getBruteTailTpl() {
  return getMeshTemplate('xmas_t_tail:frost_brute', () => [
    { geo: unitSphere(6, 4), slot: 'snow', pos: [0, 0, -0.10], scale: [0.14, 0.13, 0.20] },
    { geo: iceShardGeo(), slot: 'ice', pos: [0, 0.04, -0.22], rot: [-0.9, 0, 0], scale: 0.22 },
  ]);
}

// ---------------------------------------------------------------------------
// 2. JINGLE STALKER (Krampus Imp / Tangled-Lights Stalker)
// ---------------------------------------------------------------------------
function getStalkerHipsTpl(spec) {
  return getMeshTemplate('xmas_t_hips:jingle_stalker', () => {
    const prof = smoothProfile([
      [0.001, -0.14],
      [0.92, -0.10],
      [1.04, spec.hipH * 0.42],
      [0.96, spec.hipH * 0.90],
      [0.001, spec.hipH * 0.96],
    ], 5);
    const buckets = sculptedLatheBuckets('xmas_hips:jingle_stalker', prof, 8, (p) => {
      p[0] *= spec.hipW;
      p[2] *= spec.hipD;
    }, (v) => (v > 0.65 ? 'wire' : 'hood'));
    const parts = [];
    if (buckets.hood) parts.push({ geo: buckets.hood, slot: 'hood' });
    if (buckets.wire) parts.push({ geo: buckets.wire, slot: 'wire' });
    // Small brass jingle bells at belt sides
    const sph = unitSphere(6, 4);
    for (const s of [-1, 1]) {
      parts.push({ geo: sph, slot: 'bell', pos: [s * spec.hipW * 1.05, spec.hipH * 0.46, 0.06], scale: 0.06 });
    }
    return parts;
  });
}

function getStalkerTorsoTpl(spec) {
  return getMeshTemplate('xmas_t_torso:jingle_stalker', () => {
    const { torsoH, waistW, chestW, torsoD, hunch } = spec;
    const prof = smoothProfile([
      [0.001, -0.04],
      [0.84, 0.0],
      [0.98, torsoH * 0.30],
      [1.06, torsoH * 0.72],
      [0.72, torsoH * 0.98],
      [0.001, torsoH * 1.08],
    ], 7);
    const buckets = sculptedLatheBuckets('xmas_torso:jingle_stalker', prof, 10, (p, v) => {
      const w = waistW + (chestW - waistW) * Math.pow(v, 0.75);
      p[0] *= w;
      p[2] *= torsoD;
      p[2] += v * v * hunch;
    }, (v, theta) => (Math.cos(theta) > 0.42 && v < 0.75 ? 'belly' : 'body'));

    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });

    // Tattered Santa mantle collar around shoulders
    parts.push({
      geo: unitTorus(1, 0.28, 5, 10), slot: 'furTrim',
      pos: [0, torsoH * 0.88, hunch * 0.82],
      rot: [Math.PI / 2 + 0.16, 0, 0],
      scale: [chestW * 0.84, torsoD * 0.96, 0.22],
    });
    // Tangled holiday light wires wrapping torso diagonally
    const tor = unitTorus(1, 0.042, 5, 12);
    parts.push({
      geo: tor, slot: 'wire',
      pos: [0, torsoH * 0.48, hunch * 0.30],
      rot: [Math.PI / 2 + 0.42, 0.25, 0.36],
      scale: [chestW * 1.04, torsoD * 1.24, 1.0],
    });
    parts.push({
      geo: tor, slot: 'wire',
      pos: [0, torsoH * 0.56, hunch * 0.40],
      rot: [Math.PI / 2 - 0.38, -0.20, -0.32],
      scale: [chestW * 1.02, torsoD * 1.22, 1.0],
    });
    // Bony back spine notches
    const cone = unitCone(5);
    for (let i = 0; i < 3; i++) {
      const yf = 0.28 + i * 0.24;
      parts.push({
        geo: cone, slot: 'horn',
        pos: [0, torsoH * yf, -torsoD * 0.95 + hunch * yf * yf],
        rot: [-1.15, 0, 0],
        scale: [0.042, 0.14, 0.042],
      });
    }
    return parts;
  });
}

function getStalkerTorsoGlowTpl(spec, group) {
  return getMeshTemplate(`xmas_t_torso_glow:jingle_stalker:${group}`, () => {
    const { torsoH, chestW, torsoD, hunch } = spec;
    const sph = unitSphere(5, 4);
    const bulbs = [
      { pos: [-chestW * 0.72, torsoH * 0.64, torsoD * 0.92 + hunch * 0.48], slot: 'bulbRed', g: 0 },
      { pos: [-chestW * 0.18, torsoH * 0.50, torsoD * 1.18 + hunch * 0.36], slot: 'bulbGreen', g: 1 },
      { pos: [chestW * 0.32, torsoH * 0.36, torsoD * 1.06 + hunch * 0.22], slot: 'bulbGold', g: 0 },
      { pos: [chestW * 0.68, torsoH * 0.62, torsoD * 0.88 + hunch * 0.44], slot: 'bulbCyan', g: 1 },
      { pos: [0, torsoH * 0.66, torsoD * 1.12 + hunch * 0.52], slot: 'bulbRed', g: 1 },
      { pos: [-chestW * 0.45, torsoH * 0.38, -torsoD * 1.02 + hunch * 0.20], slot: 'bulbGold', g: 0 },
      { pos: [chestW * 0.45, torsoH * 0.56, -torsoD * 0.98 + hunch * 0.40], slot: 'bulbGreen', g: 1 },
    ];
    return bulbs
      .filter((b) => b.g === group)
      .map((b) => ({ geo: sph, slot: b.slot, pos: b.pos, scale: [0.048, 0.062, 0.048] }));
  });
}

function getStalkerHeadTpl(spec) {
  return getMeshTemplate('xmas_t_head:jingle_stalker', () => {
    const { headH, headR, headD } = spec;
    const prof = smoothProfile([
      [0.001, -0.03],
      [0.56, 0.0],
      [0.98, headH * 0.38],
      [0.94, headH * 0.74],
      [0.56, headH * 0.98],
      [0.001, headH * 1.04],
    ], 7);
    const buckets = sculptedLatheBuckets('xmas_head:jingle_stalker', prof, 10, (p, v) => {
      p[0] *= headR;
      p[2] *= headD;
      if (p[2] > 0) p[2] += Math.exp(-Math.pow((v - 0.32) / 0.26, 2)) * 0.11;
    }, () => 'body');

    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });

    // Pointy imp ears
    const cone = unitCone(5);
    for (const s of [-1, 1]) {
      parts.push({
        geo: cone, slot: 'body',
        pos: [s * headR * 1.08, headH * 0.56, -0.02],
        rot: [-0.25, 0, -s * 1.15],
        scale: [0.055, 0.22, 0.045],
      });
      // Curled Krampus horns poking through hood
      parts.push({
        geo: unitCyl(0.28, 1.0, 6), slot: 'horn',
        pos: [s * headR * 0.64, headH * 1.02, 0.06],
        rot: [-0.35, 0, -s * 0.42],
        scale: [0.042, 0.26, 0.042],
      });
    }

    // Crooked tattered Santa hood drooping sharply to one side + brass jingle bell at tip!
    const hoodB = floppyHoodBuckets('stalker', 0.62, headR * 1.08, 0.34, -0.34);
    if (hoodB.hood) parts.push({ geo: hoodB.hood, slot: 'hood', pos: [0, headH * 0.66, -0.02], rot: [-0.14, 0, 0.10] });
    if (hoodB.furTrim) parts.push({ geo: hoodB.furTrim, slot: 'furTrim', pos: [0, headH * 0.66, -0.02], rot: [-0.14, 0, 0.10] });

    // Brass jingle bell dangling from the crooked hood tip
    parts.push({
      geo: unitSphere(7, 5), slot: 'bell',
      pos: [0.36, headH * 0.66 + 0.42, -0.38],
      scale: 0.088,
    });
    return parts;
  });
}

function getStalkerFaceTpl(spec, expr) {
  return getMeshTemplate(`xmas_t_face:jingle_stalker:${expr}`, () => {
    const { headH, headD } = spec;
    const box = unitBox();
    const parts = [];
    const ez = headD * 1.06;
    const ey = headH * 0.54;
    const eyeCol = expr === 'dead' ? 0x26171d : expr === 'hurt' ? 0xffffff : 0xffd23b;
    for (const s of [-1, 1]) {
      if (expr === 'dead') {
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.095, ey, ez], rot: [0, 0, 0.78], scale: [0.09, 0.024, 0.025] });
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.095, ey, ez], rot: [0, 0, -0.78], scale: [0.09, 0.024, 0.025] });
      } else {
        parts.push({
          geo: box, fixedColor: eyeCol,
          pos: [s * 0.095, ey, ez],
          rot: [0, -s * 0.22, expr === 'scared' ? -s * 0.18 : s * 0.34],
          scale: [0.10, expr === 'scared' ? 0.06 : 0.042, 0.03],
        });
      }
    }
    // Wicked jagged toothy grin
    parts.push({
      geo: box, fixedColor: 0x12060b,
      pos: [0, headH * 0.24, headD * 1.24],
      scale: [0.18, 0.06, 0.03],
    });
    for (let t = -2; t <= 2; t++) {
      parts.push({
        geo: unitCone(4), fixedColor: 0xf7f2e6,
        pos: [t * 0.036, headH * 0.26, headD * 1.26],
        rot: [Math.PI, 0, 0],
        scale: [0.016, 0.038, 0.016],
      });
    }
    return parts;
  });
}

function getStalkerArmTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm:jingle_stalker:${side}`, () => {
    const { armLen, armRTop, armRBot, armFlare } = spec;
    const buckets = taperedLimbBuckets(
      'xmas_a_stalker', armRTop, (armRTop + armRBot) * 0.5, armRBot, armLen, 8, 0.04, false,
      (v) => (v > 0.65 ? 'hood' : 'body')
    );
    const armRot = [0, 0, side * armFlare];
    const parts = [];
    if (buckets.hood) parts.push({ geo: buckets.hood, slot: 'hood', rot: armRot });
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body', rot: armRot });

    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;

    // Brass jingle bells ringed on wrist!
    const sph = unitSphere(6, 4);
    parts.push({
      geo: unitTorus(1, 0.24, 5, 8), slot: 'wire',
      pos: [wristX * 0.88, wristY * 0.88, 0],
      rot: [Math.PI / 2, 0, side * armFlare],
      scale: [0.068, 0.068, 0.055],
    });
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.4;
      parts.push({
        geo: sph, slot: 'bell',
        pos: [wristX * 0.88 + Math.cos(a) * 0.075, wristY * 0.88 - 0.02, Math.sin(a) * 0.075],
        scale: 0.044,
      });
    }
    return parts;
  });
}

function getStalkerArmGlowTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm_glow:jingle_stalker:${side}`, () => {
    const { armLen, armFlare } = spec;
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    const claw = impClawGeo();
    // 3 glowing icy-cyan razor claws per hand
    const parts = [];
    for (let c = -1; c <= 1; c++) {
      parts.push({
        geo: claw, slot: c === 0 ? 'clawCore' : 'claw',
        pos: [wristX + side * 0.03 + c * 0.03, wristY - 0.02, 0.06 + Math.abs(c) * -0.02],
        rot: [0.42, side * 0.28 + c * 0.16, side * (armFlare + 0.12)],
        scale: c === 0 ? 0.34 : 0.28,
      });
    }
    return parts;
  });
}

function getStalkerLegTpl(spec, side) {
  return getMeshTemplate(`xmas_t_leg:jingle_stalker:${side}`, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH } = spec;
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.7);
    const buckets = taperedLimbBuckets(
      'xmas_l_stalker', legR * 1.15, legR * 0.85, legR * 0.72, shaftLen, 7, 0.04, false,
      (v) => (v < 0.28 ? 'soot' : 'body')
    );
    const parts = [];
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.soot) parts.push({ geo: buckets.soot, slot: 'soot' });
    const shoeB = cartoonShoeBuckets();
    const sc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'soot', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'horn', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    return parts;
  });
}

function getStalkerTailTpl() {
  return getMeshTemplate('xmas_t_tail:jingle_stalker', () => [
    {
      geo: unitCyl(0.028, 0.050, 6), slot: 'body',
      pos: [0, 0.02, -0.24],
      rot: [-Math.PI / 2 - 0.18, 0, 0],
      scale: [1, 0.52, 1],
    },
    {
      geo: impTailSpadeGeo(), slot: 'hood',
      pos: [0, 0.06, -0.48],
      scale: 0.24,
    },
    {
      geo: unitSphere(6, 4), slot: 'bell',
      pos: [0, 0.05, -0.46],
      scale: 0.048,
    },
  ]);
}

// ---------------------------------------------------------------------------
// 3. HAUNTED SNOWMAN (Haunted Snowman Sentinel — Ambush Role)
// ---------------------------------------------------------------------------
function getSnowmanHipsTpl(spec) {
  return getMeshTemplate('xmas_t_hips:haunted_snowman', () => {
    const r = spec.hipW;
    const buckets = lumpySnowballBuckets('sm_base', r, r * 0.88, r, 0.4);
    const parts = [];
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow', pos: [0, r * 0.62, 0] });
    if (buckets.snowShade) parts.push({ geo: buckets.snowShade, slot: 'snowShade', pos: [0, r * 0.62, 0] });
    return parts;
  });
}

function getSnowmanTorsoTpl(spec) {
  return getMeshTemplate('xmas_t_torso:haunted_snowman', () => {
    const r = spec.chestW * 0.94;
    const cy = spec.torsoH * 0.48;
    const buckets = lumpySnowballBuckets('sm_mid', r, r * 0.92, r, 2.1);
    const parts = [];
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow', pos: [0, cy, 0] });
    if (buckets.snowShade) parts.push({ geo: buckets.snowShade, slot: 'snowShade', pos: [0, cy, 0] });

    // 3 uneven coal buttons down the front
    const octa = unitOcta(0);
    for (let i = 0; i < 3; i++) {
      const a = -0.32 + i * 0.34;
      parts.push({
        geo: octa, slot: 'coal',
        pos: [(i === 1 ? 0.02 : -0.015), cy + Math.sin(a) * r * 0.78, Math.cos(a) * r * 0.98],
        rot: [i * 0.5, i * 0.8, 0.3],
        scale: [0.058, 0.054, 0.042],
      });
    }

    // Knitted crimson scarf wrapped around neck + trailing front flap
    const neckY = spec.torsoH * 0.92;
    parts.push({
      geo: unitTorus(1, 0.28, 6, 12), slot: 'scarf',
      pos: [0, neckY, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [r * 0.76, r * 0.76, 0.26],
    });
    // Striped knitted front scarf tail
    const box = unitBox();
    parts.push({
      geo: box, slot: 'scarf',
      pos: [r * 0.34, neckY - 0.22, r * 0.76],
      rot: [-0.22, 0.26, -0.14],
      scale: [0.14, 0.40, 0.048],
    });
    parts.push({
      geo: box, slot: 'scarfStripe',
      pos: [r * 0.36, neckY - 0.34, r * 0.80],
      rot: [-0.22, 0.26, -0.14],
      scale: [0.145, 0.075, 0.052],
    });
    return parts;
  });
}

function getSnowmanHeadTpl(spec) {
  return getMeshTemplate('xmas_t_head:haunted_snowman', () => {
    const r = spec.headR;
    const cy = spec.headH * 0.46;
    const buckets = lumpySnowballBuckets('sm_head', r, r * 0.94, r, 4.3);
    const parts = [];
    if (buckets.snow) parts.push({ geo: buckets.snow, slot: 'snow', pos: [0, cy, 0] });
    if (buckets.snowShade) parts.push({ geo: buckets.snowShade, slot: 'snowShade', pos: [0, cy, 0] });

    // Crooked orange carrot nose jutting forward & slightly askew
    parts.push({
      geo: unitCone(7), slot: 'carrot',
      pos: [0.015, cy - 0.02, r * 1.18],
      rot: [Math.PI / 2 + 0.14, 0, -0.22],
      scale: [0.052, 0.28, 0.052],
    });

    // Battered black top hat tilted jauntily on head
    const hatY = cy + r * 0.84;
    const hatRot = [-0.10, 0, 0.18];
    parts.push({
      geo: unitCyl(1.0, 1.04, 10), slot: 'hat',
      pos: [0.02, hatY, -0.01],
      rot: hatRot,
      scale: [r * 1.24, 0.055, r * 1.24],
    });
    parts.push({
      geo: unitCyl(0.86, 0.72, 10), slot: 'hat',
      pos: [-0.03, hatY + 0.22, -0.03],
      rot: [-0.14, 0, 0.24],
      scale: [r * 0.90, 0.42, r * 0.90],
    });
    parts.push({
      geo: unitCyl(0.76, 0.74, 10, true), slot: 'hatBand',
      pos: [0.0, hatY + 0.075, -0.015],
      rot: hatRot,
      scale: [r * 0.93, 0.10, r * 0.93],
    });
    // Frost patch clinging to top hat brim
    parts.push({
      geo: unitSphere(6, 4), slot: 'snow',
      pos: [-0.18, hatY + 0.05, 0.10],
      scale: [0.11, 0.04, 0.09],
    });
    return parts;
  });
}

function getSnowmanFaceTpl(spec, expr) {
  return getMeshTemplate(`xmas_t_face:haunted_snowman:${expr}`, () => {
    const r = spec.headR;
    const cy = spec.headH * 0.46;
    const octa = unitOcta(0);
    const box = unitBox();
    const parts = [];
    // Charcoal coal sockets (eyes stay dim charcoal unless eyeGlowMesh blazes!)
    for (const s of [-1, 1]) {
      if (expr === 'dead') {
        parts.push({ geo: box, fixedColor: 0x15171d, pos: [s * 0.11, cy + 0.07, r * 0.96], rot: [0, 0, 0.78], scale: [0.10, 0.025, 0.03] });
        parts.push({ geo: box, fixedColor: 0x15171d, pos: [s * 0.11, cy + 0.07, r * 0.96], rot: [0, 0, -0.78], scale: [0.10, 0.025, 0.03] });
      } else {
        parts.push({
          geo: octa, fixedColor: 0x15171d,
          pos: [s * 0.11, cy + 0.07, r * 0.94],
          rot: [0.2, s * 0.3, 0.4],
          scale: [0.062, expr === 'scared' ? 0.074 : 0.058, 0.048],
        });
      }
    }
    // Jagged coal-pebble mouth grin (5 lumps)
    for (let i = -2; i <= 2; i++) {
      const arcY = expr === 'scared' ? -0.15 + Math.abs(i) * -0.015 : -0.15 + Math.abs(i) * 0.022;
      parts.push({
        geo: octa, fixedColor: 0x15171d,
        pos: [i * 0.058, cy + arcY, r * 0.95 - Math.abs(i) * 0.018],
        rot: [i * 0.4, i * 0.3, 0],
        scale: [0.032, 0.030, 0.026],
      });
    }
    return parts;
  });
}

function getSnowmanEyeGlowTpl(spec) {
  return getMeshTemplate('xmas_t_eyeglow:haunted_snowman', () => {
    const r = spec.headR;
    const cy = spec.headH * 0.46;
    const octa = unitOcta(0);
    const parts = [];
    // Blazing coal-eye cores (tinted dynamically by eyeGlowMat!)
    for (const s of [-1, 1]) {
      parts.push({
        geo: octa, fixedColor: 0xffffff,
        pos: [s * 0.11, cy + 0.07, r * 0.985],
        rot: [0.2, s * 0.3, 0.4],
        scale: [0.046, 0.044, 0.038],
      });
    }
    // Subtle fiery mouth ember pips between coal stones
    for (let i = -1; i <= 1; i++) {
      parts.push({
        geo: octa, fixedColor: 0xff9955,
        pos: [i * 0.058, cy - 0.14 + Math.abs(i) * 0.016, r * 0.975 - Math.abs(i) * 0.014],
        scale: [0.020, 0.018, 0.020],
      });
    }
    return parts;
  });
}

function getSnowmanArmTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm:haunted_snowman:${side}`, () => {
    const { armLen, armFlare } = spec;
    const cyl = unitCyl(0.58, 1.0, 6);
    const cone = unitCone(5);
    const parts = [];
    // Main crooked upper branch + elbow bend
    parts.push({
      geo: cyl, slot: 'twig',
      pos: [side * 0.12, -armLen * 0.24, 0.02],
      rot: [0.12, 0, side * (armFlare + 0.08)],
      scale: [0.042, armLen * 0.56, 0.042],
    });
    const midX = Math.sin(side * (armFlare + 0.08)) * armLen * 0.52;
    const midY = -Math.cos(side * (armFlare + 0.08)) * armLen * 0.52;
    parts.push({
      geo: cyl, slot: 'twig',
      pos: [midX + side * 0.12, midY - armLen * 0.22, 0.08],
      rot: [-0.28, 0, side * (armFlare - 0.10)],
      scale: [0.034, armLen * 0.52, 0.034],
    });
    const tipX = midX + side * 0.22;
    const tipY = midY - armLen * 0.44;
    // 3 gnarled twig-claws splaying from the hand
    for (let f = -1; f <= 1; f++) {
      parts.push({
        geo: cone, slot: f === 0 ? 'frost' : 'twig',
        pos: [tipX + side * 0.04 + f * 0.03, tipY - 0.08, 0.14 + f * 0.04],
        rot: [Math.PI - 0.45, f * 0.35, side * (0.28 + f * 0.25)],
        scale: [0.022, 0.20, 0.022],
      });
    }
    // Little frost-sprig off the forearm
    parts.push({
      geo: cone, slot: 'twig',
      pos: [midX + side * 0.04, midY + 0.05, 0.02],
      rot: [0, 0, -side * 0.72],
      scale: [0.018, 0.14, 0.018],
    });
    return parts;
  });
}

function getSnowmanLegTpl(spec) {
  return getMeshTemplate('xmas_t_leg:haunted_snowman', () => [
    {
      geo: unitSphere(6, 4), slot: 'snowShade',
      pos: [0, -spec.legLen * 0.55, 0.04],
      scale: [0.13, 0.10, 0.17],
    },
  ]);
}

function getSnowmanTailTpl() {
  return getMeshTemplate('xmas_t_tail:haunted_snowman', () => [
    // Trailing rear scarf end fluttering behind the snowman
    {
      geo: unitBox(), slot: 'scarf',
      pos: [0, 0.58, -0.18],
      rot: [0.46, 0, 0.08],
      scale: [0.14, 0.42, 0.045],
    },
    {
      geo: unitBox(), slot: 'scarfStripe',
      pos: [0.02, 0.42, -0.26],
      rot: [0.46, 0, 0.08],
      scale: [0.145, 0.08, 0.048],
    },
  ]);
}

// ---------------------------------------------------------------------------
// 4. GIFT MIMIC (Disturbing Gift-Box Mimic — Ambush / Lunge Role)
// ---------------------------------------------------------------------------
function getMimicHipsTpl(spec) {
  return getMeshTemplate('xmas_t_hips:gift_mimic', () => [
    {
      geo: unitBox(), slot: 'paperDark',
      pos: [0, spec.hipH * 0.35, 0],
      scale: [spec.hipW * 1.4, spec.hipH, spec.hipD * 1.4],
    },
  ]);
}

function getMimicTorsoTpl(spec) {
  return getMeshTemplate('xmas_t_torso:gift_mimic', () => {
    const bw = spec.chestW * 1.85;
    const bh = spec.torsoH;
    const bd = spec.torsoD * 1.85;
    const box = unitBox();
    const cone = unitCone(4);
    const parts = [];

    // Main crooked crimson gift-box body (slight unsettling skew!)
    parts.push({
      geo: box, slot: 'paper',
      pos: [0, bh * 0.48, 0],
      rot: [0.03, 0.02, -0.03],
      scale: [bw, bh * 0.92, bd],
    });
    // Crossed vertical & horizontal festive gold ribbons hugging the box
    parts.push({
      geo: box, slot: 'ribbon',
      pos: [0, bh * 0.48, 0],
      rot: [0.03, 0.02, -0.03],
      scale: [bw * 0.19, bh * 0.94, bd * 1.03],
    });
    parts.push({
      geo: box, slot: 'ribbon',
      pos: [0, bh * 0.48, 0],
      rot: [0.03, 0.02, -0.03],
      scale: [bw * 1.03, bh * 0.94, bd * 0.19],
    });
    parts.push({
      geo: box, slot: 'ribbonBright',
      pos: [0, bh * 0.46, 0],
      rot: [0.03, 0.02, -0.03],
      scale: [bw * 1.035, bh * 0.15, bd * 1.035],
    });

    // Dark gaping interior maw cavity on top of the box
    parts.push({
      geo: box, slot: 'mawDark',
      pos: [0, bh * 0.92, 0],
      scale: [bw * 0.88, 0.14, bd * 0.88],
    });

    // Lower row of jagged ribbon-teeth along front & side lips of the box!
    for (let i = -3; i <= 3; i++) {
      parts.push({
        geo: cone, slot: 'tooth',
        pos: [i * (bw * 0.125), bh * 0.96, bd * 0.46],
        rot: [0.16, 0, i * 0.08],
        scale: [0.048, 0.13 + (Math.abs(i) % 2) * 0.03, 0.048],
      });
    }
    for (const s of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        parts.push({
          geo: cone, slot: 'tooth',
          pos: [s * bw * 0.46, bh * 0.96, j * bd * 0.22 + 0.08],
          rot: [0, 0, -s * 0.14],
          scale: [0.042, 0.11, 0.042],
        });
      }
    }
    return parts;
  });
}

function getMimicLidTpl(spec) {
  // Hinged at local [0, 0, 0] which is placed at the BACK-TOP edge of the box!
  // So lid geometry extends forward along +Z from z=0 to z=+bd.
  return getMeshTemplate('xmas_t_head:gift_mimic', () => {
    const bw = spec.chestW * 1.98;
    const bd = spec.torsoD * 1.98;
    const lh = spec.headH;
    const cz = bd * 0.48;
    const box = unitBox();
    const cone = unitCone(4);
    const bow = bowLoopGeo();
    const parts = [];

    // Overhanging gift-box lid
    parts.push({
      geo: box, slot: 'paper',
      pos: [0, lh * 0.42, cz],
      scale: [bw, lh * 0.78, bd],
    });
    // Crossed gold ribbons on lid
    parts.push({
      geo: box, slot: 'ribbon',
      pos: [0, lh * 0.44, cz],
      scale: [bw * 0.20, lh * 0.84, bd * 1.03],
    });
    parts.push({
      geo: box, slot: 'ribbon',
      pos: [0, lh * 0.44, cz],
      scale: [bw * 1.03, lh * 0.84, bd * 0.20],
    });
    // Dark underside of lid
    parts.push({
      geo: box, slot: 'mawDark',
      pos: [0, 0.02, cz],
      scale: [bw * 0.90, 0.06, bd * 0.90],
    });
    // Upper row of jagged ribbon-teeth hanging down from the front of the lid
    for (let i = -3; i <= 3; i++) {
      parts.push({
        geo: cone, slot: 'tooth',
        pos: [i * (bw * 0.12), -0.04, bd * 0.92],
        rot: [Math.PI - 0.15, 0, -i * 0.06],
        scale: [0.046, 0.13 + ((i + 3) % 2) * 0.03, 0.046],
      });
    }

    // Giant jagged festive gold bow atop the lid (4 flaring loops + center knot)
    const bowY = lh * 0.86;
    parts.push({ geo: unitSphere(6, 4), slot: 'ribbonBright', pos: [0, bowY + 0.04, cz], scale: [0.12, 0.09, 0.12] });
    const angles = [0.35, Math.PI - 0.35, -0.45, Math.PI + 0.45];
    for (let i = 0; i < angles.length; i++) {
      parts.push({
        geo: bow, slot: i % 2 === 0 ? 'ribbon' : 'ribbonBright',
        pos: [0, bowY + 0.02, cz],
        rot: [0.12, angles[i], 0.26],
        scale: 0.44,
      });
    }
    return parts;
  });
}

function getMimicEyeGlowTpl(spec) {
  // Glowing eyes peering from inside the dark maw under the hinged lid!
  return getMeshTemplate('xmas_t_eyeglow:gift_mimic', () => {
    const bh = spec.torsoH;
    const bd = spec.torsoD * 1.85;
    const sph = unitSphere(6, 4);
    const box = unitBox();
    const parts = [];
    for (const s of [-1, 1]) {
      parts.push({
        geo: sph, fixedColor: 0xffffff,
        pos: [s * 0.18, bh * 0.98, bd * 0.28],
        scale: [0.088, 0.068, 0.062],
      });
      parts.push({
        geo: box, fixedColor: 0xffe44d,
        pos: [s * 0.18, bh * 0.98, bd * 0.34],
        scale: [0.026, 0.092, 0.022],
      });
    }
    return parts;
  });
}

function getMimicArmTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm:gift_mimic:${side}`, () => {
    const { armLen, armRTop, armRBot, armFlare } = spec;
    const buckets = taperedLimbBuckets(
      'xmas_a_mimic', armRTop, (armRTop + armRBot) * 0.55, armRBot, armLen, 8, 0.04, false,
      (v) => (Math.floor(v * 7) % 2 === 0 ? 'springStripe' : 'limb')
    );
    const armRot = [0, 0, side * armFlare];
    const parts = [];
    if (buckets.limb) parts.push({ geo: buckets.limb, slot: 'limb', rot: armRot });
    if (buckets.springStripe) parts.push({ geo: buckets.springStripe, slot: 'springStripe', rot: armRot });

    // Spring-coil rings along the forearm
    const tor = unitTorus(1, 0.22, 5, 8);
    for (let i = 1; i <= 3; i++) {
      const f = i * 0.24;
      parts.push({
        geo: tor, slot: 'ribbon',
        pos: [Math.sin(side * armFlare) * armLen * f, -Math.cos(side * armFlare) * armLen * f, 0],
        rot: [Math.PI / 2, 0, side * armFlare],
        scale: [0.085, 0.085, 0.06],
      });
    }
    // Clawed mimic hands
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    const claw = impClawGeo();
    for (let c = -1; c <= 1; c++) {
      parts.push({
        geo: claw, slot: 'tooth',
        pos: [wristX + side * 0.03 + c * 0.035, wristY - 0.02, 0.06],
        rot: [0.46, side * 0.24 + c * 0.18, side * (armFlare + 0.14)],
        scale: c === 0 ? 0.34 : 0.27,
      });
    }
    return parts;
  });
}

function getMimicLegTpl(spec, side) {
  return getMeshTemplate(`xmas_t_leg:gift_mimic:${side}`, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH } = spec;
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.7);
    const buckets = taperedLimbBuckets(
      'xmas_l_mimic', legR * 1.1, legR * 0.9, legR * 0.8, shaftLen, 7, 0.02, false,
      (v) => (Math.floor(v * 5) % 2 === 0 ? 'springStripe' : 'limb')
    );
    const parts = [];
    if (buckets.limb) parts.push({ geo: buckets.limb, slot: 'limb' });
    if (buckets.springStripe) parts.push({ geo: buckets.springStripe, slot: 'springStripe' });

    // Crooked elf-style curled-toe boots bursting underneath!
    const shoeB = cartoonShoeBuckets();
    const sc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'boot', pos: [0, -legLen, 0], rot: [0, side * 0.12, 0], scale: sc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'limb', pos: [0, -legLen, 0], rot: [0, side * 0.12, 0], scale: sc });
    // Curled boot toe tip + tiny gold bell
    parts.push({
      geo: unitCone(5), slot: 'boot',
      pos: [0, -legLen + shoeH * 0.72, shoeLen * 0.74],
      rot: [0.55, 0, 0],
      scale: [0.055, 0.16, 0.055],
    });
    parts.push({
      geo: unitSphere(5, 4), slot: 'bootTrim',
      pos: [0, -legLen + shoeH * 1.25, shoeLen * 0.80],
      scale: 0.042,
    });
    return parts;
  });
}

function getMimicTailTpl() {
  return getMeshTemplate('xmas_t_tail:gift_mimic', () => [
    // Trailing curled gold ribbon streamer behind the gift box
    {
      geo: bowLoopGeo(), slot: 'ribbonBright',
      pos: [0, 0.24, -0.06],
      rot: [0.22, Math.PI * 0.5, -0.35],
      scale: 0.42,
    },
  ]);
}

// ---------------------------------------------------------------------------
// 5. FROST REGENT (The Frost Regent — Christmas Boss)
// ---------------------------------------------------------------------------
function getRegentHipsTpl(spec) {
  return getMeshTemplate('xmas_t_hips:frost_regent', () => {
    const prof = smoothProfile([
      [0.001, -0.22],
      [1.06, -0.18],
      [1.02, spec.hipH * 0.35],
      [0.98, spec.hipH * 0.86],
      [0.001, spec.hipH * 0.94],
    ], 6);
    const buckets = sculptedLatheBuckets('xmas_hips:frost_regent', prof, 10, (p) => {
      p[0] *= spec.hipW * 1.08;
      p[2] *= spec.hipD * 1.08;
    }, (v) => (v > 0.68 ? 'gold' : v < 0.22 ? 'fur' : 'armor'));
    const parts = [];
    if (buckets.armor) parts.push({ geo: buckets.armor, slot: 'armor' });
    if (buckets.fur) parts.push({ geo: buckets.fur, slot: 'fur' });
    if (buckets.gold) parts.push({ geo: buckets.gold, slot: 'gold' });
    parts.push({
      geo: unitOcta(0), slot: 'capeOuter',
      pos: [0, spec.hipH * 0.72, spec.hipD * 1.12],
      scale: [0.09, 0.11, 0.05],
    });
    return parts;
  });
}

function getRegentTorsoTpl(spec) {
  return getMeshTemplate('xmas_t_torso:frost_regent', () => {
    const { torsoH, waistW, chestW, torsoD } = spec;
    const prof = smoothProfile([
      [0.001, -0.05],
      [0.86, 0.0],
      [1.00, torsoH * 0.35],
      [1.06, torsoH * 0.76],
      [0.64, torsoH * 1.00],
      [0.001, torsoH * 1.08],
    ], 8);
    const buckets = sculptedLatheBuckets('xmas_torso:frost_regent', prof, 12, (p, v) => {
      const w = waistW + (chestW - waistW) * Math.pow(v, 0.70);
      p[0] *= w;
      p[2] *= torsoD * (1.0 - 0.08 * v);
    }, (v) => (v > 0.78 ? 'fur' : v > 0.45 && v < 0.58 ? 'silver' : 'armor'));

    const parts = [];
    if (buckets.armor) parts.push({ geo: buckets.armor, slot: 'armor' });
    if (buckets.silver) parts.push({ geo: buckets.silver, slot: 'silver' });
    if (buckets.fur) parts.push({ geo: buckets.fur, slot: 'fur' });

    // Plush royal frost-fur collar mantle flaring high behind neck
    parts.push({
      geo: unitTorus(1, 0.34, 6, 12), slot: 'fur',
      pos: [0, torsoH * 0.90, -0.04],
      rot: [Math.PI / 2 + 0.24, 0, 0],
      scale: [chestW * 0.92, torsoD * 1.08, 0.30],
    });

    // Twin sweeping royal frost-fur cape panels billowing wide behind shoulders
    const cape = regentCapePanelGeo();
    for (const s of [-1, 1]) {
      parts.push({
        geo: cape, slot: 'capeOuter',
        pos: [s * chestW * 0.84, torsoH * 0.90, -torsoD * 0.38],
        rot: [0.16, s * 0.68, -s * 0.38],
        scale: 1.08,
      });
      // Frost-fur shoulder pauldrons + ice spikes
      parts.push({
        geo: unitSphere(7, 5), slot: 'fur',
        pos: [s * chestW * 0.86, torsoH * 0.86, 0.0],
        scale: [0.22, 0.16, 0.24],
      });
      parts.push({
        geo: iceShardGeo(), slot: 'ice',
        pos: [s * chestW * 0.96, torsoH * 0.92, -0.04],
        rot: [0, s * 0.25, -s * 0.50],
        scale: 0.34,
      });
    }

    // Evergreen pine garland draped diagonally across royal breastplate
    parts.push({
      geo: unitTorus(1, 0.095, 5, 14), slot: 'pine',
      pos: [0, torsoH * 0.56, 0.02],
      rot: [Math.PI / 2 + 0.36, 0.24, 0.30],
      scale: [chestW * 0.92, torsoD * 1.16, 1.0],
    });
    return parts;
  });
}

function getRegentTorsoGlowTpl(spec, group) {
  return getMeshTemplate(`xmas_t_torso_glow:frost_regent:${group}`, () => {
    const { torsoH, chestW, torsoD } = spec;
    const octa = unitOcta(0);
    const sph = unitSphere(6, 4);
    const parts = [];
    if (group === 0) {
      // Glowing glacial sternum star core
      parts.push({
        geo: octa, slot: 'glow',
        pos: [0, torsoH * 0.66, torsoD * 1.04],
        scale: [0.12, 0.17, 0.06],
      });
      // Crimson berry & ice garland lights (group 0)
      parts.push({ geo: sph, slot: 'glowAlt', pos: [-chestW * 0.54, torsoH * 0.72, torsoD * 0.90], scale: 0.062 });
      parts.push({ geo: sph, slot: 'glow', pos: [chestW * 0.18, torsoH * 0.50, torsoD * 1.06], scale: 0.062 });
      parts.push({ geo: sph, slot: 'glowAlt', pos: [chestW * 0.56, torsoH * 0.40, torsoD * 0.86], scale: 0.058 });
    } else {
      // Alternating garland lights (group 1) + glowing cape trim strips
      parts.push({ geo: sph, slot: 'glow', pos: [-chestW * 0.20, torsoH * 0.60, torsoD * 1.06], scale: 0.062 });
      parts.push({ geo: sph, slot: 'glowAlt', pos: [chestW * 0.44, torsoH * 0.76, torsoD * 0.86], scale: 0.058 });
      for (const s of [-1, 1]) {
        parts.push({
          geo: unitBox(), slot: 'glow',
          pos: [s * chestW * 1.02, torsoH * 0.82, -torsoD * 0.50],
          rot: [0.16, s * 0.68, -s * 0.38],
          scale: [0.048, 0.82, 0.045],
        });
      }
    }
    return parts;
  });
}

function getRegentHeadTpl(spec) {
  return getMeshTemplate('xmas_t_head:frost_regent', () => {
    const { headH, headR, headD } = spec;
    const prof = smoothProfile([
      [0.001, -0.04],
      [0.54, 0.0],
      [0.92, headH * 0.24],
      [1.00, headH * 0.56],
      [0.84, headH * 0.88],
      [0.50, headH * 1.00],
      [0.001, headH * 1.05],
    ], 8);
    const buckets = sculptedLatheBuckets('xmas_head:frost_regent', prof, 12, (p, v) => {
      p[0] *= headR;
      p[2] *= headD;
      if (v < 0.28 && p[2] > 0) p[2] += 0.05; // regal angular jaw
    }, (v) => (v > 0.78 ? 'armor' : 'skin'));

    const parts = [];
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'skin' });
    if (buckets.armor) parts.push({ geo: buckets.armor, slot: 'armor' });

    // Frosted icicle beard / sovereign chin-guard
    const cone = unitCone(5);
    for (let i = -1; i <= 1; i++) {
      parts.push({
        geo: cone, slot: i === 0 ? 'ice' : 'fur',
        pos: [i * 0.08, headH * 0.04, headD * 0.92 - Math.abs(i) * 0.04],
        rot: [Math.PI + 0.14, 0, i * 0.12],
        scale: [0.048, i === 0 ? 0.24 : 0.16, 0.048],
      });
    }

    // Jagged Frozen-Star Crown (circlet + towering 5-spire crystalline star crest!)
    const crownY = headH * 0.88;
    parts.push({
      geo: unitTorus(1, 0.20, 5, 12), slot: 'gold',
      pos: [0, crownY, 0],
      rot: [Math.PI / 2, 0, 0],
      scale: [headR * 0.96, headD * 0.96, 0.18],
    });
    // Central towering frozen-star spire
    const spire = crownStarSpireGeo();
    parts.push({
      geo: spire, slot: 'ice',
      pos: [0, crownY + 0.04, headD * 0.44],
      rot: [-0.08, 0, 0],
      scale: 0.56,
    });
    // Flanking star-ray spikes
    for (const s of [-1, 1]) {
      parts.push({
        geo: cone, slot: 'ice',
        pos: [s * headR * 0.62, crownY + 0.22, headD * 0.20],
        rot: [0.06, 0, -s * 0.36],
        scale: [0.058, 0.44, 0.058],
      });
      parts.push({
        geo: cone, slot: 'silver',
        pos: [s * headR * 0.88, crownY + 0.14, -headD * 0.18],
        rot: [-0.20, 0, -s * 0.66],
        scale: [0.048, 0.34, 0.048],
      });
    }
    return parts;
  });
}

function getRegentHeadGlowTpl(spec) {
  return getMeshTemplate('xmas_t_head_glow:frost_regent', () => {
    const { headH, headR, headD } = spec;
    const crownY = headH * 0.88;
    const octa = unitOcta(0);
    const parts = [
      // Blazing frozen-star jewel at top of central crown spire
      { geo: octa, slot: 'glow', pos: [0, crownY + 0.58, headD * 0.36], scale: [0.11, 0.15, 0.07] },
      { geo: octa, slot: 'glowAlt', pos: [0, crownY + 0.12, headD * 0.96], scale: [0.055, 0.072, 0.045] },
    ];
    for (const s of [-1, 1]) {
      parts.push({
        geo: octa, slot: 'glow',
        pos: [s * headR * 0.78, crownY + 0.42, headD * 0.20],
        scale: [0.055, 0.08, 0.055],
      });
    }
    return parts;
  });
}

function getRegentFaceTpl(spec, expr) {
  return getMeshTemplate(`xmas_t_face:frost_regent:${expr}`, () => {
    const { headH, headD } = spec;
    const box = unitBox();
    const parts = [];
    const ez = headD * 0.98;
    const ey = headH * 0.58;
    const eyeCol = expr === 'dead' ? 0x1b294a : expr === 'hurt' ? 0xffffff : 0x5cf2ff;
    for (const s of [-1, 1]) {
      if (expr === 'dead') {
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.095, ey, ez], rot: [0, 0, 0.78], scale: [0.10, 0.024, 0.025] });
        parts.push({ geo: box, fixedColor: eyeCol, pos: [s * 0.095, ey, ez], rot: [0, 0, -0.78], scale: [0.10, 0.024, 0.025] });
      } else {
        parts.push({
          geo: box, fixedColor: 0x090f22,
          pos: [s * 0.095, ey + 0.03, ez - 0.01],
          rot: [0, -s * 0.15, s * 0.22],
          scale: [0.13, 0.032, 0.03],
        });
        parts.push({
          geo: box, fixedColor: eyeCol,
          pos: [s * 0.095, ey, ez + 0.01],
          rot: [0, -s * 0.15, expr === 'scared' ? -s * 0.14 : s * 0.24],
          scale: [0.11, expr === 'scared' ? 0.058 : 0.040, 0.03],
        });
      }
    }
    parts.push({
      geo: box, fixedColor: 0x18233d,
      pos: [0, headH * 0.28, headD * 0.98],
      scale: [0.16, 0.032, 0.025],
    });
    return parts;
  });
}

function getRegentArmTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm:frost_regent:${side}`, () => {
    const { armLen, armRTop, armRBot, handSize, armFlare } = spec;
    const buckets = taperedLimbBuckets(
      'xmas_a_regent', armRTop, (armRTop + armRBot) * 0.52, armRBot, armLen, 10, 0.03, true,
      (v) => (v > 0.70 ? 'fur' : v < 0.34 ? 'silver' : 'armor')
    );
    const armRot = [0, 0, side * armFlare];
    const parts = [];
    if (buckets.fur) parts.push({ geo: buckets.fur, slot: 'fur', rot: armRot });
    if (buckets.armor) parts.push({ geo: buckets.armor, slot: 'armor', rot: armRot });
    if (buckets.silver) parts.push({ geo: buckets.silver, slot: 'silver', rot: armRot });

    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    parts.push({
      geo: unitBox(), slot: 'armorMid',
      pos: [wristX, wristY - 0.02, 0.02],
      rot: [0, 0, side * armFlare],
      scale: [handSize * 0.95, handSize * 0.95, handSize * 1.05],
    });

    // Right arm (side === -1) wields the MASSIVE CANDY-CANE FROST HALBERD!
    if (side === -1) {
      const shaftB = candyCaneShaftBuckets();
      const hPos = [wristX - 0.04, wristY - 0.02, 0.36];
      const hRot = [Math.PI / 2 - 0.16, 0, 0];
      if (shaftB.candyRed) parts.push({ geo: shaftB.candyRed, slot: 'candyRed', pos: hPos, rot: hRot });
      if (shaftB.candyWhite) parts.push({ geo: shaftB.candyWhite, slot: 'candyWhite', pos: hPos, rot: hRot });
      // Hooked peppermint crook at the butt-end + gold collar ring near blade
      parts.push({
        geo: unitTorus(1, 0.24, 5, 10, Math.PI * 1.15), slot: 'candyRed',
        pos: [wristX - 0.04, wristY - 0.24, -0.62],
        rot: [0, Math.PI / 2, 0.16],
        scale: [0.14, 0.14, 0.14],
      });
      parts.push({
        geo: unitCyl(0.072, 0.072, 8), slot: 'gold',
        pos: [wristX - 0.04, wristY + 0.12, 1.08],
        rot: hRot,
        scale: [1, 0.12, 1],
      });
      // Serrated frost-steel halberd socket & back-spike
      parts.push({
        geo: unitCone(5), slot: 'silver',
        pos: [wristX - 0.04, wristY - 0.08, 1.18],
        rot: [-Math.PI / 2 - 0.35, 0, 0],
        scale: [0.06, 0.28, 0.06],
      });
    }
    return parts;
  });
}

function getRegentArmGlowTpl(spec, side) {
  return getMeshTemplate(`xmas_t_arm_glow:frost_regent:${side}`, () => {
    const { armLen, armFlare } = spec;
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.02;
    if (side === -1) {
      // Massive glowing glacier-crystal halberd axe blade + frost-star spear tip!
      return [
        {
          geo: halberdBladeGeo(), slot: 'glow',
          pos: [wristX - 0.04, wristY + 0.16, 1.24],
          rot: [-0.16, 0, 0],
          scale: 0.56,
        },
        {
          geo: unitCone(5), slot: 'glow',
          pos: [wristX - 0.04, wristY + 0.22, 1.54],
          rot: [Math.PI / 2 - 0.16, 0, 0],
          scale: [0.085, 0.42, 0.085],
        },
        {
          geo: unitOcta(0), slot: 'glowAlt',
          pos: [wristX - 0.04, wristY + 0.15, 1.22],
          scale: [0.09, 0.12, 0.09],
        },
      ];
    }
    // Left arm glowing icy cuff rune
    return [
      {
        geo: unitOcta(0), slot: 'glow',
        pos: [wristX + 0.04, wristY + 0.10, 0.06],
        scale: [0.065, 0.12, 0.065],
      },
    ];
  });
}

function getRegentLegTpl(spec, side) {
  return getMeshTemplate(`xmas_t_leg:frost_regent:${side}`, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH } = spec;
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.7);
    const buckets = taperedLimbBuckets(
      'xmas_l_regent', legR * 1.10, legR * 0.94, legR * 0.86, shaftLen, 8, 0.02, false,
      (v) => (v < 0.28 ? 'fur' : 'armor')
    );
    const parts = [];
    if (buckets.armor) parts.push({ geo: buckets.armor, slot: 'armor' });
    if (buckets.fur) parts.push({ geo: buckets.fur, slot: 'fur' });
    const shoeB = cartoonShoeBuckets();
    const sc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'armorMid', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'gold', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: sc });
    return parts;
  });
}

function getRegentTailTpl() {
  return getMeshTemplate('xmas_t_tail:frost_regent', () => [
    // Flowing lower royal cape train with snow-fur hem
    {
      geo: unitBox(), slot: 'capeOuter',
      pos: [0, -0.18, -0.18],
      rot: [0.34, 0, 0],
      scale: [0.46, 0.72, 0.05],
    },
    {
      geo: unitBox(), slot: 'fur',
      pos: [0, -0.50, -0.30],
      rot: [0.34, 0, 0],
      scale: [0.50, 0.14, 0.07],
    },
  ]);
}

// ---------------------------------------------------------------------------
// Helpers for Instantiating Outlined & Glow Meshes
// ---------------------------------------------------------------------------
function makeOutlined(tpl, colors, scale, mat, outW, outCol, ownedGeos, name) {
  const geo = instantiateTemplate(tpl, colors, scale);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  if (name) mesh.name = name;
  if (outW > 0) addOutline(mesh, outW, outCol);
  return mesh;
}

function makeGlow(tpl, colors, scale, glowMat, ownedGeos, name = 'glow') {
  const geo = instantiateTemplate(tpl, colors, scale);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, glowMat);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Public Factory: createChristmasMonster({ seed, archetype })
// ---------------------------------------------------------------------------
export function createChristmasMonster({ seed = 1, archetype = 'frost_brute' } = {}) {
  const arch = isChristmasType(archetype) ? archetype : 'frost_brute';
  const seedInt = Number.isFinite(seed) ? Math.floor(seed) : 1;
  const archSalt = CHRISTMAS_ARCHETYPES.indexOf(arch) * 3571 + 7919;
  const rng = new RNG((seedInt * 2654435761) ^ archSalt);
  const spec = CHRISTMAS_SPECS[arch];
  const colors = { ...CHRISTMAS_PALETTES[arch] };
  const uScale = spec.uScale * rng.float(0.985, 1.015);

  const ownedGeos = [];
  const ownedMats = [];

  const mat = toonMat(0xffffff, { vertexColors: true, unique: true });
  const baseEmissive = new THREE.Color(colors.baseEmissive);
  mat.emissive.copy(baseEmissive);
  mat.emissiveIntensity = 1.0;
  ownedMats.push(mat);

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const glowMatAlt = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  ownedMats.push(glowMat, glowMatAlt);

  let eyeGlowMat = null;
  if (arch === 'haunted_snowman' || arch === 'gift_mimic') {
    eyeGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    ownedMats.push(eyeGlowMat);
  }

  const outW = arch === 'frost_brute' || arch === 'frost_regent' ? 0.030 : 0.024;
  const outLimbW = arch === 'frost_brute' || arch === 'frost_regent' ? 0.024 : 0.020;

  const root = new THREE.Group();
  root.name = `xmas_${arch}_${seedInt}`;

  // 8-pivot rig matching RaidModels.js & FishModel.js exactly
  const hipY = spec.legLen * uScale;
  const hips = new THREE.Object3D(); hips.name = 'hips'; hips.position.set(0, hipY, 0);
  root.add(hips);

  const torsoAttachY = (arch === 'haunted_snowman'
    ? spec.hipH * 0.96
    : arch === 'gift_mimic'
      ? spec.hipH * 0.55
      : spec.hipH * 0.72) * uScale;
  const torso = new THREE.Object3D(); torso.name = 'torso'; torso.position.set(0, torsoAttachY, 0);
  hips.add(torso);

  const headAttachY = (arch === 'gift_mimic'
    ? spec.torsoH * 0.94
    : arch === 'haunted_snowman'
      ? spec.torsoH * 0.92
      : spec.torsoH - 0.02) * uScale;
  const headAttachZ = (arch === 'gift_mimic' ? -spec.torsoD * 0.95 : spec.hunch) * uScale;
  const head = new THREE.Object3D(); head.name = 'head'; head.position.set(0, headAttachY, headAttachZ);
  torso.add(head);

  const shoulderX = (arch === 'gift_mimic'
    ? spec.chestW * 0.94
    : spec.chestW * spec.shoulderIn + spec.armRTop * 0.42) * uScale;
  const shoulderY = (arch === 'gift_mimic'
    ? spec.torsoH * 0.52
    : arch === 'haunted_snowman'
      ? spec.torsoH * 0.62
      : spec.torsoH * 0.78) * uScale;
  const shoulderZ = spec.hunch * 0.65 * uScale;
  const armL = new THREE.Object3D(); armL.name = 'armL'; armL.position.set(shoulderX, shoulderY, shoulderZ); torso.add(armL);
  const armR = new THREE.Object3D(); armR.name = 'armR'; armR.position.set(-shoulderX, shoulderY, shoulderZ); torso.add(armR);

  const legL = new THREE.Object3D(); legL.name = 'legL'; legL.position.set(spec.legSpacing * uScale, 0, 0); hips.add(legL);
  const legR = new THREE.Object3D(); legR.name = 'legR'; legR.position.set(-spec.legSpacing * uScale, 0, 0); hips.add(legR);

  const tail = new THREE.Object3D(); tail.name = 'tail';
  tail.position.set(0, spec.hipH * 0.16 * uScale, -spec.hipD * 0.72 * uScale);
  hips.add(tail);

  // Inner lid pivot for gift_mimic so lid opening doesn't fight NPC._animate head.rotation.y
  let lidPivot = null;
  let eyeGlowMesh = null;

  // Build archetype-specific solid meshes
  if (arch === 'frost_brute') {
    hips.add(makeOutlined(getBruteHipsTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
    torso.add(makeOutlined(getBruteTorsoTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
    head.add(makeOutlined(getBruteHeadTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
    armL.add(makeOutlined(getBruteArmTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
    armR.add(makeOutlined(getBruteArmTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
    legL.add(makeOutlined(getBruteLegTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
    legR.add(makeOutlined(getBruteLegTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
    tail.add(makeOutlined(getBruteTailTpl(), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));
  } else if (arch === 'jingle_stalker') {
    hips.add(makeOutlined(getStalkerHipsTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
    torso.add(makeOutlined(getStalkerTorsoTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
    head.add(makeOutlined(getStalkerHeadTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
    armL.add(makeOutlined(getStalkerArmTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
    armR.add(makeOutlined(getStalkerArmTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
    legL.add(makeOutlined(getStalkerLegTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
    legR.add(makeOutlined(getStalkerLegTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
    tail.add(makeOutlined(getStalkerTailTpl(), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));
  } else if (arch === 'haunted_snowman') {
    hips.add(makeOutlined(getSnowmanHipsTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
    torso.add(makeOutlined(getSnowmanTorsoTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
    head.add(makeOutlined(getSnowmanHeadTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
    armL.add(makeOutlined(getSnowmanArmTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
    armR.add(makeOutlined(getSnowmanArmTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
    legL.add(makeOutlined(getSnowmanLegTpl(spec), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
    legR.add(makeOutlined(getSnowmanLegTpl(spec), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
    tail.add(makeOutlined(getSnowmanTailTpl(), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));
  } else if (arch === 'gift_mimic') {
    hips.add(makeOutlined(getMimicHipsTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
    torso.add(makeOutlined(getMimicTorsoTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
    lidPivot = new THREE.Object3D();
    lidPivot.name = 'lidPivot';
    head.add(lidPivot);
    lidPivot.add(makeOutlined(getMimicLidTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
    armL.add(makeOutlined(getMimicArmTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
    armR.add(makeOutlined(getMimicArmTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
    legL.add(makeOutlined(getMimicLegTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
    legR.add(makeOutlined(getMimicLegTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
    tail.add(makeOutlined(getMimicTailTpl(), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));
  } else if (arch === 'frost_regent') {
    hips.add(makeOutlined(getRegentHipsTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
    torso.add(makeOutlined(getRegentTorsoTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
    head.add(makeOutlined(getRegentHeadTpl(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
    armL.add(makeOutlined(getRegentArmTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
    armR.add(makeOutlined(getRegentArmTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
    legL.add(makeOutlined(getRegentLegTpl(spec, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
    legR.add(makeOutlined(getRegentLegTpl(spec, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
    tail.add(makeOutlined(getRegentTailTpl(), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));
  }

  // Expressive face mesh (for archetypes with face templates)
  const exprCache = new Map();
  let faceMesh = null;
  function getFaceTpl(name) {
    if (arch === 'frost_brute') return getBruteFaceTpl(spec, name);
    if (arch === 'jingle_stalker') return getStalkerFaceTpl(spec, name);
    if (arch === 'haunted_snowman') return getSnowmanFaceTpl(spec, name);
    if (arch === 'frost_regent') return getRegentFaceTpl(spec, name);
    return null;
  }
  function getFaceGeo(name) {
    let g = exprCache.get(name);
    if (!g) {
      const tpl = getFaceTpl(name);
      if (!tpl) return null;
      g = instantiateTemplate(tpl, colors, uScale);
      exprCache.set(name, g);
      ownedGeos.push(g);
    }
    return g;
  }
  const initFace = getFaceGeo('angry');
  if (initFace) {
    faceMesh = new THREE.Mesh(initFace, mat);
    faceMesh.name = 'face';
    head.add(faceMesh);
  }

  setShadows(root, true, true);

  // Unlit high-contrast festive glow meshes (added after setShadows so shadows stay disabled)
  if (arch === 'frost_brute') {
    torso.add(makeGlow(getBruteTorsoGlowTpl(spec, 0), colors, uScale, glowMat, ownedGeos));
    torso.add(makeGlow(getBruteTorsoGlowTpl(spec, 1), colors, uScale, glowMatAlt, ownedGeos));
    head.add(makeGlow(getBruteHeadGlowTpl(spec, 0), colors, uScale, glowMat, ownedGeos));
    head.add(makeGlow(getBruteHeadGlowTpl(spec, 1), colors, uScale, glowMatAlt, ownedGeos));
    armL.add(makeGlow(getBruteArmGlowTpl(spec, 1), colors, uScale, glowMat, ownedGeos));
    armR.add(makeGlow(getBruteArmGlowTpl(spec, -1), colors, uScale, glowMat, ownedGeos));
  } else if (arch === 'jingle_stalker') {
    torso.add(makeGlow(getStalkerTorsoGlowTpl(spec, 0), colors, uScale, glowMat, ownedGeos));
    torso.add(makeGlow(getStalkerTorsoGlowTpl(spec, 1), colors, uScale, glowMatAlt, ownedGeos));
    armL.add(makeGlow(getStalkerArmGlowTpl(spec, 1), colors, uScale, glowMat, ownedGeos));
    armR.add(makeGlow(getStalkerArmGlowTpl(spec, -1), colors, uScale, glowMat, ownedGeos));
  } else if (arch === 'haunted_snowman') {
    eyeGlowMesh = makeGlow(getSnowmanEyeGlowTpl(spec), colors, uScale, eyeGlowMat, ownedGeos);
    head.add(eyeGlowMesh);
  } else if (arch === 'gift_mimic') {
    eyeGlowMesh = makeGlow(getMimicEyeGlowTpl(spec), colors, uScale, eyeGlowMat, ownedGeos);
    torso.add(eyeGlowMesh);
  } else if (arch === 'frost_regent') {
    torso.add(makeGlow(getRegentTorsoGlowTpl(spec, 0), colors, uScale, glowMat, ownedGeos));
    torso.add(makeGlow(getRegentTorsoGlowTpl(spec, 1), colors, uScale, glowMatAlt, ownedGeos));
    head.add(makeGlow(getRegentHeadGlowTpl(spec), colors, uScale, glowMat, ownedGeos));
    armL.add(makeGlow(getRegentArmGlowTpl(spec, 1), colors, uScale, glowMat, ownedGeos));
    armR.add(makeGlow(getRegentArmGlowTpl(spec, -1), colors, uScale, glowMat, ownedGeos));
  }

  const height = hipY + torsoAttachY + headAttachY + (spec.headH + spec.extraHeight) * uScale;
  const eyeHeight = hipY + torsoAttachY + headAttachY + spec.headH * 0.56 * uScale;
  const radius = spec.radius * uScale;

  // Rig state
  let currentExpr = 'angry';
  let flashAmt = 0;
  let telegraphActive = false;
  let telegraphProgress = 0;
  let telegraphPose = null;
  let disguised = false;
  let awakeBlend = 1;
  let awakenTremor = 0;
  const animPhase = rng.float(0, Math.PI * 2);
  const tailSpeed = arch === 'jingle_stalker' ? 8.0 : arch === 'frost_brute' ? 3.5 : 4.8;
  const baseTorsoY = torso.position.y;
  const baseArmLX = armL.position.x;
  const baseArmRX = armR.position.x;

  function _applyDisguiseVisuals(t) {
    if (arch === 'haunted_snowman' && eyeGlowMat) {
      if (currentExpr === 'dead') {
        eyeGlowMat.color.setHex(0x16181f);
        if (eyeGlowMesh) eyeGlowMesh.visible = false;
      } else {
        if (eyeGlowMesh) eyeGlowMesh.visible = true;
        if (awakeBlend < 0.05) {
          // Dim charcoal eyes while disguised
          eyeGlowMat.color.setHex(0x1a1a22);
        } else {
          // Blazing crimson-amber glow when awakened!
          const flicker = 0.82 + 0.28 * Math.sin(t * 14 + animPhase);
          const r = (0.10 + (1.00 - 0.10) * awakeBlend) * flicker;
          const g = (0.10 + (0.28 - 0.10) * awakeBlend + 0.18 * Math.max(0, Math.sin(t * 9))) * awakeBlend * flicker;
          const b = 0.12 * (1 - awakeBlend) + 0.04 * awakeBlend;
          eyeGlowMat.color.setRGB(r, g, b);
        }
      }
    } else if (arch === 'gift_mimic') {
      // Smooth spring-burst limbs & hinged lid
      const b = awakeBlend;
      const limbSc = Math.max(0.01, b < 0.05 ? 0.01 : b);
      const springPop = b > 0.05 && b < 0.99 ? 1 + Math.sin(b * Math.PI) * 0.28 : 1;
      const effSc = limbSc * springPop;
      armL.scale.setScalar(effSc);
      armR.scale.setScalar(effSc);
      legL.scale.setScalar(effSc);
      legR.scale.setScalar(effSc);
      armL.visible = b > 0.04;
      armR.visible = b > 0.04;
      legL.visible = b > 0.04;
      legR.visible = b > 0.04;

      // Tuck box flush to ground while disguised, rise onto boots when awakened
      torso.position.y = baseTorsoY - (1 - b) * (spec.legLen + spec.hipH * 0.52) * uScale;
      armL.position.x = baseArmLX * (0.65 + 0.35 * b);
      armR.position.x = baseArmRX * (0.65 + 0.35 * b);

      // Creepy periodic lid twitch while disguised, snapped wide open when awakened
      let lidAngle = 0;
      let peek = 0;
      if (b < 0.15) {
        const cycle = (t + animPhase) % 2.8;
        if (cycle < 0.28) {
          peek = Math.sin((cycle / 0.28) * Math.PI);
          lidAngle = -0.04 - peek * 0.20;
        } else {
          lidAngle = -0.03 - Math.sin(t * 2.1 + animPhase) * 0.012;
        }
      } else {
        const chomp = telegraphActive
          ? 0.24 + 0.16 * Math.abs(Math.sin(t * 24))
          : 0.08 * Math.sin(t * 6.5 + animPhase);
        lidAngle = -(0.62 + chomp) * b;
      }
      if (currentExpr === 'dead') lidAngle = -0.18;
      if (lidPivot) lidPivot.rotation.x = lidAngle;

      if (eyeGlowMat && eyeGlowMesh) {
        const showEyes = currentExpr !== 'dead' && (b > 0.12 || peek > 0.25);
        eyeGlowMesh.visible = showEyes;
        if (showEyes) {
          const intensity = b > 0.12 ? (0.9 + 0.25 * Math.sin(t * 16)) : peek;
          eyeGlowMat.color.setRGB(1.0 * intensity, 0.22 * intensity, 0.32 * intensity);
        }
      }
    }
  }

  function setDisguised(isDisguised) {
    const next = !!isDisguised;
    if (next === disguised) return;
    const wasDisguised = disguised;
    disguised = next;
    if (wasDisguised && !next) {
      awakenTremor = 1.0;
    }
    if (next) {
      awakeBlend = 0;
      awakenTremor = 0;
    }
    _applyDisguiseVisuals(0);
  }

  function setExpression(name) {
    const valid = (name === 'scared' || name === 'angry' || name === 'hurt' || name === 'dead' || name === 'blink')
      ? name : 'normal';
    if (valid === currentExpr) return;
    currentExpr = valid;
    if (faceMesh) {
      const g = getFaceGeo(valid);
      if (g) faceMesh.geometry = g;
    }
    if (arch === 'haunted_snowman' || arch === 'gift_mimic') {
      _applyDisguiseVisuals(0);
    }
  }

  function _syncEmissive() {
    if (flashAmt > 0.001) {
      mat.emissive.setRGB(
        baseEmissive.r + (1 - baseEmissive.r) * flashAmt,
        baseEmissive.g + (1 - baseEmissive.g) * flashAmt,
        baseEmissive.b + (1 - baseEmissive.b) * flashAmt
      );
      mat.emissiveIntensity = 1.0;
    } else if (telegraphActive) {
      const p = 0.45 + 0.55 * telegraphProgress;
      const tint = telegraphPose === 'slam' || telegraphPose === 'nova' ? colors.glowAlt : colors.glow;
      mat.emissive.setHex(tint).multiplyScalar(0.42 * p).add(baseEmissive);
      mat.emissiveIntensity = 1.0;
    } else {
      mat.emissive.copy(baseEmissive);
      mat.emissiveIntensity = 1.0;
    }
  }

  function setFlash(amount) {
    flashAmt = Math.max(0, Math.min(1, Number(amount) || 0));
    _syncEmissive();
  }

  function setTelegraph(active, progress = 0, pose = null) {
    telegraphActive = !!active;
    telegraphProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    telegraphPose = active ? (pose || null) : null;
    if (!telegraphActive) {
      glowMat.color.setHex(0xffffff);
      glowMatAlt.color.setHex(0xffffff);
    }
    _syncEmissive();
  }

  function update(dt, t) {
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0.016;
    const time = Number.isFinite(t) ? t : 0;

    // Smooth disguise <-> awake blend & awakening tremor
    const targetBlend = disguised ? 0 : 1;
    const blendRate = arch === 'gift_mimic' ? 8.5 : 3.2;
    awakeBlend += (targetBlend - awakeBlend) * Math.min(1, blendRate * delta);
    if (Math.abs(targetBlend - awakeBlend) < 0.005) awakeBlend = targetBlend;

    if (awakenTremor > 0) {
      awakenTremor = Math.max(0, awakenTremor - delta * 1.55);
      const vib = Math.sin(time * 52 + animPhase) * awakenTremor;
      if (arch === 'haunted_snowman') {
        head.rotation.z = vib * 0.24;
        torso.rotation.z = -vib * 0.14;
      } else if (arch === 'gift_mimic') {
        torso.rotation.z = vib * 0.18;
      }
    } else if (arch === 'haunted_snowman') {
      // Subtle eerie tremor even while disguised (occasional micro-shiver)
      if (disguised) {
        const shiver = ((time + animPhase) % 4.2) < 0.22 ? Math.sin(time * 45) * 0.04 : 0;
        head.rotation.z = shiver;
        torso.rotation.z = 0;
      } else {
        head.rotation.z *= Math.exp(-10 * delta);
        torso.rotation.z *= Math.exp(-10 * delta);
      }
    } else if (arch === 'gift_mimic') {
      torso.rotation.z *= Math.exp(-10 * delta);
    }

    if (arch === 'haunted_snowman' || arch === 'gift_mimic') {
      _applyDisguiseVisuals(time);
    }

    // Tail / scarf / cape motion
    if (currentExpr !== 'dead') {
      const amp = disguised ? 0.03 : (telegraphActive ? 0.36 : 0.22);
      tail.rotation.y = Math.sin(time * tailSpeed + animPhase) * amp;
    }

    // Alternating Christmas lights & telegraph glow pulsing
    if (telegraphActive) {
      const speed = telegraphProgress > 0.7 ? 28 : 18;
      const pulse = 0.88 + 0.42 * Math.abs(Math.sin(time * speed));
      glowMat.color.setScalar(pulse);
      glowMatAlt.color.setScalar(pulse);
    } else if (currentExpr === 'dead') {
      glowMat.color.setScalar(0.35);
      glowMatAlt.color.setScalar(0.35);
    } else {
      const wave = Math.sin(time * 4.4 + animPhase);
      const a = 0.72 + 0.38 * Math.max(0, wave);
      const b = 0.72 + 0.38 * Math.max(0, -wave);
      glowMat.color.setScalar(a);
      glowMatAlt.color.setScalar(b);
    }
  }

  // Initialize visuals cleanly
  _applyDisguiseVisuals(0);

  function dispose() {
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    ownedMats.length = 0;
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    ownedGeos.length = 0;
    exprCache.clear();
  }

  return {
    root,
    height,
    radius,
    eyeHeight,
    pivots: { hips, torso, head, armL, armR, legL, legR, tail },
    setExpression,
    setFlash,
    setTelegraph,
    setDisguised,
    update,
    palette: { ...colors },
    archetype: arch,
    seed,
    dispose,
    ownedGeometries: () => ownedGeos,
  };
}

// ---------------------------------------------------------------------------
// Festive Enemy Gear Attachment: Santa Hat + Frosted Scarf & Holiday Lights
// ---------------------------------------------------------------------------
function getSantaHatTpl() {
  return getMeshTemplate('xmas_gear_santa_hat', () => {
    const parts = [];
    // Plush snow-white fur brim
    parts.push({
      geo: unitTorus(1, 0.26, 6, 12), fixedColor: 0xf4f9ff,
      pos: [0, 0.02, 0],
      rot: [Math.PI / 2 - 0.12, 0, 0.08],
      scale: [0.30, 0.31, 0.22],
    });
    // Floppy crimson Santa hat cone curving sideways & back
    const coneB = floppyHoodBuckets('santa_gear', 0.56, 0.28, 0.26, -0.22);
    if (coneB.hood) parts.push({ geo: coneB.hood, fixedColor: 0xd41c32, pos: [0, 0.03, 0], rot: [-0.12, 0, 0.08] });
    if (coneB.furTrim) parts.push({ geo: coneB.furTrim, fixedColor: 0xf4f9ff, pos: [0, 0.03, 0], rot: [-0.12, 0, 0.08] });
    // Fluffy white pom-pom at hat tip
    parts.push({
      geo: unitSphere(6, 5), fixedColor: 0xffffff,
      pos: [0.28, 0.42, -0.26],
      scale: 0.095,
    });
    return parts;
  });
}

function getFestiveScarfTpl() {
  return getMeshTemplate('xmas_gear_scarf', () => {
    const box = unitBox();
    return [
      // Frosted knitted crimson scarf collar around neck
      {
        geo: unitTorus(1, 0.26, 5, 12), fixedColor: 0xc91e36,
        pos: [0, 0, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.30, 0.28, 0.20],
      },
      // Frosted snow-trim stripe & hanging front scarf tail
      {
        geo: box, fixedColor: 0xc91e36,
        pos: [0.16, -0.22, 0.26],
        rot: [-0.18, 0.20, -0.10],
        scale: [0.12, 0.36, 0.045],
      },
      {
        geo: box, fixedColor: 0xe6f6ff,
        pos: [0.17, -0.34, 0.29],
        rot: [-0.18, 0.20, -0.10],
        scale: [0.125, 0.075, 0.050],
      },
      // Tangled dark holiday light wire looped across torso
      {
        geo: unitTorus(1, 0.038, 5, 12), fixedColor: 0x13261c,
        pos: [0, -0.26, 0],
        rot: [Math.PI / 2 + 0.38, 0.24, 0.28],
        scale: [0.40, 0.34, 1.0],
      },
    ];
  });
}

function getFestiveLightsTpl(group) {
  return getMeshTemplate(`xmas_gear_lights:${group}`, () => {
    const sph = unitSphere(5, 4);
    const bulbs = [
      { pos: [-0.30, -0.14, 0.26], fixedColor: 0xff2b47, g: 0 },
      { pos: [-0.08, -0.24, 0.35], fixedColor: 0xffd53b, g: 1 },
      { pos: [0.14, -0.34, 0.32], fixedColor: 0x2cf2ff, g: 0 },
      { pos: [0.32, -0.38, 0.20], fixedColor: 0x32f078, g: 1 },
      { pos: [-0.22, -0.30, -0.28], fixedColor: 0xffd53b, g: 0 },
      { pos: [0.22, -0.18, -0.28], fixedColor: 0xff2b47, g: 1 },
    ];
    return bulbs
      .filter((b) => b.g === group)
      .map((b) => ({ geo: sph, fixedColor: b.fixedColor, pos: b.pos, scale: [0.045, 0.058, 0.045] }));
  });
}

function measureLocalTopAndRadius(pivot, fallbackTop, fallbackR) {
  let maxY = -Infinity;
  let maxXZ = 0;
  let found = false;
  for (let i = 0; i < pivot.children.length; i++) {
    const c = pivot.children[i];
    if (!c.isMesh || c.userData.isOutline || c.name === 'face' || c.name === 'glow') continue;
    const pos = c.geometry?.attributes?.position;
    if (!pos) continue;
    found = true;
    const arr = pos.array;
    for (let k = 0; k < arr.length; k += 3) {
      const x = arr[k], y = arr[k + 1], z = arr[k + 2];
      if (y > maxY) maxY = y;
      const xz = Math.hypot(x, z);
      if (xz > maxXZ) maxXZ = xz;
    }
  }
  if (!found || !Number.isFinite(maxY)) return { topY: fallbackTop, r: fallbackR };
  return { topY: maxY, r: Math.max(0.14, maxXZ) };
}

/**
 * Attaches a lightweight Santa hat + frosted scarf & tangled holiday lights to an existing
 * FishModel or RaidModels rig (used for festive police/tough variants on The Frozen Night).
 * Safely extends `rig.ownedGeometries` and `rig.dispose` so zero GPU geometries/materials leak.
 */
export function attachFestiveGear(rig) {
  if (!rig || rig._festiveGear) return rig?._festiveGear || null;
  const head = rig.pivots?.head;
  const torso = rig.pivots?.torso;
  if (!head || !torso) return null;

  const solidMat = toonMat(0xffffff, { vertexColors: true, unique: true });
  const lightMatA = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const lightMatB = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const gearGeos = [];

  const headMetrics = measureLocalTopAndRadius(head, 0.56, 0.28);
  const torsoMetrics = measureLocalTopAndRadius(torso, 0.72, 0.34);

  const hatScale = Math.max(0.75, Math.min(1.55, headMetrics.r / 0.30));
  const scarfScale = Math.max(0.78, Math.min(1.75, torsoMetrics.r / 0.34));

  // Santa hat mounted cleanly on top of head pivot
  const hatRoot = new THREE.Group();
  hatRoot.name = 'festive_gear_hat';
  hatRoot.position.set(0, headMetrics.topY - 0.04 * hatScale, 0);

  const hatGeo = instantiateTemplate(getSantaHatTpl(), {}, hatScale);
  gearGeos.push(hatGeo);
  const hatMesh = new THREE.Mesh(hatGeo, solidMat);
  hatMesh.name = 'head';
  addOutline(hatMesh, 0.020, 0x161224);
  hatMesh.castShadow = true;
  hatMesh.receiveShadow = true;
  hatRoot.add(hatMesh);
  head.add(hatRoot);

  // Frosted scarf & tangled holiday lights mounted on torso pivot
  const torsoRoot = new THREE.Group();
  torsoRoot.name = 'festive_gear_torso';
  torsoRoot.position.set(0, torsoMetrics.topY - 0.08 * scarfScale, 0);

  const scarfGeo = instantiateTemplate(getFestiveScarfTpl(), {}, scarfScale);
  const lightsAGeo = instantiateTemplate(getFestiveLightsTpl(0), {}, scarfScale);
  const lightsBGeo = instantiateTemplate(getFestiveLightsTpl(1), {}, scarfScale);
  gearGeos.push(scarfGeo, lightsAGeo, lightsBGeo);

  const scarfMesh = new THREE.Mesh(scarfGeo, solidMat);
  scarfMesh.name = 'torso';
  addOutline(scarfMesh, 0.018, 0x161224);
  scarfMesh.castShadow = true;
  scarfMesh.receiveShadow = true;

  const lightsAMesh = new THREE.Mesh(lightsAGeo, lightMatA);
  lightsAMesh.name = 'glow';
  lightsAMesh.castShadow = false;
  lightsAMesh.receiveShadow = false;

  const lightsBMesh = new THREE.Mesh(lightsBGeo, lightMatB);
  lightsBMesh.name = 'glow';
  lightsBMesh.castShadow = false;
  lightsBMesh.receiveShadow = false;

  torsoRoot.add(scarfMesh, lightsAMesh, lightsBMesh);
  torso.add(torsoRoot);

  // Register geometries & hook rig.dispose for zero-leak cleanup
  const origOwned = rig.ownedGeometries;
  rig.ownedGeometries = () => [...(origOwned ? origOwned() : []), ...gearGeos];

  let disposed = false;
  const origDispose = rig.dispose;
  function disposeGear() {
    if (disposed) return;
    disposed = true;
    hatRoot.parent?.remove(hatRoot);
    torsoRoot.parent?.remove(torsoRoot);
    solidMat.dispose();
    lightMatA.dispose();
    lightMatB.dispose();
    for (let i = 0; i < gearGeos.length; i++) gearGeos[i].dispose();
    gearGeos.length = 0;
    if (rig._festiveGear === api) rig._festiveGear = null;
  }
  rig.dispose = () => {
    disposeGear();
    origDispose?.();
  };

  const api = {
    root: hatRoot,
    torsoRoot,
    update(t = 0) {
      if (disposed) return;
      const time = Number.isFinite(t) ? t : 0;
      const wave = Math.sin(time * 4.8);
      lightMatA.color.setScalar(0.72 + 0.40 * Math.max(0, wave));
      lightMatB.color.setScalar(0.72 + 0.40 * Math.max(0, -wave));
      hatRoot.rotation.z = Math.sin(time * 2.6) * 0.035;
    },
    dispose: disposeGear,
    ownedGeometries: () => gearGeos,
  };
  rig._festiveGear = api;
  return api;
}
