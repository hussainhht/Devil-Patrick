// Performance probe: real-time (not manual) play for N seconds with the player running in circles and attacking.
// Reports fps percentiles from requestAnimationFrame deltas, renderer.info and a per-object triangle breakdown.
// Usage: node tools/perf.mjs <out.json> [seconds] [--dist] [--width=1280 --height=720] [--quality=high]
import { startServer, launch, openGame } from '../tests/e2e/lib.mjs';
import fs from 'node:fs';
const out = process.argv[2] || 'perf.json';
const secs = +(process.argv[3] || 12);
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const width = +arg('width', 1280), height = +arg('height', 720), quality = arg('quality', '');
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors } = await launch({ width, height });
const res = { width, height, secs, dist: process.argv.includes('--dist') };
try {
  res.loadMs = await openGame(page, srv.url);
  if (quality) await page.evaluate((q) => window.__GAME__.setQuality(q), quality);
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(1500);
  res.breakdown = await page.evaluate(() => {
    const g = window.__GAME__.game; const rows = {};
    g.scene.traverse((o) => {
      if (!o.isMesh && !o.isPoints) return;
      if (!o.visible) return;
      const geo = o.geometry; if (!geo) return;
      const idx = geo.index ? geo.index.count : geo.attributes.position.count;
      const inst = o.isInstancedMesh ? o.count : 1;
      const tris = o.isPoints ? 0 : Math.round(idx / 3) * inst;
      let top = o; while (top.parent && top.parent !== g.scene) top = top.parent;
      const key = (top.name || top.type) + (o.userData.isOutline ? ' [outline]' : '');
      const r = rows[key] || (rows[key] = { tris: 0, meshes: 0, shadow: 0 });
      r.tris += tris; r.meshes++; if (o.castShadow) r.shadow += tris;
    });
    return Object.entries(rows).sort((a, b) => b[1].tris - a[1].tris).slice(0, 30);
  });
  await page.evaluate(() => { window.__frames = []; let last = performance.now(); const f = (t) => { window.__frames.push(t - last); last = t; if (window.__frames.length < 100000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < secs * 1000) {
    const a = k * 0.7;
    await page.evaluate(([fx, rx, atk]) => window.__GAME__.setInput({ forward: fx, right: rx, run: true, attack: atk }), [Math.cos(a), Math.sin(a), k % 3 === 0]);
    await page.waitForTimeout(250); k++;
  }
  await page.evaluate(() => window.__GAME__.setInput({ forward: 0, right: 0, run: false }));
  const frames = await page.evaluate(() => window.__frames.slice(10));
  const sorted = [...frames].sort((a, b) => a - b);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
  res.frames = frames.length; res.avgFps = 1000 / avg; res.p50ms = pct(0.5); res.p95ms = pct(0.95); res.p99ms = pct(0.99); res.maxMs = sorted[sorted.length - 1];
  res.perf = await page.evaluate(() => window.__GAME__.perf());
  res.npcs = await page.evaluate(() => window.__GAME__.npcs().length);
  res.rules = await page.evaluate(() => window.__GAME__.rules());
} catch (e) { res.exception = String(e).slice(0, 800); }
res.errors = errors.slice(0, 10);
fs.writeFileSync(out, JSON.stringify(res, null, 2));
console.log(JSON.stringify({ ...res, breakdown: undefined }, null, 2));
console.log(res.breakdown?.map(([k, v]) => `${String(v.tris).padStart(8)} tris ${String(v.meshes).padStart(4)} meshes  ${k}`).join('\n'));
await browser.close(); await srv.close();
