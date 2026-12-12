import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Profile, TRACK, SKILLS } from '../../src/game/Profile.js';

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    _dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function savedEntry(storage) {
  const values = Object.values(storage._dump());
  assert.equal(values.length, 1);
  return JSON.parse(values[0]);
}

function savedKey(storage) {
  const keys = Object.keys(storage._dump());
  assert.equal(keys.length, 1);
  return keys[0];
}

test('TRACK and SKILLS exports match progression spec', () => {
  assert.ok(Array.isArray(TRACK));
  assert.deepEqual(
    TRACK.map((m) => m.xp),
    [40, 50, 75, 100, 150, 200, 250, 300, 350, 400, 500, 550, 600, 700, 800, 900],
  );
  for (const item of TRACK) {
    assert.equal(typeof item.xp, 'number');
    assert.equal(typeof item.label, 'string');
    assert.ok(item.label.length > 0);
  }

  assert.ok(Array.isArray(SKILLS));
  assert.equal(SKILLS.length, 9);
  const byId = new Map(SKILLS.map((s) => [s.id, s]));
  assert.deepEqual([...byId.keys()], ['speed', 'health', 'jump', 'regen', 'flow', 'punch', 'spin', 'slam', 'guard']);
  for (const skill of SKILLS) {
    assert.equal(typeof skill.id, 'string');
    assert.equal(typeof skill.name, 'string');
    assert.equal(typeof skill.description, 'string');
    assert.ok(skill.name.length > 0);
    assert.ok(skill.description.length > 0);
  }
  assert.equal(byId.get('speed').requires, null);
  assert.equal(byId.get('health').requires, null);
  assert.equal(byId.get('jump').requires, 'speed');
  assert.equal(byId.get('regen').requires, 'health');
});

test('initial defaults, free skins, and no owned skills', () => {
  const profile = new Profile(null);
  assert.equal(profile.xp, 0);
  assert.equal(profile.points, 0);
  assert.equal(profile.skin, 'ember');

  assert.equal(profile.unlocked('ember'), true);
  assert.equal(profile.unlocked('pink'), true);
  assert.equal(profile.unlocked('tide'), false);
  assert.equal(profile.unlocked('gold'), false);
  assert.equal(profile.unlocked('nonexistent'), false);
  assert.equal(profile.unlocked(null), false);

  assert.equal(profile.has('speed'), false);
  assert.equal(profile.has('health'), false);
  assert.equal(profile.has('jump'), false);
  assert.equal(profile.has('regen'), false);
  assert.equal(profile.has('unknown'), false);
});

test('earn awards skill points at 50, 150, 250, 400 and ignores invalid amounts', () => {
  const profile = new Profile(makeStorage());

  for (const bad of [0, -10, NaN, Infinity, -Infinity, '50', null, undefined]) {
    profile.earn(bad);
  }
  assert.equal(profile.xp, 0);
  assert.equal(profile.points, 0);

  profile.earn(49);
  assert.equal(profile.xp, 49);
  assert.equal(profile.points, 0);

  profile.earn(1); // 50
  assert.equal(profile.xp, 50);
  assert.equal(profile.points, 1);

  profile.earn(100); // 150
  assert.equal(profile.xp, 150);
  assert.equal(profile.points, 2);

  profile.earn(250); // 400 -> crosses 250 and 400 in one jump
  assert.equal(profile.xp, 400);
  assert.equal(profile.points, 4);

  profile.earn(500); // 900 -> complete all three branches
  assert.equal(profile.xp, 900);
  assert.equal(profile.points, 9);
});

test('skins unlock at thresholds and equip returns boolean', () => {
  const profile = new Profile(makeStorage());

  assert.equal(profile.equip('pink'), true);
  assert.equal(profile.skin, 'pink');

  assert.equal(profile.equip('tide'), false);
  assert.equal(profile.skin, 'pink');

  profile.earn(99);
  assert.equal(profile.unlocked('tide'), false);
  assert.equal(profile.equip('tide'), false);

  profile.earn(1); // 100
  assert.equal(profile.unlocked('tide'), true);
  assert.equal(profile.unlocked('gold'), false);
  assert.equal(profile.equip('tide'), true);
  assert.equal(profile.skin, 'tide');

  assert.equal(profile.equip('gold'), false);
  profile.earn(200); // 300
  assert.equal(profile.unlocked('gold'), true);
  assert.equal(profile.equip('gold'), true);
  assert.equal(profile.skin, 'gold');

  assert.equal(profile.equip('missing'), false);
  assert.equal(profile.skin, 'gold');
});

