// Procedural cartoon fish-citizen NPC models ("Devil Patrick").
// Original generic anthropomorphic underwater-town fish people.
import * as THREE from 'three';
import { toonMat, addOutline, setShadows } from '../render/toon.js';
import { RNG } from '../core/rng.js';
import {
  unitSphere, unitCyl, unitBox,
  smoothProfile, sculptedLatheBuckets, taperedLimbBuckets,
  dorsalFinGeo, caudalFinGeo, cheekFinGeo, finHandGeo,
  cartoonShoeBuckets, buildHeadAccessorySlotParts, buildFaceSlotParts,
  getMeshTemplate, instantiateTemplate,
} from './fishParts.js';

// ---------------------------------------------------------------------------
// Curated tropical cartoon palettes (saturated skins + lighter bellies)
// ---------------------------------------------------------------------------
const CITIZEN_SKINS = [
  { body: 0x42cfa8, belly: 0xc2fae8, fin: 0x1a8770, lips: 0x22997e, lid: 0x35b894 }, // mint-teal
  { body: 0xff8a3b, belly: 0xffe2be, fin: 0xcf4a19, lips: 0xde5c26, lid: 0xed7728 }, // coral-orange
  { body: 0x4cc2f7, belly: 0xc8f0ff, fin: 0x1a78bd, lips: 0x2690d4, lid: 0x38aee8 }, // sky-blue
  { body: 0xff6da8, belly: 0xffd1e5, fin: 0xc72b6f, lips: 0xd9387d, lid: 0xed5896 }, // hot-pink
  { body: 0xa780f5, belly: 0xe3d6ff, fin: 0x673ec2, lips: 0x7b52d4, lid: 0x916be6 }, // lavender
  { body: 0xf5d038, belly: 0xfff5b8, fin: 0xc98510, lips: 0xd9991c, lid: 0xe3bc24 }, // sunny-yellow
  { body: 0x8bc43d, belly: 0xdff5ad, fin: 0x4b851b, lips: 0x5c9926, lid: 0x76b02c }, // olive-lime
  { body: 0x6b92f0, belly: 0xcfdeff, fin: 0x3557b8, lips: 0x476bcc, lid: 0x567de0 }, // periwinkle
  { body: 0xff9473, belly: 0xffe1d6, fin: 0xcf4d36, lips: 0xde5f47, lid: 0xeb7f5e }, // salmon-peach
  { body: 0x2bc7c9, belly: 0xbaf7f7, fin: 0x117780, lips: 0x198e96, lid: 0x1fb0b5 }, // turquoise
];

const TOUGH_SKINS = [
  { body: 0x276e78, belly: 0x71b3b8, fin: 0x133e47, lips: 0x1b4e57, lid: 0x1f5963 }, // deep ocean teal
  { body: 0x5e3d7d, belly: 0xa98cc4, fin: 0x341c4d, lips: 0x442763, lid: 0x4c2f69 }, // bruised plum
  { body: 0x3f5b78, belly: 0x8ea8c2, fin: 0x20344a, lips: 0x2d455e, lid: 0x324b66 }, // shark slate
  { body: 0x4c7034, belly: 0x98ba7d, fin: 0x284218, lips: 0x365423, lid: 0x3d5c28 }, // dark forest olive
  { body: 0x8c3544, belly: 0xd48794, fin: 0x521621, lips: 0x6b202e, lid: 0x752836 }, // crimson maroon
];

const POLICE_SKINS = [
  { body: 0x7cc242, belly: 0xd8f2a5, fin: 0x42821c, lips: 0x529426, lid: 0x68ab32 }, // olive-green
  { body: 0xf2b544, belly: 0xffe9b5, fin: 0xc27a17, lips: 0xd18a24, lid: 0xdea133 }, // warm gold
  { body: 0xff8959, belly: 0xffdec9, fin: 0xc94a22, lips: 0xd95a30, lid: 0xeb7546 }, // coral
  { body: 0x9e7ee8, belly: 0xe0d4ff, fin: 0x6040b5, lips: 0x7252c7, lid: 0x8869d6 }, // lavender
  { body: 0x43c4a6, belly: 0xc2f7e8, fin: 0x1a826c, lips: 0x24967d, lid: 0x34b093 }, // teal
];

const SHIRT_COLORS = [
  0xff5c5c, 0xffb833, 0x38b6ff, 0x4dd47e, 0xff70c8,
  0x9a6bff, 0xfaf7eb, 0xff8247, 0x2ec7b8, 0xf7e14d,
];
const PANTS_COLORS = [
  0x325699, 0x7a4f30, 0x2d6e5e, 0x593a78, 0x465266,
  0xa84438, 0x3b7844, 0x8c6d3e, 0x2a3b59,
];
const TIE_COLORS = [0xe83845, 0xffc229, 0x2e86de, 0x9b59b6, 0x20bf6b, 0xff6b81];
const SHOE_COLORS = [0x332724, 0x7a4224, 0x293b5c, 0xc93b4b, 0x2a7a5c, 0xd48e24];
const HAIR_COLORS = [0x4f3222, 0xe8b848, 0xc9482e, 0xd8dce6, 0x3b2847, 0x784426];
const HAT_COLORS = [
  [0xe84343, 0xfff5d6], [0x2e86de, 0xffd33d], [0x26b57c, 0xffffff],
  [0xff6ea8, 0xffe46b], [0x8b5cf6, 0xffd166], [0xff922b, 0x2b3a55],
];

