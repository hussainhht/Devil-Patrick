// Player skin definitions and procedural trunks textures (all original art).
import * as THREE from 'three';
import { trunksTexture } from '../render/textures.js';
import { RNG } from '../core/rng.js';

export const DEFAULT_SKIN_ID = 'ember';

export const SKINS = Object.freeze([
  Object.freeze({ id: 'ember', name: 'Ember Star' }),
  Object.freeze({ id: 'pink', name: 'Pink Jelly' }),
  Object.freeze({ id: 'tide', name: 'Tide Reef' }),
  Object.freeze({ id: 'gold', name: 'Gold Champ' }),
  Object.freeze({ id: 'star', name: 'Rose Knight' }),
  Object.freeze({ id: 'crab', name: 'Baron Brine' }),
  Object.freeze({ id: 'sponge', name: 'Kelp Scout' }),
  Object.freeze({ id: 'squirrel', name: 'Orbit Acorn' }),
  Object.freeze({ id: 'coral_punk', name: 'Reef Punk' }),
  Object.freeze({ id: 'lifeguard', name: 'Baywatch Star' }),
  Object.freeze({ id: 'sailor', name: 'Deckhand Swab' }),
  Object.freeze({ id: 'gingerbread', name: 'Gingerbread Brawler' }),
  Object.freeze({ id: 'elf_scrapper', name: 'Workshop Elf' }),
  Object.freeze({ id: 'deep_diver', name: 'Abyssal Welder' }),
  Object.freeze({ id: 'santa_devil', name: 'Krampus Claus' }),
  Object.freeze({ id: 'frost_snowman', name: 'Frostbite Snowman' }),
  Object.freeze({ id: 'phantom_reef', name: 'Spectral Wraith' }),
  Object.freeze({ id: 'cyber_star', name: 'Neon Striker' }),
  Object.freeze({ id: 'nutcracker', name: 'Iron Nutcracker' }),
  Object.freeze({ id: 'magma_lord', name: 'Molten Core' }),
  Object.freeze({ id: 'ice_monarch', name: 'Glacier Monarch' }),
  Object.freeze({ id: 'void_reaper', name: 'Abyssal Sovereign' }),
  Object.freeze({ id: 'celestial_star', name: 'Astral Nova' }),
  Object.freeze({ id: 'nightmare_king', name: 'Nightmare Sovereign' }),
  Object.freeze({ id: 'lost_relic', name: 'Echo of Coral' }),
  Object.freeze({ id: 'holiday_spirit', name: 'Winter Legend' }),
]);

