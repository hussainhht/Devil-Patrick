// All textures are generated at runtime on <canvas> (original art; no external image files).
import * as THREE from 'three';
import { RNG } from '../core/rng.js';

const cache = new Map();
function canvasTex(key, w, h, draw, { repeat = null, srgb = true, mipmaps = true } = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  t.generateMipmaps = mipmaps;
  cache.set(key, t);
  return t;
}

function flower(g, x, y, r, petals, petalColor, centerColor, rot = 0, outline = null) {
  g.save(); g.translate(x, y); g.rotate(rot);
  for (let i = 0; i < petals; i++) {
    g.save(); g.rotate((i / petals) * Math.PI * 2);
    g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.34, r * 0.55, 0, 0, Math.PI * 2);
    g.fillStyle = petalColor; g.fill();
    if (outline) { g.strokeStyle = outline; g.lineWidth = Math.max(1, r * 0.06); g.stroke(); }
    g.restore();
  }
  g.beginPath(); g.arc(0, 0, r * 0.3, 0, Math.PI * 2); g.fillStyle = centerColor; g.fill();
  g.restore();
}

export function sandTexture() {
  return canvasTex('sand', 512, 512, (g, w, h) => {
    g.fillStyle = '#efd9a0'; g.fillRect(0, 0, w, h);
    const rng = new RNG(11);
    // soft blotches
    for (let i = 0; i < 90; i++) {
      const x = rng.float(0, w), y = rng.float(0, h), r = rng.float(20, 70);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const c = rng.chance(0.5) ? '230,200,140' : '250,232,180';
      grd.addColorStop(0, `rgba(${c},0.35)`); grd.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grd;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.save(); g.translate(ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
    }
    // speckles
    for (let i = 0; i < 2600; i++) {
      const x = rng.float(0, w), y = rng.float(0, h);
      g.fillStyle = rng.chance(0.6) ? 'rgba(190,160,100,0.45)' : 'rgba(255,248,220,0.6)';
      g.fillRect(x, y, rng.float(1, 2.5), rng.float(1, 2.5));
    }
    // tiny shells / pebbles
    for (let i = 0; i < 40; i++) {
      const x = rng.float(0, w), y = rng.float(0, h);
      g.fillStyle = rng.pick(['#f6c2c8', '#d9b48a', '#c9c3d9', '#fff1d0']);
      g.beginPath(); g.ellipse(x, y, rng.float(2, 4), rng.float(1.5, 3), rng.float(0, 3), 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [28, 28] });
}

export function roadTexture() {
  return canvasTex('road', 256, 512, (g, w, h) => {
    g.fillStyle = '#b8b6c4'; g.fillRect(0, 0, w, h);
    const rng = new RNG(5);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rng.chance(0.5) ? 'rgba(140,138,155,0.5)' : 'rgba(215,214,225,0.55)';
      g.fillRect(rng.float(0, w), rng.float(0, h), rng.float(1, 3), rng.float(1, 3));
    }
    // kerb edges
    g.fillStyle = '#8e8aa0'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
    g.fillStyle = '#d9d6e6'; g.fillRect(10, 0, 4, h); g.fillRect(w - 14, 0, 4, h);
    // dashed centre line
    g.fillStyle = '#f5d76e';
    for (let y = 20; y < h; y += 128) g.fillRect(w / 2 - 6, y, 12, 70);
  }, { repeat: [1, 1] });
}

export function shortsTexture() {
  return canvasTex('shorts', 512, 256, (g, w, h) => {
    g.fillStyle = '#5cc84b'; g.fillRect(0, 0, w, h);
    const rng = new RNG(3);
    // subtle fabric stripes
    for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(40,120,40,0.08)'; g.fillRect(x, 0, 2, h); }
    for (let i = 0; i < 26; i++) {
      const x = (i % 9) * (w / 9) + rng.float(-8, 8) + (Math.floor(i / 9) % 2) * 28;
      const y = Math.floor(i / 9) * (h / 3) + 42 + rng.float(-10, 10);
      for (const ox of [-w, 0, w]) flower(g, x + ox, y, rng.float(17, 23), 5, '#9d5bd2', '#e6c3ff', rng.float(0, 6), '#5a2a86');
    }
  });
}

export function pineappleTexture() {
  return canvasTex('pineapple', 512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#ffb43a'); grd.addColorStop(1, '#f59a1b');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const n = 8, cell = w / n;
    g.strokeStyle = '#b8621a'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = -n; i <= n * 2; i++) {
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell + h, h); g.stroke();
      g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell - h, h); g.stroke();
    }
    // small spikes / dots in each diamond
    g.fillStyle = '#8a4410';
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = i * cell, y = j * cell + cell / 2;
      g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + cell / 2, y - cell / 2, 6, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(255,240,170,0.35)';
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      g.beginPath(); g.arc(i * cell + 9, j * cell + cell / 2 - 7, 5, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [3, 2] });
}

export function stoneTexture() {
  return canvasTex('stone', 256, 256, (g, w, h) => {
    g.fillStyle = '#8fb1c2'; g.fillRect(0, 0, w, h);
    const rng = new RNG(21);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rng.chance(0.5) ? 'rgba(90,120,140,0.35)' : 'rgba(200,225,235,0.35)';
      const r = rng.float(1, 4);
      g.beginPath(); g.arc(rng.float(0, w), rng.float(0, h), r, 0, Math.PI * 2); g.fill();
    }
  }, { repeat: [2, 2] });
}

