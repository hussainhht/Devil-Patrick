import test from 'node:test';
import assert from 'node:assert/strict';
import { MUTATIONS, FUSIONS, MUTATION_BY_ID, MAX_LEVEL, TRAITS, value, totalLevels, activeFusions, fusionUnlockedBy, rollOffer, raidTraits } from '../../src/game/Mutations.js';

test('every mutation has a rising value for each level and readable text', () => {
  assert.equal(MUTATION_BY_ID.size, MUTATIONS.length);
  for (const m of MUTATIONS) {
    assert.equal(m.v.length, MAX_LEVEL, m.id);
    for (let i = 1; i < m.v.length; i++) assert.ok(m.v[i] > m.v[i - 1], `${m.id} level ${i + 1}`);
    assert.match(m.text(m.v[0]), new RegExp(String(m.v[0]).replace('.', '\\.')));
  }
});

test('fusions need two different known mutations and activate only with both', () => {
  for (const f of FUSIONS) {
    assert.equal(new Set(f.needs).size, 2);
    for (const id of f.needs) assert.ok(MUTATION_BY_ID.has(id), `${f.id} needs ${id}`);
    const [a, b] = f.needs, levels = new Map([[a, 1]]);
    assert.ok(!activeFusions(levels).includes(f));
    assert.ok(fusionUnlockedBy(levels, b));
    levels.set(b, 1);
    assert.ok(activeFusions(levels).includes(f));
    assert.equal(fusionUnlockedBy(levels, b), null, 'owning it already unlocks nothing new');
  }
});

test('offers are distinct, skip maxed mutations and run dry only when the build is complete', () => {
  let seed = 7; const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const levels = new Map();
  for (let n = 0; n < MUTATIONS.length * MAX_LEVEL; n++) {
    const picks = rollOffer(levels, random);
    const open = MUTATIONS.filter((m) => (levels.get(m.id) || 0) < MAX_LEVEL).length;
    assert.equal(picks.length, Math.min(3, open));
    assert.equal(new Set(picks).size, picks.length);
    for (const p of picks) assert.ok((levels.get(p.id) || 0) < MAX_LEVEL);
    levels.set(picks[0].id, (levels.get(picks[0].id) || 0) + 1);
  }
  assert.equal(totalLevels(levels), MUTATIONS.length * MAX_LEVEL);
  assert.deepEqual(rollOffer(levels, random), []);
});

test('roll stays in range at the edges of random()', () => {
  for (const r of [0, 0.999999999]) assert.equal(rollOffer(new Map([['storm', 1]]), () => r).length, 3);
});

test('value is zero until owned', () => {
  assert.equal(value(new Map(), 'pop'), 0);
  assert.equal(value(new Map([['pop', 2]]), 'pop'), MUTATION_BY_ID.get('pop').v[1]);
});

test('raider traits start at wave 3 and never cover more than half the raid plus one', () => {
  assert.ok(raidTraits(2, 4).every((t) => t === null));
  assert.equal(raidTraits(3, 4).filter(Boolean).length, 1);
  for (let w = 1; w < 60; w++) for (let size = 2; size <= 9; size++) {
    const t = raidTraits(w, size);
    assert.equal(t.length, size);
    assert.ok(t.filter(Boolean).length <= Math.floor(size / 2) + 1);
    assert.ok(t.filter(Boolean).every((id) => TRAITS[id]));
  }
});
