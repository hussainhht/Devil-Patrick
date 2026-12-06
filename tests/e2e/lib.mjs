// Shared helpers for end-to-end tests: start Vite (dev or preview of dist), launch Chrome, collect errors.
import { createServer, preview } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function startServer({ dist = false } = {}) {
  if (dist) {
    const server = await preview({ root, logLevel: 'error', preview: { port: 0, strictPort: false } });
    const port = server.httpServer.address().port;
    return { url: `http://localhost:${port}${server.config.base}`, close: () => new Promise((r) => server.httpServer.close(r)) };
  }
  const server = await createServer({ root, logLevel: 'error', server: { port: 0, strictPort: false } });
  await server.listen();
  return { url: `http://localhost:${server.httpServer.address().port}`, close: () => server.close() };
}

export async function launch({ headless = true, width = 1280, height = 720 } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless, args: ['--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [], warnings = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    if (m.type() === 'warning') warnings.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}\n${e.stack || ''}`.slice(0, 1200)));
  return { browser, page, errors, warnings };
}

export async function openGame(page, url) {
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.__READY__ === true && window.__GAME__, null, { timeout: 90000 });
  return Date.now() - t0;
}
