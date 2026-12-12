// Original procedural silhouettes & rigs for raid enemies ('tank', 'flanker', 'elite')
// and hard-mode police night-contrast gear. Adapts fishParts.js 8-pivot rigs with zero external assets.
import * as THREE from 'three';
import { toonMat, addOutline, setShadows } from '../render/toon.js';
import { RNG } from '../core/rng.js';
import {
  unitSphere, unitCyl, unitBox, unitTorus,
  smoothProfile, sculptedLatheBuckets, taperedLimbBuckets,
  puffyFinGeo, dorsalFinGeo, caudalFinGeo, cheekFinGeo, finHandGeo,
  cartoonShoeBuckets, buildFaceSlotParts,
  getMeshTemplate, instantiateTemplate,
} from './fishParts.js';

export const RAID_ARCHETYPES = Object.freeze(['tank', 'flanker', 'elite']);

export const RAID_PALETTES = Object.freeze({
  tank: {
    body: 0x2f4363,
    belly: 0x8db4d9,
    fin: 0x1a263b,
    lips: 0x243652,
    lid: 0x273a59,
    shirt: 0x222a3a,
    shirtAccent: 0x3b4863,
    collar: 0x1a202e,
    pants: 0x1b2230,
    hipsMain: 0x1b2230,
    belt: 0x11151f,
    buckle: 0xffb703,
    sock: 0x313c52,
    shoe: 0x171c28,
    sole: 0x0c0f17,
    glow: 0xffb703,
    glowHot: 0xffe66d,
    baseEmissive: 0x1b1408,
    outline: 0x0d1222,
  },
  flanker: {
    body: 0x2d2057,
    belly: 0xa599f5,
    fin: 0x191038,
    lips: 0x3f2d75,
    lid: 0x251a4a,
    shirt: 0x1d163b,
    shirtAccent: 0x382a70,
    collar: 0x16102e,
    pants: 0x191333,
    hipsMain: 0x191333,
    belt: 0x110c24,
    buckle: 0x00f5d4,
    sock: 0x271e4f,
    shoe: 0x130e29,
    sole: 0x090617,
    glow: 0x00f5d4,
    glowHot: 0xb8fff6,
    baseEmissive: 0x071a1c,
    outline: 0x0c0820,
  },
  elite: {
    body: 0x381c4f,
    belly: 0xd9a8f0,
    fin: 0x1e0d2e,
    lips: 0x5c2473,
    lid: 0x2d1542,
    shirt: 0x241338,
    shirtAccent: 0xffe066, // royal gold trim
    collar: 0xffe066,
    pants: 0x1b0e2b,
    hipsMain: 0x1b0e2b,
    belt: 0xffe066,
    buckle: 0xff2e93,
    sock: 0x321c4a,
    shoe: 0x170b24,
    sole: 0x0c0514,
    glow: 0xff2e93,
    glowHot: 0xffb3d9,
    baseEmissive: 0x1d0919,
    outline: 0x13061f,
  },
});

// ---------------------------------------------------------------------------
// Canonical Archetype Specs
// ---------------------------------------------------------------------------
const RAID_SPECS = {
  tank: {
    bodyType: 'raid_tank',
    uScale: 1.20,
    legLen: 0.56, legSpacing: 0.24, legR: 0.125,
    shoeLen: 0.36, shoeW: 0.20, shoeH: 0.15,
    hipW: 0.42, hipD: 0.34, hipH: 0.28,
    torsoH: 0.92, waistW: 0.40, chestW: 0.66, torsoD: 0.44, bellyBulge: 0.04, hunch: 0.11,
    headH: 0.58, headR: 0.36, headD: 0.38, snoutPush: 0.14,
    eyeR: 0.088, eyeHScale: 1.0, eyeSep: 0.12, eyeYFrac: 0.62,
    mouthYFrac: 0.24, mouthW: 0.23, lipThick: 0.042,
    armLen: 0.74, armRTop: 0.145, armRBot: 0.125, handSize: 0.24, armFlare: 0.18,
    shoulderIn: 0.90,
    dorsalStyle: 'shark', dorsalSize: 0.32,
    tailStyle: 'fork', tailLen: 0.24, tailSize: 0.44,
    radius: 0.76, toughBrow: true, elderlyLids: false,
  },
  flanker: {
    bodyType: 'raid_flanker',
    uScale: 1.02,
    legLen: 0.64, legSpacing: 0.14, legR: 0.068,
    shoeLen: 0.30, shoeW: 0.125, shoeH: 0.11,
    hipW: 0.22, hipD: 0.20, hipH: 0.22,
    torsoH: 0.68, waistW: 0.18, chestW: 0.29, torsoD: 0.22, bellyBulge: -0.02, hunch: 0.11,
    headH: 0.54, headR: 0.23, headD: 0.31, snoutPush: 0.14,
    eyeR: 0.082, eyeHScale: 1.05, eyeSep: 0.082, eyeYFrac: 0.62,
    mouthYFrac: 0.25, mouthW: 0.15, lipThick: 0.028,
    armLen: 0.58, armRTop: 0.064, armRBot: 0.048, handSize: 0.15, armFlare: 0.16,
    shoulderIn: 0.88,
    dorsalStyle: 'tall', dorsalSize: 0.38,
    tailStyle: 'fork', tailLen: 0.32, tailSize: 0.48,
    radius: 0.46, toughBrow: true, elderlyLids: false,
  },
  elite: {
    bodyType: 'raid_elite',
    uScale: 1.12,
    legLen: 0.66, legSpacing: 0.16, legR: 0.082,
    shoeLen: 0.32, shoeW: 0.15, shoeH: 0.125,
    hipW: 0.28, hipD: 0.24, hipH: 0.25,
    torsoH: 0.80, waistW: 0.24, chestW: 0.43, torsoD: 0.28, bellyBulge: 0.01, hunch: 0.0,
    headH: 0.60, headR: 0.27, headD: 0.30, snoutPush: 0.095,
    eyeR: 0.088, eyeHScale: 1.14, eyeSep: 0.094, eyeYFrac: 0.64,
    mouthYFrac: 0.27, mouthW: 0.165, lipThick: 0.032,
    armLen: 0.62, armRTop: 0.082, armRBot: 0.060, handSize: 0.17, armFlare: 0.14,
    shoulderIn: 0.88,
    dorsalStyle: 'tall', dorsalSize: 0.34,
    tailStyle: 'fork', tailLen: 0.25, tailSize: 0.44,
    radius: 0.56, toughBrow: true, elderlyLids: false,
  },
};

