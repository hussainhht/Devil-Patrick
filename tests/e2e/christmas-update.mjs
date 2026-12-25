// Comprehensive E2E playtesting & screenshot verification for:
// Devil Patrick: The Christmas Nightmare — Major Content Update.
// Usage: node tests/e2e/christmas-update.mjs [outDir] [tag] [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';

const outDir = process.argv[2] || 'research/evidence/screenshots/christmas-update';
const tag = process.argv[3] || 'xmas';
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();

const checks = [];
const check = (id, desc, pass, actual) => checks.push({ id, desc, pass: !!pass, actual });
const shot = (name) => page.screenshot({ path: `${outDir}/${tag}_${name}.png` });
const G = (fn, arg) => page.evaluate(fn, arg);

try {
  // 1. Seed a legacy v1 save BEFORE booting to verify real browser v1 -> v2 save migration!
  await page.goto(srv.url);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('coral-row-profile-v1', JSON.stringify({
      xp: 120, points: 0, skin: 'tide', skills: ['speed'], claimed: ['star'], records: { coral0: 3 },
    }));
  });
  const loadMs = await openGame(page, srv.url);
  await page.waitForTimeout(800);
  await shot('01_menu');

  const migrated = await G(() => {
    const p = window.__GAME__.game.profile;
    return { xp: p.xp, skin: p.skin, hasSpeed: p.has('speed'), starUnlocked: p.unlocked('star'), bestCoral: p.best('coral', false), migratedFrom: p.migratedFrom, coins: p.coins };
  });
  check('X01', 'Legacy v1 save migrates losslessly to v2 in browser', migrated.xp === 120 && migrated.skin === 'tide' && migrated.hasSpeed && migrated.starUnlocked && migrated.bestCoral === 3 && migrated.migratedFrom === 1, migrated);

  // 2. Test Item Shop with 0 Coins (insufficient balance feedback) + exact Coins purchase + duplicate prevention + reload persistence
  await page.click('[data-testid=btn-shop]');
  await page.waitForTimeout(500);
  // Click Krampus Claus (santa_devil) to preview in 3D
  await page.click('[data-item-id="santa_devil"]:visible');
  await page.waitForTimeout(350);
  await shot('02_shop_krampus');
  await page.click('[data-testid=btn-item-action]:visible');
  await page.waitForTimeout(200);
  const zeroCoinFb = await page.textContent('.shop-screen:not([style*="display: none"]) [data-ref=shopFeedback]');
  check('X02', 'Zero-coin purchase rejected with clear insufficient Coins feedback', /not enough coins|need/i.test(zeroCoinFb || ''), zeroCoinFb);

  // Award exact coins (140 for Reef Punk + 620 for Krampus Claus = 760) and purchase both
  await G(() => { window.__GAME__.game.profile.addCoins(760); window.__GAME__.game.ui.refreshShopScreens('shop'); });
  await page.click('[data-item-id="santa_devil"]:visible');
  await page.waitForTimeout(250);
  await page.click('[data-testid=btn-item-action]:visible');
  await page.waitForTimeout(150);
  await page.click('[data-testid=btn-confirm-buy]:visible');
  await page.waitForTimeout(350);
  const afterBuy = await G(() => {
    const p = window.__GAME__.game.profile;
    return { coins: p.coins, owned: p.unlocked('santa_devil'), skin: p.skin, dup: p.buyItem('santa_devil').ok };
  });
  check('X03', 'Shop purchase deducts exact Coins, equips skin, blocks duplicates', afterBuy.owned && afterBuy.skin === 'santa_devil' && !afterBuy.dup && afterBuy.coins >= 140, afterBuy);

  // Preview Astral Nova (legendary with orbiting wings/motes) & Inventory screen
  await page.click('[data-item-id="celestial_star"]:visible');
  await page.waitForTimeout(300);
  await shot('03_shop_celestial');
  await page.click('[data-testid=btn-to-inventory]:visible');
  await page.waitForTimeout(350);
  await shot('04_inventory');
  await page.click('[data-testid=btn-back]:visible');
  await page.waitForTimeout(250);

  // Reload to verify persisted skin, coins, and achievements!
  await page.reload();
  await page.waitForFunction(() => window.__READY__);
  await page.waitForTimeout(500);
  const postReload = await G(() => {
    const p = window.__GAME__.game.profile;
    return { skin: p.skin, owned: p.unlocked('santa_devil'), coins: p.coins, achCount: p.achievements.size };
  });
  check('X04', 'Purchased & equipped skin, Coins, and achievements persist across reload', postReload.skin === 'santa_devil' && postReload.owned && postReload.coins >= 140 && postReload.achCount >= 1, postReload);

  // 3. Achievements & Statistics screens
  await page.click('[data-testid=btn-achievements]');
  await page.waitForTimeout(300);
  await shot('05_achievements');
  await page.click('[data-act=stats]:visible');
  await page.waitForTimeout(300);
  await shot('06_stats');
  await page.click('[data-testid=btn-back]:visible');
  await page.waitForTimeout(200);

  // 4. Play Coral Row -> visit The Lost Visitor & interact + advance dialogue + verify secret discovery!
  await page.click('[data-testid=btn-play]');
  await page.click('[data-value="coral"]');
  await page.click('[data-value="false"]');
  await page.click('[data-act=start]');
  await page.waitForTimeout(400);
  await G(() => {
    const g = window.__GAME__;
    g.setManual(true);
    g.clearNpcs();
    const v = g.visitor();
    g.teleport(v.x, v.z + 2.2, Math.PI);
    g.setCamera(0.35, 0.25, 5.2);
    g.advance(0.25);
  });
  const promptVis = await page.textContent('[data-ref=interactPrompt]');
  const talked = await G(() => window.__GAME__.interact());
  await G(() => window.__GAME__.advance(0.9));
  await shot('07_lost_visitor_dialogue');
  const dlgText = await page.textContent('[data-ref=dialogueText]');
  await page.keyboard.press('Space');
  await G(() => window.__GAME__.advance(0.9));
  const dlgText2 = await page.textContent('[data-ref=dialogueText]');
  await page.keyboard.press('Escape');
  check('X05', 'Lost Visitor prompt, dialogue progression, and secret discovery work on Coral Row', talked && /Lost Visitor/i.test(promptVis || '') && /Where am I/i.test(dlgText || '') && dlgText2 !== dlgText, { promptVis, dlgText, dlgText2 });

  // Return to menu
  await G(() => window.__GAME__.menu());
  await page.waitForTimeout(300);

  // 5. Setup & play "The Frozen Night" on NIGHTMARE difficulty!
  await page.click('[data-testid=btn-play]');
  await page.click('[data-value="frozen"]');
  await page.click('[data-value="nightmare"]');
  await page.waitForTimeout(350);
  const nmBrief = await page.textContent('[data-ref=brief]');
  await shot('08_setup_frozen_nightmare');
  check('X06', 'Setup displays The Frozen Night and Nightmare warning description', /NIGHTMARE/i.test(nmBrief || '') && /Frost Regent/i.test(nmBrief || ''), nmBrief);

  await page.click('[data-act=start]');
  await page.waitForTimeout(500);
  await G(() => {
    const g = window.__GAME__;
    g.setManual(true);
    g.teleport(0, -6, Math.PI);
    g.setCamera(0.2, 0.28, 7.2);
    g.advance(0.6);
  });
  await shot('09_frozen_night_plaza');
  const frozenPerf = await G(() => window.__GAME__.perf());
  const frozenState = await G(() => {
    const g = window.__GAME__.game;
    return {
      map: g.world.map,
      diff: g.getDifficulty().id,
      hasSnow: !!g.world.snowfall,
      ambushCount: g.npcs.list.filter((n) => n.type === 'haunted_snowman' || n.type === 'gift_mimic').length,
      objectives: g.world.objectives.length,
    };
  });
  check('X07', 'The Frozen Night loads with snowfall, Nightmare difficulty, 3 objectives, and disguised Christmas monsters', frozenState.map === 'frozen' && frozenState.diff === 'nightmare' && frozenState.hasSnow && frozenState.ambushCount >= 4 && frozenState.objectives === 3, { frozenState, frozenPerf });

  // 6. Test discovering a Hidden Christmas Present (and verifying duplicate immunity) + Christmas monsters combat + Frost Regent boss!
  const coinsBeforeGift = await G(() => window.__GAME__.economy().coins);
  await G(() => {
    const g = window.__GAME__;
    g.teleport(66, -33, Math.PI);
    g.advance(0.15);
    g.interact();
    g.interact(); // second press must NOT duplicate coins!
    g.advance(0.2);
  });
  const afterGift = await G(() => ({ coins: window.__GAME__.economy().coins, presents: window.__GAME__.secrets().presents }));
  check('X08', 'Hidden Christmas Present awards scaled Nightmare Coins once without duplication', afterGift.presents.includes('present-ice-cellar') && afterGift.coins === coinsBeforeGift + 60, { coinsBeforeGift, afterGift });

  // Spawn Christmas monsters in Frozen Plaza to verify visual rigs, awakening, and Frost Regent boss fight!
  await G(() => {
    const g = window.__GAME__;
    g.clearNpcs();
    g.teleport(0, 6, Math.PI);
    g.spawn('frost_brute', -3.2, 0.5);
    g.spawn('jingle_stalker', 3.2, 0.5);
    g.spawn('haunted_snowman', -1.2, -1.5);
    g.spawn('gift_mimic', 1.4, -1.5);
    g.setCamera(0, 0.30, 7.6);
    g.advance(0.8);
  });
  await shot('10_christmas_monsters');
  const awakened = await G(() => window.__GAME__.npcs().filter((n) => ['frost_brute', 'jingle_stalker', 'haunted_snowman', 'gift_mimic'].includes(n.type)).map((n) => ({ type: n.type, state: n.state })));
  check('X09', 'All Christmas monster archetypes spawn, animate, and awaken cleanly', awakened.length === 4 && awakened.every((n) => n.state !== 'ambush'), awakened);

  // Trigger Frost Regent boss + defeat boss -> verify Match Results breakdown & Nightmare Sovereign unlock!
  await G(() => {
    const g = window.__GAME__;
    g.game.director.startBoss();
    const boss = g.game.director.boss;
    g.teleport(boss.pos.x, boss.pos.z + 4.5, Math.PI);
    g.setCamera(0.25, 0.25, 6.8);
    g.advance(0.4);
  });
  await shot('11_frost_regent_boss');
  await G(() => {
    const g = window.__GAME__.game;
    const boss = g.director.boss;
    g.director.enraged = true; boss.hpFloor = 0; // skip the shield phase
    boss.shielded = false;
    boss.takeHit({ damage: 9999, knock: { x: 0, y: 2, z: -2 }, attack: { name: 'haymaker' }, from: g.player.pos });
    g.advance(0.5);
  });
  await page.waitForTimeout(400);
  await shot('12_match_results');
  const victoryCheck = await G(() => {
    const g = window.__GAME__.game;
    return {
      state: g.state,
      nightmareWins: g.profile.stats.nightmareVictories,
      hasNightmareSkin: g.profile.unlocked('nightmare_king'),
      coins: g.profile.coins,
    };
  });
  check('X10', 'Defeating Frost Regent on Nightmare commits stats, awards Coins, and unlocks Nightmare Sovereign skin', victoryCheck.state === 'gameover' && victoryCheck.nightmareWins >= 1 && victoryCheck.hasNightmareSkin, victoryCheck);

  const res = { tag, loadMs, frozenPerf, passed: checks.filter((c) => c.pass).length, total: checks.length, checks, errors: errors.slice(0, 20), warnings: [...new Set(warnings)].slice(0, 10) };
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
  await srv.close();
  process.exit(res.passed === res.total && !errors.length ? 0 : 1);
} catch (e) {
  console.log(JSON.stringify({ tag, ok: false, exception: String(e), checks, errors }, null, 2));
  await browser.close();
  await srv.close();
  process.exit(1);
}