export function rockTexture() {
  return canvasTex('rock', 256, 256, (g, w, h) => {
    g.fillStyle = '#a0622f'; g.fillRect(0, 0, w, h);
    const rng = new RNG(8);
    for (let i = 0; i < 60; i++) {
      const x = rng.float(0, w), y = rng.float(0, h), r = rng.float(6, 26);
      g.fillStyle = rng.chance(0.5) ? 'rgba(110,60,25,0.35)' : 'rgba(190,130,80,0.3)';
      g.beginPath(); g.ellipse(x, y, r, r * rng.float(0.5, 1), rng.float(0, 3), 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(70,40,20,0.35)'; g.fillRect(rng.float(0, w), rng.float(0, h), 2, 2); }
  }, { repeat: [2, 1] });
}

/** Transparent sky texture with the iconic "sky flower" shapes (tileable horizontally). */
export function skyFlowersTexture() {
  return canvasTex('skyflowers', 2048, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rng = new RNG(77);
    const cols = [['#bff5e8', '#7fe0c9'], ['#f9c6e8', '#f08fca'], ['#d2c6ff', '#a593f5'], ['#fff3a6', '#ffd85c'], ['#b8ecff', '#6fd0f5']];
    for (let i = 0; i < 46; i++) {
      const [pc, cc] = rng.pick(cols);
      const x = rng.float(0, w), y = rng.float(h * 0.06, h * 0.9);
      const r = rng.float(40, 110) * (0.6 + (y / h) * 0.6);
      g.globalAlpha = rng.float(0.55, 0.85);
      for (const ox of [-w, 0, w]) flower(g, x + ox, y, r, rng.pick([5, 6, 6, 7]), pc, cc, rng.float(0, 6));
    }
    g.globalAlpha = 1;
  }, { repeat: [1, 1] });
}

export function splatTexture() {
  return canvasTex('splat', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rng = new RNG(42);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 58 + rng.float(-14, 18) + (i % 3 === 0 ? rng.float(10, 26) : 0);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
    for (let i = 0; i < 16; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(70, 118), r = rng.float(5, 14);
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2); g.fill();
      // streak
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50);
      g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.lineWidth = r * 0.9; g.strokeStyle = '#fff'; g.stroke();
    }
  }, { srgb: false });
}

export function glowTexture() {
  return canvasTex('glow', 128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }, { srgb: false });
}

export function bubbleTexture() {
  return canvasTex('bubble', 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
    const grd = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.42);
    grd.addColorStop(0, 'rgba(220,250,255,0.08)'); grd.addColorStop(0.85, 'rgba(220,250,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0.9)');
    g.fillStyle = grd; g.fill();
    g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
    g.beginPath(); g.ellipse(w * 0.37, h * 0.35, w * 0.1, w * 0.06, -0.7, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
  }, { srgb: false });
}

export function rayTexture() {
  return canvasTex('ray', 64, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const grd2 = g.createLinearGradient(0, 0, w, 0);
    grd2.addColorStop(0, 'rgba(0,0,0,1)'); grd2.addColorStop(0.5, 'rgba(0,0,0,0)'); grd2.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = grd2; g.fillRect(0, 0, w, h);
  }, { srgb: false });
}

/** Comic burst text ("POW!") as a texture. Not cached per call (few unique words). */
export function comicTexture(word, fill = '#ffe14d', stroke = '#3a0d0d', burst = '#ff4d4d') {
  return canvasTex(`comic-${word}-${fill}-${burst}`, 256, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // spiky burst
    const rng = new RNG(word.length * 13 + word.charCodeAt(0));
    g.beginPath();
    const n = 18;
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 76 + rng.float(-6, 8) : 50;
      const x = w / 2 + Math.cos(a) * r * 1.45, y = h / 2 + Math.sin(a) * r * 0.95;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fillStyle = burst; g.fill(); g.lineWidth = 6; g.strokeStyle = stroke; g.stroke();
    g.font = '900 54px "Luckiest Guy", "Impact", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = stroke; g.strokeText(word, w / 2, h / 2 + 4);
    g.fillStyle = fill; g.fillText(word, w / 2, h / 2 + 4);
  });
}

/** Speech/emote bubble text ("!", "?!", "HELP!"). */
export function emoteTexture(text, bg = '#ffffff', fg = '#222') {
  return canvasTex(`emote-${text}-${bg}`, 256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = bg; g.strokeStyle = '#222'; g.lineWidth = 6;
    const r = 30;
    g.beginPath();
    g.moveTo(20 + r, 10); g.lineTo(w - 20 - r, 10); g.quadraticCurveTo(w - 20, 10, w - 20, 10 + r);
    g.lineTo(w - 20, 90 - r); g.quadraticCurveTo(w - 20, 90, w - 20 - r, 90);
    g.lineTo(w / 2 + 16, 90); g.lineTo(w / 2, 118); g.lineTo(w / 2 - 16, 90);
    g.lineTo(20 + r, 90); g.quadraticCurveTo(20, 90, 20, 90 - r); g.lineTo(20, 10 + r); g.quadraticCurveTo(20, 10, 20 + r, 10);
    g.closePath(); g.fill(); g.stroke();
    g.font = '900 52px "Luckiest Guy", "Impact", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = fg; g.fillText(text, w / 2, 54);
  });
}

export function clearTextureCache() { cache.forEach((t) => t.dispose()); cache.clear(); }