function makeHeadSpec(spec) {
  return {
    headR: spec.headR,
    headH: spec.headH,
    headDepth: spec.headD,
    eyeY: spec.headH * spec.eyeYFrac,
    eyeZ: spec.headD * 0.85 + spec.snoutPush * 0.28,
    eyeSep: spec.eyeSep,
    eyeR: spec.eyeR,
    eyeHScale: spec.eyeHScale,
    mouthY: spec.headH * spec.mouthYFrac,
    mouthZ: spec.headD * 0.88 + spec.snoutPush * 0.96,
    mouthW: spec.mouthW,
    lipThick: spec.lipThick,
    toughBrow: spec.toughBrow,
    elderlyLids: spec.elderlyLids,
  };
}

// ---------------------------------------------------------------------------
// Bespoke Procedural Fin / Blade Silhouettes (cached via puffyFinGeo)
// ---------------------------------------------------------------------------
function flankerScytheDorsalGeo() {
  return puffyFinGeo('raid_flanker_dorsal', [
    [0.0, 0.36], [0.55, 0.12], [1.45, -0.58], [1.10, -0.62],
    [0.52, -0.36], [0.22, -0.78], [-0.04, -0.52], [-0.06, -0.05],
  ], [0.46, -0.22], 0.11);
}

function flankerArmBladeGeo() {
  return puffyFinGeo('raid_flanker_armblade', [
    [0.24, -0.08], [0.44, -0.36], [-0.28, -0.24],
    [-1.15, -0.10], [-0.72, 0.18], [-0.14, 0.14], [0.16, 0.08],
  ], [-0.25, -0.06], 0.09);
}

function flankerTailCrescentGeo() {
  return puffyFinGeo('raid_flanker_tail', [
    [0.14, 0.06], [0.85, -0.45], [1.05, -1.18],
    [0.45, -0.75], [0.0, -0.46], [-0.45, -0.75],
    [-1.05, -1.18], [-0.85, -0.45], [-0.14, 0.06],
  ], [0.0, -0.40], 0.11);
}

function eliteCapeFinGeo() {
  return puffyFinGeo('raid_elite_cape', [
    [0.08, 0.04], [0.22, -0.28], [-0.22, -0.82],
    [-0.95, -0.98], [-1.05, -0.48], [-0.52, -0.14],
  ], [-0.38, -0.42], 0.08);
}

function eliteCrownProngGeo() {
  return puffyFinGeo('raid_elite_crown', [
    [0.0, 0.14], [0.88, -0.04], [1.18, -0.32],
    [0.42, -0.24], [0.0, -0.18],
  ], [0.42, -0.14], 0.13);
}

// ---------------------------------------------------------------------------
// Sculpted Body Templates
// ---------------------------------------------------------------------------
function getRaidHipsBuckets(spec) {
  const { bodyType, hipW, hipD, hipH, legLen } = spec;
  const drop = Math.min(legLen * 0.32, 0.16);
  const prof = smoothProfile([
    [0.001, -drop - 0.01],
    [0.88, -drop],
    [1.03, -drop * 0.15],
    [1.00, hipH * 0.45],
    [0.98, hipH * 0.85],
    [0.001, hipH * 0.92],
  ], 5);
  return sculptedLatheBuckets(`raid_hips:${bodyType}`, prof, 10, (p) => {
    p[0] *= hipW * 1.03;
    p[2] *= hipD * 1.03;
  }, (v) => (v > 0.62 && v < 0.86 ? 'belt' : 'main'));
}

function getRaidTorsoBuckets(spec) {
  const { bodyType, torsoH, waistW, chestW, torsoD, bellyBulge, hunch } = spec;
  const prof = smoothProfile([
    [0.001, -0.05],
    [0.86, -0.02],
    [1.02, torsoH * 0.16],
    [1.05, torsoH * 0.44],
    [1.00, torsoH * 0.72],
    [0.86, torsoH * 0.88],
    [0.56, torsoH * 0.99],
    [0.44, torsoH * 1.08],
    [0.001, torsoH * 1.10],
  ], 8);

  return sculptedLatheBuckets(`raid_torso:${bodyType}`, prof, 12, (p, v) => {
    const w = waistW + (chestW - waistW) * Math.pow(v, 0.74);
    const d = torsoD * (1.0 - 0.10 * v);
    p[0] *= w;
    p[2] *= d;
    if (p[2] > 0) {
      const belly = Math.sin(Math.min(1, v * 1.15) * Math.PI);
      p[2] += belly * bellyBulge;
      if (v > 0.44 && v < 0.86) p[2] += Math.sin(((v - 0.44) / 0.42) * Math.PI) * 0.08;
    }
    p[2] += v * v * hunch;
  }, (v, theta) => {
    const cosT = Math.cos(theta);
    if (v >= 0.86) return cosT > 0.45 ? 'belly' : 'skin';
    if (v >= 0.76) return 'collar';
    if (v >= 0.42 && v < 0.56) return 'accent';
    return 'shirt';
  });
}

