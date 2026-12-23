import test from 'node:test';
import assert from 'node:assert/strict';
import { TWISTS, twistFor } from '../../src/game/Twists.js';

test('twists skip wave 1 and captain waves, and all of them appear by wave 9', () => {
  assert.equal(twistFor(1), null);
  for (let w = 5; w <= 100; w += 5) assert.equal(twistFor(w), null, `wave ${w}`);
  assert.deepEqual([2, 4, 7, 9].map((w) => twistFor(w).id), TWISTS.map((t) => t.id));
  for (let w = 1; w < 100; w++) if (twistFor(w)) assert.notEqual(twistFor(w), twistFor(w + 2) ?? twistFor(w + 3), `repeat after wave ${w}`);
});