const CITIZEN_BODIES = ['classic', 'tall_slim', 'round_puffer', 'pear_chubby', 'kid', 'elderly'];

function colorDistSq(a, b) {
  const dr = ((a >> 16) & 255) - ((b >> 16) & 255);
  const dg = ((a >> 8) & 255) - ((b >> 8) & 255);
  const db = (a & 255) - (b & 255);
  return dr * dr + dg * dg + db * db;
}

function pickContrasting(rng, list, avoidHex, minDist = 110) {
  const minSq = minDist * minDist;
  for (let i = 0; i < 8; i++) {
    const c = rng.pick(list);
    if (colorDistSq(c, avoidHex) >= minSq) return c;
  }
  return rng.pick(list);
}

// ---------------------------------------------------------------------------
// Canonical Archetype Specs (cached once at scale=1; uniform scale applied per fish)
// ---------------------------------------------------------------------------
const BASE_SPECS = {
  tall_slim: {
    bodyType: 'tall_slim',
    legLen: 0.65, legSpacing: 0.135, legR: 0.066,
    shoeLen: 0.28, shoeW: 0.13, shoeH: 0.11,
    hipW: 0.23, hipD: 0.20, hipH: 0.24,
    torsoH: 0.76, waistW: 0.21, chestW: 0.24, torsoD: 0.20, bellyBulge: 0.02, hunch: 0.0,
    headH: 0.62, headR: 0.23, headD: 0.27, snoutPush: 0.085,
    eyeR: 0.088, eyeHScale: 1.24, eyeSep: 0.082, eyeYFrac: 0.64,
    mouthYFrac: 0.29, mouthW: 0.135, lipThick: 0.029,
    armLen: 0.58, armRTop: 0.060, armRBot: 0.046, handSize: 0.145, armFlare: 0.10,
    shoulderIn: 0.90,
    dorsalStyle: 'tall', dorsalSize: 0.28,
    tailStyle: 'fork', tailLen: 0.20, tailSize: 0.35,
    radius: 0.43, toughBrow: false, elderlyLids: false,
  },
  round_puffer: {
    bodyType: 'round_puffer',
    legLen: 0.42, legSpacing: 0.175, legR: 0.080,
    shoeLen: 0.27, shoeW: 0.145, shoeH: 0.11,
    hipW: 0.41, hipD: 0.37, hipH: 0.22,
    torsoH: 0.61, waistW: 0.43, chestW: 0.40, torsoD: 0.39, bellyBulge: 0.09, hunch: 0.0,
    headH: 0.56, headR: 0.34, headD: 0.35, snoutPush: 0.095,
    eyeR: 0.096, eyeHScale: 1.14, eyeSep: 0.106, eyeYFrac: 0.63,
    mouthYFrac: 0.27, mouthW: 0.18, lipThick: 0.036,
    armLen: 0.43, armRTop: 0.074, armRBot: 0.054, handSize: 0.145, armFlare: 0.22,
    shoulderIn: 0.80,
    dorsalStyle: 'scallop', dorsalSize: 0.24,
    tailStyle: 'fan', tailLen: 0.16, tailSize: 0.35,
    radius: 0.60, toughBrow: false, elderlyLids: false,
  },
  pear_chubby: {
    bodyType: 'pear_chubby',
    legLen: 0.46, legSpacing: 0.185, legR: 0.082,
    shoeLen: 0.28, shoeW: 0.15, shoeH: 0.11,
    hipW: 0.42, hipD: 0.37, hipH: 0.28,
    torsoH: 0.65, waistW: 0.41, chestW: 0.28, torsoD: 0.34, bellyBulge: 0.085, hunch: 0.0,
    headH: 0.55, headR: 0.26, headD: 0.29, snoutPush: 0.085,
    eyeR: 0.088, eyeHScale: 1.18, eyeSep: 0.090, eyeYFrac: 0.63,
    mouthYFrac: 0.28, mouthW: 0.155, lipThick: 0.032,
    armLen: 0.48, armRTop: 0.070, armRBot: 0.052, handSize: 0.145, armFlare: 0.24,
    shoulderIn: 0.86,
    dorsalStyle: 'swept', dorsalSize: 0.24,
    tailStyle: 'fan', tailLen: 0.18, tailSize: 0.36,
    radius: 0.57, toughBrow: false, elderlyLids: false,
  },
  kid: {
    bodyType: 'kid',
    legLen: 0.32, legSpacing: 0.115, legR: 0.056,
    shoeLen: 0.22, shoeW: 0.12, shoeH: 0.095,
    hipW: 0.20, hipD: 0.18, hipH: 0.16,
    torsoH: 0.39, waistW: 0.20, chestW: 0.20, torsoD: 0.18, bellyBulge: 0.03, hunch: 0.0,
    headH: 0.47, headR: 0.24, headD: 0.25, snoutPush: 0.068,
    eyeR: 0.090, eyeHScale: 1.16, eyeSep: 0.084, eyeYFrac: 0.59,
    mouthYFrac: 0.25, mouthW: 0.125, lipThick: 0.025,
    armLen: 0.33, armRTop: 0.052, armRBot: 0.042, handSize: 0.12, armFlare: 0.16,
    shoulderIn: 0.88,
    dorsalStyle: 'small', dorsalSize: 0.18,
    tailStyle: 'fork', tailLen: 0.14, tailSize: 0.25,
    radius: 0.40, toughBrow: false, elderlyLids: false,
  },
  elderly: {
    bodyType: 'elderly',
    legLen: 0.48, legSpacing: 0.14, legR: 0.065,
    shoeLen: 0.26, shoeW: 0.13, shoeH: 0.105,
    hipW: 0.27, hipD: 0.24, hipH: 0.22,
    torsoH: 0.56, waistW: 0.28, chestW: 0.25, torsoD: 0.24, bellyBulge: 0.05, hunch: 0.08,
    headH: 0.52, headR: 0.25, headD: 0.27, snoutPush: 0.082,
    eyeR: 0.086, eyeHScale: 1.15, eyeSep: 0.088, eyeYFrac: 0.63,
    mouthYFrac: 0.27, mouthW: 0.145, lipThick: 0.030,
    armLen: 0.46, armRTop: 0.058, armRBot: 0.046, handSize: 0.135, armFlare: 0.13,
    shoulderIn: 0.88,
    dorsalStyle: 'small', dorsalSize: 0.19,
    tailStyle: 'fan', tailLen: 0.16, tailSize: 0.29,
    radius: 0.46, toughBrow: false, elderlyLids: true,
  },
  tough: {
    bodyType: 'tough',
    legLen: 0.62, legSpacing: 0.20, legR: 0.102,
    shoeLen: 0.34, shoeW: 0.17, shoeH: 0.135,
    hipW: 0.34, hipD: 0.29, hipH: 0.26,
    torsoH: 0.86, waistW: 0.32, chestW: 0.50, torsoD: 0.35, bellyBulge: -0.02, hunch: 0.03,
    headH: 0.64, headR: 0.31, headD: 0.35, snoutPush: 0.11,
    eyeR: 0.090, eyeHScale: 1.08, eyeSep: 0.106, eyeYFrac: 0.63,
    mouthYFrac: 0.26, mouthW: 0.20, lipThick: 0.038,
    armLen: 0.68, armRTop: 0.120, armRBot: 0.088, handSize: 0.20, armFlare: 0.10,
    shoulderIn: 0.86,
    dorsalStyle: 'shark', dorsalSize: 0.34,
    tailStyle: 'fork', tailLen: 0.22, tailSize: 0.45,
    radius: 0.68, toughBrow: true, elderlyLids: false,
  },
  police: {
    bodyType: 'police',
    legLen: 0.58, legSpacing: 0.16, legR: 0.078,
    shoeLen: 0.30, shoeW: 0.145, shoeH: 0.12,
    hipW: 0.29, hipD: 0.25, hipH: 0.24,
    torsoH: 0.70, waistW: 0.28, chestW: 0.34, torsoD: 0.26, bellyBulge: 0.03, hunch: 0.0,
    headH: 0.57, headR: 0.27, headD: 0.30, snoutPush: 0.088,
    eyeR: 0.088, eyeHScale: 1.15, eyeSep: 0.092, eyeYFrac: 0.63,
    mouthYFrac: 0.27, mouthW: 0.155, lipThick: 0.031,
    armLen: 0.54, armRTop: 0.076, armRBot: 0.056, handSize: 0.155, armFlare: 0.11,
    shoulderIn: 0.88,
    dorsalStyle: 'swept', dorsalSize: 0.22,
    tailStyle: 'fork', tailLen: 0.18, tailSize: 0.35,
    radius: 0.52, toughBrow: true, elderlyLids: false,
  },
  classic: {
    bodyType: 'classic',
    legLen: 0.54, legSpacing: 0.15, legR: 0.072,
    shoeLen: 0.28, shoeW: 0.14, shoeH: 0.115,
    hipW: 0.29, hipD: 0.25, hipH: 0.24,
    torsoH: 0.66, waistW: 0.29, chestW: 0.29, torsoD: 0.25, bellyBulge: 0.04, hunch: 0.0,
    headH: 0.58, headR: 0.265, headD: 0.29, snoutPush: 0.088,
    eyeR: 0.090, eyeHScale: 1.18, eyeSep: 0.090, eyeYFrac: 0.64,
    mouthYFrac: 0.28, mouthW: 0.155, lipThick: 0.031,
    armLen: 0.52, armRTop: 0.068, armRBot: 0.052, handSize: 0.15, armFlare: 0.11,
    shoulderIn: 0.88,
    dorsalStyle: 'swept', dorsalSize: 0.26,
    tailStyle: 'fork', tailLen: 0.18, tailSize: 0.35,
    radius: 0.48, toughBrow: false, elderlyLids: false,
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
// Outfit & Accessory Selection (deterministic per seed + archetype)
// ---------------------------------------------------------------------------
function selectLook(seed, archetype, bodyType, rng) {
  let skin;
  if (archetype === 'tough') skin = rng.pick(TOUGH_SKINS);
  else if (archetype === 'police') skin = rng.pick(POLICE_SKINS);
  else skin = CITIZEN_SKINS[(((seed | 0) - 1) % CITIZEN_SKINS.length + CITIZEN_SKINS.length) % CITIZEN_SKINS.length];

  const [hatMain, hatTrim] = rng.pick(HAT_COLORS);
  const hair = bodyType === 'elderly' ? rng.pick([0xdce0eb, 0xe8e4f0, 0xc9d1e0]) : rng.pick(HAIR_COLORS);

  if (archetype === 'police') {
    return {
      outfit: 'police',
      pantsType: 'trousers',
      hasBelt: true,
      hasStripe: false,
      accessory: 'police_cap',
      colors: {
        ...skin,
        shirt: 0x2b71c7,
        shirtAccent: 0x1a3f7a,
        collar: 0x1a3f7a,
        lapel: 0x1a3f7a,
        tie: 0x16294d,
        pants: 0x1d3666,
        hipsMain: 0x1d3666,
        belt: 0x1c202b,
        buckle: 0xffd236,
        sock: 0x161a24,
        shoe: 0x1a1e29,
        sole: 0x0f121a,
        hatMain: 0x20478a,
        hatTrim: 0xffd236,
        hair,
        glassesFrame: 0x22202c,
      },
    };
  }

  if (archetype === 'tough') {
    const shirt = rng.pick([0x242836, 0x3b2c4a, 0x224a4a, 0x5c232d, 0x36422c, 0xd9d4c7]);
    const pants = rng.pick([0x1f2533, 0x2d2a38, 0x382c26, 0x22302a]);
    return {
      outfit: 'tank',
      pantsType: 'trousers',
      hasBelt: true,
      hasStripe: rng.chance(0.55),
      accessory: rng.chance(0.45) ? 'shades' : 'none',
      colors: {
        ...skin,
        shirt,
        shirtAccent: rng.pick([0xff5e42, 0xf2c94c, 0x4db8ff, 0x151821]),
        collar: shirt,
        lapel: 0xffffff,
        tie: 0x111111,
        pants,
        hipsMain: pants,
        belt: 0x1a181e,
        buckle: 0xd4d9e3,
        sock: 0xfafcff,
        shoe: 0x1b1a20,
        sole: 0x101014,
        hatMain, hatTrim, hair,
        glassesFrame: 0x161620,
      },
    };
  }

  const shirt = pickContrasting(rng, SHIRT_COLORS, skin.body, 115);
  const pants = pickContrasting(rng, PANTS_COLORS, shirt, 95);
  const shirtAccent = pickContrasting(rng, SHIRT_COLORS, shirt, 100);
  const tie = pickContrasting(rng, TIE_COLORS, shirt, 100);

  let outfit;
  if (bodyType === 'kid') outfit = rng.pick(['tshirt', 'tshirt', 'tank']);
  else if (bodyType === 'elderly') outfit = rng.pick(['shirt_tie', 'dress', 'tshirt']);
  else if (bodyType === 'pear_chubby') outfit = rng.pick(['dress', 'tshirt', 'shirt_tie']);
  else outfit = rng.pick(['tshirt', 'shirt_tie', 'dress', 'tank']);

  const pantsType = outfit === 'dress' ? 'dress'
    : (bodyType === 'kid' ? 'shorts' : rng.pick(['shorts', 'trousers']));
  const hasBelt = outfit !== 'dress' && (outfit === 'shirt_tie' || rng.chance(0.6));
  const hasStripe = (outfit === 'tshirt' || outfit === 'tank') && rng.chance(0.55);

  let accessory;
  if (bodyType === 'elderly') {
    accessory = rng.chance(0.82) ? 'glasses' : 'bun_bow';
  } else if (bodyType === 'kid') {
    accessory = rng.pick(['cap', 'cap', 'sailor', 'none']);
  } else if (outfit === 'dress') {
    accessory = rng.pick(['bun_bow', 'bun_bow', 'glasses', 'none']);
  } else {
    const accPool = ['none', 'cap', 'sailor', 'glasses', 'bun_bow'];
    accessory = accPool[(((seed | 0) * 3) % accPool.length + accPool.length) % accPool.length];
  }
  // Lead review (IP policy): never combine the puffer body with a sailor hat, which could read as a specific show character.
  if (bodyType === 'round_puffer' && accessory === 'sailor') accessory = 'cap';

  const lips = (outfit === 'dress' || accessory === 'bun_bow')
    ? rng.pick([0xe84878, 0xd93860, 0xf25c78, skin.lips])
    : skin.lips;

  return {
    outfit,
    pantsType,
    hasBelt,
    hasStripe,
    accessory,
    colors: {
      ...skin,
      lips,
      shirt,
      shirtAccent,
      collar: outfit === 'tshirt' ? shirtAccent : shirt,
      lapel: 0xffffff,
      tie,
      pants,
      hipsMain: pantsType === 'dress' ? shirt : pants,
      belt: rng.pick([0x2e211b, 0x1e222e, 0x5c3621]),
      buckle: rng.pick([0xffd33d, 0xdde3eb]),
      sock: 0xfafcff,
      shoe: rng.pick(SHOE_COLORS),
      sole: 0x262129,
      hatMain, hatTrim, hair,
      glassesFrame: rng.pick([0x231e2e, 0x8f3434, 0xc99c2e, 0x244c7a]),
    },
  };
}

// ---------------------------------------------------------------------------
// Sculpted Bucket Profiles (Canonical scale=1)
// ---------------------------------------------------------------------------
function getHipsBuckets(spec, pantsType, hasBelt) {
  const { bodyType, hipW, hipD, hipH, legLen } = spec;
  if (pantsType === 'dress') {
    const skirtDrop = Math.min(legLen * 0.58, 0.34);
    const prof = smoothProfile([
      [0.001, -skirtDrop + 0.01],
      [1.24, -skirtDrop],
      [1.14, -skirtDrop * 0.45],
      [1.00, 0.03],
      [0.92, hipH * 0.80],
      [0.001, hipH * 0.88],
    ], 5);
    return sculptedLatheBuckets(`skirt3:${bodyType}`, prof, 10, (p) => {
      p[0] *= hipW * 1.05;
      p[2] *= hipD * 1.04;
    }, (v) => (v > 0.62 && v < 0.84 ? 'trim' : 'main'));
  }

  const drop = Math.min(legLen * 0.30, 0.15);
  const prof = smoothProfile([
    [0.001, -drop - 0.01],
    [0.86, -drop],
    [1.02, -drop * 0.15],
    [1.00, hipH * 0.45],
    [0.97, hipH * 0.84],
    [0.001, hipH * 0.90],
  ], 5);
  return sculptedLatheBuckets(`hips3:${bodyType}:${hasBelt ? 1 : 0}`, prof, 10, (p) => {
    p[0] *= hipW * 1.02;
    p[2] *= hipD * 1.02;
  }, (v) => (hasBelt && v > 0.64 && v < 0.86 ? 'belt' : 'main'));
}

function getTorsoBuckets(spec, outfit, hasStripe) {
  const { bodyType, torsoH, waistW, chestW, torsoD, bellyBulge, hunch } = spec;
  const prof = smoothProfile([
    [0.001, -0.05],
    [0.86, -0.02],
    [1.02, torsoH * 0.16],
    [1.04, torsoH * 0.42],
    [0.98, torsoH * 0.68],
    [0.84, torsoH * 0.86],
    [0.54, torsoH * 0.98],
    [0.44, torsoH * 1.08],
    [0.001, torsoH * 1.10],
  ], 8);

  return sculptedLatheBuckets(`torso3:${bodyType}:${outfit}:${hasStripe ? 1 : 0}`, prof, 12, (p, v) => {
    const w = waistW + (chestW - waistW) * Math.pow(v, 0.78);
    const d = torsoD * (1.0 - 0.14 * v);
    p[0] *= w;
    p[2] *= d;
    if (p[2] > 0) {
      const belly = Math.sin(Math.min(1, v * 1.15) * Math.PI);
      p[2] += belly * bellyBulge;
      if (bodyType === 'tough' && v > 0.46 && v < 0.84) {
        p[2] += Math.sin(((v - 0.46) / 0.38) * Math.PI) * 0.095;
      }
    }
    p[2] += v * v * hunch;
  }, (v, theta) => {
    const cosT = Math.cos(theta);
    const sinAbs = Math.abs(Math.sin(theta));
    if (outfit === 'tank') {
      if (v >= 0.86) return cosT > 0.50 ? 'belly' : 'skin';
      if (v >= 0.66) {
        if (sinAbs > 0.28 && sinAbs < 0.84) return 'shirt';
        return cosT > 0.50 ? 'belly' : 'skin';
      }
      if (hasStripe && v >= 0.38 && v < 0.54) return 'accent';
      return 'shirt';
    }
    if (v >= 0.86) return cosT > 0.38 ? 'belly' : 'skin';
    if (v >= 0.76) return 'collar';
    if (hasStripe && v >= 0.38 && v < 0.56) return 'accent';
    return 'shirt';
  });
}

function getHeadBuckets(spec) {
  const { bodyType, headH, headR, headD, snoutPush } = spec;
  const prof = smoothProfile([
    [0.001, -0.04],
    [0.48, 0.0],
    [0.74, headH * 0.15],
    [1.00, headH * 0.36],
    [0.98, headH * 0.58],
    [0.86, headH * 0.79],
    [0.58, headH * 0.94],
    [0.001, headH * 1.01],
  ], 8);

  return sculptedLatheBuckets(`head3:${bodyType}`, prof, 14, (p, v) => {
    p[0] *= headR;
    p[2] *= headD;
    if (p[2] > 0) {
      const snoutEnv = Math.exp(-Math.pow((v - 0.32) / 0.28, 2));
      p[2] += snoutEnv * snoutPush;
      p[0] *= 1 + snoutEnv * 0.07;
    }
    if (p[2] < 0 && v > 0.45) {
      p[2] *= 0.93;
    }
  }, (v, theta) => (v < 0.26 && Math.cos(theta) > 0.42 ? 'belly' : 'body'));
}

// ---------------------------------------------------------------------------
// Cached Slot-Tagged Mesh Templates (mergeColored runs once per template!)
// ---------------------------------------------------------------------------
function getHipsTemplate(spec, pantsType, hasBelt) {
  const key = `t_hips:${spec.bodyType}:${pantsType}:${hasBelt ? 1 : 0}`;
  return getMeshTemplate(key, () => {
    const parts = [];
    const buckets = getHipsBuckets(spec, pantsType, hasBelt);
    if (buckets.main) parts.push({ geo: buckets.main, slot: 'hipsMain' });
    if (buckets.trim) parts.push({ geo: buckets.trim, slot: 'shirtAccent' });
    if (buckets.belt) parts.push({ geo: buckets.belt, slot: 'belt' });

    if (hasBelt && pantsType !== 'dress') {
      const beltY = spec.hipH * 0.56;
      parts.push({
        geo: unitBox(), slot: 'buckle',
        pos: [0, beltY, spec.hipD * 1.03],
        scale: [0.095, 0.072, 0.032],
      });
      parts.push({
        geo: unitBox(), slot: 'belt',
        pos: [0, beltY, spec.hipD * 1.05],
        scale: [0.044, 0.036, 0.014],
      });
    }
    return parts;
  });
}

function getTorsoTemplate(spec, outfit, hasStripe) {
  const key = `t_torso:${spec.bodyType}:${outfit}:${hasStripe ? 1 : 0}`;
  return getMeshTemplate(key, () => {
    const { torsoH, chestW, torsoD, bellyBulge, hunch } = spec;
    const parts = [];
    const sphSm = unitSphere(6, 4);
    const box = unitBox();
    const buckets = getTorsoBuckets(spec, outfit, hasStripe);

    if (buckets.shirt) parts.push({ geo: buckets.shirt, slot: 'shirt' });
    if (buckets.accent) parts.push({ geo: buckets.accent, slot: 'shirtAccent' });
    if (buckets.collar) parts.push({ geo: buckets.collar, slot: 'collar' });
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });

    if (outfit === 'shirt_tie' || outfit === 'police') {
      const fz = torsoD * 0.96 + Math.max(0, bellyBulge) * 0.62 + hunch * 0.52;
      for (const s of [-1, 1]) {
        parts.push({
          geo: box, slot: 'lapel',
          pos: [s * chestW * 0.22, torsoH * 0.85, fz - 0.03],
          rot: [0.24, s * 0.22, -s * 0.42],
          scale: [chestW * 0.28, torsoH * 0.10, 0.036],
        });
      }
      parts.push({
        geo: sphSm, slot: 'tie',
        pos: [0, torsoH * 0.82, fz + 0.012],
        scale: [0.040, 0.042, 0.030],
      });
      parts.push({
        geo: box, slot: 'tie',
        pos: [0, torsoH * 0.55, fz + 0.014],
        rot: [-0.04, 0, 0],
        scale: [0.062, torsoH * 0.44, 0.026],
      });
      parts.push({
        geo: box, slot: 'tie',
        pos: [0, torsoH * 0.32, fz + 0.010],
        rot: [0, 0, Math.PI / 4],
        scale: [0.046, 0.046, 0.024],
      });

      if (outfit === 'police') {
        for (const s of [-1, 1]) {
          parts.push({
            geo: box, slot: 'shirtAccent',
            pos: [s * chestW * 0.46, torsoH * 0.60, fz - 0.025],
            rot: [0, s * 0.30, 0],
            scale: [0.10, 0.085, 0.024],
          });
          parts.push({
            geo: box, slot: 'shirtAccent',
            pos: [s * chestW * 0.68, torsoH * 0.85, hunch * 0.7],
            rot: [0, 0, -s * 0.25],
            scale: [0.105, 0.026, 0.072],
          });
        }
        parts.push({
          geo: box, fixedColor: 0xffd53d,
          pos: [chestW * 0.46, torsoH * 0.71, fz - 0.006],
          rot: [0, 0.30, Math.PI / 4],
          scale: [0.068, 0.068, 0.026],
        });
      }
    }
    return parts;
  });
}

