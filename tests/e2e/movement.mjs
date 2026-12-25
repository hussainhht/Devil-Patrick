// Movement and feel: dash, jump, camera follow, enemy steering and lunges at several frame rates, the boss
// shield phase, dialogue keys, HUD layout and inventory portraits after a knockout.
// Usage: node tests/e2e/movement.mjs [outDir] [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--')) || 'research/evidence/screenshots/movement';
mkdirSync(dir, { recursive: true });
const srv = await startServer({ dist: args.includes('--dist') });
const { browser, page, errors } = await launch();
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const run = (f, a) => page.evaluate(f, a);
const spread = (v) => Math.max(...v) - Math.min(...v);
try {
  await openGame(page, srv.url);
  await run(() => {
    const G = __GAME__, g = G.game;
    window.fresh = (mode = 'infinite', map = 'coral') => { g.settings.mode = mode; g.settings.map = map; g.settings.difficulty = 'normal'; G.start(); G.setManual(true); G.advance(0.1); g.npcs.clear(); g.director.phase = 'test'; };
    window.step = (sec, hz, each) => { for (let i = 0, n = Math.round(sec * hz); i < n; i++) { g.player.hp = g.player.maxHp; g.update(1 / hz); each?.(); } };
    // run f on endless flat ground
    window.flat = (f) => { const C = g.world.colliders; C.resolve = () => null; C.segmentT = () => 1; C.groundAt = () => 0; C.blocked = () => false; try { return f(); } finally { for (const k of ['resolve', 'segmentT', 'groundAt', 'blocked']) delete C[k]; } };
  });

  const dash = await run(() => { fresh(); return flat(() => [30, 60, 75, 144].map((hz) => {
    const p = g().player; __GAME__.teleport(-20, 0, 0); g().camCtl.yaw = -Math.PI / 2; __GAME__.setInput({ forward: 1, right: 0, run: true }); step(1, hz); p.dashCD = 0;
    const x = p.pos.x; let slowest = 99, last = x; g().input.touch.pressed.add('dash');
    step(0.6, hz, () => { slowest = Math.min(slowest, (p.pos.x - last) * hz); last = p.pos.x; });
    return { hz, dist: +(p.pos.x - x).toFixed(3), slowest: +slowest.toFixed(2), run: p.speed };
  })); function g() { return __GAME__.game; } });
  check('a dash covers the same distance at any frame rate', spread(dash.map((d) => d.dist)) < 0.25, dash);
  check('running out of a dash does not stop dead', dash.every((d) => d.slowest > 5), dash.map((d) => d.slowest));

  const jump = await run(() => { fresh(); return flat(() => [30, 60, 144].map((hz) => { const p = __GAME__.game.player; __GAME__.teleport(0, 0, 0); __GAME__.setInput({ forward: 0, right: 0 }); step(0.3, hz); __GAME__.setInput({ jump: true }); let top = 0; step(1.2, hz, () => { __GAME__.setInput({ jump: false }); top = Math.max(top, p.pos.y); }); return +top.toFixed(3); })); });
  check('a jump reaches the same height at any frame rate', jump[0] > 0.8 && spread(jump) < 0.05, jump);

  const spin = await run(() => { fresh(); return flat(() => { const p = __GAME__.game.player, hips = p.model.hips; __GAME__.teleport(0, 0, 0); __GAME__.setInput({ forward: 0, right: 0 }); step(0.3, 60); __GAME__.setInput({ spin: true }); let back = 0, last = hips.rotation.y, most = 0; step(1.6, 60, () => { __GAME__.setInput({ spin: false }); const d = hips.rotation.y - last; last = hips.rotation.y; most = Math.max(most, last); if (d < 0 && d > -6) back -= d; }); return { most, back }; }); });
  check('a finished spin does not unwind backwards', spin.most > 6 && spin.back < 3.2, spin);

  const cam = await run(() => { fresh(); return flat(() => {
    const g = __GAME__.game, out = {}, pats = { steady: [1 / 60], jitter: [.0145, .0189, .0167, .0152, .0181], drops: [1 / 60, 1 / 60, 1 / 60, 1 / 60, 1 / 30], hitstop: [1 / 60] };
    for (const [name, p] of Object.entries(pats)) {
      __GAME__.teleport(-40, 0, 0); g.camCtl.yaw = -Math.PI / 2; __GAME__.setInput({ forward: 1, right: 0, run: true });
      const lag = []; let t = 0, i = 0;
      while (t < 3) { const dt = p[i++ % p.length]; if (name === 'hitstop' && i % 40 === 0) g.hitStopT = 0.08; g.update(dt); t += dt; if (t > 1.5) lag.push(Math.hypot(g.camCtl.target.x - g.player.pos.x, g.camCtl.target.z - g.player.pos.z)); }
      out[name] = +(100 * (Math.max(...lag) - Math.min(...lag))).toFixed(3);
    }
    return out;
  }); });
  check('the camera keeps a constant distance under uneven frames and hit-stop (cm)', Object.values(cam).every((v) => v < 0.5), cam);

  const steer = await run(() => { fresh(); const g = __GAME__.game; __GAME__.teleport(6, 18.6, 0); __GAME__.setInput({ forward: 0, right: 0 }); const n = g.npcs.spawn('police', 6, 25.4); n.aggro = true; n.setState('chase');
    let flips = 0, last = null; const d = () => Math.hypot(n.pos.x - g.player.pos.x, n.pos.z - g.player.pos.z); let closest = d();
    step(9, 60, () => { const s = Math.hypot(n.vel.x, n.vel.z); if (s > 0.5 && closest > 3) { const a = Math.atan2(n.vel.x, n.vel.z); if (last !== null && Math.cos(a - last) < 0) flips++; last = a; } closest = Math.min(closest, d()); });
    return { flips, closest: +closest.toFixed(2) }; });
  check('an enemy goes round a building instead of shaking behind it', steer.flips < 6 && steer.closest < 3, steer);

  const lunge = await run(() => { fresh(); return flat(() => [20, 40, 60, 144].map((hz) => { const g = __GAME__.game; g.npcs.clear(); __GAME__.teleport(0, 40, 0); const n = g.npcs.spawn('flanker', 0, 0); n.lungeDir = { x: 1, z: 0 }; n.lockedYaw = Math.PI / 2; n.activeAttack = { kind: 'lane', name: 'lunge', length: 5.2, halfWidth: 0.85, damage: 1 }; n.setState('strike', 0.4); n.lungeActive = true; n.vel.set(0, 0, 0); step(0.35, hz); return +n.pos.x.toFixed(2); })); });
  check('a lunge travels the same distance at any frame rate', lunge[0] > 4 && spread(lunge) < 0.35, lunge);

  const boss = await run(() => { fresh(); const g = __GAME__.game, d = g.director; g.settings.mode = 'mission'; d.startBoss(); const b = d.boss; b.takeHit({ damage: 9999, knock: { x: 0, y: 2, z: -2 }, attack: { name: 'haymaker' }, from: g.player.pos }); const first = { alive: b.alive, half: b.hp === b.maxHp / 2, shielded: b.shielded }; __GAME__.advance(0.1); return { ...first, enraged: d.enraged, guards: d.enemies.length - 1, state: g.state }; });
  check('the strongest hit cannot skip the boss shield phase', boss.alive && boss.half && boss.shielded && boss.enraged && boss.guards > 0, boss);

  await run(() => { fresh(); __GAME__.setManual(false); __GAME__.game.ui.openDialogue({ speaker: 'Test', lines: ['One', 'Two', 'Three'] }); });
  await page.keyboard.press('Space'); await page.waitForTimeout(120);
  const talk = await run(() => ({ y: __GAME__.player().vy, grounded: __GAME__.player().grounded, open: __GAME__.game.ui.dialogue.open }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  const after = await run(() => ({ open: !!__GAME__.game.ui.dialogue?.open, state: __GAME__.state }));
  check('dialogue keys turn pages without jumping, and Escape closes it without pausing', talk.grounded && talk.open && !after.open && after.state === 'playing', { talk, after });

  const frozen = await run(() => { const g = __GAME__.game; fresh(); g.hitStopT = 0.08; __GAME__.pause(); g.update(0.5); const t = g.hitStopT; __GAME__.resume(); g.hitStopT = 0; return t; });
  check('hit-stop waits while the game is paused', frozen === 0.08, frozen);

  const best = await run(() => { const g = __GAME__.game, k = 'coral-row-best', was = localStorage.getItem(k), out = ['abc', '-5', 'Infinity', '120'].map((v) => { localStorage.setItem(k, v); return g.bestScore; }); if (was === null) localStorage.removeItem(k); else localStorage.setItem(k, was); return out; });
  check('a damaged best score reads as zero', best.join() === '0,0,0,120', best);

  const low = await run(() => { const g = __GAME__.game; fresh(); __GAME__.setQuality('low'); const before = g.perf.pixelRatio; for (let i = 0; i < 400 && !g.perf.locked; i++) { g.perf.fps = 25; g._adaptDetail(0.05); if (g.perf.detail) break; } const r = { before, after: g.perf.pixelRatio }; __GAME__.setQuality('auto'); return r; });
  check('a slow device on Low goes straight to a lower resolution', low.after < low.before, low);

  for (const [w, h] of [[1280, 720], [1024, 768], [820, 700]]) {
    await page.setViewportSize({ width: w, height: h });
    await run(() => { fresh(); __GAME__.advance(0.2); });
    await page.waitForTimeout(150);
    const hit = await run(() => { const b = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height); const bars = b('.bar'), top = b('.objective, .mission, .director-label'); return bars.flatMap((x) => top.filter((y) => x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom)).length; });
    check(`health bars and objective do not overlap at ${w}x${h}`, hit === 0, hit);
    await page.screenshot({ path: `${dir}/hud_${w}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // the inventory photographs the live player: a knockout must not lay the portraits down
  const pose = await run(() => { fresh(); const g = __GAME__.game, m = g.player.model, at = () => { let q; m.withIdlePose(() => { q = [m.hips.rotation.x, m.hips.rotation.z, m.hips.position.y].map((v) => +v.toFixed(3)); }); return q; }; const alive = at(); g.player.takeDamage(9999, { x: 5, z: 5 }); g.player.invulnT = 0; if (!g.player.dead) g.player.takeDamage(9999, { x: 5, z: 5 }); __GAME__.advance(1.5); return { alive, dead: g.player.dead, after: at(), lying: +m.hips.rotation.x.toFixed(2) }; });
  check('portraits use the standing pose after a knockout', pose.dead && Math.abs(pose.lying) > 0.5 && pose.after.every((v, i) => Math.abs(v - pose.alive[i]) < 0.05), pose);
  await run(() => { __GAME__.menu(); __GAME__.setManual(false); });
  await page.waitForTimeout(300);
  await run(() => __GAME__.game.ui.show('inventory'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/inventory_after_knockout.png` });
  check('no console errors', errors.length === 0, errors.slice(0, 3));
} catch (e) { check('suite completed', false, e.message.slice(0, 600)); } finally { await browser.close(); await srv.close(); }
const failed = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exitCode = failed.length ? 1 : 0;
