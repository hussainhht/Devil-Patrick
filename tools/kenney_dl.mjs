// Downloads Kenney CC0 packs through the site's normal browser download flow (Download -> Continue without donating).
import { chromium } from 'playwright';
const [,, outDir, ...packs] = process.argv;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await b.newContext({ acceptDownloads: true });
const page = await ctx.newPage();
for (const p of packs) {
  try {
    await page.goto(`https://kenney.nl/assets/${p}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const lic = await page.locator('text=CC0').first().textContent().catch(() => '?');
    await page.click("a[href='#inline-download']");
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#donate-text')]);
    const file = `${outDir}/${dl.suggestedFilename()}`;
    await dl.saveAs(file);
    console.log(JSON.stringify({ pack: p, ok: true, file, url: dl.url().split('?')[0], licenceText: (lic || '').trim().slice(0, 60) }));
  } catch (e) { console.log(JSON.stringify({ pack: p, ok: false, error: String(e).slice(0, 200) })); }
}
await b.close();