function getRaidHeadBuckets(spec) {
  const { bodyType, headH, headR, headD, snoutPush } = spec;
  const prof = smoothProfile([
    [0.001, -0.04],
    [0.50, 0.0],
    [0.78, headH * 0.16],
    [1.02, headH * 0.38],
    [0.98, headH * 0.60],
    [0.84, headH * 0.80],
    [0.56, headH * 0.95],
    [0.001, headH * 1.02],
  ], 8);

  return sculptedLatheBuckets(`raid_head:${bodyType}`, prof, 14, (p, v) => {
    p[0] *= headR;
    p[2] *= headD;
    if (bodyType === 'raid_tank') {
      // Broad boxy hammerhead brow & heavy jaw
      p[0] *= 1 + (v > 0.45 ? 0.16 : 0.06);
      if (p[2] > 0) p[2] += snoutPush * 0.65;
    } else if (bodyType === 'raid_flanker') {
      // Sleek tapered aerodynamic dart snout
      if (p[2] > 0) {
        const env = Math.exp(-Math.pow((v - 0.36) / 0.30, 2));
        p[2] += env * snoutPush * 1.35;
        p[0] *= 1 - env * 0.12;
      }
    } else {
      if (p[2] > 0) {
        const env = Math.exp(-Math.pow((v - 0.34) / 0.28, 2));
        p[2] += env * snoutPush;
      }
    }
  }, (v, theta) => (v < 0.28 && Math.cos(theta) > 0.38 ? 'belly' : 'body'));
}

// ---------------------------------------------------------------------------
// Solid + Glow Part Templates per Pivot
// ---------------------------------------------------------------------------
function getRaidHipsTemplate(spec) {
  return getMeshTemplate(`raid_t_hips:${spec.bodyType}`, () => {
    const parts = [];
    const buckets = getRaidHipsBuckets(spec);
    if (buckets.main) parts.push({ geo: buckets.main, slot: 'hipsMain' });
    if (buckets.belt) parts.push({ geo: buckets.belt, slot: 'belt' });
    const beltY = spec.hipH * 0.56;
    parts.push({
      geo: unitBox(), slot: 'buckle',
      pos: [0, beltY, spec.hipD * 1.04],
      scale: [0.13, 0.09, 0.04],
    });
    return parts;
  });
}

function getRaidTorsoTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_torso:${arch}`, () => {
    const { torsoH, chestW, torsoD, hunch } = spec;
    const parts = [];
    const box = unitBox();
    const cyl = unitCyl(1, 0.8, 8);
    const buckets = getRaidTorsoBuckets(spec);
    if (buckets.shirt) parts.push({ geo: buckets.shirt, slot: 'shirt' });
    if (buckets.accent) parts.push({ geo: buckets.accent, slot: 'shirtAccent' });
    if (buckets.collar) parts.push({ geo: buckets.collar, slot: 'collar' });
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });

    if (arch === 'tank') {
      // Heavy chest armor plate & 3 chunky dorsal carapace ridges along back
      parts.push({
        geo: box, slot: 'shirtAccent',
        pos: [0, torsoH * 0.62, torsoD * 0.86 + hunch * 0.55],
        rot: [-0.08, 0, 0],
        scale: [chestW * 1.15, torsoH * 0.44, 0.14],
      });
      for (let i = 0; i < 3; i++) {
        const yFrac = 0.28 + i * 0.26;
        parts.push({
          geo: box, slot: 'fin',
          pos: [0, torsoH * yFrac, -torsoD * (0.94 - i * 0.06) + hunch * yFrac * yFrac],
          rot: [-0.32, 0, 0],
          scale: [0.18 - i * 0.02, 0.22, 0.22],
        });
      }
      // Heavy armored gorget collar
      parts.push({
        geo: unitTorus(1, 0.28, 5, 10), slot: 'shirtAccent',
        pos: [0, torsoH * 0.94, hunch * 0.85],
        rot: [Math.PI / 2 + 0.15, 0, 0],
        scale: [chestW * 0.62, torsoD * 0.72, 0.22],
      });
    } else if (arch === 'flanker') {
      // Twin swept-back stabilizer fins on upper back
      const fin = flankerScytheDorsalGeo();
      for (const s of [-1, 1]) {
        parts.push({
          geo: fin, slot: 'fin',
          pos: [s * chestW * 0.44, torsoH * 0.74, -torsoD * 0.72 + hunch * 0.6],
          rot: [-0.45, s * 0.28, s * 0.25],
          scale: 0.34,
        });
      }
    } else if (arch === 'elite') {
      // Twin flowing mantle-cape fins flaring wide behind shoulders + raised royal gorget
      const cape = eliteCapeFinGeo();
      for (const s of [-1, 1]) {
        parts.push({
          geo: cape, slot: 'fin',
          pos: [s * chestW * 0.78, torsoH * 0.88, -torsoD * 0.34],
          rot: [0.16, s * 0.72, -s * 0.46],
          scale: 0.94,
        });
      }
      parts.push({
        geo: cyl, slot: 'shirtAccent',
        pos: [0, torsoH * 0.90, -0.02],
        rot: [0.18, 0, 0],
        scale: [chestW * 0.64, 0.18, torsoD * 0.80],
      });
    }
    return parts;
  });
}

function getRaidTorsoGlowTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_torso_glow:${arch}`, () => {
    const { torsoH, chestW, torsoD, hunch } = spec;
    const box = unitBox();
    const sph = unitSphere(6, 4);
    const parts = [];
    if (arch === 'tank') {
      // High-contrast amber chest reactor bar + back spine hazard strip
      parts.push({
        geo: box, slot: 'glow',
        pos: [0, torsoH * 0.64, torsoD * 0.94 + hunch * 0.58],
        scale: [chestW * 0.68, 0.085, 0.04],
      });
      parts.push({
        geo: box, slot: 'glow',
        pos: [0, torsoH * 0.56, -torsoD * 1.02 + hunch * 0.30],
        scale: [0.12, torsoH * 0.48, 0.05],
      });
    } else if (arch === 'flanker') {
      // Glowing cyan spine nodes & chest chevron
      for (let i = 0; i < 3; i++) {
        parts.push({
          geo: sph, slot: 'glow',
          pos: [0, torsoH * (0.34 + i * 0.22), -torsoD * 0.95 + hunch * 0.45],
          scale: [0.048, 0.065, 0.048],
        });
      }
      parts.push({
        geo: box, slot: 'glow',
        pos: [0, torsoH * 0.62, torsoD * 0.96 + hunch * 0.45],
        rot: [0, 0, Math.PI / 4],
        scale: [0.10, 0.10, 0.03],
      });
    } else if (arch === 'elite') {
      // Glowing magenta chest reactor diamond + shoulder trim pips
      parts.push({
        geo: sph, slot: 'glow',
        pos: [0, torsoH * 0.64, torsoD * 0.98],
        scale: [0.12, 0.16, 0.05],
      });
      parts.push({
        geo: box, slot: 'glowHot',
        pos: [0, torsoH * 0.64, torsoD * 1.02],
        rot: [0, 0, Math.PI / 4],
        scale: [0.09, 0.09, 0.03],
      });
      for (const s of [-1, 1]) {
        parts.push({
          geo: box, slot: 'glow',
          pos: [s * chestW * 0.92, torsoH * 0.84, -torsoD * 0.44],
          rot: [0.16, s * 0.72, -s * 0.46],
          scale: [0.055, 0.68, 0.045],
        });
      }
    }
    return parts;
  });
}

function getRaidHeadTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_head:${arch}`, () => {
    const { headH, headR, headD, dorsalStyle, dorsalSize } = spec;
    const parts = [];
    const box = unitBox();
    const cyl = unitCyl(0.1, 1, 6);
    const buckets = getRaidHeadBuckets(spec);
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });

    const ckGeo = cheekFinGeo();
    for (const s of [-1, 1]) {
      parts.push({
        geo: ckGeo, slot: 'fin',
        pos: [s * headR * 0.92, headH * 0.38, -headD * 0.04],
        rot: [0.06, s * (arch === 'flanker' ? 0.25 : 0.48), -s * 0.22],
        scale: headR * (arch === 'flanker' ? 0.58 : 0.42),
      });
    }

    if (arch === 'tank') {
      // Armored juggernaut helmet dome + wide brow ridge + jaw guard
      parts.push({
        geo: box, slot: 'shirtAccent',
        pos: [0, headH * 0.78, headD * 0.14],
        scale: [headR * 2.15, headH * 0.34, headD * 1.85],
      });
      parts.push({
        geo: box, slot: 'shirt',
        pos: [0, headH * 0.18, headD * 0.72],
        scale: [headR * 1.55, headH * 0.26, headD * 0.78],
      });
      parts.push({
        geo: dorsalFinGeo('shark'), slot: 'fin',
        pos: [0, headH * 0.95, -headD * 0.12],
        rot: [-0.25, 0, 0],
        scale: dorsalSize * 0.9,
      });
    } else if (arch === 'flanker') {
      // Swept-back scythe dorsal blade
      parts.push({
        geo: flankerScytheDorsalGeo(), slot: 'fin',
        pos: [0, headH * 0.88, -headD * 0.10],
        rot: [-0.18, 0, 0],
        scale: dorsalSize * 1.15,
      });
    } else if (arch === 'elite') {
      // Towering 3-pronged abyssal crown crest
      const prong = eliteCrownProngGeo();
      parts.push({
        geo: prong, slot: 'shirtAccent',
        pos: [0, headH * 0.92, 0.04],
        rot: [-0.08, 0, 0],
        scale: 0.56,
      });
      for (const s of [-1, 1]) {
        parts.push({
          geo: cyl, slot: 'shirtAccent',
          pos: [s * headR * 0.62, headH * 1.05, 0.02],
          rot: [-0.14, 0, -s * 0.34],
          scale: [0.065, 0.48, 0.065],
        });
      }
      parts.push({
        geo: dorsalFinGeo(dorsalStyle), slot: 'fin',
        pos: [0, headH * 0.66, -headD * 0.72],
        rot: [-0.72, 0, 0],
        scale: dorsalSize * 0.9,
      });
    }
    return parts;
  });
}

function getRaidHeadGlowTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_head_glow:${arch}`, () => {
    const { headH, headR, headD, snoutPush } = spec;
    const box = unitBox();
    const parts = [];
    if (arch === 'tank') {
      // Glowing amber T-visor across armored brow
      parts.push({
        geo: box, slot: 'glow',
        pos: [0, headH * 0.62, headD * 0.96 + snoutPush * 0.50],
        scale: [headR * 1.62, 0.085, 0.08],
      });
      parts.push({
        geo: box, slot: 'glowHot',
        pos: [0, headH * 0.54, headD * 0.99 + snoutPush * 0.52],
        scale: [0.09, 0.18, 0.06],
      });
    } else if (arch === 'flanker') {
      // Angular electric-cyan V-visor + glowing dorsal blade tip
      for (const s of [-1, 1]) {
        parts.push({
          geo: box, slot: 'glow',
          pos: [s * headR * 0.38, headH * 0.62, headD * 0.92 + snoutPush * 0.45],
          rot: [0, s * -0.28, s * 0.24],
          scale: [headR * 0.85, 0.068, 0.06],
        });
      }
      parts.push({
        geo: box, slot: 'glowHot',
        pos: [0, headH * 1.58, -headD * 0.62],
        rot: [-0.72, 0, 0],
        scale: [0.032, 0.36, 0.05],
      });
    } else if (arch === 'elite') {
      // Glowing crown tips + fierce twin magenta visor slits
      parts.push({
        geo: box, slot: 'glowHot',
        pos: [0, headH * 1.78, -0.10],
        rot: [-0.32, 0, 0],
        scale: [0.052, 0.24, 0.075],
      });
      for (const s of [-1, 1]) {
        parts.push({
          geo: box, slot: 'glow',
          pos: [s * headR * 0.86, headH * 1.38, -0.02],
          rot: [-0.14, 0, -s * 0.34],
          scale: [0.048, 0.14, 0.048],
        });
        parts.push({
          geo: box, slot: 'glow',
          pos: [s * spec.eyeSep, headH * 0.64, headD * 0.95 + snoutPush * 0.35],
          rot: [0, s * -0.18, s * 0.24],
          scale: [spec.eyeR * 1.85, spec.eyeR * 0.55, 0.06],
        });
      }
    }
    return parts;
  });
}

