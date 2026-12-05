// Unit tests for src/core/rng.js. IDs (U-3xx) are catalogued in research/TEST_PLAN.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, RNG, clamp, lerp, smoothstep, damp, angleDiff, dampAngle } from '../../src/core/rng.js';

const PI = Math.PI;
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `expected ${b}, got ${a}`);
const take = (f, n) => Array.from({ length: n }, () => f());

test('U-301 mulberry32 is deterministic per seed and differs between seeds', () => {
  assert.deepEqual(take(mulberry32(42), 50), take(mulberry32(42), 50));
  assert.notDeepEqual(take(mulberry32(42), 5), take(mulberry32(43), 5));
});

test('U-302 mulberry32 matches an independent reference implementation', () => {
  const reference = (a) => () => {
    let t = (a = (a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (const seed of [0, 1, 12345, 0xffffffff]) assert.deepEqual(take(mulberry32(seed), 20), take(reference(seed), 20));
});

test('U-303 mulberry32 output is in [0,1) with a plausible mean', () => {
  const v = take(mulberry32(7), 20000);
  assert.ok(v.every((x) => x >= 0 && x < 1));
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  assert.ok(Math.abs(mean - 0.5) < 0.01, `mean ${mean}`);
});

test('U-304 RNG.float and RNG.int stay in bounds; int reaches both ends', () => {
  const r = new RNG(5);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const f = r.float(-3, 4);
    assert.ok(f >= -3 && f < 4);
    const n = r.int(2, 5);
    assert.ok(Number.isInteger(n) && n >= 2 && n <= 5);
    seen.add(n);
  }
  assert.deepEqual([...seen].sort(), [2, 3, 4, 5]);
  assert.equal(r.int(9, 9), 9);
});

test('U-305 RNG.pick, chance and sign behave at their limits', () => {
  const r = new RNG(11);
  const arr = ['a', 'b', 'c'];
  const picked = new Set(take(() => r.pick(arr), 300));
  assert.deepEqual([...picked].sort(), arr);
  assert.ok(take(() => r.chance(0), 100).every((x) => x === false));
  assert.ok(take(() => r.chance(1), 100).every((x) => x === true));
  assert.deepEqual([...new Set(take(() => r.sign(), 200))].sort(), [-1, 1]);
  assert.deepEqual(take(() => new RNG().float(), 3), take(() => new RNG(1).float(), 3));
});

test('U-306 clamp, lerp, smoothstep, damp', () => {
  assert.equal(clamp(-1, 0, 2), 0);
  assert.equal(clamp(3, 0, 2), 2);
  assert.equal(clamp(1, 0, 2), 1);
  assert.equal(lerp(2, 6, 0.25), 3);
  assert.equal(smoothstep(0, 10, -5), 0);
  assert.equal(smoothstep(0, 10, 15), 1);
  assert.equal(smoothstep(0, 10, 5), 0.5);
  close(damp(0, 10, 12, 0), 0);
  close(damp(0, 10, 1000, 1), 10);
  // frame-rate independence: two half steps equal one full step
  close(damp(damp(0, 10, 8, 0.05), 10, 8, 0.05), damp(0, 10, 8, 0.1));
});

test('U-307 angleDiff returns the shortest signed difference in (-PI, PI]', () => {
  close(angleDiff(0, 1), 1);
  close(angleDiff(1, 0), -1);
  close(angleDiff(PI - 0.1, -PI + 0.1), 0.2);
  close(angleDiff(-PI + 0.1, PI - 0.1), -0.2);
  close(angleDiff(0, PI), PI);
  close(angleDiff(0, -PI), PI);
  close(angleDiff(0, 6 * PI + 0.3), 0.3);
});

test('U-308 dampAngle turns the short way across the seam', () => {
  const a = dampAngle(PI - 0.1, -PI + 0.1, 10, 0.05);
  assert.ok(a > PI - 0.1 && a < PI + 0.1, `turned to ${a}`);
  close(dampAngle(1, 2, 12, 0), 1);
});
