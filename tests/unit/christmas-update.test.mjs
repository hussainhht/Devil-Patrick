import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTIES, getDifficultyConfig, normalizeDifficulty, isNightmare } from '../../src/game/Difficulty.js';
import { CATALOG, CATALOG_BY_ID, RARITIES, isShopPurchasable, filterCatalog } from '../../src/game/Catalog.js';
import { ACHIEVEMENTS, evaluateAchievements, getAchievementProgress } from '../../src/game/Achievements.js';
import { Profile, SAVE_VERSION } from '../../src/game/Profile.js';
import { SECRETS, CHRISTMAS_PRESENTS } from '../../src/game/Secrets.js';
import { pickVisitorDialogue } from '../../src/entities/LostVisitor.js';
import { raid } from '../../src/game/Director.js';
import { getNpcStats } from '../../src/entities/NPC.js';

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    _dump() { return Object.fromEntries(map.entries()); },
  };
}

test('Difficulty config covers easy, normal, hard, nightmare with proper multipliers', () => {
  assert.deepEqual(DIFFICULTIES, ['easy', 'normal', 'hard', 'nightmare']);
  assert.equal(normalizeDifficulty('false'), 'normal');
  assert.equal(normalizeDifficulty('true'), 'hard');
  assert.equal(normalizeDifficulty('nightmare'), 'nightmare');
  assert.equal(isNightmare({ difficulty: 'nightmare' }), true);
  assert.equal(isNightmare({ difficulty: 'hard' }), false);

  const easy = getDifficultyConfig('easy');
  const norm = getDifficultyConfig('normal');
  const hard = getDifficultyConfig('hard');
  const nm = getDifficultyConfig('nightmare');
  assert.equal(easy.coinMult, 0.75);
  assert.equal(norm.coinMult, 1.0);
  assert.equal(hard.coinMult, 1.5);
  assert.equal(nm.coinMult, 2.0);
  assert.ok(nm.hearingRange > hard.hearingRange);
  assert.ok(nm.memorySec > hard.memorySec);
  assert.ok(nm.fogFarMult < 0.7);
});

test('Catalog has 26 unique items across rarities, collections, and non-purchasable exclusives', () => {
  assert.equal(CATALOG.length, 26);
  assert.equal(CATALOG_BY_ID.size, 26);
  for (const r of RARITIES) {
    assert.ok(CATALOG.some((i) => i.rarity === r), `Missing rarity ${r}`);
  }
  const shopBuyable = CATALOG.filter(isShopPurchasable);
  assert.ok(shopBuyable.length >= 15);
  assert.equal(isShopPurchasable(CATALOG_BY_ID.get('nightmare_king')), false);
  assert.equal(isShopPurchasable(CATALOG_BY_ID.get('lost_relic')), false);
  assert.equal(isShopPurchasable(CATALOG_BY_ID.get('holiday_spirit')), false);

  const christmas = filterCatalog(CATALOG, { category: 'christmas' });
  assert.ok(christmas.length >= 6);
});

