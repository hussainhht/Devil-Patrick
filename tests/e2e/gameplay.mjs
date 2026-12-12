// Gameplay e2e: combat, damage, defeat + blood, scoring, witnesses, collisions, slam, spin, devil mode,
// pause/resume, game over + restart. Deterministic: manual stepping through window.__GAME__.
// Usage: node tests/e2e/gameplay.mjs <outDir> <tag> [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';

const outDir = process.argv[2] || 'research/evidence/screenshots/dev';
const tag = process.argv[3] || 'gameplay';
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();
const checks = [];
const check = (id, desc, pass, actual) => { checks.push({ id, desc, pass: !!pass, actual }); };
const G = (fn, arg) => page.evaluate(fn, arg);
// --mutate=burst|blood|decal disables one FX emission path, to show that the FX checks (C4h, C4) fail
// without it (used by tests/e2e/fx-mutation.mjs; never by run-all).
const mutate = (process.argv.find((a) => a.startsWith('--mutate=')) || '').slice(9) || null;

try {
  await openGame(page, srv.url);
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(300);
  await G(() => { const g = window.__GAME__; g.setManual(true); g.clearNpcs(); g.teleport(0, 7, Math.PI); g.advance(0.3); });
  if (mutate) await G((m) => {
    const fx = window.__GAME__.game.fx;
    if (m === 'burst') fx.blood = () => {};                                   // no burst at all
    if (m === 'blood') fx.blood = function () { this.stats.bloodBursts++; };  // burst counted, but no particles
    if (m === 'decal') fx.splat = () => {};                                   // no ground decals
  }, mutate);
  const fxAt = () => G(() => window.__GAME__.fxStats());
  const fxStage = (a, b, c) => ({ bursts: b.bloodBursts - a.bloodBursts, particles: b.bloodParticles - a.bloodParticles, liveBlood: b.liveBlood, decalsPlaced: c.decalsPlaced - a.decalsPlaced, decalsShown: c.decals - a.decals });
  const fxStageOk = (s) => s.bursts >= 1 && s.particles >= 1 && s.liveBlood >= 1 && s.decalsPlaced >= 1 && s.decalsShown >= 1;

  // ---------- C1: punch hits a citizen standing in front ----------
  const id1 = await G(() => window.__GAME__.spawn('citizen', 0, 5.6));
  const before = await G((id) => window.__GAME__.npcs().find((n) => n.id === id), id1);
  const h0 = await fxAt();
  await G(() => { const g = window.__GAME__; g.teleport(0, 7, Math.PI); g.setInput({ attack: true }); g.advance(0.35); });
  const h1 = await fxAt();
  const after1 = await G((id) => window.__GAME__.npcs().find((n) => n.id === id), id1);
  check('C1', 'Jab damages an NPC in front of the player', after1 && after1.hp < before.hp, { hpBefore: before.hp, hpAfter: after1?.hp, state: after1?.state });
  await G(() => window.__GAME__.advance(0.9)); // let the drops land
  const h2 = await fxAt();
  const hitFx = fxStage(h0, h1, h2);
  check('C4h', 'A non-lethal hit produces a blood burst, live blood particles and ground decals (per-stage)', after1?.alive && fxStageOk(hitFx), hitFx);

  // ---------- C2: keep attacking (combo) until defeated ----------
  let n = after1, swings = 1, k0 = null, k1 = null;
  for (let i = 0; i < 14 && n && n.alive; i++) {
    k0 = await fxAt();
    await G((id) => { const g = window.__GAME__; const t = g.npcs().find((m) => m.id === id); if (t) { const p = g.player(); const yaw = Math.atan2(t.x - p.x, t.z - p.z); g.teleport(t.x - Math.sin(yaw) * 1.3, t.z - Math.cos(yaw) * 1.3, yaw); } g.setInput({ attack: true }); g.advance(0.3); }, id1);
    swings++;
    n = await G((id) => window.__GAME__.npcs().find((m) => m.id === id), id1);
    k1 = await fxAt();
  }
  const rulesAfterKill = await G(() => window.__GAME__.rules());
  check('C2', 'Repeated attacks defeat the NPC', n && !n.alive, { swings, state: n?.state, hp: n?.hp });
  check('C3', 'Defeat increases score and defeat counter', rulesAfterKill.score > 0 && (rulesAfterKill.defeats.total ?? Object.values(rulesAfterKill.defeats).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0)) >= 1, rulesAfterKill);
  await G(() => window.__GAME__.advance(1.0));
  const k2 = await fxAt();
  const killFx = k0 && k1 ? fxStage(k0, k1, k2) : null;
  check('C4', 'The defeating blow produces a blood burst, live blood particles and ground decals (per-stage)', n && !n.alive && killFx && fxStageOk(killFx), killFx);
  await page.screenshot({ path: `${outDir}/${tag}_defeat_blood.png` });

  // ---------- C5: corpse falls and rests on the ground (BUG-003 runtime check) ----------
  await G(() => window.__GAME__.advance(2.5));
  const corpse = await G((id) => { const g = window.__GAME__; const t = g.npcs().find((m) => m.id === id); return t ? { ...t, ground: g.groundAt(t.x, t.z) } : null; }, id1);
  check('C5', 'Defeated NPC lies on the ground (no floating, no sinking below sand before cleanup)', corpse && Math.abs(corpse.rootY - corpse.ground) < 0.6 && ['down', 'dead'].includes(corpse.state), corpse);

  // ---------- C6: witnesses react (flee/alarm) ----------
  await G(() => { const g = window.__GAME__; g.clearNpcs(); g.teleport(0, 7, Math.PI); });
  const victim = await G(() => window.__GAME__.spawn('citizen', 0, 5.6));
  const wit = await G(() => [window.__GAME__.spawn('citizen', 5, 9), window.__GAME__.spawn('citizen', -6, 4)]);
  await G(() => window.__GAME__.advance(0.2));
  for (let i = 0; i < 10; i++) {
    const alive = await G((id) => window.__GAME__.npcs().find((m) => m.id === id)?.alive, victim);
    if (!alive) break;
    await G((id) => { const g = window.__GAME__; const t = g.npcs().find((m) => m.id === id); const p = g.player(); const yaw = Math.atan2(t.x - p.x, t.z - p.z); g.teleport(t.x - Math.sin(yaw) * 1.3, t.z - Math.cos(yaw) * 1.3, yaw); g.setInput({ attack: true }); g.advance(0.3); }, victim);
  }
  await G(() => window.__GAME__.advance(0.6));
  const wstates = await G((ids) => window.__GAME__.npcs().filter((m) => ids.includes(m.id)).map((m) => m.state), wit);
  check('C6', 'Nearby witnesses flee or become alarmed after violence', wstates.some((s) => ['flee', 'notice', 'chase', 'windup'].includes(s)), wstates);

  // ---------- C7: spin attack hits all around ----------
  await G(() => { const g = window.__GAME__; g.clearNpcs(); g.teleport(10, 7, 0); g.advance(0.1); });
  const ring = await G(() => [window.__GAME__.spawn('citizen', 11.6, 7), window.__GAME__.spawn('citizen', 8.4, 7), window.__GAME__.spawn('citizen', 10, 8.6)]);
  const hpBeforeSpin = await G((ids) => window.__GAME__.npcs().filter((m) => ids.includes(m.id)).map((m) => m.hp), ring);
  await G(() => { const g = window.__GAME__; g.setInput({ spin: true }); g.advance(0.6); });
  const hpAfterSpin = await G((ids) => window.__GAME__.npcs().filter((m) => ids.includes(m.id)).map((m) => m.hp), ring);
  check('C7', 'Spin attack damages NPCs on several sides', hpAfterSpin.filter((h, i) => h < hpBeforeSpin[i]).length >= 2, { hpBeforeSpin, hpAfterSpin });

  // ---------- C8: belly slam from a jump damages NPCs in radius ----------
  await G(() => { const g = window.__GAME__; g.clearNpcs(); g.teleport(-10, 8, 0); g.advance(0.1); });
  const slamTargets = await G(() => [window.__GAME__.spawn('citizen', -8.5, 8), window.__GAME__.spawn('citizen', -11.5, 8.5)]);
  const hpBeforeSlam = await G((ids) => window.__GAME__.npcs().filter((m) => ids.includes(m.id)).map((m) => m.hp), slamTargets);
  await G(() => { const g = window.__GAME__; g.setInput({ slam: true }); g.advance(1.4); });
  const hpAfterSlam = await G((ids) => window.__GAME__.npcs().filter((m) => ids.includes(m.id)).map((m) => m.hp), slamTargets);
  check('C8', 'Belly slam (F) jumps and damages BOTH nearby NPCs on landing', hpAfterSlam.length === 2 && hpAfterSlam.every((h, i) => h < hpBeforeSlam[i]), { hpBeforeSlam, hpAfterSlam });
  await page.screenshot({ path: `${outDir}/${tag}_slam.png` });

  // ---------- C9: collision with a house ----------
  const houses = await G(() => window.__GAME__.houses);
  await G((h) => { const g = window.__GAME__; g.clearNpcs(); g.teleport(h.buoy.x, h.buoy.z + 9, Math.PI); g.setInput({ forward: 1, run: true }); g.advance(3); g.setInput({ forward: 0, run: false }); g.advance(0.2); }, houses);
  const pAfterWall = await G(() => window.__GAME__.player());
  const dBuoy = Math.hypot(pAfterWall.x - houses.buoy.x, pAfterWall.z - houses.buoy.z);
  check('C9', 'Player cannot walk through the buoy-lighthouse house (collider radius 3.3 + player radius 0.58)', dBuoy >= 3.3 + 0.5, { distanceToCentre: dBuoy, player: pAfterWall });

  // ---------- C10: boundary ----------
  await G(() => { const g = window.__GAME__; g.teleport(0, 84, 0); g.setCamera(Math.PI, 0.3, 6.8); g.setInput({ forward: 1, run: true }); g.advance(4); g.setInput({ forward: 0, run: false }); });
  const pEdge = await G(() => window.__GAME__.player());
  check('C10', 'Player running at the map edge stops at the boundary (radius 96); must have moved outward first', pEdge.z > 94 && Math.hypot(pEdge.x, pEdge.z) <= 96.01, pEdge);

  // ---------- C11: jump ----------
  await G(() => { const g = window.__GAME__; g.teleport(0, 10, 0); g.advance(0.2); g.setInput({ jump: true }); g.advance(0.25); });
  const pJump = await G(() => window.__GAME__.player());
  await G(() => window.__GAME__.advance(1.2));
  const pLand = await G(() => window.__GAME__.player());
  check('C11', 'Jump leaves the ground and lands again', pJump.y > 0.8 && !pJump.grounded && pLand.grounded, { airY: pJump.y, landed: pLand.grounded });

  // ---------- C12: devil mode ----------
  await G(() => { const g = window.__GAME__; g.game.rules.devilMeter = 100; g.setInput({ devil: true }); g.advance(1.2); });
  const rDevil = await G(() => window.__GAME__.rules());
  check('C12', 'Devil mode activates when the meter is full (Q)', rDevil.devilActive === true, rDevil);
  await page.screenshot({ path: `${outDir}/${tag}_devil.png` });

  // ---------- C13: police dispatched when heat > 0 ----------
  await G(() => { const g = window.__GAME__; g.clearNpcs(); g.game.rules.heat = 2.5; g.game.rules.sinceViolence = 0; g.advance(0.1); });
  const heatSet = (await G(() => window.__GAME__.rules())).heat;
  await G(() => window.__GAME__.advance(6));
  const police = await G(() => window.__GAME__.npcs().filter((m) => m.type === 'police' && m.alive).length);
  const heatAfter = (await G(() => window.__GAME__.rules())).heat;
  check('C13', 'Police NPCs are dispatched while heat level >= 1 (heat checked before and after)', heatSet >= 1 && heatAfter >= 1 && police >= 1, { police, heatSet, heatAfter });

  // ---------- C14: pause / resume via UI ----------
  await G(() => window.__GAME__.pause());
  await page.waitForTimeout(200);
  const pauseVisible = await page.isVisible('[data-testid=btn-resume]');
  await page.screenshot({ path: `${outDir}/${tag}_pause.png` });
  await page.click('[data-testid=btn-resume]');
  await page.waitForTimeout(200);
  check('C14', 'Pause menu appears and Resume returns to play', pauseVisible && (await G(() => window.__GAME__.state)) === 'playing', { pauseVisible });

  // ---------- C15: NPC attacks hurt the player; death -> game over -> restart ----------
  await G(() => { const g = window.__GAME__; g.clearNpcs(); g.game.rules.heat = 0; g.teleport(0, 7, Math.PI); g.spawn('tough', 0, 5.4); g.game.npcs.list[0].aggro = true; g.game.npcs.list[0].setState('chase'); g.advance(6); });
  const hpAfterTough = (await G(() => window.__GAME__.player())).hp;
  check('C15', 'Aggressive tough NPC damages the player', hpAfterTough < 100, { hp: hpAfterTough });
  await G(() => { const g = window.__GAME__; g.game.player.takeDamage(999, null); g.advance(4); });
  await page.waitForTimeout(300);
  const goState = await G(() => window.__GAME__.state);
  const goVisible = await page.isVisible('[data-testid=btn-restart-go]');
  await page.screenshot({ path: `${outDir}/${tag}_gameover.png` });
  check('C16', 'Player death leads to the game-over screen', goState === 'gameover' && goVisible, { goState, goVisible });
  await page.click('[data-testid=btn-restart-go]');
  await page.waitForTimeout(300);
  await G(() => window.__GAME__.advance(0.5));
  const rRestart = await G(() => window.__GAME__.rules());
  const pRestart = await G(() => window.__GAME__.player());
  check('C17', 'Restart resets score, HP and state', (await G(() => window.__GAME__.state)) === 'playing' && rRestart.score === 0 && pRestart.hp === 100 && !pRestart.dead, { score: rRestart.score, hp: pRestart.hp });
} catch (e) {
  checks.push({ id: 'EXC', desc: 'exception', pass: false, actual: String(e).slice(0, 900) });
}
const res = { tag, passed: checks.filter((c) => c.pass).length, total: checks.length, checks, errors: errors.slice(0, 20), warnings: [...new Set(warnings)].slice(0, 10) };
console.log(JSON.stringify(res, null, 2));
await browser.close(); await srv.close();
process.exit(res.passed === res.total && !errors.length ? 0 : 1);
