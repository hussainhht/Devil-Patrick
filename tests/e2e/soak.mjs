// Soak test (AC-02 condition 4): real-time mixed play for N seconds (default 300) driven by an
// in-page bot (seeded), plus 3 crowded samples (20 extra NPCs around the player).
// Records frame-time percentiles, heap trend, restarts, NPC/FX counts, page errors and screenshots.
// Usage: node tests/e2e/soak.mjs <outDir> [seconds] [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';

const outDir = process.argv[2] || 'research/evidence/test-outputs/soak';
const secs = Number(process.argv.find((a, i) => i > 2 && /^\d+$/.test(a)) || 300);
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();
const G = (fn, arg) => page.evaluate(fn, arg);
const result = { secs, dist: process.argv.includes('--dist'), startedUtc: new Date().toISOString() };

try {
  await openGame(page, srv.url);
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(500);
  await G(() => {
    const g = window.__GAME__, game = g.game;
    g.setManual(false);
    let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const S = window.__SOAK__ = { frames: [], heap: [], restarts: 0, actions: {}, maxNpcs: 0, maxParticles: 0, maxDecals: 0, states: {}, stop: false };
    let last = performance.now();
    const raf = (t) => { S.frames.push(t - last); last = t; if (!S.stop) requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    const tick = () => {
      if (S.stop) return;
      S.states[game.state] = (S.states[game.state] || 0) + 1;
      if (game.state === 'gameover') { S.restarts++; g.restart(); }
      if (game.state === 'paused') g.resume();
      const p = game.player.pos;
      let best = null, bd = 1e9;
      for (const n of game.npcs.list) { if (!n.alive) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < bd) { bd = d; best = n; } }
      const r = rnd();
      const inp = { forward: 0, right: 0, run: false };
      if (best && bd < 40) {
        const dx = best.pos.x - p.x, dz = best.pos.z - p.z;
        game.camCtl.yaw = Math.atan2(-dx, -dz); // camera forward (-sin, -cos) points at the target
        inp.forward = bd > 1.6 ? 1 : 0; inp.run = bd > 6;
      } else { inp.forward = 1; inp.right = r < 0.5 ? -0.5 : 0.5; inp.run = true; }
      let act = 'move';
      if (bd < 2.2) { act = r < 0.55 ? 'attack' : r < 0.75 ? 'spin' : r < 0.85 ? 'jumpslam' : 'attack'; }
      else if (r < 0.06) act = 'jump';
      if (game.rules.devilMeter >= 100 && r < 0.5) act = 'devil';
      if (act === 'attack') inp.attack = true;
      if (act === 'spin') inp.spin = true;
      if (act === 'jump' || act === 'jumpslam') inp.jump = true;
      if (act === 'devil') inp.devil = true;
      S.actions[act] = (S.actions[act] || 0) + 1;
      g.setInput(inp);
      if (act === 'jumpslam') setTimeout(() => g.setInput({ slam: true }), 250);
      const fx = g.fxStats();
      S.maxNpcs = Math.max(S.maxNpcs, game.npcs.list.length); S.maxParticles = Math.max(S.maxParticles, fx.particles); S.maxDecals = Math.max(S.maxDecals, fx.decals);
      setTimeout(tick, 220);
    };
    tick();
    const heap = () => { if (S.stop) return; S.heap.push({ t: Math.round(performance.now() / 1000), mb: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null }); setTimeout(heap, 10000); };
    heap();
  });

  const crowdAt = [0.2, 0.5, 0.8].map((f) => Math.round(secs * f));
  result.crowded = [];
  const t0 = Date.now();
  for (const at of crowdAt) {
    const wait = at * 1000 - (Date.now() - t0);
    if (wait > 0) await page.waitForTimeout(wait);
    const before = await G(() => window.__SOAK__.frames.length);
    await G(() => { const g = window.__GAME__, p = g.game.player.pos; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, d = 4 + (i % 4) * 1.5; g.spawn('citizen', p.x + Math.sin(a) * d, p.z + Math.cos(a) * d); } });
    await page.waitForTimeout(3000);
    const i = result.crowded.length + 1;
    await page.screenshot({ path: `${outDir}/soak_crowded_${i}.png` });
    const s = await G((b) => { const S = window.__SOAK__, f = S.frames.slice(b).sort((x, y) => x - y); const q = (k) => +f[Math.min(f.length - 1, Math.floor(k * f.length))].toFixed(2); const g = window.__GAME__; return { frames: f.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: +f[f.length - 1].toFixed(2), npcs: g.game.npcs.list.length, alive: g.game.npcs.list.filter((n) => n.alive).length, perf: g.perf() }; }, before);
    result.crowded.push({ atSec: at, ...s });
  }
  const remain = secs * 1000 - (Date.now() - t0);
  if (remain > 0) await page.waitForTimeout(remain);
  await page.screenshot({ path: `${outDir}/soak_end.png` });
  const fin = await G(() => {
    const S = window.__SOAK__; S.stop = true; window.__GAME__.setInput(null);
    const f = S.frames.slice(30).sort((a, b) => a - b); const q = (k) => +f[Math.min(f.length - 1, Math.floor(k * f.length))].toFixed(2);
    const g = window.__GAME__;
    return { frames: f.length, avgFps: +(1000 / (f.reduce((a, b) => a + b, 0) / f.length)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: +f[f.length - 1].toFixed(2), over50ms: f.filter((x) => x > 50).length, heap: S.heap, restarts: S.restarts, actions: S.actions, states: S.states, maxNpcs: S.maxNpcs, maxParticles: S.maxParticles, maxDecals: S.maxDecals, rules: g.rules(), fxStats: g.fxStats(), finalState: g.game.state, perf: g.perf() };
  });
  Object.assign(result, fin);
  const h = fin.heap.filter((x) => x.mb != null);
  result.heapGrowthMB = h.length >= 4 ? +(h.slice(-3).reduce((a, b) => a + b.mb, 0) / 3 - h.slice(1, 4).reduce((a, b) => a + b.mb, 0) / 3).toFixed(1) : null;
  result.pass = errors.length === 0 && fin.frames > secs * 30 && (fin.finalState === 'playing' || fin.finalState === 'gameover') && (fin.actions.attack || 0) > 50 && result.crowded.every((c) => c.p95 < 33.4);
} catch (e) {
  errors.push('soak exception: ' + (e.stack || e.message));
  result.pass = false;
} finally {
  result.endedUtc = new Date().toISOString();
  result.errors = errors; result.warnings = warnings;
  fs.writeFileSync(`${outDir}/soak.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ pass: result.pass, secs, avgFps: result.avgFps, p95: result.p95, p99: result.p99, max: result.max, restarts: result.restarts, heapGrowthMB: result.heapGrowthMB, crowded: result.crowded?.map((c) => ({ at: c.atSec, p95: c.p95, npcs: c.npcs })), errors: errors.length }, null, 2));
  await browser.close(); await srv.close();
  process.exitCode = result.pass ? 0 : 1;
}