test('buy enforces points, prerequisites, uniqueness, and valid ids', () => {
  const profile = new Profile(makeStorage());

  // No points yet
  assert.equal(profile.buy('speed'), false);
  assert.equal(profile.has('speed'), false);

  // Earn 1 point (50 XP)
  profile.earn(50);
  assert.equal(profile.points, 1);

  // Cannot buy tier-2 skill without prerequisite
  assert.equal(profile.buy('jump'), false);
  assert.equal(profile.buy('regen'), false);
  assert.equal(profile.points, 1);

  // Unknown skill fails
  assert.equal(profile.buy('laser'), false);
  assert.equal(profile.buy(null), false);
  assert.equal(profile.points, 1);

  // Buy speed
  assert.equal(profile.buy('speed'), true);
  assert.equal(profile.has('speed'), true);
  assert.equal(profile.points, 0);

  // Cannot buy speed again even after earning another point
  profile.earn(100); // 150 XP -> +1 point
  assert.equal(profile.points, 1);
  assert.equal(profile.buy('speed'), false);
  assert.equal(profile.points, 1);

  // Now jump prerequisite (speed) is met, while regen prerequisite (health) is not
  assert.equal(profile.buy('regen'), false);
  assert.equal(profile.buy('jump'), true);
  assert.equal(profile.has('jump'), true);
  assert.equal(profile.points, 0);

  // Earn remaining points and complete health -> regen
  profile.earn(250); // 400 XP -> +2 points
  assert.equal(profile.points, 2);
  assert.equal(profile.buy('health'), true);
  assert.equal(profile.buy('regen'), true);
  assert.equal(profile.has('health'), true);
  assert.equal(profile.has('regen'), true);
  assert.equal(profile.points, 0);
});

test('persists state across instances and falls back to globalThis.localStorage', () => {
  const storage = makeStorage();
  const p1 = new Profile(storage);
  p1.earn(160);
  assert.equal(p1.buy('speed'), true);
  assert.equal(p1.equip('tide'), true);

  const p2 = new Profile(storage);
  assert.equal(p2.xp, 160);
  assert.equal(p2.points, 1);
  assert.equal(p2.skin, 'tide');
  assert.equal(p2.has('speed'), true);
  assert.equal(p2.has('health'), false);

  // Default constructor uses globalThis.localStorage when present
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const mockGlobalStorage = makeStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockGlobalStorage,
    configurable: true,
    writable: true,
  });
  try {
    const g1 = new Profile();
    g1.earn(50);
    assert.equal(g1.buy('health'), true);

    const g2 = new Profile();
    assert.equal(g2.xp, 50);
    assert.equal(g2.points, 0);
    assert.equal(g2.has('health'), true);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('validates corrupted or tampered saves cleanly', () => {
  // Discover the storage key from a valid write
  const probe = makeStorage();
  new Profile(probe).earn(10);
  const key = savedKey(probe);
  assert.equal(savedEntry(probe).xp, 10);

  // Malformed JSON / wrong root shapes
  for (const badRaw of ['{bad json', 'null', '[]', '"string"', '42', '']) {
    const p = new Profile(makeStorage({ [key]: badRaw }));
    assert.equal(p.xp, 0);
    assert.equal(p.points, 0);
    assert.equal(p.skin, 'ember');
    assert.equal(p.has('speed'), false);
  }

  // Tampered XP, points, orphan prerequisite, duplicate/unknown skills, locked skin
  const tampered = makeStorage({
    [key]: JSON.stringify({
      xp: 150,
      points: 999,
      skin: 'gold', // requires 300 XP
      skills: ['regen', 'jump', 'speed', 'speed', 'bogus', 123], // regen lacks health; jump+speed valid (2 pts)
    }),
  });
  const p = new Profile(tampered);
  assert.equal(p.xp, 150);
  assert.equal(p.skin, 'ember'); // reset because gold is locked at 150 XP
  assert.equal(p.has('speed'), true);
  assert.equal(p.has('jump'), true);
  assert.equal(p.has('regen'), false); // dropped because health missing
  assert.equal(p.points, 0); // 2 earned at 150 XP minus 2 valid skills

  // Tampered skills exceeding earned points for XP
  const overSpent = makeStorage({
    [key]: JSON.stringify({
      xp: 50, // only 1 point earned
      points: 5,
      skin: 'pink',
      skills: ['speed', 'health'],
    }),
  });
  const pOver = new Profile(overSpent);
  assert.equal(pOver.xp, 50);
  assert.equal(pOver.skin, 'pink');
  assert.equal(pOver.has('speed'), true);
  assert.equal(pOver.has('health'), false);
  assert.equal(pOver.points, 0);

  // Negative / non-finite XP resets to 0
  const badXp = makeStorage({
    [key]: JSON.stringify({
      xp: -100,
      points: 2,
      skin: 'tide',
      skills: ['speed'],
    }),
  });
  const pBadXp = new Profile(badXp);
  assert.equal(pBadXp.xp, 0);
  assert.equal(pBadXp.points, 0);
  assert.equal(pBadXp.skin, 'ember');
  assert.equal(pBadXp.has('speed'), false);
});

test('tolerates storage read/write failures and broken localStorage getter', () => {
  const throwingStorage = {
    getItem() {
      throw new Error('storage read blocked');
    },
    setItem() {
      throw new Error('quota exceeded');
    },
  };

  const p = new Profile(throwingStorage);
  assert.equal(p.xp, 0);
  assert.equal(p.points, 0);
  assert.equal(p.skin, 'ember');

  p.earn(100);
  assert.equal(p.xp, 100);
  assert.equal(p.points, 1);
  assert.equal(p.buy('speed'), true);
  assert.equal(p.has('speed'), true);
  assert.equal(p.equip('tide'), true);
  assert.equal(p.skin, 'tide');

  // Throwing globalThis.localStorage getter
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    get() {
      throw new Error('SecurityError');
    },
    configurable: true,
  });
  try {
    const pSec = new Profile();
    pSec.earn(50);
    assert.equal(pSec.points, 1);
    assert.equal(pSec.buy('health'), true);
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});
