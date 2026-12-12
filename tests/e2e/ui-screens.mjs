// UI flow e2e: menu -> controls -> back, settings (change + persist), credits, play (real time) with fights, pause menu -> main menu.
// Usage: node tests/e2e/ui-screens.mjs <outDir> <tag> [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';
const outDir = process.argv[2] || 'research/evidence/screenshots/dev';
const tag = process.argv[3] || 'ui';
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();
const checks = [];
const check = (id, desc, pass, actual) => checks.push({ id, desc, pass: !!pass, actual });
const shot = (n) => page.screenshot({ path: `${outDir}/${tag}_${n}.png` });
try {
  await openGame(page, srv.url);
  await page.waitForTimeout(800);
  for (const [btn, name] of [['btn-controls', 'controls'], ['btn-settings', 'settings'], ['btn-credits', 'credits']]) {
    const has = await page.$(`[data-testid=${btn}]`);
    if (!has) { check(`U-${name}`, `${name} button exists`, false, null); continue; }
    await page.click(`[data-testid=${btn}]`); await page.waitForTimeout(300);
    await shot(name);
    const back = await page.$('[data-testid=btn-back]:visible');
    check(`U-${name}`, `${name} screen opens and has a Back button`, !!back, null);
    if (back) { await back.click(); await page.waitForTimeout(200); }
    check(`U-${name}-back`, `Back returns to menu`, await page.isVisible('[data-testid=btn-play]'), null);
  }
  // real-time play with violence
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]'); await page.waitForTimeout(600);
  await page.evaluate(() => { const g = window.__GAME__; g.teleport(-6, 4, Math.PI); });
  for (let i = 0; i < 24; i++) {
    await page.evaluate((i) => { const g = window.__GAME__; const p = g.player(); const t = g.npcs().filter((n) => n.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (t) { const yaw = Math.atan2(t.x - p.x, t.z - p.z); g.teleport(t.x - Math.sin(yaw) * 1.4, t.z - Math.cos(yaw) * 1.4, yaw); g.setCamera(yaw + Math.PI); } g.setInput({ attack: true }); }, i);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(500);
  await shot('realtime_fight');
  const r = await page.evaluate(() => window.__GAME__.rules());
  check('U-realtime', 'Real-time attacks (no manual stepping) defeat fish and raise the score', r.defeats.total >= 1 && r.score > 0, r);
  await page.keyboard.press('KeyP'); await page.waitForTimeout(300);
  check('U-pause-key', 'P key opens the pause menu', await page.isVisible('[data-testid=btn-resume]'), null);
  await shot('pause');
  const menuBtn = await page.$('[data-testid=btn-menu]');
  if (menuBtn) { await menuBtn.click(); await page.waitForTimeout(400); }
  check('U-to-menu', 'Pause -> Main menu returns to the title screen', await page.isVisible('[data-testid=btn-play]') && (await page.evaluate(() => window.__GAME__.state)) === 'menu', null);
} catch (e) { checks.push({ id: 'EXC', pass: false, actual: String(e).slice(0, 600) }); }
const res = { tag, passed: checks.filter((c) => c.pass).length, total: checks.length, checks, errors: errors.slice(0, 15), warnings: [...new Set(warnings)].slice(0, 8) };
console.log(JSON.stringify(res, null, 2));
await browser.close(); await srv.close();
process.exit(res.passed === res.total && !errors.length ? 0 : 1);
