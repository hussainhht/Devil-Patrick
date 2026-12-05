// Probe: which WebGL renderer does Playwright-driven Chrome get in this environment?
import { chromium } from 'playwright';
const configs = [
  { name: 'chrome-headless-default', opts: { channel: 'chrome', headless: true } },
  { name: 'chrome-headless-gpu-flags', opts: { channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] } },
  { name: 'chrome-headed', opts: { channel: 'chrome', headless: false, args: ['--window-position=-2400,0'] } },
];
const out = [];
for (const c of configs) {
  try {
    const b = await chromium.launch(c.opts);
    const p = await b.newPage();
    const r = await p.evaluate(() => {
      const cv = document.createElement('canvas');
      const gl = cv.getContext('webgl2');
      if (!gl) return { webgl2: false };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { webgl2: true, vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
    });
    out.push({ config: c.name, ...r, browser: b.version() });
    await b.close();
  } catch (e) { out.push({ config: c.name, error: String(e).slice(0, 300) }); }
}
console.log(JSON.stringify(out, null, 2));
