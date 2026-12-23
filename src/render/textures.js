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

export function sandTexture() {
  return canvasTex('sand', 512, 512, (g, w, h) => {
    g.fillStyle = '#ebd193'; g.fillRect(0, 0, w, h);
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
    g.fillStyle = '#9894ab'; g.fillRect(0, 0, w, h);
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

/** Wrestling trunks: deep purple with orange flames along the hem and a gold waistband. */
export function trunksTexture() {
  return canvasTex('trunks', 512, 256, (g, w, h) => {
    g.fillStyle = '#3b1f5e'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(x, 0, 3, h); }
    // flames licking up from the hem (texture v = 0 is the hem)
    const rng = new RNG(3);
    for (const [col, scale] of [['#ff5a1f', 1], ['#ffb020', 0.62]]) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) {
        const tip = h - (70 + rng.float(0, 60)) * scale;
        g.quadraticCurveTo(x + 8, h - 20 * scale, x + 16, tip);
        g.quadraticCurveTo(x + 22, h - 26 * scale, x + 32, h - 6 * scale);
      }
      g.lineTo(w, h); g.closePath(); g.fill();
    }
    // gold waistband + white piping
    g.fillStyle = '#f2b630'; g.fillRect(0, 0, w, 40);
    g.fillStyle = '#fff4c9'; g.fillRect(0, 40, w, 6);
    g.fillStyle = '#c98a10'; for (let x = 10; x < w; x += 64) g.fillRect(x, 12, 30, 14);
  });
}

/** Conch-shell house skin: cream to peach with diagonal coral bands (spirals on a lathe). */
export function shellTexture() {
  return canvasTex('shell', 512, 512, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#f4b49a'); grd.addColorStop(1, '#fff0dc');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let i = -6; i < 12; i++) {
      g.strokeStyle = i % 2 ? 'rgba(232,120,98,0.55)' : 'rgba(250,196,160,0.6)';
      g.lineWidth = i % 2 ? 22 : 10;
      g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + h * 0.75, 0); g.stroke();
    }
    const rng = new RNG(9);
    for (let i = 0; i < 260; i++) { g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.35)' : 'rgba(190,100,80,0.18)'; g.beginPath(); g.arc(rng.float(0, w), rng.float(0, h), rng.float(1.5, 4), 0, Math.PI * 2); g.fill(); }
  }, { repeat: [2, 2] });
}

/** Transparent sky layer: the water surface seen from below - soft caustic light network and glints. */
export function skySurfaceTexture() {
  return canvasTex('skysurface', 2048, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rng = new RNG(77);
    // soft drifting light pools
    for (let i = 0; i < 70; i++) {
      const x = rng.float(0, w), y = rng.float(0, h * 0.85), r = rng.float(60, 190);
      for (const ox of [-w, 0, w]) {
        const grd = g.createRadialGradient(x + ox, y, 0, x + ox, y, r);
        grd.addColorStop(0, 'rgba(225,255,255,0.32)'); grd.addColorStop(1, 'rgba(225,255,255,0)');
        g.fillStyle = grd; g.fillRect(x + ox - r, y - r, r * 2, r * 2);
      }
    }
    // caustic cell network (jittered grid, wobbly polylines)
    g.lineJoin = 'round'; g.lineCap = 'round';
    const cols = 26, rows = 12, cw = w / cols, ch = h / rows;
    const pts = [];
    for (let j = 0; j <= rows; j++) { pts.push([]); for (let i = 0; i <= cols; i++) pts[j].push([i * cw + rng.float(-cw * 0.35, cw * 0.35), j * ch + rng.float(-ch * 0.35, ch * 0.35)]); }
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { if (i === cols) pts[j][i][0] = pts[j][0][0] + w; }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i];
      const fade = 1 - j / rows;
      g.strokeStyle = `rgba(240,255,255,${0.45 * fade})`; g.lineWidth = rng.float(3, 7) * (0.6 + fade);
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2 + rng.float(-14, 14), (a[1] + b[1]) / 2 + rng.float(-14, 14), b[0], b[1]); g.stroke();
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + c[0]) / 2 + rng.float(-14, 14), (a[1] + c[1]) / 2 + rng.float(-14, 14), c[0], c[1]); g.stroke();
    }
    // a few bright glints
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(rng.float(0, w), rng.float(0, h * 0.6), rng.float(1.5, 4), 0, Math.PI * 2); g.fill(); }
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

/** Emoji icon for a mutation shell. */
export function iconTexture(icon) {
  return canvasTex(`icon-${icon}`, 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = '92px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.fillText(icon, w / 2, h / 2 + 6);
  });
}

/** Spiral arms for the whirlpool disc (additive). */
export function swirlTexture() {
  return canvasTex('swirl', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.translate(w / 2, h / 2); g.lineCap = 'round';
    for (let arm = 0; arm < 5; arm++) {
      for (let i = 0; i < 60; i++) {
        const k = i / 60, a = arm * Math.PI * 0.4 + k * 3.6, r = 10 + k * 112;
        const k2 = (i + 1) / 60, a2 = arm * Math.PI * 0.4 + k2 * 3.6, r2 = 10 + k2 * 112;
        g.strokeStyle = `rgba(255,255,255,${0.75 * Math.sin(k * Math.PI)})`; g.lineWidth = 3 + k * 11;
        g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); g.stroke();
      }
    }
  });
}