function getRaidArmTemplate(spec, arch, side) {
  return getMeshTemplate(`raid_t_arm:${arch}:${side}`, () => {
    const { armLen, armRTop, armRBot, handSize, armFlare } = spec;
    const parts = [];
    const box = unitBox();
    const sph = unitSphere(7, 5);
    const cyl = unitCyl(0.15, 1, 6);
    const rMid = arch === 'tank' ? armRTop * 1.05 : (armRTop + armRBot) * 0.52;
    const buckets = taperedLimbBuckets(
      `raid_a_${arch}`, armRTop, rMid, armRBot, armLen, 10, 0.03, true,
      (v) => (v >= 0.45 ? 'sleeve' : 'skin')
    );
    const armRot = [0, 0, side * armFlare];
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'body', rot: armRot });
    if (buckets.sleeve) parts.push({ geo: buckets.sleeve, slot: 'shirt', rot: armRot });

    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.015;

    if (arch === 'tank') {
      // Huge armored pauldron + shoulder spike + battering knuckle-gauntlet
      parts.push({
        geo: sph, slot: 'shirtAccent',
        pos: [side * 0.05, 0.05, 0],
        scale: [armRTop * 1.85, armRTop * 1.35, armRTop * 1.65],
      });
      parts.push({
        geo: cyl, slot: 'fin',
        pos: [side * armRTop * 1.3, 0.22, 0],
        rot: [0, 0, -side * 0.48],
        scale: [0.08, 0.24, 0.08],
      });
      parts.push({
        geo: box, slot: 'shirtAccent',
        pos: [wristX, wristY - 0.04, 0.03],
        rot: [0, 0, side * armFlare],
        scale: [handSize * 1.35, handSize * 1.25, handSize * 1.45],
      });
    } else if (arch === 'flanker') {
      // Sleek forearm crescent fin-blades flared slightly outward so silhouette reads from front & side
      parts.push({
        geo: flankerArmBladeGeo(), slot: 'fin',
        pos: [wristX * 0.62 + side * 0.11, wristY * 0.62, 0.02],
        rot: [0.15, side * 0.42, side * (armFlare + 0.14)],
        scale: 0.52,
      });
      parts.push({
        geo: finHandGeo(), slot: 'body',
        pos: [wristX, wristY, 0.012],
        rot: [0.06, side * -0.18, side * (armFlare + 0.05)],
        scale: handSize,
      });
    } else if (arch === 'elite') {
      // Ornate shoulder winglet + forearm bracer; right arm (side === -1) wields Trident-Glaive!
      parts.push({
        geo: box, slot: 'shirtAccent',
        pos: [side * 0.04, 0.06, 0],
        rot: [0, 0, -side * 0.22],
        scale: [armRTop * 1.5, 0.11, armRTop * 1.4],
      });
      parts.push({
        geo: finHandGeo(), slot: 'body',
        pos: [wristX, wristY, 0.012],
        rot: [0.06, side * -0.18, side * (armFlare + 0.05)],
        scale: handSize,
      });
      if (side === -1) {
        // Long sleek glaive shaft extending forward & back along forearm/hand
        parts.push({
          geo: unitCyl(0.032, 0.032, 8), slot: 'shirtAccent',
          pos: [wristX - 0.04, wristY - 0.04, 0.22],
          rot: [Math.PI / 2 - 0.15, 0, 0],
          scale: [1, 1.35, 1],
        });
      }
    }
    return parts;
  });
}

