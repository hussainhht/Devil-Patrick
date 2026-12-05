// Leak probe (R-U07): repeated "spawn 30 fish -> defeat all -> blood/decals -> restart" cycles.
// After each cycle: forced GC (Chrome --expose-gc), then JS heap, GPU geometries/textures and NPC count.
// Pass: geometries/textures return to the same count every cycle, and heap growth from cycle 2 to the last <= 3 MB.
// Usage: node tests/e2e/leak.mjs [outFile.json] [cycles] [--dist]
import { chromium } from 'playwright';
import { startServer, openGame } from './lib.mjs';
import fs from 'node:fs';
const outFile = process.argv.slice(2).find((a) => a.endsWith('.json')) || null;
const cycles = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 10);
const srv = await startServer({ dist: process.argv.includes('--dist') });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let result;
try {
  await openGame(page, srv.url);
  await page.click('[data-testid=btn-play]');
  await page.waitForTimeout(500);
  result = await page.evaluate(async (cycles) => {
    const g = window.__GAME__, game = g.game, R = game.renderer;
    g.setManual(true);
    const settle = async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 50)); } };
    const sample = async (label) => { await settle(); return { label, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2), geometries: R.info.memory.geometries, textures: R.info.memory.textures, npcs: game.npcs.list.length, decals: game.fx.dmesh.count }; };
    const rows = [await sample('baseline')];
    for (let c = 1; c <= cycles; c++) {
      for (let i = 0; i < 30; i++) g.spawn(i % 6 ? 'citizen' : 'tough', -15 + (i % 10) * 3, 4 + Math.floor(i / 10) * 3);
      g.advance(0.5);
      game.onPlayerHitframe({ name: 'leak-probe', damage: 999, range: 60, arc: Math.PI * 2, knock: 3, up: 2, comic: ['POW!'] }, { x: 0, y: 0, z: 8 }, 0, false);
      g.advance(8);
      g.restart(); g.setManual(true); g.advance(0.5);
      rows.push(await sample(`cycle ${c}`));
    }
    return rows;
  }, cycles);
} finally {
  await browser.close(); await srv.close();
}
const first = result[2] || result[1], last = result[result.length - 1];
const geoStable = result.slice(1).every((r) => r.geometries === result[1].geometries);
const texStable = result.slice(1).every((r) => r.textures === result[1].textures);
const heapGrowth = +(last.heapMB - first.heapMB).toFixed(2);
const out = { cycles, rows: result, geoStable, texStable, heapGrowthFromCycle2MB: heapGrowth, errors, pass: geoStable && texStable && heapGrowth <= 3 && errors.length === 0 };
if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
process.exitCode = out.pass ? 0 : 1;
