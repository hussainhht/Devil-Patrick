// Benchmark following the AC-FINAL performance protocol (condition 4b):
//  - two scenes: "ordinary" (natural population from game start, seeded bot roaming and fighting) and
//    "busiest" (the busiest natural scene, reproducibly staged: the natural maximum of ~45 fish -
//    14 citizens, 2 toughs, 5 police, 24 corpses - within 4-12 m of the player, heat 5, bot fighting);
//  - 3 runs per scene, each in a fresh browser (cold), 30 s warm-up, then 60 s of raw
//    requestAnimationFrame intervals; per-run stats, and the median of the run values;
//  - cold navigation-to-interactive time for every run (navigation start -> window.__READY__);
//  - JS heap after forced GC across five play -> main menu -> play restarts in one session;
//  - 1280x720, device pixel ratio 1, production build by default.
// Everything raw is kept in the output JSON together with the git SHA and the bundle SHA-256.
// Usage: node tools/bench.mjs <outDir> [--dev] [--runs=3] [--warmup=30] [--sample=60] [--restarts=5]
import { startServer, launch, openGame, root } from '../tests/e2e/lib.mjs';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2] || 'research/evidence/test-outputs/bench';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? +a.split('=')[1] : d; };
const dist = !process.argv.includes('--dev');
const RUNS = arg('runs', 3), WARMUP = arg('warmup', 30), SAMPLE = arg('sample', 60), RESTARTS = arg('restarts', 5);
const WIDTH = 1280, HEIGHT = 720;
fs.mkdirSync(outDir, { recursive: true });

const git = (args) => (spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout || '').trim();
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const bundle = (() => {
  const dir = path.join(root, 'dist/assets');
  if (!dist || !fs.existsSync(dir)) return null;
  const js = fs.readdirSync(dir).filter((f) => /^index-.*\.js$/.test(f));
  return js.map((f) => ({ file: `dist/assets/${f}`, sha256: sha256(path.join(dir, f)), bytes: fs.statSync(path.join(dir, f)).size }));
})();
const result = {
  tool: 'tools/bench.mjs', startedUtc: new Date().toISOString(),
  source: { head: git(['rev-parse', 'HEAD']), uncommitted: git(['status', '--short', '--', 'src', 'index.html', 'public']).split('\n').filter(Boolean) },
  build: dist ? 'production (vite preview of dist/)' : 'dev server', bundle,
  protocol: { runsPerScene: RUNS, warmupSec: WARMUP, sampleSec: SAMPLE, restarts: RESTARTS, viewport: `${WIDTH}x${HEIGHT}`, threshold: 'busiest-scene p95 frame interval < 33.4 ms (AC-02 cond. 4)' },
  runs: [],
};

const stats = (f) => {
  const s = [...f].sort((a, b) => a - b), n = s.length;
  const q = (k) => s[Math.min(n - 1, Math.floor(k * n))];
  const sum = f.reduce((a, b) => a + b, 0);
  return { frames: n, seconds: +(sum / 1000).toFixed(2), meanFps: +(1000 * n / sum).toFixed(2), p50: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), p99: +q(0.99).toFixed(2), max: +s[n - 1].toFixed(2), over25: f.filter((x) => x > 25).length, over33_4: f.filter((x) => x >= 33.4).length, over50: f.filter((x) => x > 50).length };
};
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