export const SKIN_CONFIGS = Object.freeze({
  ember: Object.freeze({
    id: 'ember',
    name: 'Ember Star',
    swatch: '#ff8a3d',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    body: 0xff8a3d,
    devilBody: 0xd8203a,
    mask: 0xc8102e,
    devilMask: 0x1a0408,
    trim: 0xfff4e0,
    brow: 0xfff4e0,
    glove: 0xe8232f,
    speckles: 0xffc46b,
    outline: 0x3a1030,
    gill: 0xe84a8a,
    devilGill: 0x990b22,
    cheek: 0xff5a94,
    jellyTail: 0xffb3d6,
    crestColor: 0xfff4e0,
  }),
  pink: Object.freeze({
    id: 'pink',
    name: 'Pink Jelly',
    swatch: '#ff8ec4',
    silhouette: 'jelly',
    hasMask: false,
    crest: null,
    body: 0xff9bc8,
    devilBody: 0xd91c4e,
    mask: 0xe84a8a,
    devilMask: 0x240412,
    trim: 0xfff8fb,
    brow: 0x8f1d52,
    glove: 0x26c2d6,
    speckles: 0xffe0f1,
    outline: 0x4d1838,
    gill: 0xe83b84,
    devilGill: 0x9e0824,
    cheek: 0xff548e,
    jellyTail: 0xffb4d8,
    crestColor: 0xff8ec4,
  }),
  tide: Object.freeze({
    id: 'tide',
    name: 'Tide Reef',
    swatch: '#2cc5d6',
    silhouette: 'star',
    hasMask: true,
    crest: 'tide',
    body: 0x2cc5d6,
    devilBody: 0xcf1b38,
    mask: 0x163878,
    devilMask: 0x140414,
    trim: 0xb8fff4,
    brow: 0xb8fff4,
    glove: 0x1b7be0,
    speckles: 0x8ef5ee,
    outline: 0x0e1d40,
    gill: 0x19a8c4,
    devilGill: 0x990b22,
    cheek: 0x5de6f5,
    jellyTail: 0x5de6f5,
    crestColor: 0x35e0f0,
  }),
  gold: Object.freeze({
    id: 'gold',
    name: 'Gold Champ',
    swatch: '#f5be2e',
    silhouette: 'star',
    hasMask: true,
    crest: 'gold',
    body: 0xf5be2e,
    devilBody: 0xd92323,
    mask: 0x231934,
    devilMask: 0x1a0408,
    trim: 0xfff2a6,
    brow: 0xffdf6b,
    glove: 0xc81e3a,
    speckles: 0xffe785,
    outline: 0x2e1a12,
    gill: 0xd99e1a,
    devilGill: 0x990b22,
    cheek: 0xffd25a,
    jellyTail: 0xffe07d,
    crestColor: 0xffd53d,
  }),
  star: Object.freeze({
    id: 'star',
    name: 'Rose Knight',
    swatch: '#f786b4',
    silhouette: 'starKnight',
    hasMask: false,
    crest: null,
    body: 0xf786b4,
    devilBody: 0xd91c48,
    mask: 0x182b59,
    devilMask: 0x220714,
    trim: 0xffe9a8,
    brow: 0x5c1a42,
    glove: 0x1f366e,
    boot: 0x1a2e61,
    speckles: 0xffc7df,
    outline: 0x231036,
    gill: 0xe84a8a,
    devilGill: 0x990b22,
    cheek: 0xff629e,
    jellyTail: 0xffb3d6,
    crestColor: 0xffe9a8,
    fur: 0xf786b4,
    devilFur: 0xd91c48,
    dome: 0xa6f2ff,
  }),
  crab: Object.freeze({
    id: 'crab',
    name: 'Baron Brine',
    swatch: '#8266d9',
    silhouette: 'crab',
    hasMask: false,
    crest: null,
    body: 0x8266d9,
    devilBody: 0xff1c24,
    mask: 0x155e4f,
    devilMask: 0x240610,
    trim: 0xf5c43d,
    brow: 0x2b0f18,
    glove: 0x8266d9,
    boot: 0x2a1a28,
    speckles: 0xf07a68,
    outline: 0x2e0f1c,
    gill: 0x8266d9,
    devilGill: 0x990b22,
    cheek: 0xf57369,
    jellyTail: 0x8266d9,
    crestColor: 0xf5c43d,
    fur: 0x8266d9,
    devilFur: 0xff1c24,
    dome: 0xa6f2ff,
  }),
  sponge: Object.freeze({
    id: 'sponge',
    name: 'Kelp Scout',
    swatch: '#67d6ac',
    silhouette: 'sponge',
    hasMask: false,
    crest: null,
    body: 0x67d6ac,
    devilBody: 0xd92a1c,
    mask: 0x167a8a,
    devilMask: 0x1c0816,
    trim: 0xdba43b,
    brow: 0x6b3b0e,
    glove: 0x167a8a,
    boot: 0xc98e2c,
    speckles: 0xb5681a,
    outline: 0x2e1c0e,
    gill: 0x67d6ac,
    devilGill: 0x990b22,
    cheek: 0xf57c58,
    jellyTail: 0x67d6ac,
    crestColor: 0xdba43b,
    fur: 0x67d6ac,
    devilFur: 0xd92a1c,
    dome: 0x8ff2ff,
  }),
  squirrel: Object.freeze({
    id: 'squirrel',
    name: 'Orbit Acorn',
    swatch: '#2252b5',
    silhouette: 'squirrel',
    hasMask: false,
    crest: null,
    body: 0xff7749,
    devilBody: 0xe03248,
    mask: 0x2252b5,
    devilMask: 0x1e0614,
    trim: 0x2be0d8,
    brow: 0x5c230e,
    glove: 0x2252b5,
    boot: 0x2252b5,
    speckles: 0xd5e4f5,
    outline: 0x172447,
    gill: 0xc45d2c,
    devilGill: 0x990b22,
    cheek: 0xff9d78,
    jellyTail: 0xc45d2c,
    crestColor: 0xffb533,
    fur: 0xc45d2c,
    devilFur: 0xd9182e,
    dome: 0x9ef0ff,
  }),
  coral_punk: Object.freeze({
    id: 'coral_punk',
    name: 'Reef Punk',
    swatch: '#ff3b8d',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'coral_punk',
    emissiveAccent: 0x66ff66,
    trunksStyle: 'checkered',
    body: 0xff4f96,
    devilBody: 0xd6154c,
    mask: 0x26153d,
    devilMask: 0x14061a,
    trim: 0x66ff66,
    brow: 0x66ff66,
    glove: 0x241438,
    boot: 0x1c102e,
    speckles: 0xffa6d0,
    outline: 0x1b0b2b,
    gill: 0xff3b8d,
    devilGill: 0x990b22,
    cheek: 0xff75b5,
    jellyTail: 0xff4f96,
    crestColor: 0x66ff66,
  }),
  lifeguard: Object.freeze({
    id: 'lifeguard',
    name: 'Baywatch Star',
    swatch: '#ff5247',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'lifeguard',
    trunksStyle: 'stripes',
    body: 0xff945c,
    devilBody: 0xd91f35,
    mask: 0xe62929,
    devilMask: 0x24040a,
    trim: 0xffffff,
    brow: 0x7a2b12,
    glove: 0xe62929,
    boot: 0xd92323,
    speckles: 0xffcf9e,
    outline: 0x3b1514,
    gill: 0xff7340,
    devilGill: 0x990b22,
    cheek: 0xff6b5c,
    jellyTail: 0xff945c,
    crestColor: 0xffd23d,
  }),
  sailor: Object.freeze({
    id: 'sailor',
    name: 'Deckhand Swab',
    swatch: '#2759b5',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'sailor',
    trunksStyle: 'maritime',
    body: 0xffa494,
    devilBody: 0xd61e3c,
    mask: 0x173775,
    devilMask: 0x12061c,
    trim: 0xffffff,
    brow: 0x173775,
    glove: 0x1b3f85,
    boot: 0x122b5e,
    speckles: 0xffd4cc,
    outline: 0x122247,
    gill: 0xff8070,
    devilGill: 0x990b22,
    cheek: 0xff7878,
    jellyTail: 0xffa494,
    crestColor: 0xf7c531,
  }),
  gingerbread: Object.freeze({
    id: 'gingerbread',
    name: 'Gingerbread Brawler',
    swatch: '#c97836',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'gingerbread',
    trunksStyle: 'festive_icing',
    body: 0xc97836,
    devilBody: 0x9e1f1c,
    mask: 0xe62038,
    devilMask: 0x2b080a,
    trim: 0xfffaf2,
    brow: 0xfffaf2,
    glove: 0xd92638,
    boot: 0x5c2e14,
    speckles: 0xeeb47b,
    outline: 0x3b1c0b,
    gill: 0xb06125,
    devilGill: 0x8a1018,
    cheek: 0xff6e7a,
    jellyTail: 0xc97836,
    crestColor: 0xfffaf2,
  }),
  elf_scrapper: Object.freeze({
    id: 'elf_scrapper',
    name: 'Workshop Elf',
    swatch: '#1f9947',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'elf_scrapper',
    trunksStyle: 'peppermint',
    body: 0xff9aa6,
    devilBody: 0xd91c38,
    mask: 0x1d8a3f,
    devilMask: 0x122614,
    trim: 0xfffaf5,
    brow: 0x145e2b,
    glove: 0x1d8a3f,
    boot: 0xc92434,
    speckles: 0xffcdd4,
    outline: 0x163820,
    gill: 0xff7082,
    devilGill: 0x990b22,
    cheek: 0xff5e78,
    jellyTail: 0xff9aa6,
    crestColor: 0xffcc33,
  }),
  deep_diver: Object.freeze({
    id: 'deep_diver',
    name: 'Abyssal Welder',
    swatch: '#d49c35',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'deep_diver',
    emissiveAccent: 0xffe875,
    trunksStyle: 'hazard',
    body: 0x426e7d,
    devilBody: 0xc92a24,
    mask: 0x243345,
    devilMask: 0x170910,
    trim: 0xdca63b,
    brow: 0xffdf78,
    glove: 0xf2a71b,
    boot: 0x262d38,
    speckles: 0x79a4b5,
    outline: 0x141d26,
    gill: 0x325866,
    devilGill: 0x990b22,
    cheek: 0x5b8fa1,
    jellyTail: 0x426e7d,
    crestColor: 0xdca63b,
  }),
  santa_devil: Object.freeze({
    id: 'santa_devil',
    name: 'Krampus Claus',
    swatch: '#d4192c',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'santa_devil',
    trunksStyle: 'santa_belt',
    body: 0xe84855,
    devilBody: 0xb80d22,
    mask: 0xc21426,
    devilMask: 0x1a0408,
    trim: 0xfffaf5,
    brow: 0xfffaf5,
    glove: 0xb81428,
    boot: 0x1b1724,
    speckles: 0xff969f,
    outline: 0x2b0a12,
    gill: 0xcf2d3d,
    devilGill: 0x8a081a,
    cheek: 0xff707e,
    jellyTail: 0xe84855,
    crestColor: 0xf7c531,
  }),
  frost_snowman: Object.freeze({
    id: 'frost_snowman',
    name: 'Frostbite Snowman',
    swatch: '#c4e8ff',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'frost_snowman',
    trunksStyle: 'frost_knit',
    body: 0xeef7ff,
    devilBody: 0xc92647,
    mask: 0x222636,
    devilMask: 0x170610,
    trim: 0xd9253b,
    brow: 0x232d42,
    glove: 0xd9253b,
    boot: 0x232d42,
    speckles: 0xa6dcff,
    outline: 0x1c3554,
    gill: 0x99d6ff,
    devilGill: 0x990b22,
    cheek: 0xff8fa3,
    jellyTail: 0xeef7ff,
    crestColor: 0xff6e1f,
  }),
  phantom_reef: Object.freeze({
    id: 'phantom_reef',
    name: 'Spectral Wraith',
    swatch: '#4af2c8',
    silhouette: 'jelly',
    hasMask: false,
    crest: null,
    accessory: 'phantom_reef',
    emissiveAccent: 0x52ffda,
    trunksStyle: 'spectral',
    body: 0x4af2c8,
    devilBody: 0xb81c5e,
    mask: 0x144a57,
    devilMask: 0x1c0617,
    trim: 0xb8fff2,
    brow: 0x11424d,
    glove: 0x165e69,
    boot: 0x0f3b47,
    speckles: 0xd1fff6,
    outline: 0x0c2b36,
    gill: 0x1fd1b8,
    devilGill: 0x8f0b35,
    cheek: 0x7effe4,
    jellyTail: 0x2dd9b9,
    crestColor: 0x6bffdf,
  }),
  cyber_star: Object.freeze({
    id: 'cyber_star',
    name: 'Neon Striker',
    swatch: '#00e6ff',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'cyber_star',
    emissiveAccent: 0x00f6ff,
    trunksStyle: 'circuit',
    body: 0x232f52,
    devilBody: 0xc91a4b,
    mask: 0x111729,
    devilMask: 0x1c0512,
    trim: 0x00f6ff,
    brow: 0x00f6ff,
    glove: 0x00c8e6,
    boot: 0x161f38,
    speckles: 0x5280ff,
    outline: 0x090f24,
    gill: 0x00d4f0,
    devilGill: 0x990b22,
    cheek: 0xff3df2,
    jellyTail: 0x00e6ff,
    crestColor: 0x00f6ff,
  }),
  nutcracker: Object.freeze({
    id: 'nutcracker',
    name: 'Iron Nutcracker',
    swatch: '#c41830',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'nutcracker',
    trunksStyle: 'regimental',
    body: 0xf7d8b5,
    devilBody: 0xd41c32,
    mask: 0xb8162c,
    devilMask: 0x1f050b,
    trim: 0xf7c531,
    brow: 0x1b1521,
    glove: 0xb8162c,
    boot: 0x17141f,
    speckles: 0xffecd6,
    outline: 0x261019,
    gill: 0xe6b585,
    devilGill: 0x990b22,
    cheek: 0xff6b7a,
    jellyTail: 0xf7d8b5,
    crestColor: 0xf7c531,
  }),
  magma_lord: Object.freeze({
    id: 'magma_lord',
    name: 'Molten Core',
    swatch: '#ff5e14',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'magma_lord',
    emissiveAccent: 0xff5a00,
    trunksStyle: 'magma',
    body: 0x2b232d,
    devilBody: 0xd9230f,
    mask: 0x17111a,
    devilMask: 0x210505,
    trim: 0xff6a14,
    brow: 0xff9b26,
    glove: 0xff5a00,
    boot: 0x1a141c,
    speckles: 0xff7719,
    outline: 0x120a10,
    gill: 0xff5500,
    devilGill: 0xb80d14,
    cheek: 0xff8024,
    jellyTail: 0xff5a00,
    crestColor: 0xff6a14,
  }),
  ice_monarch: Object.freeze({
    id: 'ice_monarch',
    name: 'Glacier Monarch',
    swatch: '#6bd8ff',
    silhouette: 'starKnight',
    hasMask: false,
    crest: null,
    accessory: 'ice_monarch',
    emissiveAccent: 0x7ce8ff,
    trunksStyle: 'glacier',
    body: 0xb8ecff,
    devilBody: 0xc92252,
    mask: 0x1b4c8f,
    devilMask: 0x24071a,
    trim: 0xdcf9ff,
    brow: 0x153e78,
    glove: 0x2568bd,
    boot: 0x173f78,
    speckles: 0xe8fbff,
    outline: 0x10284d,
    gill: 0x6bd8ff,
    devilGill: 0x990b22,
    cheek: 0x7ae5ff,
    jellyTail: 0xb8ecff,
    crestColor: 0xdcf9ff,
    fur: 0xb8ecff,
    devilFur: 0xc92252,
    dome: 0xc9f6ff,
  }),
  void_reaper: Object.freeze({
    id: 'void_reaper',
    name: 'Abyssal Sovereign',
    swatch: '#a64dff',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'void_reaper',
    emissiveAccent: 0xb84dff,
    trunksStyle: 'void_runes',
    body: 0x2e1b52,
    devilBody: 0xa8134f,
    mask: 0x130824,
    devilMask: 0x1c0412,
    trim: 0xc85cff,
    brow: 0xe38aff,
    glove: 0x1f0e3b,
    boot: 0x140826,
    speckles: 0xb84dff,
    outline: 0x0b0417,
    gill: 0x913bff,
    devilGill: 0x990b22,
    cheek: 0xc85cff,
    jellyTail: 0x913bff,
    crestColor: 0xc85cff,
  }),
  celestial_star: Object.freeze({
    id: 'celestial_star',
    name: 'Astral Nova',
    swatch: '#ffd84d',
    silhouette: 'starKnight',
    hasMask: false,
    crest: null,
    accessory: 'celestial_star',
    emissiveAccent: 0xffe26b,
    trunksStyle: 'nebula',
    body: 0xffe17d,
    devilBody: 0xd92638,
    mask: 0x1c1a54,
    devilMask: 0x26071c,
    trim: 0xffd54a,
    brow: 0x2b2369,
    glove: 0x27246e,
    boot: 0x1a184d,
    speckles: 0xfff5c2,
    outline: 0x17123d,
    gill: 0xffcf40,
    devilGill: 0x990b22,
    cheek: 0xffb84d,
    jellyTail: 0xffe17d,
    crestColor: 0xfff099,
    fur: 0xffe17d,
    devilFur: 0xd92638,
    dome: 0xfff3b8,
  }),
  nightmare_king: Object.freeze({
    id: 'nightmare_king',
    name: 'Nightmare Sovereign',
    swatch: '#ff1e3c',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'nightmare_king',
    emissiveAccent: 0xff1e3c,
    trunksStyle: 'nightmare',
    body: 0x3b0c1c,
    devilBody: 0xff0f2f,
    mask: 0x14040a,
    devilMask: 0x260208,
    trim: 0xff1e3c,
    brow: 0xff425c,
    glove: 0x210610,
    boot: 0x14040a,
    speckles: 0xff2e4d,
    outline: 0x0d0206,
    gill: 0xd91632,
    devilGill: 0xff1e3c,
    cheek: 0xff2644,
    jellyTail: 0xd91632,
    crestColor: 0xff1e3c,
  }),
  lost_relic: Object.freeze({
    id: 'lost_relic',
    name: 'Echo of Coral',
    swatch: '#52f2ff',
    silhouette: 'star',
    hasMask: true,
    crest: null,
    accessory: 'lost_relic',
    emissiveAccent: 0x52f2ff,
    trunksStyle: 'rift',
    body: 0xf2a56b,
    devilBody: 0xc92647,
    mask: 0x193652,
    devilMask: 0x1c0819,
    trim: 0x52f2ff,
    brow: 0xffe07d,
    glove: 0x1f496e,
    boot: 0x152e47,
    speckles: 0x9ef8ff,
    outline: 0x112438,
    gill: 0x3ad8e6,
    devilGill: 0x990b22,
    cheek: 0xffcf85,
    jellyTail: 0x52f2ff,
    crestColor: 0x52f2ff,
  }),
  holiday_spirit: Object.freeze({
    id: 'holiday_spirit',
    name: 'Winter Legend',
    swatch: '#5ee8c8',
    silhouette: 'star',
    hasMask: false,
    crest: null,
    accessory: 'holiday_spirit',
    emissiveAccent: 0xffe46b,
    trunksStyle: 'aurora',
    body: 0x7ee8d4,
    devilBody: 0xd9243c,
    mask: 0x146e46,
    devilMask: 0x240712,
    trim: 0xffe46b,
    brow: 0x115236,
    glove: 0xc91e38,
    boot: 0x13593a,
    speckles: 0xd9fff7,
    outline: 0x0e382d,
    gill: 0x45d6ba,
    devilGill: 0x990b22,
    cheek: 0xff7a90,
    jellyTail: 0x7ee8d4,
    crestColor: 0xffe46b,
  }),
});