test('Profile v2 migrates v1 saves losslessly, enforces atomic purchases, and blocks reward duplication', () => {
  const v1Store = makeStorage({
    'coral-row-profile-v1': JSON.stringify({
      xp: 320,
      points: 1,
      skin: 'gold',
      skills: ['speed', 'jump'],
      claimed: ['crab'],
      records: { coral0: 5, dark1: 3 },
    }),
  });
  const p = new Profile(v1Store);
  assert.equal(p.migratedFrom, 1);
  assert.equal(p.version, SAVE_VERSION);
  assert.equal(p.xp, 320);
  assert.equal(p.level, 4);
  assert.equal(p.skin, 'gold');
  assert.equal(p.unlocked('crab'), true);
  assert.equal(p.best('coral', false), 5);
  assert.equal(p.best('dark', true), 3);
  assert.equal(p.coins, 0);

  // Zero-coin purchase fails cleanly
  const failBuy = p.buyItem('coral_punk');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_coins');
  assert.equal(p.coins, 0);

  // Exact coins purchase succeeds once, duplicate blocked, secret non-purchasable blocked
  assert.equal(p.addCoins(140), true);
  assert.equal(p.coins, 140);
  const okBuy = p.buyItem('coral_punk');
  assert.equal(okBuy.ok, true);
  assert.equal(p.coins, 0);
  assert.equal(p.unlocked('coral_punk'), true);
  assert.equal(p.buyItem('coral_punk').ok, false);
  assert.equal(p.buyItem('nightmare_king').ok, false);

  // One-time secret & present discovery cannot be farmed repeatedly
  assert.equal(p.discoverSecret('coral_bottle', { coins: 45, xp: 15 }), true);
  const coinsAfter = p.coins;
  assert.equal(p.discoverSecret('coral_bottle', { coins: 45, xp: 15 }), false);
  assert.equal(p.coins, coinsAfter);

  assert.equal(p.findPresent('present-ice-cellar', { coins: 30, xp: 10 }), true);
  const coinsAfterGift = p.coins;
  assert.equal(p.findPresent('present-ice-cellar', { coins: 30, xp: 10 }), false);
  assert.equal(p.coins, coinsAfterGift);

  // Reloading preserves coins, owned items, secrets, presents, and frozen/nightmare records
  p.equip('coral_punk');
  p.record('frozen', 'nightmare', 6);
  const reloaded = new Profile(v1Store);
  assert.equal(reloaded.coins, coinsAfterGift);
  assert.equal(reloaded.skin, 'coral_punk');
  assert.equal(reloaded.unlocked('coral_punk'), true);
  assert.equal(reloaded.secrets.has('coral_bottle'), true);
  assert.equal(reloaded.presents.has('present-ice-cellar'), true);
  assert.equal(reloaded.best('frozen', 'nightmare'), 6);
});

test('Achievements unlock exclusive skins and never pay rewards twice', () => {
  const store = makeStorage();
  const p = new Profile(store);
  assert.equal(ACHIEVEMENTS.length, 20);

  // Find all 6 Christmas presents -> unlocks Winter Legend skin
  for (const pr of CHRISTMAS_PRESENTS) {
    p.findPresent(pr.id, { coins: 30, xp: 10 });
  }
  const unlocked1 = evaluateAchievements(p);
  assert.ok(unlocked1.some((a) => a.id === 'presents_all'));
  assert.equal(p.unlocked('holiday_spirit'), true);
  const coinsSnapshot = p.coins;
  const unlocked2 = evaluateAchievements(p);
  assert.equal(unlocked2.length, 0);
  assert.equal(p.coins, coinsSnapshot);

  // Nightmare win unlocks Nightmare Sovereign skin
  p.recordMatch({ map: 'frozen', won: true, time: 180, defeats: 25, tasks: 3, score: 8500, difficulty: 'nightmare', secretEnding: true });
  const unlocked3 = evaluateAchievements(p);
  assert.ok(unlocked3.some((a) => a.id === 'nightmare_conqueror'));
  assert.ok(unlocked3.some((a) => a.id === 'shattered_snowglobe'));
  assert.equal(p.unlocked('nightmare_king'), true);
  const prog = getAchievementProgress(ACHIEVEMENTS.find((a) => a.id === 'nightmare_conqueror'), p);
  assert.equal(prog.done, true);
});

test('Secrets cover all 3 maps, Lost Visitor has contextual dialogue, Christmas enemies & Nightmare stats work', () => {
  assert.ok(SECRETS.some((s) => s.map === 'coral'));
  assert.ok(SECRETS.some((s) => s.map === 'dark'));
  assert.ok(SECRETS.some((s) => s.map === 'frozen'));
  assert.equal(CHRISTMAS_PRESENTS.length, 6);

  const p = new Profile(null);
  const first = pickVisitorDialogue(p, { difficulty: 'normal' }, 0);
  assert.equal(first.branch, 'first');
  assert.ok(first.lines.some((l) => /where am i/i.test(l)));
  p.recordVisitorTalk();
  const nm = pickVisitorDialogue(p, { difficulty: 'nightmare' }, 0);
  assert.equal(nm.branch, 'nightmare');

  const frozenWave = raid(1, false, 'frozen', 'normal');
  assert.ok(frozenWave.roles.some((r) => ['jingle_stalker', 'haunted_snowman', 'gift_mimic', 'frost_brute', 'frost_regent'].includes(r)));

  const nmBrute = getNpcStats('frost_brute', 'nightmare');
  const normBrute = getNpcStats('frost_brute', 'normal');
  assert.ok(nmBrute.hp[0] > normBrute.hp[0]);
  assert.ok(nmBrute.damage > normBrute.damage);
});