// In-page bot (seeded) shared by both scenes. Busiest: holds HP at 100 so the scene cannot end.
// anchor (busiest): only targets within 8 m of the staged centre are chased; with none, the player walks
// back to the centre and pans the camera across the scene, so the crowd stays in view.
async function startBot(page, { seed, holdHp, anchor = null }) {
  await page.evaluate(([seed0, hold, anchor]) => {
    const g = window.__GAME__, game = g.game;
    let seed = seed0; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const B = window.__BENCH__ = { frames: null, timeline: [], restarts: 0, stop: false };
    const tick = () => {
      if (B.stop) return;
      if (game.state === 'gameover') { B.restarts++; g.restart(); }
      if (game.state === 'paused') g.resume();
      if (hold) game.player.hp = 100; // PLAYER.maxHp
      const p = game.player.pos;
      let best = null, bd = 1e9;
      for (const n of game.npcs.list) { if (!n.alive) continue; if (anchor && Math.hypot(n.pos.x - anchor.x, n.pos.z - anchor.z) > 8) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < bd) { bd = d; best = n; } }
      const r = rnd();
      const inp = { forward: 0, right: 0, run: false };
      if (anchor && !best) {
        const dx = anchor.x - p.x, dz = anchor.z - p.z, d = Math.hypot(dx, dz);
        if (d > 1.5) { game.camCtl.yaw = Math.atan2(-dx, -dz); inp.forward = 1; } else game.camCtl.yaw += 0.25;
      } else if (best && bd < 40) {
        game.camCtl.yaw = Math.atan2(-(best.pos.x - p.x), -(best.pos.z - p.z)); // camera forward points at the target
        inp.forward = bd > 1.6 ? 1 : 0; inp.run = bd > 6;
      } else { inp.forward = 1; inp.right = r < 0.5 ? -0.5 : 0.5; inp.run = true; }
      if (bd < 2.2) { if (r < 0.6) inp.attack = true; else if (r < 0.8) inp.spin = true; else inp.jump = true; }
      if (game.rules.devilMeter >= 100 && r < 0.5) inp.devil = true;
      g.setInput(inp);
      setTimeout(tick, 220);
    };
    tick();
    // 1 Hz scene timeline: population, view, renderer counters
    const sample = () => {
      if (B.stop) return;
      const list = game.npcs.list;
      const fx = g.fxStats(), pf = g.perf();
      B.timeline.push({ t: +(performance.now() / 1000).toFixed(1), npcs: list.length, alive: list.filter((n) => n.alive).length, corpses: list.filter((n) => !n.alive).length, police: list.filter((n) => n.alive && n.type === 'police').length, inView: list.filter((n) => (n.lod ?? 0) < 3).length, heat: game.rules.heatLevel, particles: fx.particles, decals: fx.decals, calls: pf.calls, triangles: pf.triangles, heapMB: pf.heapMB && +pf.heapMB.toFixed(1), state: game.state });
      setTimeout(sample, 1000);
    };
    sample();
  }, [seed, holdHp, anchor]);
}

async function stageBusiest(page) {
  return page.evaluate(() => {
    const g = window.__GAME__, game = g.game, cfg = { citizens: 14, toughs: 2, police: 5, corpses: 24 };
    g.clearNpcs();
    g.teleport(0, 6, Math.PI);
    const p = game.player.pos, ring = (i, k, r0, r1) => { const a = (i / k) * Math.PI * 2 + 0.3; const d = r0 + ((i * 7) % 5) / 4 * (r1 - r0); return [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d]; };
    let placed = 0;
    const put = (type, i, k, r0, r1) => { for (let tries = 0; tries < 8; tries++) { const [x, z] = ring(i + tries * 0.37, k, r0, r1); if (!g.blocked(x, z, 0.6)) { const id = g.spawn(type, x, z); placed++; return game.npcs.list.find((n) => n.id === id); } } return null; };
    for (let i = 0; i < cfg.corpses; i++) { const n = put('citizen', i, cfg.corpses, 5, 12); if (n) n.takeHit({ damage: 9999, knock: { x: 0, y: 0, z: 0 }, attack: null, from: null }); }
    for (let i = 0; i < cfg.citizens; i++) put('citizen', i, cfg.citizens, 4, 10);
    for (let i = 0; i < cfg.toughs; i++) { const n = put('tough', i, cfg.toughs, 5, 8); if (n) { n.aggro = true; n.setState('chase'); } }
    for (let i = 0; i < cfg.police; i++) { const n = put('police', i, cfg.police, 7, 11); if (n) { n.aggro = true; n.setState('chase'); } }
    game.rules.heat = 999; // heat level 5 keeps the police at their natural maximum of 5
    return { placed, npcs: game.npcs.list.length, heat: game.rules.heatLevel, centre: { x: p.x, z: p.z } };
  });
}

