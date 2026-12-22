import { CATALOG_BY_ID, isShopPurchasable } from './Catalog.js';
import { normalizeDifficulty } from './Difficulty.js';

const STORAGE_KEY = 'coral-row-profile-v1';
export const SAVE_VERSION = 2;

const POINT_MILESTONES = Object.freeze([50, 150, 250, 400, 500, 600, 700, 800, 900]);

export const DARK_XP = 40;
export const SKIN_COSTS = Object.freeze({
  ember: 0,
  pink: 0,
  tide: 100,
  gold: 300,
  star: 75, crab: 200, sponge: 350, squirrel: 550,
});

export const TRACK = Object.freeze([
  { xp: DARK_XP, label: 'The Dark', map: true },
  ...POINT_MILESTONES.map(xp => ({ xp, label: '+1 Skill Point' })),
  ...Object.entries(SKIN_COSTS).filter(([, xp]) => xp).map(([skin, xp]) => ({ xp, skin, label: 'Skin · ' + skin })),
].sort((a, b) => a.xp - b.xp));

export const SKILLS = Object.freeze([
  ['speed', 'Swift Fins', '+15% sprint speed', null, 'Movement'],
  ['health', 'Tough Shell', '+25 max HP', null, 'Survival'],
  ['jump', 'Spring Leap', '+15% jump height', 'speed', 'Movement'],
  ['regen', 'Rapid Regen', 'Double regeneration', 'health', 'Survival'],
  ['flow', 'Slipstream', 'Dash recovers 35% faster', 'jump', 'Movement'],
  ['punch', 'Power Punch', '+20% punch damage', null, 'Combat'],
  ['spin', 'Whirlpool', 'Spin recovers 30% faster', 'punch', 'Combat'],
  ['slam', 'Aftershock', '+25% slam damage', 'spin', 'Combat'],
  ['guard', 'Pearl Guard', 'Take 20% less damage', 'regen', 'Survival'],
].map(([id, name, description, requires, branch]) => Object.freeze({id, name, description, requires, branch})));

const SKILL_BY_ID = new Map(SKILLS.map((skill) => [skill.id, skill]));
const FREE_SKINS = new Set(['ember', 'pink']);
const AUTO_XP_SKINS = new Set(['ember', 'pink', 'tide', 'gold']);
const RECORD_MAPS = ['coral', 'dark', 'frozen'];

function emptyMapStat() {
  return { matches: 0, victories: 0, deaths: 0, defeats: 0, bestWave: 0, bestScore: 0, playtime: 0 };
}

function emptyStats() {
  return {
    playtime: 0,
    matches: 0,
    victories: 0,
    deaths: 0,
    longestSurvival: 0,
    tasksCompleted: 0,
    wavesCleared: 0,
    defeats: 0,
    coinsEarned: 0,
    coinsSpent: 0,
    purchases: 0,
    skinChanges: 0,
    nightmareVictories: 0,
    secretEndings: 0,
    perMap: {
      coral: emptyMapStat(),
      dark: emptyMapStat(),
      frozen: emptyMapStat(),
    },
  };
}

function safeNonNeg(val, fallback = 0) {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : fallback;
}

function safeNonNegInt(val, fallback = 0) {
  return Number.isSafeInteger(val) && val >= 0 ? val : fallback;
}