export function isValidSkin(id) {
  return typeof id === 'string' && Object.hasOwn(SKIN_CONFIGS, id);
}

export function resolveSkinId(id) {
  return isValidSkin(id) ? id : DEFAULT_SKIN_ID;
}

export function getSkinConfig(id) {
  return SKIN_CONFIGS[resolveSkinId(id)];
}

const trunksCache = new Map();

function makeTrunksCanvas(key, draw) {
  if (trunksCache.has(key)) return trunksCache.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  trunksCache.set(key, t);
  return t;
}

/** Cached procedural trunks texture for any skin id. */
export function getSkinTrunksTexture(id) {
  if (typeof document === 'undefined') return null;
  const skinId = resolveSkinId(id);
  if (skinId === 'ember') return trunksTexture();

  if (skinId === 'pink') {
    return makeTrunksCanvas('pink', (g, w, h) => {
      // Aqua bubble-wave swim shorts (distinct original design, coral waistband)
      g.fillStyle = '#1ea5c8';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(x, 0, 4, h);
      }
      // Layered aqua waves along the lower hem
      for (const [col, baseH, amp, phase] of [
        ['#3ccce0', 96, 22, 0],
        ['#89edf7', 54, 16, 1.4],
      ]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) {
          const y = h - baseH - Math.sin((x / w) * Math.PI * 8 + phase) * amp;
          g.lineTo(x, y);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      // Floating pearl bubble rings
      const rng = new RNG(19);
      for (let i = 0; i < 28; i++) {
        const bx = rng.float(12, w - 12);
        const by = rng.float(64, h - 22);
        const br = rng.float(6, 14);
        g.strokeStyle = 'rgba(255,250,255,0.72)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(bx, by, br, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.5)';
        g.beginPath();
        g.arc(bx - br * 0.32, by - br * 0.32, br * 0.24, 0, Math.PI * 2);
        g.fill();
      }
      // Coral-pink waistband + cream piping
      g.fillStyle = '#ff6b9d';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#fff5f9';
      g.fillRect(0, 40, w, 6);
      g.fillStyle = '#d93d75';
      for (let x = 14; x < w; x += 64) g.fillRect(x, 12, 26, 14);
    });
  }

  if (skinId === 'tide') {
    return makeTrunksCanvas('tide', (g, w, h) => {
      // Deep navy ocean trunks with surging cyan/seafoam wave crests & coral belt
      g.fillStyle = '#122d63';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 10) {
        g.fillStyle = 'rgba(140,245,255,0.05)';
        g.fillRect(x, 0, 3, h);
      }
      // Diagonal tide stripes
      g.strokeStyle = 'rgba(44,197,214,0.22)';
      g.lineWidth = 10;
      for (let x = -h; x < w + h; x += 48) {
        g.beginPath();
        g.moveTo(x, 46);
        g.lineTo(x + 90, h);
        g.stroke();
      }
      // Surging waves along the hem
      for (const [col, scale, shift] of [
        ['#19c2dc', 1.0, 0],
        ['#8df8ff', 0.58, 16],
      ]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 32) {
          const sx = x + shift;
          g.quadraticCurveTo(sx + 8, h - 88 * scale, sx + 20, h - 72 * scale);
          g.quadraticCurveTo(sx + 26, h - 22 * scale, sx + 32, h - 18 * scale);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      // Reef-coral waistband + seafoam piping
      g.fillStyle = '#ff7c45';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#b8fff4';
      g.fillRect(0, 40, w, 6);
      g.fillStyle = '#cc4e1f';
      for (let x = 10; x < w; x += 64) g.fillRect(x, 12, 30, 14);
    });
  }

  if (skinId === 'gold') {
    // gold: Championship obsidian trunks with gold chevrons & ruby-plated gold belt
    return makeTrunksCanvas('gold', (g, w, h) => {
      g.fillStyle = '#1c162b';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) {
        g.fillStyle = 'rgba(255,220,100,0.05)';
        g.fillRect(x, 0, 3, h);
      }
      // Bold championship chevrons along the hem
      for (const [col, height, inset] of [
        ['#f7c531', 96, 0],
        ['#ffe885', 56, 0],
        ['#c81e3a', 28, 0],
      ]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) {
          g.lineTo(x + 32, h - height + inset);
          g.lineTo(x + 64, h - height * 0.35 + inset);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      // Gold championship belt waistband + ruby center emblem plates
      g.fillStyle = '#f5bd25';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#fff3b0';
      g.fillRect(0, 44, w, 6);
      g.fillStyle = '#b87d0b';
      g.fillRect(0, 6, w, 4);
      g.fillRect(0, 34, w, 4);
      for (let x = 14; x < w; x += 64) {
        g.fillStyle = '#d92042';
        g.fillRect(x, 12, 34, 20);
        g.strokeStyle = '#fff3b0';
        g.lineWidth = 2;
        g.strokeRect(x, 12, 34, 20);
      }
    });
  }

  if (skinId === 'star') {
    // Rose Knight: midnight navy armored tassets with quilted seams, celestial stars & pale-gold trim
    return makeTrunksCanvas('star', (g, w, h) => {
      g.fillStyle = '#14244d';
      g.fillRect(0, 0, w, h);
      // Segmented knight tasset plates
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = '#1d346b';
        g.fillRect(x + 4, 48, 56, h - 68);
        g.strokeStyle = '#ffe9a8';
        g.lineWidth = 3;
        g.strokeRect(x + 6, 50, 52, h - 72);
        // Four-point celestial star motif centered on each tasset panel
        const cx = x + 32, cy = 128;
        g.fillStyle = '#ffd97d';
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? 18 : 6;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.fill();
        // Corner rivets
        g.fillStyle = '#d9e7ff';
        for (const [rx, ry] of [[x + 12, 58], [x + 52, 58], [x + 12, h - 30], [x + 52, h - 30]]) {
          g.beginPath(); g.arc(rx, ry, 3, 0, Math.PI * 2); g.fill();
        }
      }
      // Pale-gold knight belt + rose emblem buckles
      g.fillStyle = '#ffe9a8';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#9aaed9';
      g.fillRect(0, 40, w, 6);
      g.fillStyle = '#f786b4';
      for (let x = 18; x < w; x += 64) g.fillRect(x, 10, 28, 20);
      // Hem border
      g.fillStyle = '#ffe9a8';
      g.fillRect(0, h - 14, w, 14);
    });
  }

  if (skinId === 'crab') {
    // Baron Brine: emerald velvet pinstripe breeches with burgundy sash & gilded coin belt
    return makeTrunksCanvas('crab', (g, w, h) => {
      g.fillStyle = '#114d40';
      g.fillRect(0, 0, w, h);
      // Fine gold-green aristocrat pinstripes
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = x % 32 === 0 ? 'rgba(245,196,61,0.28)' : 'rgba(255,255,255,0.06)';
        g.fillRect(x, 44, 3, h - 44);
      }
      // Scalloped burgundy & gold hem trim
      g.fillStyle = '#5e142d';
      g.fillRect(0, h - 46, w, 46);
      g.fillStyle = '#f5c43d';
      g.fillRect(0, h - 50, w, 6);
      for (let x = 16; x < w; x += 32) {
        g.beginPath(); g.arc(x, h - 22, 7, 0, Math.PI * 2); g.fill();
      }
      // Burgundy silk cummerbund + gilded coin medallions
      g.fillStyle = '#6e1634';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#f5c43d';
      g.fillRect(0, 38, w, 6);
      for (let x = 24; x < w; x += 48) {
        g.beginPath(); g.arc(x, 19, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#b57b12';
        g.beginPath(); g.arc(x, 19, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f5c43d';
      }
    });
  }

  if (skinId === 'sponge') {
    // Kelp Scout: deep oceanic teal neoprene shorts with coral safety stripes & brass weight belt
    return makeTrunksCanvas('sponge', (g, w, h) => {
      g.fillStyle = '#146978';
      g.fillRect(0, 0, w, h);
      // Neoprene seam ribs
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = 'rgba(143,242,255,0.10)';
        g.fillRect(x, 46, 4, h - 46);
      }
      // Coral-orange & cream diver visibility stripes near hem
      g.fillStyle = '#ef5b3c';
      g.fillRect(0, h - 56, w, 24);
      g.fillStyle = '#fff0d1';
      g.fillRect(0, h - 32, w, 10);
      g.fillStyle = '#0e4c59';
      g.fillRect(0, h - 22, w, 22);
      // Heavy canvas belt + riveted brass diving weight pockets
      g.fillStyle = '#332820';
      g.fillRect(0, 0, w, 46);
      g.fillStyle = '#dba43b';
      g.fillRect(0, 42, w, 6);
      for (let x = 10; x < w; x += 64) {
        g.fillStyle = '#dba43b';
        g.fillRect(x, 8, 42, 28);
        g.fillStyle = '#8c5c12';
        g.fillRect(x + 4, 12, 34, 20);
        g.fillStyle = '#ffe599';
        g.beginPath(); g.arc(x + 12, 22, 3.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + 30, 22, 3.5, 0, Math.PI * 2); g.fill();
      }
    });
  }

  if (skinId === 'squirrel') {
    // squirrel: Orbit Acorn cobalt & pearl-white segmented space-diver utility belt/shorts
    return makeTrunksCanvas('squirrel', (g, w, h) => {
      g.fillStyle = '#1f49a3';
      g.fillRect(0, 0, w, h);
      // Pearl ceramic armor panels with cyan telemetry piping
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = '#e8f1fa';
        g.fillRect(x + 8, 54, 48, h - 86);
        g.strokeStyle = '#2be0d8';
        g.lineWidth = 4;
        g.strokeRect(x + 8, 54, 48, h - 86);
        // Diagonal accent slash
        g.fillStyle = '#ffb533';
        g.fillRect(x + 16, h - 60, 32, 12);
      }
      // High-tech silver-white utility belt with cyan & amber clasps
      g.fillStyle = '#cfdceb';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#2be0d8';
      g.fillRect(0, 40, w, 6);
      for (let x = 14; x < w; x += 64) {
        g.fillStyle = '#18367a';
        g.fillRect(x, 8, 36, 26);
        g.fillStyle = '#ffb533';
        g.fillRect(x + 6, 14, 24, 14);
      }
      // Cobalt cuff hem
      g.fillStyle = '#2be0d8';
      g.fillRect(0, h - 14, w, 14);
    });
  }

  // Custom procedural trunks textures for all 18 new skins via `trunksStyle`
  const cfg = SKIN_CONFIGS[skinId];
  const style = cfg?.trunksStyle;
  return makeTrunksCanvas(skinId, (g, w, h) => drawStyledTrunks(g, w, h, style, cfg));
}

