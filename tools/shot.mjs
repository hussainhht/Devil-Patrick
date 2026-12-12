// Deterministic gameplay screenshots for visual review.
// Usage: node tools/shot.mjs <outDir> <tag> [--dist]   (takes a fixed set of viewpoints)
import { startServer, launch, openGame } from '../tests/e2e/lib.mjs';
import fs from 'node:fs';
const [outDir = 'research/evidence/screenshots/dev/shots', tag = 'shot'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors } = await launch();
const views = [
  { name: 'street', x: 8, z: 10, yaw: 0.5, pitch: 0.28, dist: 7 },
  { name: 'homes', x: 0, z: 2, yaw: 0, pitch: 0.22, dist: 9 },
  { name: 'dunes', x: 30, z: 40, yaw: 2.4, pitch: 0.3, dist: 7 },
  { name: 'crowd', x: -6, z: 12, yaw: -0.4, pitch: 0.35, dist: 8, crowd: 12 },
];
try {
  await openGame(page, srv.url);
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__GAME__; g.setManual(true); g.clearNpcs(); });
  for (const v of views) {
    await page.evaluate((v) => {
      const g = window.__GAME__; g.clearNpcs();
      g.teleport(v.x, v.z, v.yaw + Math.PI);
      for (let i = 0; i < (v.crowd || 0); i++) { const a = i / v.crowd * 6.28; g.spawn(i % 5 ? 'citizen' : 'tough', v.x + Math.sin(a) * 4, v.z - 5 + Math.cos(a) * 3); }
      g.setCamera(v.yaw, v.pitch, v.dist); g.advance(1.2);
    }, v);
    await page.screenshot({ path: `${outDir}/${tag}_${v.name}.png` });
  }
} finally {
  console.log(JSON.stringify({ outDir, tag, views: views.map((v) => v.name), errors }));
  await browser.close(); await srv.close();
}