async function oneRun(scene, run) {
  const srv = await startServer({ dist });
  const { browser, page, errors } = await launch({ width: WIDTH, height: HEIGHT });
  const rec = { sceneName: scene, run, chrome: browser.version(), errors: [] };
  try {
    rec.harnessLoadMs = await openGame(page, srv.url);
    rec.coldLaunch = await page.evaluate(() => { const nav = performance.getEntriesByType('navigation')[0]; return { navToReadyMs: +(window.__READY_AT__ ?? performance.now()).toFixed(1), domContentLoadedMs: +nav.domContentLoadedEventEnd.toFixed(1), loadEventMs: +nav.loadEventEnd.toFixed(1), readyMarkKnown: window.__READY_AT__ !== undefined, transferKB: +(performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0) / 1024).toFixed(1) }; });
    rec.devicePixelRatio = await page.evaluate(() => window.devicePixelRatio);
    await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
    await page.waitForTimeout(300);
    rec.staging = scene === 'busiest' ? await stageBusiest(page) : { npcs: await page.evaluate(() => window.__GAME__.game.npcs.list.length) };
    await startBot(page, { seed: 1000 + run, holdHp: scene === 'busiest', anchor: scene === 'busiest' ? rec.staging.centre : null });
    await page.waitForTimeout(WARMUP * 1000);
    await page.evaluate(() => { const B = window.__BENCH__; B.sampleFrom = B.timeline.length; B.frames = []; let last = performance.now(); const raf = (t) => { B.frames.push(t - last); last = t; if (!B.stop) requestAnimationFrame(raf); }; requestAnimationFrame((t) => { last = t; requestAnimationFrame(raf); }); });
    await page.waitForTimeout(SAMPLE * 1000);
    const raw = await page.evaluate(() => { const B = window.__BENCH__; B.stop = true; return { frames: B.frames.map((x) => +x.toFixed(3)), timeline: B.timeline, sampleFrom: B.sampleFrom, restarts: B.restarts }; });
    await page.screenshot({ path: `${outDir}/bench_${scene}_run${run}.png` });
    const tl = raw.timeline.slice(raw.sampleFrom);
    rec.rawFrameIntervalsMs = raw.frames;
    rec.stats = stats(raw.frames);
    rec.population = { npcsMin: Math.min(...tl.map((s) => s.npcs)), npcsMax: Math.max(...tl.map((s) => s.npcs)), npcsMean: +(tl.reduce((a, s) => a + s.npcs, 0) / tl.length).toFixed(1), inViewMean: +(tl.reduce((a, s) => a + s.inView, 0) / tl.length).toFixed(1), policeMax: Math.max(...tl.map((s) => s.police)), callsMean: Math.round(tl.reduce((a, s) => a + s.calls, 0) / tl.length), trianglesMean: Math.round(tl.reduce((a, s) => a + s.triangles, 0) / tl.length), restarts: raw.restarts };
    rec.timeline = raw.timeline;
  } catch (e) { rec.exception = String(e).slice(0, 800); }
  rec.errors = errors.slice(0, 10);
  await browser.close(); await srv.close();
  return rec;
}