function drawFourStar(g, cx, cy, rOuter, rInner) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
}

function drawStyledTrunks(g, w, h, style, cfg) {
  switch (style) {
    case 'checkered': {
      // Reef Punk: black & electric-magenta punk checkerboard + neon-lime studded belt
      const sq = 32;
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          g.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#1a1026' : '#ff2e88';
          g.fillRect(x, y, sq, sq);
        }
      }
      // Studded leather punk belt
      g.fillStyle = '#160d21';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#66ff66';
      g.fillRect(0, 42, w, 6);
      for (let x = 16; x < w; x += 32) {
        g.fillStyle = '#e6effa';
        g.beginPath();
        g.moveTo(x, 8); g.lineTo(x + 11, 22); g.lineTo(x, 36); g.lineTo(x - 11, 22);
        g.closePath();
        g.fill();
      }
      g.fillStyle = '#66ff66';
      g.fillRect(0, h - 14, w, 14);
      return;
    }

    case 'stripes': {
      // Baywatch Star: bold red & crisp white lifeguard stripes + sunny yellow racing band
      g.fillStyle = '#e8252c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let x = 0; x < w; x += 64) g.fillRect(x + 20, 44, 20, h - 44);
      g.fillStyle = '#ffd23d';
      g.fillRect(0, h - 46, w, 18);
      g.fillStyle = '#ffffff';
      g.fillRect(0, h - 28, w, 8);
      // White drawstring lifeguard waistband
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#c41920';
      g.fillRect(0, 38, w, 6);
      for (let x = 22; x < w; x += 64) {
        g.fillStyle = '#e8252c';
        g.fillRect(x, 12, 20, 16);
      }
      return;
    }

    case 'maritime': {
      // Deckhand Swab: crisp navy & white maritime horizontal stripes + brass anchor belt
      g.fillStyle = '#142f66';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f8fbff';
      for (let y = 56; y < h - 20; y += 36) g.fillRect(0, y, w, 16);
      // Crimson cuff hem
      g.fillStyle = '#d92638';
      g.fillRect(0, h - 22, w, 22);
      g.fillStyle = '#f7c531';
      g.fillRect(0, h - 26, w, 5);
      // Navy waistband with brass anchor medallions
      g.fillStyle = '#0e224d';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#f7c531';
      g.fillRect(0, 40, w, 6);
      for (let x = 32; x < w; x += 64) {
        g.strokeStyle = '#f7c531';
        g.lineWidth = 4;
        g.beginPath(); g.arc(x, 22, 11, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#f7c531';
        g.fillRect(x - 2, 12, 4, 20);
        g.fillRect(x - 8, 18, 16, 4);
      }
      return;
    }

    case 'festive_icing': {
      // Gingerbread Brawler: crimson cookie shorts with scalloped piped-icing waves & colorful sprinkles
      g.fillStyle = '#c91e34';
      g.fillRect(0, 0, w, h);
      // Scalloped white icing ribbon across middle & hem
      g.fillStyle = '#fffaf2';
      for (let x = 16; x < w; x += 32) {
        g.beginPath(); g.arc(x, h - 22, 18, 0, Math.PI * 2); g.fill();
      }
      g.fillRect(0, h - 18, w, 18);
      // Piped icing zig-zag
      g.strokeStyle = '#fffaf2';
      g.lineWidth = 8;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) {
        const y = 112 + (x % 64 === 0 ? -18 : 18);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      // Candy gumdrop polka-dots
      const rng = new RNG(41);
      const cols = ['#22b855', '#ffc82e', '#6be0ff', '#fffaf2'];
      for (let i = 0; i < 24; i++) {
        g.fillStyle = cols[i % cols.length];
        g.beginPath();
        g.arc(rng.float(14, w - 14), rng.float(56, h - 42), rng.float(6, 11), 0, Math.PI * 2);
        g.fill();
      }
      // Frosting waistband
      g.fillStyle = '#fffaf2';
      g.fillRect(0, 0, w, 40);
      g.fillStyle = '#1f9947';
      g.fillRect(0, 36, w, 8);
      return;
    }

    case 'peppermint': {
      // Workshop Elf: diagonal red-and-white peppermint candy stripes + holly-green jagged waistband
      g.fillStyle = '#fffaf5';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#d92434';
      for (let x = -h; x < w + h; x += 48) {
        g.beginPath();
        g.moveTo(x, 40); g.lineTo(x + 22, 40); g.lineTo(x + 22 + h * 0.55, h); g.lineTo(x + h * 0.55, h);
        g.closePath();
        g.fill();
      }
      // Holly green waistband + scalloped triangles + gold buckle plates
      g.fillStyle = '#1b823b';
      g.fillRect(0, 0, w, 42);
      for (let x = 0; x < w; x += 32) {
        g.beginPath();
        g.moveTo(x, 42); g.lineTo(x + 16, 66); g.lineTo(x + 32, 42);
        g.closePath();
        g.fill();
      }
      for (let x = 20; x < w; x += 64) {
        g.fillStyle = '#ffcc33';
        g.fillRect(x, 8, 24, 24);
        g.fillStyle = '#145e2b';
        g.fillRect(x + 5, 13, 14, 14);
      }
      return;
    }

    case 'hazard': {
      // Abyssal Welder: dark slate industrial suit + bold black/yellow hazard caution stripes + brass belt
      g.fillStyle = '#253342';
      g.fillRect(0, 0, w, h);
      // Riveted armor seams
      for (let x = 0; x < w; x += 64) {
        g.strokeStyle = '#3d5269';
        g.lineWidth = 3;
        g.strokeRect(x + 4, 52, 56, h - 118);
      }
      // High-visibility yellow & black hazard caution band along lower half
      g.fillStyle = '#f2b71b';
      g.fillRect(0, h - 64, w, 48);
      g.fillStyle = '#181d24';
      for (let x = -64; x < w + 64; x += 48) {
        g.beginPath();
        g.moveTo(x, h - 64); g.lineTo(x + 22, h - 64); g.lineTo(x + 2, h - 16); g.lineTo(x - 20, h - 16);
        g.closePath();
        g.fill();
      }
      g.fillStyle = '#181d24';
      g.fillRect(0, h - 16, w, 16);
      // Heavy riveted brass belt
      g.fillStyle = '#c9922e';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#ffe08a';
      for (let x = 16; x < w; x += 32) {
        g.beginPath(); g.arc(x, 22, 5, 0, Math.PI * 2); g.fill();
      }
      return;
    }

    case 'santa_belt': {
      // Krampus Claus: plush crimson suit + fluffy white fur hem + wide black leather belt & giant gold buckle
      g.fillStyle = '#c41428';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 24) {
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(x, 48, 8, h - 88);
      }
      // Fluffy snow-white fur trim hem
      g.fillStyle = '#fffaf5';
      g.fillRect(0, h - 34, w, 34);
      for (let x = 16; x < w; x += 32) {
        g.beginPath(); g.arc(x, h - 34, 16, 0, Math.PI * 2); g.fill();
      }
      // Wide black leather sleigh belt + giant golden buckle plates
      g.fillStyle = '#17141f';
      g.fillRect(0, 0, w, 54);
      g.fillStyle = '#f7c531';
      g.fillRect(0, 52, w, 5);
      for (let x = 16; x < w; x += 128) {
        g.fillStyle = '#f7c531';
        g.fillRect(x, 6, 46, 42);
        g.fillStyle = '#17141f';
        g.fillRect(x + 9, 15, 28, 24);
        g.fillStyle = '#ffe478';
        g.fillRect(x + 19, 15, 8, 24);
      }
      return;
    }

    case 'frost_knit': {
      // Frostbite Snowman: cozy icy-blue & crimson Fair Isle snowflake knitted pattern
      g.fillStyle = '#245896';
      g.fillRect(0, 0, w, h);
      // Crimson knitted horizontal bands
      g.fillStyle = '#d9253b';
      g.fillRect(0, 50, w, 30);
      g.fillRect(0, h - 54, w, 32);
      // White knitted snowflake diamonds across middle
      g.fillStyle = '#eef7ff';
      for (let x = 32; x < w; x += 64) {
        drawFourStar(g, x, 134, 24, 9);
        drawFourStar(g, x + 32, 134, 12, 5);
      }
      // Fair Isle chevron stitch dots
      for (let x = 12; x < w; x += 24) {
        g.fillRect(x, 60, 8, 8);
        g.fillRect(x, h - 42, 8, 8);
      }
      // Snow-white ribbed knit waistband & hem
      g.fillStyle = '#eef7ff';
      g.fillRect(0, 0, w, 42);
      g.fillRect(0, h - 18, w, 18);
      g.fillStyle = '#99d6ff';
      for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 5, 42);
      return;
    }

    case 'spectral': {
      // Spectral Wraith: abyssal dark-teal with glowing ectoplasm waves & floating spirit orbs
      g.fillStyle = '#0d2b38';
      g.fillRect(0, 0, w, h);
      for (const [col, baseH, amp, ph] of [
        ['#1b6e78', 110, 26, 0.3],
        ['#4af2c8', 58, 20, 1.8],
        ['#b8fff2', 26, 12, 3.1],
      ]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) {
          g.lineTo(x, h - baseH - Math.sin((x / w) * Math.PI * 10 + ph) * amp);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      // Glowing floating ectoplasm orbs
      const rng = new RNG(73);
      for (let i = 0; i < 20; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(92,255,222,0.75)' : 'rgba(200,255,245,0.65)';
        g.beginPath();
        g.arc(rng.float(16, w - 16), rng.float(54, h - 48), rng.float(5, 11), 0, Math.PI * 2);
        g.fill();
      }
      // Spectral rune waistband
      g.fillStyle = '#123e4d';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#5effde';
      g.fillRect(0, 40, w, 6);
      for (let x = 24; x < w; x += 48) drawFourStar(g, x, 20, 12, 4);
      return;
    }

    case 'circuit': {
      // Neon Striker: carbon-black cyber grid with glowing cyan PCB circuit traces & magenta nodes
      g.fillStyle = '#111626';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(0,246,255,0.16)';
      g.lineWidth = 2;
      for (let x = 0; x < w; x += 32) {
        g.beginPath(); g.moveTo(x, 44); g.lineTo(x, h); g.stroke();
      }
      for (let y = 44; y < h; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      }
      // Bright cyan PCB circuit traces
      g.strokeStyle = '#00f6ff';
      g.lineWidth = 4;
      for (let x = 16; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x, 56); g.lineTo(x, 118); g.lineTo(x + 28, 146); g.lineTo(x + 28, h - 24);
        g.stroke();
        g.fillStyle = '#ff3df2';
        g.beginPath(); g.arc(x, 118, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#00f6ff';
        g.beginPath(); g.arc(x + 28, 146, 6, 0, Math.PI * 2); g.fill();
      }
      // Cyber telemetry waistband
      g.fillStyle = '#1b2440';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#00f6ff';
      g.fillRect(0, 40, w, 6);
      g.fillRect(0, h - 12, w, 12);
      for (let x = 16; x < w; x += 64) {
        g.fillStyle = '#ff3df2';
        g.fillRect(x, 14, 30, 12);
      }
      return;
    }

    case 'regimental': {
      // Iron Nutcracker: royal midnight-navy & crimson toy-soldier stripes + gold bullion braid belt
      g.fillStyle = '#16244d';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = '#b8162c';
        g.fillRect(x + 18, 46, 28, h - 66);
        g.fillStyle = '#f7c531';
        g.fillRect(x + 14, 46, 4, h - 66);
        g.fillRect(x + 46, 46, 4, h - 66);
      }
      // Gold regimental waistband with brass buttons
      g.fillStyle = '#b8162c';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#f7c531';
      g.fillRect(0, 0, w, 7);
      g.fillRect(0, 39, w, 7);
      g.fillRect(0, h - 18, w, 18);
      for (let x = 32; x < w; x += 64) {
        g.fillStyle = '#ffe478';
        g.beginPath(); g.arc(x, 22, 10, 0, Math.PI * 2); g.fill();
      }
      return;
    }

    case 'magma': {
      // Molten Core: cracked volcanic obsidian rock plates + blazing molten lava veins
      g.fillStyle = '#1a141c';
      g.fillRect(0, 0, w, h);
      // Glowing molten lava fissure network
      g.strokeStyle = '#ff5a00';
      g.lineWidth = 10;
      for (let x = 0; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x + 10, 44); g.lineTo(x + 42, 118); g.lineTo(x + 18, 192); g.lineTo(x + 48, h);
        g.stroke();
      }
      g.strokeStyle = '#ffba26';
      g.lineWidth = 4;
      for (let x = 0; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x + 10, 44); g.lineTo(x + 42, 118); g.lineTo(x + 18, 192); g.lineTo(x + 48, h);
        g.stroke();
      }
      // Molten hem glow
      g.fillStyle = '#ff6a14';
      g.fillRect(0, h - 20, w, 20);
      g.fillStyle = '#ffe052';
      g.fillRect(0, h - 8, w, 8);
      // Obsidian & ember belt
      g.fillStyle = '#261d29';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#ff6a14';
      g.fillRect(0, 40, w, 6);
      for (let x = 20; x < w; x += 64) {
        g.fillStyle = '#ff9b26';
        g.fillRect(x, 12, 24, 18);
      }
      return;
    }

    case 'glacier': {
      // Glacier Monarch: faceted sapphire & crystal-ice mosaic + frosted silver crown waistband
      g.fillStyle = '#184482';
      g.fillRect(0, 0, w, h);
      // Faceted crystalline ice triangles
      for (let x = 0; x < w; x += 64) {
        g.fillStyle = '#337fd1';
        g.beginPath(); g.moveTo(x, 46); g.lineTo(x + 32, 146); g.lineTo(x + 64, 46); g.closePath(); g.fill();
        g.fillStyle = '#6bd8ff';
        g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, 146); g.lineTo(x + 64, h); g.closePath(); g.fill();
        g.fillStyle = '#dcf9ff';
        drawFourStar(g, x + 32, 146, 18, 7);
      }
      // Frosted diamond waistband & crystal hem
      g.fillStyle = '#9ee8ff';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 38, w, 6);
      g.fillRect(0, h - 14, w, 14);
      for (let x = 32; x < w; x += 64) {
        g.fillStyle = '#184482';
        drawFourStar(g, x, 20, 12, 5);
      }
      return;
    }

    case 'void_runes': {
      // Abyssal Sovereign: pitch-void dark-matter fabric etched with glowing neon-violet runes
      g.fillStyle = '#120821';
      g.fillRect(0, 0, w, h);
      // Glowing violet eldritch rune bands
      g.strokeStyle = '#b84dff';
      g.lineWidth = 4;
      for (let x = 32; x < w; x += 64) {
        g.beginPath();
        g.moveTo(x, 66); g.lineTo(x + 18, 118); g.lineTo(x, 170); g.lineTo(x - 18, 118);
        g.closePath();
        g.stroke();
        g.fillStyle = '#e38aff';
        g.beginPath(); g.arc(x, 118, 7, 0, Math.PI * 2); g.fill();
      }
      // Violet rift spikes along hem
      g.fillStyle = '#913bff';
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        g.lineTo(x + 16, h - 46);
        g.lineTo(x + 32, h - 14);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
      // Obsidian & neon-violet waistband
      g.fillStyle = '#1e0e38';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#c85cff';
      g.fillRect(0, 40, w, 6);
      return;
    }

    case 'nebula': {
      // Astral Nova: deep-space indigo nebula swirls + twinkling golden constellations & astral belt
      const grad = g.createLinearGradient(0, 40, w, h);
      grad.addColorStop(0, '#161442');
      grad.addColorStop(0.5, '#3b1c73');
      grad.addColorStop(1, '#182b6e');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // Constellation lines & golden stars
      const rng = new RNG(97);
      const pts = [];
      for (let i = 0; i < 18; i++) {
        pts.push([rng.float(16, w - 16), rng.float(58, h - 32)]);
      }
      g.strokeStyle = 'rgba(255,224,115,0.45)';
      g.lineWidth = 2;
      for (let i = 0; i < pts.length - 1; i += 2) {
        g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
      }
      for (const [sx, sy] of pts) {
        g.fillStyle = '#fff2a6';
        drawFourStar(g, sx, sy, 10, 3.5);
      }
      // Gilded astral waistband & hem
      g.fillStyle = '#ffd54a';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#fff5c2';
      g.fillRect(0, 40, w, 5);
      g.fillStyle = '#ffd54a';
      g.fillRect(0, h - 14, w, 14);
      for (let x = 32; x < w; x += 64) {
        g.fillStyle = '#1c1a54';
        drawFourStar(g, x, 20, 12, 4);
      }
      return;
    }

    case 'nightmare': {
      // Nightmare Sovereign: jagged crimson-obsidian flame spikes + burning red sigils
      g.fillStyle = '#12040a';
      g.fillRect(0, 0, w, h);
      // Jagged crimson nightmare flames leaping from hem
      for (const [col, peak] of [['#8f0c24', 124], ['#ff1e3c', 74], ['#ff667a', 32]]) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w; x += 48) {
          g.lineTo(x + 24, h - peak);
          g.lineTo(x + 48, h - peak * 0.25);
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      // Burning red diamond sigils across upper dark band
      g.fillStyle = '#ff1e3c';
      for (let x = 32; x < w; x += 64) drawFourStar(g, x, 86, 15, 5);
      // Barbed obsidian belt
      g.fillStyle = '#240711';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#ff1e3c';
      g.fillRect(0, 40, w, 6);
      return;
    }

    case 'rift': {
      // Echo of Coral: dual-world split shorts (sunlit coral-gold left vs twilight abyssal-teal right + cyan rift crack!)
      g.fillStyle = '#f2a54b';
      g.fillRect(0, 0, w / 2, h);
      g.fillStyle = '#16344f';
      g.fillRect(w / 2, 0, w / 2, h);
      // Sunny coral waves on left half
      g.fillStyle = '#ffd25a';
      for (let y = 72; y < h; y += 44) g.fillRect(0, y, w / 2 - 12, 16);
      // Twilight cyan grid on right half
      g.fillStyle = '#2c6c8f';
      for (let x = w / 2 + 16; x < w; x += 36) g.fillRect(x, 48, 12, h - 48);
      // Jagged glowing cyan-white dimensional rift seams at x = 0 and x = w/2
      for (const rx of [0, w / 2]) {
        g.strokeStyle = '#52f2ff';
        g.lineWidth = 14;
        g.beginPath();
        g.moveTo(rx, 40); g.lineTo(rx + 14, 96); g.lineTo(rx - 14, 156); g.lineTo(rx + 10, h);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 5;
        g.stroke();
      }
      // Dual-tone dimensional waistband
      g.fillStyle = '#1b3d5c';
      g.fillRect(0, 0, w, 42);
      g.fillStyle = '#52f2ff';
      g.fillRect(0, 38, w, 6);
      for (let x = 24; x < w; x += 64) {
        g.fillStyle = x < w / 2 ? '#ffd25a' : '#52f2ff';
        g.fillRect(x, 10, 26, 20);
      }
      return;
    }

    case 'aurora': {
      // Winter Legend: northern-lights teal/violet/gold aurora ribbons + twinkling festive stars + sleigh-bell belt
      const grad = g.createLinearGradient(0, 40, w, h);
      grad.addColorStop(0, '#0f3b3a');
      grad.addColorStop(0.5, '#19546e');
      grad.addColorStop(1, '#2f296b');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      // Shimmering aurora wave ribbons
      for (const [col, y0, amp, ph] of [
        ['rgba(94,255,214,0.62)', 106, 22, 0.2],
        ['rgba(255,228,107,0.52)', 154, 18, 1.9],
        ['rgba(176,120,255,0.50)', 202, 16, 3.4],
      ]) {
        g.strokeStyle = col;
        g.lineWidth = 22;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const y = y0 + Math.sin((x / w) * Math.PI * 6 + ph) * amp;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // Twinkling golden holiday stars
      const rng = new RNG(113);
      g.fillStyle = '#fff4a8';
      for (let i = 0; i < 16; i++) {
        drawFourStar(g, rng.float(16, w - 16), rng.float(56, h - 28), rng.float(7, 13), 3.5);
      }
      // Crimson & golden sleigh-bell waistband
      g.fillStyle = '#c91e38';
      g.fillRect(0, 0, w, 44);
      g.fillStyle = '#ffe46b';
      g.fillRect(0, 40, w, 6);
      g.fillRect(0, h - 14, w, 14);
      for (let x = 24; x < w; x += 48) {
        g.fillStyle = '#ffcf38';
        g.beginPath(); g.arc(x, 21, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#9e6808';
        g.fillRect(x - 8, 20, 16, 3);
      }
      return;
    }

    default: {
      // Fallback using skin palette colors (should never trigger for any defined skin)
      const hex = (n) => `#${(n ?? 0xffffff).toString(16).padStart(6, '0')}`;
      g.fillStyle = hex(cfg?.mask ?? 0x223355);
      g.fillRect(0, 0, w, h);
      g.fillStyle = hex(cfg?.trim ?? 0xffffff);
      g.fillRect(0, 0, w, 42);
      g.fillRect(0, h - 16, w, 16);
    }
  }
}
