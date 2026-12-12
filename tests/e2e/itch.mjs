// Run after tools/itch.ps1. Test the actual ZIP under an arbitrary host path.
import { campaign, mobile } from './campaign.mjs';
import { launch, openGame } from './lib.mjs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, mkdtempSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = mkdtempSync('dist/qa-');
const files = execFileSync('tar', ['-tf', 'artifacts/devil-patrick.zip'], { encoding: 'utf8' }).trim().split(/\r?\n/);
assert(files.includes('index.html') && files.every(f => !f.includes('..') && /^[\w./-]+$/.test(f) && !f.startsWith('/')));
execFileSync('tar', ['-xf', 'artifacts/devil-patrick.zip', '-C', root]);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = createServer((req, res) => {
  if (req.url === '/frame') {
    res.setHeader('Content-Type', 'text/html');
    return res.end('<link rel="icon" href="data:,"><iframe width="960" height="540" sandbox="allow-scripts allow-same-origin allow-pointer-lock" src="/embed/game/index.html"></iframe>');
  }
  const name = req.url.slice('/embed/game/'.length);
  if (!req.url.startsWith('/embed/game/') || !files.includes(name)) return res.writeHead(404).end();
  res.setHeader('Content-Type', types[extname(name)] || 'text/plain');
  res.end(readFileSync(resolve(root, name)));
});
const { browser, page, errors } = await launch();
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + '/embed/game/index.html';
const click = act => page.locator('[data-act="' + act + '"]:visible').click();
const run = fn => page.evaluate(fn);
const shot = async name => {
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await page.screenshot({ path: 'release/' + name + '.png' });
};
mkdirSync('release', { recursive: true });
page.setDefaultTimeout(12000);
page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
page.on('pageerror', e => console.error(e.message));
try {
  await openGame(page, url);
  assert.equal(await page.title(), 'Devil Patrick');
  await shot('menu');
  await click('play');
  await page.click('[data-value=dark]');
  assert(await page.isDisabled('[data-act=start]'));
  assert.match(await page.innerText('.brief'),/40 XP/);
  await click('back');
  await page.keyboard.press('m');
  await click('settings');
  assert(await page.isChecked('[data-set=muted]'));
  await click('back');
  await click('skins');
  await page.click('[data-step="1"]');
  assert.match(await page.innerText('.skin-name'), /Pink/);
  await page.click('[data-equip]');
  await shot('jelly');
  // Compose the listing cover from the actual model, scenery and title font.
  await page.setViewportSize({ width: 1260, height: 1000 });
  await run(() => {
    const g = __GAME__.game;
    g.manual = true;
    g.camera.position.set(.4, 1.35, 3.9);
    g.camera.lookAt(0, 1.53, 7);
    const title = document.createElement('div');
    title.id = 'cover';
    title.className = 'title';
    title.innerHTML = 'Devil<br><span style="color:#ffe14d">Patrick</span>';
    title.style.cssText = 'position:absolute;inset:44px 0 auto;text-align:center;animation:none;font-size:164px;line-height:.85';
    document.body.append(title);
    document.querySelector('#ui-root').hidden = true;
  });
  await shot('cover');
  await run(() => {
    document.querySelector('#cover').remove();
    document.querySelector('#ui-root').hidden = false;
    __GAME__.setManual(false);
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('[data-step="1"]');
  assert(await page.isDisabled('[data-equip]'));
  await click('back');
  await click('play');
  await click('start');
  await run(() => { __GAME__.setManual(true); __GAME__.advance(.2); });
  assert.equal(await run(() => __GAME__.game.settings.hard), false);
  assert.equal(await run(() => __GAME__.game.player.model.getSkin()), 'pink');
  assert.equal(await run(() => __GAME__.game.audio.muted), true);
  await page.waitForFunction(() => __GAME__.audio().loadedSamples === 9);
  assert.deepEqual(await run(() => __GAME__.audio().failedSamples), []);
  await shot('road');
  await page.keyboard.down('w');
  await run(() => __GAME__.advance(1.65));
  await page.keyboard.up('w');
  assert.equal(await run(() => __GAME__.game.trail.count), 1);
  await page.keyboard.press('j');
  await run(() => __GAME__.advance(.06));
  assert(await run(() => __GAME__.player().action));
  await run(() => {
    for (const x of [-10, 10, -20, 20]) { __GAME__.teleport(x, 0); __GAME__.advance(.1); }
  });
  assert.equal(await run(() => __GAME__.game.profile.xp), 50);
  assert(await run(() => __GAME__.game.profile.dark));
  for (const [key,cd] of [['c','dashCD'],['r','dodgeCD']]) {
    const before = await run(() => __GAME__.player());
    await page.keyboard.press(key);
    await run(() => __GAME__.advance(.18));
    const after = await run(() => __GAME__.player());
    assert(Math.hypot(before.x-after.x,before.z-after.z)>2);
    assert(await page.evaluate(k => __GAME__.game.player[k]>0,cd));
    await run(() => __GAME__.advance(.55));
  }
  await page.keyboard.press('p');
  await click('menu');
  await click('reef');
  await click('tree');
  await page.click('[data-buy=health]');
  assert(await page.isDisabled('[data-buy=regen]'));
  await click('back');
  await click('play');
  await page.click('[data-value=true]');
  await click('start');
  await page.reload();
  await page.waitForFunction(() => window.__READY__);
  assert.deepEqual(await run(() => {
    const g = __GAME__.game;
    return [g.settings.muted, g.settings.hard, g.profile.skin, g.profile.xp, g.profile.has('health'), g.profile.points];
  }), [true, true, 'pink', 50, true, 0]);
  await page.keyboard.press('m');
  await click('play');
  await click('start');
  await run(() => { __GAME__.setManual(true); __GAME__.advance(.2); });
  assert.equal(await run(() => __GAME__.player().hp), 125);
  await page.keyboard.press('Space');
  await run(() => __GAME__.advance(.18));
  assert.equal(await run(() => __GAME__.player().grounded), false);
  await run(() => __GAME__.advance(1));
  await page.keyboard.down('l');
  await run(() => __GAME__.advance(.25));
  await page.keyboard.up('l');
  assert(await run(() => Math.abs(__GAME__.game.camCtl.yaw) > .3));
  // Isolate a stationary patrol so melee cannot obscure bubble damage.
  const patrol = () => {
    const g = __GAME__.game;
    g.resetRun();
    g.npcs.clear();
    g.rules.heat = 1;
    const npc = g.npcs.spawn('police', 0, -3);
    npc.update = () => {};
    for (let i = 0; i < 100 && !g.bubbles.warning; i++) g.advance(.1);
    return g.bubbles.warning;
  };
  assert(await run(patrol), 'missing Hard warning');
  assert.equal(await run(() => __GAME__.player().hp), 125);
  await shot('warning');
  await page.keyboard.down('d');
  await run(() => __GAME__.advance(1));
  await page.keyboard.up('d');
  await run(() => __GAME__.advance(2));
  assert.equal(await run(() => __GAME__.player().hp), 125, 'sidestep failed');
  assert(await run(patrol));
  await run(() => __GAME__.advance(1.67));
  assert.equal(await run(() => __GAME__.game.bubbles.phase), 'active');
  await shot('bubble');
  await run(() => {
    for (let i = 0; i < 30 && !document.querySelector('.warning').textContent.includes('Jump now'); i++) __GAME__.advance(1 / 60);
  });
  assert.match(await page.innerText('.warning'), /Jump now/);
  await run(() => __GAME__.advance(.1));
  await page.keyboard.press('Space');
  await run(() => __GAME__.advance(1.3));
  assert.equal(await run(() => __GAME__.player().hp), 125, 'jump failed');
  assert(await run(patrol));
  await run(() => __GAME__.advance(3));
  const hp = await run(() => __GAME__.player().hp);
  assert(hp < 125 && hp > 0, 'stationary player should take damage');
  await run(() => __GAME__.advance(.3));
  assert.equal(await run(() => __GAME__.player().hp), hp);
  await run(() => {
    const g = __GAME__.game;
    for (let i = 0; i < 4; i++) g.rules.onDefeat('citizen');
  });
  assert.equal(await run(() => __GAME__.game.profile.xp), 110);
  assert(await run(() => __GAME__.game.profile.unlocked('tide')));
  await run(() => { __GAME__.game.settings.hard = false; });
  assert.equal(await run(patrol), '');
  assert.equal(await run(() => __GAME__.player().hp), 125);
  await run(() => { __GAME__.game.player.takeDamage(150); __GAME__.advance(3); });
  assert.equal(await run(() => __GAME__.state), 'gameover');
  await click('restart');
  assert.equal(await run(() => __GAME__.state), 'playing');
  await page.keyboard.press('p');
  await click('menu');
  await click('reef');
  await page.click('[data-tier="2"]');
  await page.click('[data-redeem]');
  await page.click('[data-redeem]');
  await page.reload();
  await page.waitForFunction(() => window.__READY__);
  assert.equal(await run(() => __GAME__.game.profile.skin), 'star');
  await campaign(page, shot);
  await mobile(browser,url);
  // Host page embedding and storage-denied fallback.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
  });
  await page.goto(new URL('/frame', url).href);
  const frame = page.frameLocator('iframe');
  await frame.locator('[data-act=reef]').click();
  assert.match(await frame.locator('[data-save]').innerText(), /session only/i);
  await frame.locator('.progress:visible [data-act=back]').click();
  await frame.locator('[data-act=play]').click();
  await frame.locator('[data-act=start]').click();
  await frame.locator('.hud').waitFor({state:'visible'});
  assert.deepEqual(errors, []);
  console.log('ZIP browser checks passed', files.length, 'entries');
} finally {
  console.log('Browser errors', errors.slice(0, 5));
  await browser.close();
  server.close();
}