async function restartMemory() {
  const srv = await startServer({ dist });
  const { browser, page, errors } = await launch({ width: WIDTH, height: HEIGHT });
  const cdp = await page.context().newCDPSession(page);
  const gcHeap = async () => { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(200); return page.evaluate(() => ({ heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2), geometries: window.__GAME__.game.renderer.info.memory.geometries, textures: window.__GAME__.game.renderer.info.memory.textures, npcs: window.__GAME__.game.npcs.list.length })); };
  const rec = { cycles: [], errors: [] };
  try {
    await openGame(page, srv.url);
    rec.atMenu = await gcHeap();
    for (let i = 1; i <= RESTARTS; i++) {
      await page.evaluate(() => window.__GAME__.start());
      await startBot(page, { seed: 77 + i, holdHp: false });
      await page.waitForTimeout(12000);
      await page.evaluate(() => { window.__BENCH__.stop = true; window.__GAME__.setInput({}); window.__GAME__.menu(); });
      await page.waitForTimeout(300);
      rec.cycles.push({ cycle: i, ...(await gcHeap()) });
    }
    const h = rec.cycles.map((c) => c.heapMB);
    rec.heapDeltaCycle2to5MB = h.length >= 5 ? +(h[4] - h[1]).toFixed(2) : null;
  } catch (e) { rec.exception = String(e).slice(0, 800); }
  rec.errors = errors.slice(0, 10);
  await browser.close(); await srv.close();
  return rec;
}

for (const scene of ['ordinary', 'busiest']) {
  for (let run = 1; run <= RUNS; run++) {
    console.log(`[bench] ${scene} run ${run}/${RUNS} (${WARMUP}s warm-up + ${SAMPLE}s sample)`);
    const r = await oneRun(scene, run);
    result.runs.push(r);
    console.log(`[bench]   ${JSON.stringify(r.stats)} npcs ${r.population?.npcsMin}-${r.population?.npcsMax} load ${r.coldLaunch?.navToReadyMs} ms${r.exception ? ` EXC ${r.exception}` : ''}`);
  }
}
console.log('[bench] restart memory');
result.restartMemory = await restartMemory();

const summary = {};
for (const scene of ['ordinary', 'busiest']) {
  const rs = result.runs.filter((r) => r.sceneName === scene && r.stats);
  const m = (k) => +median(rs.map((r) => r.stats[k])).toFixed(2);
  summary[scene] = {
    runs: rs.length, framesPerRun: rs.map((r) => r.stats.frames),
    medianOfRuns: { meanFps: m('meanFps'), p50: m('p50'), p95: m('p95'), p99: m('p99'), max: m('max'), over33_4: m('over33_4'), over50: m('over50') },
    perRunP95: rs.map((r) => r.stats.p95), npcsRange: [Math.min(...rs.map((r) => r.population.npcsMin)), Math.max(...rs.map((r) => r.population.npcsMax))],
  };
}
const loads = result.runs.map((r) => r.coldLaunch?.navToReadyMs).filter((x) => x != null);
summary.coldLaunchNavToReadyMs = { samples: loads, median: median(loads), min: Math.min(...loads), max: Math.max(...loads) };
summary.restartHeapMB = result.restartMemory.cycles.map((c) => c.heapMB);
summary.restartHeapDeltaCycle2to5MB = result.restartMemory.heapDeltaCycle2to5MB;
summary.busiestP95Below33_4 = summary.busiest.medianOfRuns.p95 < 33.4;
summary.errors = result.runs.reduce((a, r) => a + r.errors.length, 0) + result.restartMemory.errors.length;
result.summary = summary;
result.finishedUtc = new Date().toISOString();
fs.writeFileSync(path.join(outDir, 'bench.json'), `${JSON.stringify(result)}\n`);
fs.writeFileSync(path.join(outDir, 'bench_summary.json'), `${JSON.stringify({ source: result.source, bundle: result.bundle, protocol: result.protocol, chrome: result.runs[0]?.chrome, summary, runs: result.runs.map((r) => ({ scene: r.sceneName, run: r.run, stats: r.stats, population: r.population, coldLaunch: r.coldLaunch, dpr: r.devicePixelRatio, errors: r.errors.length, exception: r.exception })) }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