function getHeadTemplate(spec, accessory, headSpec) {
  const key = `t_head:${spec.bodyType}:${accessory}`;
  return getMeshTemplate(key, () => {
    const { headH, headR, headD, dorsalStyle, dorsalSize } = spec;
    const parts = [];
    const buckets = getHeadBuckets(spec);
    if (buckets.body) parts.push({ geo: buckets.body, slot: 'body' });
    if (buckets.belly) parts.push({ geo: buckets.belly, slot: 'belly' });

    const ckSize = headR * 0.42;
    const ckGeo = cheekFinGeo();
    for (const s of [-1, 1]) {
      parts.push({
        geo: ckGeo, slot: 'fin',
        pos: [s * headR * 0.90, headH * 0.35, -headD * 0.02],
        rot: [0.08, s * 0.48, -s * 0.24],
        scale: ckSize,
      });
    }

    const hasTopHat = accessory === 'cap' || accessory === 'sailor' || accessory === 'police_cap' || accessory === 'bun_bow';
    const dScale = hasTopHat ? dorsalSize * 0.65 : dorsalSize;
    parts.push({
      geo: dorsalFinGeo(dorsalStyle), slot: 'fin',
      pos: [0, headH * (hasTopHat ? 0.54 : 0.88), hasTopHat ? -headD * 0.76 : -headD * 0.08],
      rot: [hasTopHat ? -0.92 : -0.06, 0, 0],
      scale: dScale,
    });

    if (accessory && accessory !== 'none') {
      parts.push(...buildHeadAccessorySlotParts(accessory, headSpec));
    }
    return parts;
  });
}

