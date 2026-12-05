// Recovered verbatim from the lead session transcript (tool call at 2026-12-05T16:00:17Z). The file was run from the repo root as _uncapped.mjs and then deleted;
// it is kept here as evidence of the method only. Invocation that followed the heredoc:
// node _uncapped.mjs; rm _uncapped.mjs
import { chromium } from 'playwright';
import { startServer, openGame } from './tests/e2e/lib.mjs';
import fs from 'node:fs';
const srv = await startServer({ dist: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const out = { note: 'Uncapped frame rate: Chrome --disable-gpu-vsync --disable-frame-rate-limit, production build, 1280x720, quality high', scenes: [] };
await openGame(page, srv.url); await page.click('[data-testid=btn-play]'); await page.waitForTimeout(1500);
for (const sc of [{ name: 'town, 16 NPCs, running', crowd: 0 }, { name: 'crowd: +40 NPCs around player, fighting', crowd: 40 }]) {
  const r = await page.evaluate(async (sc) => {
    const g = window.__GAME__, game = g.game;
    g.teleport(0, 8, Math.PI);
    for (let i = 0; i < sc.crowd; i++) { const a = i / sc.crowd * 6.28; g.spawn('citizen', Math.sin(a) * (4 + i % 5), 3 + Math.cos(a) * (4 + i % 5)); }
    let t0 = performance.now(), frames = [], last = t0, k = 0;
    await new Promise((res) => { const f = (t) => { frames.push(t - last); last = t; k++; g.setInput({ forward: 1, run: true, attack: k % 20 === 0 }); game.camCtl.yaw += 0.01; if (t - t0 < 10000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    g.setInput(null);
    frames = frames.slice(20).sort((a, b) => a - b); const q = (p) => +frames[Math.floor(p * (frames.length - 1))].toFixed(2);
    return { frames: frames.length, avgFps: +(1000 / (frames.reduce((a, b) => a + b, 0) / frames.length)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), npcs: game.npcs.list.length, calls: game.renderer.info.render.calls, triangles: game.renderer.info.render.triangles };
  }, sc);
  out.scenes.push({ ...sc, ...r });
}
fs.writeFileSync('research/evidence/performance-data/P03_uncapped_dist.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2)); await browser.close(); await srv.close();
