// Leak probe (R-U07): repeated "spawn 30 fish -> defeat all -> blood/decals -> restart" cycles.
// After each cycle: forced GC (Chrome --expose-gc), then JS heap, GPU geometries/textures and NPC count.
// Pass: no orphaned GPU geometries in any cycle (every geometry uploaded since the baseline is either disposed or
// still owned by the scene or a live fish rig), textures return to the same count every cycle, and heap growth
// from cycle 2 to the last <= 3 MB. The renderer's geometry count is reported but not required to be constant:
// since the NPC render LOD, fish geometry is uploaded on first sight, so the count depends on what was on screen.
// (An exact-count rule failed run-all at 038ad59 with 101/102/103 while the tracker showed 0 orphans; BUG-131.)
// Usage: node tests/e2e/leak.mjs [outFile.json] [cycles] [--dist] [--mutate=nodispose]
// --mutate=nodispose makes removed fish skip rig.dispose(), to show that the orphan check catches a real leak.
import { chromium } from 'playwright';
import { startServer, openGame } from './lib.mjs';
import fs from 'node:fs';
const outFile = process.argv.slice(2).find((a) => a.endsWith('.json')) || null;
const mutate = (process.argv.find((a) => a.startsWith('--mutate=')) || '').slice(9) || null;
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
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(500);
  result = await page.evaluate(async ([cycles, mutate]) => {
    const g = window.__GAME__, game = g.game, R = game.renderer;
    if (mutate === 'nodispose') { const NPCproto = Object.getPrototypeOf(game.npcs.list[0]); const orig = NPCproto.dispose; NPCproto.dispose = function () { const d = this.rig.dispose; this.rig.dispose = () => {}; orig.call(this); this.rig.dispose = d; }; }
    g.setManual(true);
    // Track GPU geometry uploads: three.js adds a 'dispose' listener when it first uploads a geometry.
    let anyGeo = null; game.scene.traverse((o) => { if (!anyGeo && o.geometry) anyGeo = o.geometry; });
    let proto = Object.getPrototypeOf(anyGeo); while (proto && !Object.prototype.hasOwnProperty.call(proto, 'addEventListener')) proto = Object.getPrototypeOf(proto);
    const uploaded = new Set(), addL = proto.addEventListener;
    proto.addEventListener = function (type, fn) { if (type === 'dispose' && this.isBufferGeometry && !uploaded.has(this)) { uploaded.add(this); addL.call(this, 'dispose', () => uploaded.delete(this)); } return addL.call(this, type, fn); };
    const orphans = () => {
      const owned = new Set();
      game.scene.traverse((o) => { if (o.geometry) owned.add(o.geometry); });
      for (const n of game.npcs.list) for (const geo of n.rig.ownedGeometries?.() || []) owned.add(geo);
      return [...uploaded].filter((geo) => !owned.has(geo)).length;
    };
    const settle = async () => { for (let i = 0; i < 3; i++) { window.gc(); await new Promise((r) => setTimeout(r, 50)); } };
    const sample = async (label) => { await settle(); return { label, heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(2), geometries: R.info.memory.geometries, textures: R.info.memory.textures, npcs: game.npcs.list.length, decals: game.fx.dmesh.count, trackedUploads: uploaded.size, orphanGeometries: orphans() }; };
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
  }, [cycles, mutate]);
} finally {
  await browser.close(); await srv.close();
}
const first = result[2] || result[1], last = result[result.length - 1];
const geoStable = result.slice(1).every((r) => r.geometries === result[1].geometries); // informational
const noOrphans = result.every((r) => r.orphanGeometries === 0);
const texStable = result.slice(1).every((r) => r.textures === result[1].textures);
const heapGrowth = +(last.heapMB - first.heapMB).toFixed(2);
const out = { cycles, mutate, rows: result, noOrphans, geoCountConstant: geoStable, texStable, heapGrowthFromCycle2MB: heapGrowth, errors, pass: noOrphans && texStable && heapGrowth <= 3 && errors.length === 0 };
if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
process.exitCode = out.pass ? 0 : 1;
