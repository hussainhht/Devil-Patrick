const STORAGE_KEY = 'coral-row-profile-v1';

const POINT_MILESTONES = Object.freeze([50, 150, 250, 400]);

const SKIN_COSTS = Object.freeze({
  ember: 0,
  pink: 0,
  tide: 100,
  gold: 300,
});

export const TRACK = Object.freeze([
  Object.freeze({ xp: 50, label: '+1 Skill Point' }),
  Object.freeze({ xp: 100, label: 'Tide Skin' }),
  Object.freeze({ xp: 150, label: '+1 Skill Point' }),
  Object.freeze({ xp: 250, label: '+1 Skill Point' }),
  Object.freeze({ xp: 300, label: 'Gold Skin' }),
  Object.freeze({ xp: 400, label: '+1 Skill Point' }),
]);

export const SKILLS = Object.freeze([
  Object.freeze({
    id: 'speed',
    name: 'Swift Fins',
    description: '+15% run speed',
    requires: null,
  }),
  Object.freeze({
    id: 'health',
    name: 'Tough Shell',
    description: '+25 max HP',
    requires: null,
  }),
  Object.freeze({
    id: 'jump',
    name: 'Spring Leap',
    description: '+15% jump height',
    requires: 'speed',
  }),
  Object.freeze({
    id: 'regen',
    name: 'Rapid Regen',
    description: 'Double HP regeneration',
    requires: 'health',
  }),
]);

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
    return isUnlockedAtXp(skinId, this.xp);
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
    const skin = isUnlockedAtXp(parsed.skin, xp) ? parsed.skin : 'ember';

    this.xp = xp;
    this.#skills = skills;
    this.points = earnedPoints - skills.size;
    this.skin = skin;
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
    });

    try {
      this.#storage.setItem(STORAGE_KEY, payload);
      this.sessionOnly = false;
    } catch {
      this.sessionOnly = true;
    }
  }
}
