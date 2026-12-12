// Smoke test: boot → menu screenshot → start → simulate → gameplay screenshot. Prints JSON.
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';
const outDir = process.argv[2] || 'research/evidence/screenshots/dev';
const tag = process.argv[3] || 'smoke';
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();
const res = { ok: true, tag };
try {
  res.loadMs = await openGame(page, srv.url);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${outDir}/${tag}_menu.png` });
  res.title = await page.title();
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(500);
  res.stateAfterPlay = await page.evaluate(() => window.__GAME__.state);
  await page.evaluate(() => { window.__GAME__.setManual(true); window.__GAME__.advance(2); });
  await page.screenshot({ path: `${outDir}/${tag}_play_start.png` });
  // walk forward toward the houses for 2 s
  await page.evaluate(() => { window.__GAME__.setInput({ forward: 1, run: true }); window.__GAME__.advance(1.2); window.__GAME__.setInput({ forward: 0, run: false }); window.__GAME__.advance(0.6); });
  await page.screenshot({ path: `${outDir}/${tag}_play_walk.png` });
  res.player = await page.evaluate(() => window.__GAME__.player());
  res.npcs = await page.evaluate(() => window.__GAME__.npcs().length);
  res.perf = await page.evaluate(() => window.__GAME__.perf());
  // assertions (previously only recorded)
  if (res.title !== 'Devil Patrick') { res.ok = false; res.fail = `title was ${res.title}`; }
  if (res.stateAfterPlay !== 'playing') { res.ok = false; res.fail = `state after Play was ${res.stateAfterPlay}`; }
  if (!(res.npcs >= 10)) { res.ok = false; res.fail = `only ${res.npcs} NPCs`; }
  if (!(Math.hypot(res.player.x - 0, res.player.z - 7) > 3)) { res.ok = false; res.fail = 'player did not move'; }
} catch (e) { res.ok = false; res.exception = String(e).slice(0, 800); }
res.errors = errors.slice(0, 25); res.warnings = [...new Set(warnings)].slice(0, 15);
console.log(JSON.stringify(res, null, 2));
await browser.close(); await srv.close();
process.exit(res.ok && !errors.length ? 0 : 1);
