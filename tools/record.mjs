// Records a short real-time gameplay video (WebM, Playwright recordVideo) driven by a simple seeded bot:
// walk through town, fight fish (punch combos, spin, slam), trigger Devil Mode, police chase.
// Usage: node tools/record.mjs <outDir> [seconds] [--dist]
import { chromium } from 'playwright';
import { startServer, openGame } from '../tests/e2e/lib.mjs';
import fs from 'node:fs';
const outDir = process.argv[2] || 'research/evidence/recordings';
const secs = Number(process.argv.find((a, i) => i > 2 && /^\d+$/.test(a)) || 40);
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: outDir, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
try {
  await openGame(page, srv.url);
  await page.waitForTimeout(2500); // title screen
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.evaluate(() => {
    const g = window.__GAME__, game = g.game;
    let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const t0 = performance.now();
    const tick = () => {
      if (game.state !== 'playing') { if (game.state === 'gameover') g.restart(); setTimeout(tick, 200); return; }
      const t = (performance.now() - t0) / 1000;
      if (t > 14 && t < 15 && game.rules.devilMeter < 100) game.rules.devilMeter = 100; // showcase Devil Mode once
      const p = game.player.pos; let best = null, bd = 1e9;
      for (const n of game.npcs.list) { if (!n.alive) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < bd) { bd = d; best = n; } }
      const inp = { forward: 0, right: 0, run: false };
      if (best) { const dx = best.pos.x - p.x, dz = best.pos.z - p.z; const want = Math.atan2(-dx, -dz); let d = want - game.camCtl.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); game.camCtl.yaw += d * 0.35; inp.forward = bd > 1.7 ? 1 : 0; inp.run = bd > 5; }
      const r = rnd();
      if (bd < 2.3) { if (r < 0.6) inp.attack = true; else if (r < 0.8) inp.spin = true; else { inp.jump = true; setTimeout(() => g.setInput({ slam: true }), 260); } }
      if (game.rules.devilMeter >= 100) inp.devil = true;
      g.setInput(inp);
      setTimeout(tick, 200);
    };
    tick();
  });
  await page.waitForTimeout(secs * 1000);
} finally {
  const video = page.video();
  await ctx.close();
  const p = video ? await video.path() : null;
  let final = null;
  if (p) { final = `${outDir}/gameplay_${new Date().toISOString().replace(/[:.]/g, '-')}.webm`; fs.renameSync(p, final); }
  console.log(JSON.stringify({ video: final, seconds: secs, errors }));
  await browser.close(); await srv.close();
}
