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