function getArmTemplate(spec, hasSleeve, side) {
  const key = `t_arm:${spec.bodyType}:${hasSleeve ? 1 : 0}:${side}`;
  return getMeshTemplate(key, () => {
    const { armLen, armRTop, armRBot, handSize, armFlare, bodyType } = spec;
    const parts = [];
    const rMid = bodyType === 'tough' ? armRTop * 0.98 : (armRTop + armRBot) * 0.50;
    const buckets = taperedLimbBuckets(
      `a3_${bodyType}_${hasSleeve ? 1 : 0}`, armRTop, rMid, armRBot, armLen, 10, 0.030, hasSleeve,
      (v) => (hasSleeve && v >= 0.58 ? 'sleeve' : 'skin')
    );
    const armRot = [0, 0, side * armFlare];
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'body', rot: armRot });
    if (buckets.sleeve) parts.push({ geo: buckets.sleeve, slot: 'shirt', rot: armRot });

    const wristX = Math.sin(side * armFlare) * armLen;
    const wristY = -Math.cos(side * armFlare) * armLen + 0.015;
    parts.push({
      geo: finHandGeo(), slot: 'body',
      pos: [wristX, wristY, 0.012],
      rot: [0.06, side * -0.18, side * (armFlare + 0.05)],
      scale: handSize,
    });
    return parts;
  });
}

