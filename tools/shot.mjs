// Self-contained screenshot tool for agents and tests.
// Usage: node tools/shot.mjs "<path?query>" <out.png> [width=1280] [height=720] [waitMs=1500]
// Starts its own Vite dev server on a free port, opens the page in headless Chrome (real GPU via ANGLE),
// waits for window.__READY__ (set by pages when the first frame rendered), waits waitMs, saves a PNG,
// and prints console errors as JSON so callers can see runtime failures.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const [, , urlPath = '/', out = 'shot.png', w = '1280', h = '720', waitMs = '1500'] = process.argv;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({ root, logLevel: 'error', server: { port: 0, strictPort: false } });
await server.listen();
const port = server.httpServer.address().port;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
let ok = true;
try {
  await page.goto(`http://localhost:${port}${urlPath}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 60000 });
  await page.waitForTimeout(+waitMs);
  await page.screenshot({ path: out });
} catch (e) { ok = false; errors.push(`[shot] ${e.message}`); }
console.log(JSON.stringify({ ok, out, url: urlPath, errors: errors.slice(0, 40) }, null, 2));
await browser.close();
await server.close();
process.exit(ok ? 0 : 1);
