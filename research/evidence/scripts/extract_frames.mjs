// Recovered verbatim from the lead session transcript (tool call at 2026-12-05T16:04:32Z). The file was run from the repo root as _frames.mjs and then deleted;
// it is kept here as evidence of the method only. Invocation that followed the heredoc:
// timeout 100 node _frames.mjs research/evidence/recordings/gameplay_2026-12-05T16-02-03-805Z.webm research/evidence/recordings/frames; rm -f _frames.mjs; ls research/evidence/recordings/frames
import { chromium } from 'playwright';
import fs from 'node:fs'; import path from 'node:path';
const file = process.argv[2], outDir = process.argv[3];
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.setDefaultTimeout(15000);
await p.setContent('<body style="margin:0;background:#000"><video id=v muted style="width:1280px;height:720px"></video></body>');
const b64 = fs.readFileSync(file).toString('base64');
const info = await p.evaluate(async (b64) => {
  const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const v = document.getElementById('v'); v.src = URL.createObjectURL(new Blob([u], { type: 'video/webm' }));
  await new Promise((res) => { v.onloadeddata = res; });
  if (!Number.isFinite(v.duration)) { v.currentTime = 1e6; await new Promise((res) => { v.ondurationchange = res; setTimeout(res, 3000); }); }
  return { duration: v.duration };
}, b64);
const times = [4, 12, 20, 28, 36, 44].filter((t) => t < (info.duration || 40));
for (const t of times) {
  await p.evaluate((t) => new Promise((res) => { const v = document.getElementById('v'); v.onseeked = () => res(); v.currentTime = t; setTimeout(res, 4000); }), t);
  await p.locator('#v').screenshot({ path: path.join(outDir, `frame_${String(t).padStart(2, '0')}s.png`) });
}
console.log(JSON.stringify({ ...info, frames: times }));
await b.close();