function getLegTemplate(spec, pantsType, side) {
  const key = `t_leg:${spec.bodyType}:${pantsType}:${side}`;
  return getMeshTemplate(key, () => {
    const { legLen, legR, shoeLen, shoeW, shoeH, bodyType } = spec;
    const parts = [];
    const shaftLen = Math.max(0.14, legLen - shoeH * 0.72);
    const buckets = taperedLimbBuckets(
      `l3_${bodyType}_${pantsType}`, legR * 1.06, legR * 0.94, legR * 0.86, shaftLen, 8, 0.01, pantsType === 'shorts',
      (v) => {
        if (v < 0.25) return 'sock';
        if (pantsType === 'trousers') return 'pants';
        if (pantsType === 'shorts' && v >= 0.54) return 'pants';
        return 'skin';
      }
    );
    if (buckets.pants) parts.push({ geo: buckets.pants, slot: 'pants' });
    if (buckets.skin) parts.push({ geo: buckets.skin, slot: 'body' });
    if (buckets.sock) parts.push({ geo: buckets.sock, slot: 'sock' });

    const shoeB = cartoonShoeBuckets();
    const shoeSc = [shoeW, shoeH, shoeLen];
    if (shoeB.upper) parts.push({ geo: shoeB.upper, slot: 'shoe', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: shoeSc });
    if (shoeB.sole) parts.push({ geo: shoeB.sole, slot: 'sole', pos: [0, -legLen, 0], rot: [0, side * 0.08, 0], scale: shoeSc });
    return parts;
  });
}

