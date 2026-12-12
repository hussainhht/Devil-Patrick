const STORAGE_KEY = 'coral-row-profile-v1';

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

export class Profile {
  #storage;
  #skills;
  #claimed = new Set();
  #records = {};
  get dark() { return this.xp >= DARK_XP; }
  best(map, hard) { return this.#records[map + Number(hard)] || 0; }
  record(map, hard, wave) {
    if (wave > this.best(map, hard)) {
      this.#records[map + Number(hard)] = wave;
      this.#save();
    }
  }
  claim(id) {
    if (this.unlocked(id) || !isUnlockedAtXp(id, this.xp)) return false;
    this.#claimed.add(id);
    this.#save();
    return true;
  }

  constructor(storage = resolveDefaultStorage()) {
    this.#storage = storage ?? null;
    this.sessionOnly = !this.#storage;
    this.xp = 0;
    this.points = 0;
    this.skin = 'ember';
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
    return isUnlockedAtXp(skinId, this.xp) && (['ember', 'pink', 'tide', 'gold'].includes(skinId) || this.#claimed.has(skinId));
  }

  equip(skinId) {
    if (!this.unlocked(skinId)) return false;
    this.skin = skinId;
    this.#save();
    return true;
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

    const xp =
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0
        ? parsed.xp
        : 0;
    const earnedPoints = pointsEarnedForXp(xp);
    const skills = validateSkills(parsed.skills, earnedPoints);

    this.xp = xp;
    this.#skills = skills;
    this.points = earnedPoints - skills.size;
    for (const id of Array.isArray(parsed.claimed) ? parsed.claimed : []) {
      if (isUnlockedAtXp(id, xp)) this.#claimed.add(id);
    }
    for (const key of ['coral0','coral1','dark0','dark1']) {
      const value = parsed.records?.[key];
      if (Number.isSafeInteger(value) && value > 0) this.#records[key] = value;
    }
    this.skin = this.unlocked(parsed.skin) ? parsed.skin : 'ember';
  }

  #save() {
    if (!this.#storage || typeof this.#storage.setItem !== 'function') {
      return;
    }

    const payload = JSON.stringify({
      xp: this.xp,
      points: this.points,
      skin: this.skin,
      skills: [...this.#skills],
      claimed: [...this.#claimed], records: this.#records,
    });

    try {
      this.#storage.setItem(STORAGE_KEY, payload);
      this.sessionOnly = false;
    } catch {
      this.sessionOnly = true;
    }
  }
}