function getRaidArmGlowTemplate(spec, arch, side) {
  return getMeshTemplate(`raid_t_arm_glow:${arch}:${side}`, () => {
    const { armLen, armRTop, handSize, armFlare } = spec;
    const box = unitBox();
    const parts = [];
    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.015;

    if (arch === 'tank') {
      // Glowing amber hazard bar on pauldron + gauntlet impact plate
      parts.push({
        geo: box, slot: 'glow',
        pos: [side * 0.08, 0.19, 0.02],
        rot: [0, 0, -side * 0.35],
        scale: [armRTop * 1.35, 0.055, armRTop * 0.9],
      });
      parts.push({
        geo: box, slot: 'glowHot',
        pos: [wristX, wristY - 0.05, 0.04 + handSize * 0.70],
        rot: [0, 0, side * armFlare],
        scale: [handSize * 0.85, handSize * 0.72, 0.04],
      });
    } else if (arch === 'flanker') {
      // Glowing cyan blade edge along flared forearm scythe
      parts.push({
        geo: box, slot: 'glow',
        pos: [wristX * 0.62 + side * 0.14, wristY * 0.62 - 0.06, -0.26],
        rot: [0.32, side * 0.42, side * (armFlare + 0.14)],
        scale: [0.038, 0.072, 0.60],
      });
    } else if (arch === 'elite') {
      if (side === -1) {
        // Glowing 3-prong energy trident blade tip on right arm
        parts.push({
          geo: box, slot: 'glow',
          pos: [wristX - 0.04, wristY + 0.07, 0.92],
          rot: [-0.15, 0, 0],
          scale: [0.045, 0.11, 0.44],
        });
        for (const t of [-1, 1]) {
          parts.push({
            geo: box, slot: 'glowHot',
            pos: [wristX - 0.04 + t * 0.11, wristY + 0.05, 0.82],
            rot: [-0.15, t * 0.25, 0],
            scale: [0.032, 0.07, 0.26],
          });
        }
      } else {
        parts.push({
          geo: box, slot: 'glow',
          pos: [wristX + 0.03, wristY + 0.12, 0.04],
          scale: [0.04, 0.22, 0.08],
        });
      }
    }
    return parts;
  });
}

function getRaidLegTemplate(spec, arch, side) {
  return getMeshTemplate(`raid_t_leg:${arch}:${side}`, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH } = spec;
    const parts = [];
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.72);
    const buckets = taperedLimbBuckets(
      `raid_l_${arch}`, legR * 1.08, legR * 0.96, legR * 0.88, shaftLen, 8, 0.015, false,
      (v) => (v < 0.25 ? 'sock' : 'pants')
    );
    if (buckets.pants) parts.push({ geo: buckets.pants, slot: 'pants' });
    if (buckets.sock) parts.push({ geo: buckets.sock, slot: 'sock' });

    const shoeB = cartoonShoeBuckets();
    const shoeSc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'shoe', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: shoeSc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'sole', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: shoeSc });
    return parts;
  });
}

function getRaidTailTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_tail:${arch}`, () => [
    {
      geo: unitCyl(spec.hipD * 0.16, spec.hipD * 0.30, 8), slot: 'body',
      pos: [0, 0, -spec.tailLen * 0.45],
      rot: [-Math.PI / 2, 0, 0],
      scale: [0.85, spec.tailLen * 1.15, 1.0],
    },
    {
      geo: arch === 'flanker' ? flankerTailCrescentGeo() : caudalFinGeo(spec.tailStyle), slot: 'fin',
      pos: [0, 0, -spec.tailLen + 0.02],
      scale: spec.tailSize,
    },
  ]);
}

function getRaidTailGlowTemplate(spec, arch) {
  return getMeshTemplate(`raid_t_tail_glow:${arch}`, () => {
    const box = unitBox();
    return [
      {
        geo: box, slot: 'glow',
        pos: [0, spec.tailSize * 0.56, -spec.tailLen - spec.tailSize * 0.45],
        rot: [0.4, 0, 0],
        scale: [0.04, 0.06, spec.tailSize * 0.42],
      },
      {
        geo: box, slot: 'glow',
        pos: [0, -spec.tailSize * 0.56, -spec.tailLen - spec.tailSize * 0.45],
        rot: [-0.4, 0, 0],
        scale: [0.04, 0.06, spec.tailSize * 0.42],
      },
    ];
  });
}

function getRaidFaceTemplate(spec, headSpec, expr) {
  return getMeshTemplate(`raid_t_face:${spec.bodyType}:${expr}`, () => buildFaceSlotParts(headSpec, expr));
}

function makeOutlinedFromTemplate(tpl, colors, scale, mat, outlineWidth, outlineColor, ownedGeos, name) {
  const geo = instantiateTemplate(tpl, colors, scale);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  if (name) mesh.name = name;
  if (outlineWidth > 0) addOutline(mesh, outlineWidth, outlineColor);
  return mesh;
}

function makeGlowFromTemplate(tpl, colors, scale, glowMat, ownedGeos) {
  const geo = instantiateTemplate(tpl, colors, scale);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, glowMat);
  mesh.name = 'glow';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Public Factory: createRaidFish({ seed, archetype })
// ---------------------------------------------------------------------------
export function createRaidFish({ seed = 1, archetype = 'tank' } = {}) {
  const arch = RAID_ARCHETYPES.includes(archetype) ? archetype : 'tank';
  const seedInt = Number.isFinite(seed) ? Math.floor(seed) : 1;
  const rng = new RNG((seedInt * 2654435761) ^ (arch === 'tank' ? 4099 : arch === 'flanker' ? 8191 : 12289));
  const spec = RAID_SPECS[arch];
  const headSpec = makeHeadSpec(spec);
  const colors = { ...RAID_PALETTES[arch] };
  const uScale = spec.uScale * rng.float(0.97, 1.03);

  const mat = toonMat(0xffffff, { vertexColors: true, unique: true });
  const baseEmissive = new THREE.Color(colors.baseEmissive);
  mat.emissive.copy(baseEmissive);
  mat.emissiveIntensity = 1.0;

  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const ownedGeos = [];
  const outW = arch === 'tank' ? 0.032 : arch === 'elite' ? 0.026 : 0.022;
  const outLimbW = arch === 'tank' ? 0.026 : 0.020;

  const root = new THREE.Group();
  root.name = `raid_${arch}_${seedInt}`;

  const hipY = spec.legLen * uScale;
  const hips = new THREE.Object3D(); hips.name = 'hips'; hips.position.set(0, hipY, 0);
  root.add(hips);

  const torsoAttachY = spec.hipH * 0.72 * uScale;
  const torso = new THREE.Object3D(); torso.name = 'torso'; torso.position.set(0, torsoAttachY, 0);
  hips.add(torso);

  const headAttachY = (spec.torsoH - 0.02) * uScale;
  const headAttachZ = spec.hunch * uScale;
  const head = new THREE.Object3D(); head.name = 'head'; head.position.set(0, headAttachY, headAttachZ);
  torso.add(head);

  const shoulderX = (spec.chestW * spec.shoulderIn + spec.armRTop * 0.42) * uScale;
  const shoulderY = spec.torsoH * 0.78 * uScale;
  const shoulderZ = spec.hunch * 0.65 * uScale;
  const armL = new THREE.Object3D(); armL.name = 'armL'; armL.position.set(shoulderX, shoulderY, shoulderZ); torso.add(armL);
  const armR = new THREE.Object3D(); armR.name = 'armR'; armR.position.set(-shoulderX, shoulderY, shoulderZ); torso.add(armR);

  const legL = new THREE.Object3D(); legL.name = 'legL'; legL.position.set(spec.legSpacing * uScale, 0, 0); hips.add(legL);
  const legR = new THREE.Object3D(); legR.name = 'legR'; legR.position.set(-spec.legSpacing * uScale, 0, 0); hips.add(legR);

  const tail = new THREE.Object3D(); tail.name = 'tail'; tail.position.set(0, spec.hipH * 0.14 * uScale, -spec.hipD * 0.70 * uScale); hips.add(tail);

  // Solid outlined meshes
  hips.add(makeOutlinedFromTemplate(getRaidHipsTemplate(spec), colors, uScale, mat, outW, colors.outline, ownedGeos, 'hips'));
  torso.add(makeOutlinedFromTemplate(getRaidTorsoTemplate(spec, arch), colors, uScale, mat, outW, colors.outline, ownedGeos, 'torso'));
  head.add(makeOutlinedFromTemplate(getRaidHeadTemplate(spec, arch), colors, uScale, mat, outW, colors.outline, ownedGeos, 'head'));
  armL.add(makeOutlinedFromTemplate(getRaidArmTemplate(spec, arch, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armL'));
  armR.add(makeOutlinedFromTemplate(getRaidArmTemplate(spec, arch, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'armR'));
  legL.add(makeOutlinedFromTemplate(getRaidLegTemplate(spec, arch, 1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legL'));
  legR.add(makeOutlinedFromTemplate(getRaidLegTemplate(spec, arch, -1), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'legR'));
  tail.add(makeOutlinedFromTemplate(getRaidTailTemplate(spec, arch), colors, uScale, mat, outLimbW, colors.outline, ownedGeos, 'tail'));

  // Expressive face mesh
  const exprCache = new Map();
  function getFaceGeo(name) {
    let g = exprCache.get(name);
    if (!g) {
      g = instantiateTemplate(getRaidFaceTemplate(spec, headSpec, name), colors, uScale);
      exprCache.set(name, g);
      ownedGeos.push(g);
    }
    return g;
  }
  const faceMesh = new THREE.Mesh(getFaceGeo('angry'), mat);
  faceMesh.name = 'face';
  head.add(faceMesh);

  setShadows(root, true, true);

  // Unlit high-contrast night-glow meshes (added after setShadows so castShadow/receiveShadow stay false)
  torso.add(makeGlowFromTemplate(getRaidTorsoGlowTemplate(spec, arch), colors, uScale, glowMat, ownedGeos));
  head.add(makeGlowFromTemplate(getRaidHeadGlowTemplate(spec, arch), colors, uScale, glowMat, ownedGeos));
  armL.add(makeGlowFromTemplate(getRaidArmGlowTemplate(spec, arch, 1), colors, uScale, glowMat, ownedGeos));
  armR.add(makeGlowFromTemplate(getRaidArmGlowTemplate(spec, arch, -1), colors, uScale, glowMat, ownedGeos));
  tail.add(makeGlowFromTemplate(getRaidTailGlowTemplate(spec, arch), colors, uScale, glowMat, ownedGeos));

  const extraHeight = arch === 'elite' ? 0.56 : arch === 'flanker' ? 0.42 : 0.28;
  const height = hipY + torsoAttachY + headAttachY + (spec.headH + extraHeight) * uScale;
  const eyeHeight = hipY + torsoAttachY + headAttachY + headSpec.eyeY * uScale;
  const radius = spec.radius * uScale;

  let currentExpr = 'angry';
  let flashAmt = 0;
  let telegraphActive = false;
  let telegraphProgress = 0;
  const tailPhase = rng.float(0, Math.PI * 2);
  const tailSpeed = arch === 'flanker' ? 7.2 : arch === 'tank' ? 3.8 : 5.2;

  function setExpression(name) {
    const valid = (name === 'scared' || name === 'angry' || name === 'hurt' || name === 'dead') ? name : 'normal';
    if (valid === currentExpr) return;
    currentExpr = valid;
    faceMesh.geometry = getFaceGeo(valid);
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
      mat.emissive.setHex(colors.glow).multiplyScalar(0.38 * p).add(baseEmissive);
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

  function setTelegraph(active, progress = 0) {
    telegraphActive = !!active;
    telegraphProgress = Math.max(0, Math.min(1, progress));
    if (telegraphActive && telegraphProgress > 0.75) {
      glowMat.color.setHex(0xffffff);
    } else if (telegraphActive) {
      glowMat.color.setHex(0xffe9ff);
    } else {
      glowMat.color.setHex(0xffffff);
    }
    _syncEmissive();
  }

  function update(dt, t) {
    void dt;
    const time = Number.isFinite(t) ? t : 0;
    if (currentExpr !== 'dead') {
      const amp = telegraphActive ? 0.36 : 0.22;
      tail.rotation.y = Math.sin(time * tailSpeed + tailPhase) * amp;
    }
    if (telegraphActive) {
      const pulse = 0.85 + 0.35 * Math.abs(Math.sin(time * 22));
      glowMat.color.setScalar(pulse);
    }
  }

  function dispose() {
    mat.dispose();
    glowMat.dispose();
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
    update,
    palette: {
      body: colors.body,
      belly: colors.belly,
      shirt: colors.shirt,
      pants: colors.pants,
      glow: colors.glow,
    },
    archetype: arch,
    seed,
    dispose,
    ownedGeometries: () => ownedGeos,
  };
}

// ---------------------------------------------------------------------------
// Hard-Mode Police Night-Contrast Siren & Visor Gear (no FishModel.js edits)
// ---------------------------------------------------------------------------
function getPoliceHeadGearTpl() {
  return getMeshTemplate('raid_hard_police_head', () => {
    const box = unitBox();
    return [
      // Twin blue/red roof siren beacons flush on top of police cap
      { geo: box, fixedColor: 0x22d3ee, pos: [0.095, 0.615, 0.01], scale: [0.10, 0.068, 0.10] },
      { geo: box, fixedColor: 0xff3b5c, pos: [-0.095, 0.615, 0.01], scale: [0.10, 0.068, 0.10] },
      // High-contrast gold reflective visor trim along cap band
      { geo: box, fixedColor: 0xffd60a, pos: [0, 0.465, 0.232], scale: [0.32, 0.038, 0.05] },
    ];
  });
}

function getPoliceTorsoGearTpl() {
  return getMeshTemplate('raid_hard_police_torso', () => {
    const box = unitBox();
    return [
      // Bright shoulder strobe pips + glowing chest badge
      { geo: box, fixedColor: 0x38bdf8, pos: [0.22, 0.62, 0.04], scale: [0.09, 0.04, 0.09] },
      { geo: box, fixedColor: 0xff3b5c, pos: [-0.22, 0.62, 0.04], scale: [0.09, 0.04, 0.09] },
      { geo: box, fixedColor: 0xffd60a, pos: [0.15, 0.49, 0.25], rot: [0, 0.25, Math.PI / 4], scale: [0.075, 0.075, 0.03] },
    ];
  });
}

/**
 * Attaches high-contrast night-visible siren beacons & reflective trim to an existing police rig.
 * Safely extends `rig.ownedGeometries` and `rig.dispose` so zero GPU geometries leak.
 */
export function attachHardPoliceGear(rig) {
  if (!rig || rig._hardPoliceGear) return rig?._hardPoliceGear || null;
  const head = rig.pivots?.head;
  const torso = rig.pivots?.torso;
  if (!head || !torso) return null;

  const gearMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const gearGeos = [];
  const headGeo = instantiateTemplate(getPoliceHeadGearTpl(), {}, 1);
  const torsoGeo = instantiateTemplate(getPoliceTorsoGearTpl(), {}, 1);
  gearGeos.push(headGeo, torsoGeo);

  const headMesh = new THREE.Mesh(headGeo, gearMat);
  headMesh.name = 'glow';
  headMesh.castShadow = false;
  headMesh.receiveShadow = false;
  head.add(headMesh);

  const torsoMesh = new THREE.Mesh(torsoGeo, gearMat);
  torsoMesh.name = 'glow';
  torsoMesh.castShadow = false;
  torsoMesh.receiveShadow = false;
  torso.add(torsoMesh);

  const origOwned = rig.ownedGeometries;
  rig.ownedGeometries = () => [...(origOwned ? origOwned() : []), ...gearGeos];

  let disposed = false;
  const origDispose = rig.dispose;
  function disposeGear() {
    if (disposed) return;
    disposed = true;
    headMesh.parent?.remove(headMesh);
    torsoMesh.parent?.remove(torsoMesh);
    gearMat.dispose();
    for (let i = 0; i < gearGeos.length; i++) gearGeos[i].dispose();
    gearGeos.length = 0;
  }
  rig.dispose = () => {
    disposeGear();
    origDispose?.();
  };

  const api = {
    setSiren(active, t = 0) {
      if (disposed) return;
      if (active) {
        const pulse = 0.8 + 0.45 * Math.abs(Math.sin(t * 16));
        gearMat.color.setScalar(pulse);
      } else {
        gearMat.color.setScalar(1);
      }
    },
    dispose: disposeGear,
    ownedGeometries: () => gearGeos,
  };
  rig._hardPoliceGear = api;
  return api;
}