function getTailTemplate(spec) {
  const key = `t_tail:${spec.bodyType}`;
  return getMeshTemplate(key, () => [
    {
      geo: unitCyl(spec.hipD * 0.16, spec.hipD * 0.30, 8), slot: 'body',
      pos: [0, 0, -spec.tailLen * 0.45],
      rot: [-Math.PI / 2, 0, 0],
      scale: [0.85, spec.tailLen * 1.15, 1.0],
    },
    {
      geo: caudalFinGeo(spec.tailStyle), slot: 'fin',
      pos: [0, 0, -spec.tailLen + 0.02],
      scale: spec.tailSize,
    },
  ]);
}

function getFaceTemplate(spec, headSpec, expr) {
  const key = `t_face:${spec.bodyType}:${expr}`;
  return getMeshTemplate(key, () => buildFaceSlotParts(headSpec, expr));
}

function makeOutlinedFromTemplate(tpl, colors, scale, mat, outlineWidth, ownedGeos) {
  const geo = instantiateTemplate(tpl, colors, scale);
  ownedGeos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  if (outlineWidth > 0) addOutline(mesh, outlineWidth, 0x1b1030);
  return mesh;
}

// ---------------------------------------------------------------------------
// Public Factory: createFish({ seed, archetype })
// ---------------------------------------------------------------------------
export function createFish({ seed = 1, archetype = 'citizen' } = {}) {
  const arch = (archetype === 'tough' || archetype === 'police') ? archetype : 'citizen';
  const seedInt = Number.isFinite(seed) ? Math.floor(seed) : 1;
  const archSalt = arch === 'police' ? 31337 : arch === 'tough' ? 17389 : 1009;
  const rng = new RNG((seedInt * 2654435761) ^ archSalt);

  const bodyType = arch === 'citizen'
    ? CITIZEN_BODIES[(((seedInt - 1) % CITIZEN_BODIES.length) + CITIZEN_BODIES.length) % CITIZEN_BODIES.length]
    : arch;

  const spec = BASE_SPECS[bodyType] || BASE_SPECS.classic;
  const headSpec = makeHeadSpec(spec);
  const uScale = rng.float(0.96, 1.04);
  const look = selectLook(seedInt, arch, bodyType, rng);
  const { colors, outfit, pantsType, hasBelt, hasStripe, accessory } = look;
  const hasSleeve = outfit === 'tshirt' || outfit === 'shirt_tie' || outfit === 'police';

  const mat = toonMat(0xffffff, { vertexColors: true, unique: true });
  const ownedGeos = [];
  // Discrete outline widths so toon.js outlineMaterial() caches & shares 100% of outline shaders!
  const outW = bodyType === 'kid' ? 0.019 : bodyType === 'tough' ? 0.027 : 0.023;
  const outLimbW = bodyType === 'kid' ? 0.016 : bodyType === 'tough' ? 0.023 : 0.020;

  // --- Root & 8-Pivot Hierarchy (all scales remain 1,1,1; feet at exact y=0) ---
  const root = new THREE.Group();
  root.name = `fish_${arch}_${seedInt}`;

  const hipY = spec.legLen * uScale;
  const hips = new THREE.Object3D();
  hips.name = 'hips';
  hips.position.set(0, hipY, 0);
  root.add(hips);

  const torsoAttachY = spec.hipH * 0.72 * uScale;
  const torso = new THREE.Object3D();
  torso.name = 'torso';
  torso.position.set(0, torsoAttachY, 0);
  hips.add(torso);

  const headAttachY = (spec.torsoH - 0.02) * uScale;
  const headAttachZ = spec.hunch * uScale;
  const head = new THREE.Object3D();
  head.name = 'head';
  head.position.set(0, headAttachY, headAttachZ);
  torso.add(head);

  const shoulderX = (spec.chestW * spec.shoulderIn + spec.armRTop * 0.42) * uScale;
  const shoulderY = spec.torsoH * 0.78 * uScale;
  const shoulderZ = spec.hunch * 0.65 * uScale;
  const armL = new THREE.Object3D();
  armL.name = 'armL';
  armL.position.set(shoulderX, shoulderY, shoulderZ);
  torso.add(armL);

  const armR = new THREE.Object3D();
  armR.name = 'armR';
  armR.position.set(-shoulderX, shoulderY, shoulderZ);
  torso.add(armR);

  const legL = new THREE.Object3D();
  legL.name = 'legL';
  legL.position.set(spec.legSpacing * uScale, 0, 0);
  hips.add(legL);

  const legR = new THREE.Object3D();
  legR.name = 'legR';
  legR.position.set(-spec.legSpacing * uScale, 0, 0);
  hips.add(legR);

  const tail = new THREE.Object3D();
  tail.name = 'tail';
  tail.position.set(0, spec.hipH * 0.14 * uScale, -spec.hipD * 0.70 * uScale);
  hips.add(tail);

  // --- Instantiate 9 Merged Meshes from Cached Templates (strictly <= 9 non-outline meshes!) ---
  hips.add(makeOutlinedFromTemplate(getHipsTemplate(spec, pantsType, hasBelt), colors, uScale, mat, outW, ownedGeos));
  torso.add(makeOutlinedFromTemplate(getTorsoTemplate(spec, outfit, hasStripe), colors, uScale, mat, outW, ownedGeos));
  head.add(makeOutlinedFromTemplate(getHeadTemplate(spec, accessory, headSpec), colors, uScale, mat, outW, ownedGeos));
  armL.add(makeOutlinedFromTemplate(getArmTemplate(spec, hasSleeve, 1), colors, uScale, mat, outLimbW, ownedGeos));
  armR.add(makeOutlinedFromTemplate(getArmTemplate(spec, hasSleeve, -1), colors, uScale, mat, outLimbW, ownedGeos));
  legL.add(makeOutlinedFromTemplate(getLegTemplate(spec, pantsType, 1), colors, uScale, mat, outLimbW, ownedGeos));
  legR.add(makeOutlinedFromTemplate(getLegTemplate(spec, pantsType, -1), colors, uScale, mat, outLimbW, ownedGeos));
  tail.add(makeOutlinedFromTemplate(getTailTemplate(spec), colors, uScale, mat, outLimbW, ownedGeos));

  // Mesh #9: Expressive face mesh (lazily instantiated per expression from cached templates)
  const exprCache = new Map();
  function getFaceGeo(name) {
    let g = exprCache.get(name);
    if (!g) {
      g = instantiateTemplate(getFaceTemplate(spec, headSpec, name), colors, uScale);
      exprCache.set(name, g);
      ownedGeos.push(g);
    }
    return g;
  }
  const faceMesh = new THREE.Mesh(getFaceGeo('normal'), mat);
  faceMesh.name = 'face';
  head.add(faceMesh);

  setShadows(root, true, true);

  // --- Exact Metrics ---
  const hasTallTop = accessory === 'police_cap' || accessory === 'bun_bow';
  const extraTop = hasTallTop ? spec.headR * 0.62
    : (accessory === 'none' || accessory === 'glasses' || accessory === 'shades')
      ? spec.dorsalSize * 0.78
      : spec.headR * 0.35;
  const height = hipY + torsoAttachY + headAttachY + (spec.headH + extraTop * 0.55) * uScale;
  const eyeHeight = hipY + torsoAttachY + headAttachY + headSpec.eyeY * uScale;
  const radius = spec.radius * uScale;

  // --- Expression, Flash, Idle Animation, Dispose ---
  let currentExpr = 'normal';
  let isBlinking = false;
  let blinkTimer = rng.float(1.2, 4.5);
  const tailPhase = rng.float(0, Math.PI * 2);
  const tailSpeed = rng.float(4.2, 6.2);

  function setExpression(name) {
    const valid = (name === 'scared' || name === 'angry' || name === 'hurt' || name === 'dead') ? name : 'normal';
    if (valid === currentExpr && !isBlinking) return;
    currentExpr = valid;
    isBlinking = false;
    faceMesh.geometry = getFaceGeo(valid);
  }

  function setFlash(amount) {
    const a = Math.max(0, Math.min(1, Number(amount) || 0));
    if (a > 0.001) {
      mat.emissive.setRGB(1, 1, 1);
      mat.emissiveIntensity = a * 0.95;
    } else {
      mat.emissive.setRGB(0, 0, 0);
      mat.emissiveIntensity = 0;
    }
  }

  function update(dt, t) {
    const safeDt = Math.min(0.1, Math.max(0, dt || 0));
    const time = Number.isFinite(t) ? t : 0;

    if (currentExpr !== 'dead') {
      const amp = currentExpr === 'scared' ? 0.42 : 0.22;
      const spd = currentExpr === 'scared' ? tailSpeed * 2.2 : tailSpeed;
      tail.rotation.y = Math.sin(time * spd + tailPhase) * amp;
    }

    if (currentExpr === 'normal') {
      blinkTimer -= safeDt;
      if (!isBlinking && blinkTimer <= 0) {
        isBlinking = true;
        blinkTimer = 0.11;
        faceMesh.geometry = getFaceGeo('blink');
      } else if (isBlinking && blinkTimer <= 0) {
        isBlinking = false;
        blinkTimer = rng.float(2.4, 5.2);
        faceMesh.geometry = getFaceGeo('normal');
      }
    }
  }

  function dispose() {
    mat.dispose();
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
    update,
    palette: {
      body: colors.body,
      belly: colors.belly,
      shirt: colors.shirt,
      pants: colors.pants,
    },
    archetype: arch,
    seed,
    dispose,
    /** Geometries this fish owns, including cached face expressions not currently shown (leak probe). */
    ownedGeometries: () => ownedGeos,
  };
}