function resolveDefaultStorage() {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function pointsEarnedForXp(xp) {
  let count = 0;
  for (const threshold of POINT_MILESTONES) {
    if (xp >= threshold) count += 1;
  }
  return count;
}

function isUnlockedAtXp(skinId, xp) {
  if (typeof skinId !== 'string' || !Object.hasOwn(SKIN_COSTS, skinId)) {
    return false;
  }
  return xp >= SKIN_COSTS[skinId];
}

function validateSkills(rawSkills, maxPoints) {
  if (!Array.isArray(rawSkills) || maxPoints <= 0) {
    return new Set();
  }

  const candidateIds = new Set();
  for (const id of rawSkills) {
    if (typeof id === 'string' && SKILL_BY_ID.has(id)) {
      candidateIds.add(id);
    }
  }

  const validated = new Set();
  let progressed = true;
  while (progressed && validated.size < maxPoints) {
    progressed = false;
    for (const skill of SKILLS) {
      if (validated.size >= maxPoints) break;
      if (!candidateIds.has(skill.id) || validated.has(skill.id)) continue;
      if (skill.requires === null || validated.has(skill.requires)) {
        validated.add(skill.id);
        progressed = true;
      }
    }
  }

  return validated;
}

function recordKey(map, difficultyOrHard) {
  const m = RECORD_MAPS.includes(map) ? map : 'coral';
  if (typeof difficultyOrHard === 'boolean') return m + Number(difficultyOrHard);
  const d = normalizeDifficulty(difficultyOrHard);
  if (d === 'normal') return m + '0';
  if (d === 'hard') return m + '1';
  return `${m}_${d}`;
}

export class Profile {
  #storage;
  #skills;
  #claimed = new Set();
  #records = {};
  #ownedItems = new Set();
  #secrets = new Set();
  #presents = new Set();
  #achievements = new Set();
  #claimedRewards = new Set();
  #recentlyUnlocked = new Set();

  get dark() { return this.xp >= DARK_XP; }
  get level() { return Math.floor(this.xp / 100) + 1; }
  get secrets() { return this.#secrets; }
  get presents() { return this.#presents; }
  get achievements() { return this.#achievements; }
  get ownedItems() { return this.#ownedItems; }
  get recentlyUnlocked() { return this.#recentlyUnlocked; }

  best(map, difficultyOrHard = false) {
    return this.#records[recordKey(map, difficultyOrHard)] || 0;
  }

  record(map, difficultyOrHard, wave) {
    if (!Number.isSafeInteger(wave) || wave <= 0) return;
    const key = recordKey(map, difficultyOrHard);
    let changed = false;
    if (wave > (this.#records[key] || 0)) {
      this.#records[key] = wave;
      changed = true;
    }
    const m = RECORD_MAPS.includes(map) ? map : 'coral';
    if (wave > this.stats.perMap[m].bestWave) {
      this.stats.perMap[m].bestWave = wave;
      changed = true;
    }
    if (changed) this.#save();
  }

  maxWave() {
    let best = 0;
    for (const v of Object.values(this.#records)) if (v > best) best = v;
    return best;
  }

  bestNightmareWave() {
    let best = 0;
    for (const m of RECORD_MAPS) {
      const v = this.#records[`${m}_nightmare`] || 0;
      if (v > best) best = v;
    }
    return best;
  }

  claim(id) {
    if (this.unlocked(id) || !isUnlockedAtXp(id, this.xp)) return false;
    this.#claimed.add(id);
    this.#recentlyUnlocked.add(id);
    this.#save();
    return true;
  }

  constructor(storage = resolveDefaultStorage()) {
    this.#storage = storage ?? null;
    this.sessionOnly = !this.#storage;
    this.version = SAVE_VERSION;
    this.migratedFrom = null;
    this.xp = 0;
    this.points = 0;
    this.coins = 0;
    this.skin = 'ember';
    this.equipped = { skin: 'ember', accessory: null, trail: null, emote: null };
    this.visitorTalks = 0;
    this.stats = emptyStats();
    this.#skills = new Set();
    this.#load();
  }

  earn(amount) {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return this.xp;
    }
    const prevPoints = pointsEarnedForXp(this.xp);
    this.xp += amount;
    const nextPoints = pointsEarnedForXp(this.xp);
    if (nextPoints > prevPoints) {
      this.points += nextPoints - prevPoints;
    }
    this.#save();
    return this.xp;
  }

  addCoins(amount, rewardKey = null) {
    const clean = Math.floor(amount);
    if (!Number.isSafeInteger(clean) || clean <= 0) return false;
    if (rewardKey) {
      if (this.#claimedRewards.has(rewardKey)) return false;
      this.#claimedRewards.add(rewardKey);
    }
    this.coins += clean;
    this.stats.coinsEarned += clean;
    this.#save();
    return true;
  }

  hasClaimedReward(key) {
    return typeof key === 'string' && this.#claimedRewards.has(key);
  }

  claimReward(key, { coins = 0, xp = 0, item = null } = {}) {
    if (typeof key !== 'string' || !key || this.#claimedRewards.has(key)) return false;
    this.#claimedRewards.add(key);
    const c = Math.floor(coins);
    if (Number.isSafeInteger(c) && c > 0) {
      this.coins += c;
      this.stats.coinsEarned += c;
    }
    if (typeof xp === 'number' && Number.isFinite(xp) && xp > 0) {
      const prevPoints = pointsEarnedForXp(this.xp);
      this.xp += xp;
      const nextPoints = pointsEarnedForXp(this.xp);
      if (nextPoints > prevPoints) this.points += nextPoints - prevPoints;
    }
    if (item && CATALOG_BY_ID.has(item)) {
      this.#ownedItems.add(item);
      this.#recentlyUnlocked.add(item);
    }
    this.#save();
    return true;
  }

  has(id) {
    return typeof id === 'string' && this.#skills.has(id);
  }

  buy(id) {
    if (typeof id !== 'string') return false;
    const skill = SKILL_BY_ID.get(id);
    if (!skill) return false;
    if (this.#skills.has(id)) return false;
    if (skill.requires !== null && !this.#skills.has(skill.requires)) return false;
    if (this.points < 1) return false;

    this.#skills.add(id);
    this.points -= 1;
    this.#save();
    return true;
  }

  unlocked(skinId) {
    if (typeof skinId !== 'string') return false;
    if (Object.hasOwn(SKIN_COSTS, skinId)) {
      return isUnlockedAtXp(skinId, this.xp) && (AUTO_XP_SKINS.has(skinId) || this.#claimed.has(skinId));
    }
    if (CATALOG_BY_ID.has(skinId)) {
      return this.#ownedItems.has(skinId);
    }
    return false;
  }

  ownsCount() {
    let n = 0;
    for (const id of CATALOG_BY_ID.keys()) {
      if (this.unlocked(id)) n++;
    }
    return n;
  }

  hasHighTierCosmetic() {
    for (const id of this.#ownedItems) {
      const it = CATALOG_BY_ID.get(id);
      if (it && (it.rarity === 'epic' || it.rarity === 'legendary')) return true;
    }
    return false;
  }

  buyItem(itemId) {
    const it = CATALOG_BY_ID.get(itemId);
    if (!it || !isShopPurchasable(it)) return { ok: false, reason: 'not_purchasable' };
    if (this.unlocked(itemId)) return { ok: false, reason: 'already_owned' };
    if (this.coins < it.price) return { ok: false, reason: 'insufficient_coins', missing: it.price - this.coins };
    this.coins -= it.price;
    this.stats.coinsSpent += it.price;
    this.stats.purchases += 1;
    this.#ownedItems.add(itemId);
    this.#recentlyUnlocked.add(itemId);
    this.#save();
    return { ok: true, item: it, coins: this.coins };
  }

  grantItem(itemId) {
    if (!CATALOG_BY_ID.has(itemId) || this.unlocked(itemId)) return false;
    this.#ownedItems.add(itemId);
    this.#recentlyUnlocked.add(itemId);
    this.#save();
    return true;
  }

  equip(skinId) {
    if (!this.unlocked(skinId)) return false;
    if (this.skin !== skinId) {
      this.skin = skinId;
      this.equipped.skin = skinId;
      this.stats.skinChanges += 1;
      this.#recentlyUnlocked.delete(skinId);
      this.#save();
    }
    return true;
  }

  equipDefault() {
    return this.equip('ember');
  }

  discoverSecret(secretId, { coins = 50, xp = 20 } = {}) {
    if (typeof secretId !== 'string' || !secretId || this.#secrets.has(secretId)) return false;
    this.#secrets.add(secretId);
    this.claimReward(`secret:${secretId}`, { coins, xp });
    return true;
  }

  findPresent(presentId, { coins = 30, xp = 10 } = {}) {
    if (typeof presentId !== 'string' || !presentId || this.#presents.has(presentId)) return false;
    this.#presents.add(presentId);
    this.claimReward(`present:${presentId}`, { coins, xp });
    return true;
  }

  recordVisitorTalk() {
    this.visitorTalks += 1;
    this.#save();
    return this.visitorTalks;
  }

  unlockAchievement(ach) {
    if (!ach || typeof ach.id !== 'string' || this.#achievements.has(ach.id)) return false;
    this.#achievements.add(ach.id);
    this.claimReward(`ach:${ach.id}`, {
      coins: ach.coinReward || 0,
      xp: ach.xpReward || 0,
      item: ach.unlockSkin || null,
    });
    return true;
  }

  recordMatch({ map = 'coral', won = false, time = 0, defeats = 0, tasks = 0, waves = 0, score = 0, difficulty = 'normal', secretEnding = false } = {}) {
    const m = RECORD_MAPS.includes(map) ? map : 'coral';
    const cleanTime = safeNonNeg(time);
    this.stats.matches += 1;
    this.stats.playtime += cleanTime;
    if (cleanTime > this.stats.longestSurvival) this.stats.longestSurvival = cleanTime;
    if (won) {
      this.stats.victories += 1;
      if (normalizeDifficulty(difficulty) === 'nightmare') this.stats.nightmareVictories += 1;
      if (secretEnding) this.stats.secretEndings += 1;
    } else {
      this.stats.deaths += 1;
    }
    this.stats.tasksCompleted += safeNonNegInt(Math.floor(tasks));
    this.stats.wavesCleared += safeNonNegInt(Math.floor(waves));
    this.stats.defeats += safeNonNegInt(Math.floor(defeats));

    const pm = this.stats.perMap[m];
    pm.matches += 1;
    pm.playtime += cleanTime;
    if (won) pm.victories += 1; else pm.deaths += 1;
    pm.defeats += safeNonNegInt(Math.floor(defeats));
    if (waves > pm.bestWave) pm.bestWave = Math.floor(waves);
    if (score > pm.bestScore) pm.bestScore = Math.floor(score);
    this.#save();
  }

  #load() {
    if (!this.#storage || typeof this.#storage.getItem !== 'function') {
      return;
    }

    let raw;
    try {
      raw = this.#storage.getItem(STORAGE_KEY);
    } catch {
      this.sessionOnly = true;
      return;
    }

    if (typeof raw !== 'string' || raw.length === 0) {
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return;
    }

    const prevVersion = safeNonNegInt(parsed.version, 1);
    if (prevVersion < SAVE_VERSION) {
      this.migratedFrom = prevVersion;
    }

    const xp = safeNonNeg(parsed.xp, 0);
    const earnedPoints = pointsEarnedForXp(xp);
    const skills = validateSkills(parsed.skills, earnedPoints);

    this.xp = xp;
    this.#skills = skills;
    this.points = earnedPoints - skills.size;
    this.coins = safeNonNegInt(parsed.coins, 0);
    this.visitorTalks = safeNonNegInt(parsed.visitorTalks, 0);

    for (const id of Array.isArray(parsed.claimed) ? parsed.claimed : []) {
      if (isUnlockedAtXp(id, xp)) this.#claimed.add(id);
    }
    for (const id of Array.isArray(parsed.ownedItems) ? parsed.ownedItems : []) {
      if (typeof id === 'string' && CATALOG_BY_ID.has(id) && !Object.hasOwn(SKIN_COSTS, id)) {
        this.#ownedItems.add(id);
      }
    }
    for (const id of Array.isArray(parsed.secrets) ? parsed.secrets : []) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 64) this.#secrets.add(id);
    }
    for (const id of Array.isArray(parsed.presents) ? parsed.presents : []) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 64) this.#presents.add(id);
    }
    for (const id of Array.isArray(parsed.achievements) ? parsed.achievements : []) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 64) this.#achievements.add(id);
    }
    for (const id of Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : []) {
      if (typeof id === 'string' && id.length > 0 && id.length <= 96) this.#claimedRewards.add(id);
    }

    const validRecordKey = /^(coral|dark|frozen)(0|1|_easy|_nightmare)$/;
    if (parsed.records && typeof parsed.records === 'object') {
      for (const [key, value] of Object.entries(parsed.records)) {
        if (validRecordKey.test(key) && Number.isSafeInteger(value) && value > 0) {
          this.#records[key] = value;
        }
      }
    }

    if (parsed.stats && typeof parsed.stats === 'object') {
      const s = parsed.stats;
      this.stats.playtime = safeNonNeg(s.playtime);
      this.stats.matches = safeNonNegInt(s.matches);
      this.stats.victories = safeNonNegInt(s.victories);
      this.stats.deaths = safeNonNegInt(s.deaths);
      this.stats.longestSurvival = safeNonNeg(s.longestSurvival);
      this.stats.tasksCompleted = safeNonNegInt(s.tasksCompleted);
      this.stats.wavesCleared = safeNonNegInt(s.wavesCleared);
      this.stats.defeats = safeNonNegInt(s.defeats);
      this.stats.coinsEarned = safeNonNegInt(s.coinsEarned);
      this.stats.coinsSpent = safeNonNegInt(s.coinsSpent);
      this.stats.purchases = safeNonNegInt(s.purchases);
      this.stats.skinChanges = safeNonNegInt(s.skinChanges);
      this.stats.nightmareVictories = safeNonNegInt(s.nightmareVictories);
      this.stats.secretEndings = safeNonNegInt(s.secretEndings);
      if (s.perMap && typeof s.perMap === 'object') {
        for (const m of RECORD_MAPS) {
          const src = s.perMap[m];
          if (!src || typeof src !== 'object') continue;
          const dst = this.stats.perMap[m];
          dst.matches = safeNonNegInt(src.matches);
          dst.victories = safeNonNegInt(src.victories);
          dst.deaths = safeNonNegInt(src.deaths);
          dst.defeats = safeNonNegInt(src.defeats);
          dst.bestWave = safeNonNegInt(src.bestWave);
          dst.bestScore = safeNonNegInt(src.bestScore);
          dst.playtime = safeNonNeg(src.playtime);
        }
      }
    }

    const eqSkin = parsed.equipped?.skin ?? parsed.skin;
    this.skin = this.unlocked(eqSkin) ? eqSkin : 'ember';
    this.equipped = {
      skin: this.skin,
      accessory: null,
      trail: null,
      emote: null,
    };
  }

  #save() {
    if (!this.#storage || typeof this.#storage.setItem !== 'function') {
      return;
    }

    const payload = JSON.stringify({
      version: SAVE_VERSION,
      xp: this.xp,
      points: this.points,
      coins: this.coins,
      skin: this.skin,
      equipped: this.equipped,
      skills: [...this.#skills],
      claimed: [...this.#claimed],
      ownedItems: [...this.#ownedItems],
      secrets: [...this.#secrets],
      presents: [...this.#presents],
      achievements: [...this.#achievements],
      claimedRewards: [...this.#claimedRewards],
      visitorTalks: this.visitorTalks,
      records: this.#records,
      stats: this.stats,
    });

    try {
      this.#storage.setItem(STORAGE_KEY, payload);
      this.sessionOnly = false;
    } catch {
      this.sessionOnly = true;
    }
  }
}
