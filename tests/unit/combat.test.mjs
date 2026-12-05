// Unit tests for src/combat/Combat.js. IDs (U-1xx) are catalogued in research/TEST_PLAN.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ATTACKS, COMBO_SEQUENCE, COMBO_WINDOW, DEVIL_DAMAGE_MULT, SLAM_HEIGHT_BONUS_PER_M, SLAM_HEIGHT_BONUS_MAX,
  computeDamage, wrapAngle, inAttackArc, findTargets, knockback,
} from '../../src/combat/Combat.js';

const PI = Math.PI;
const DEG = PI / 180;
const O = { x: 0, y: 0, z: 0 };
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `expected ${b}, got ${a}`);
/** Point at XZ distance d in direction `ang` (same convention as yaw: sin->x, cos->z). */
const polar = (ang, d, y = 0) => ({ x: Math.sin(ang) * d, y, z: Math.cos(ang) * d });

test('U-101 ATTACKS table holds the designed damage values and is frozen', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(ATTACKS).map(([k, a]) => [k, a.damage])),
    { jab: 12, jab2: 12, haymaker: 28, spin: 18, slam: 30 },
  );
  assert.ok(Object.isFrozen(ATTACKS));
  for (const [key, a] of Object.entries(ATTACKS)) {
    assert.equal(a.name, key);
    assert.ok(a.range > 0 && a.arc > 0 && a.knock > 0 && a.duration > 0, `${key} has invalid numbers`);
    assert.ok(a.hitTimes.every((t) => t >= 0 && t < a.duration), `${key} hit time outside its duration`);
    assert.ok(a.comic.length > 0 && a.sfx && a.hitSfx, `${key} lacks feedback data`);
  }
  assert.equal(ATTACKS.spin.arc, 2 * PI);
  assert.equal(ATTACKS.slam.arc, 2 * PI);
});

test('U-102 combo is jab, jab2, haymaker with a positive queue window', () => {
  assert.deepEqual(COMBO_SEQUENCE, ['jab', 'jab2', 'haymaker']);
  assert.ok(COMBO_SEQUENCE.every((n) => ATTACKS[n]));
  assert.ok(COMBO_WINDOW > 0);
  assert.ok(ATTACKS.haymaker.damage > ATTACKS.jab.damage && ATTACKS.haymaker.knock > ATTACKS.jab.knock);
});

test('U-103 computeDamage returns base damage without context', () => {
  for (const a of Object.values(ATTACKS)) assert.equal(computeDamage(a), a.damage);
});

test('U-104 devil mode multiplies damage by exactly 2', () => {
  assert.equal(DEVIL_DAMAGE_MULT, 2);
  for (const a of Object.values(ATTACKS)) assert.equal(computeDamage(a, { devil: true }), a.damage * 2);
  assert.equal(computeDamage(ATTACKS.jab, { devil: false }), 12);
});

test('U-105 slam height bonus is 6 per metre, capped at +20, never negative', () => {
  assert.equal(SLAM_HEIGHT_BONUS_PER_M, 6);
  assert.equal(SLAM_HEIGHT_BONUS_MAX, 20);
  const dmg = (fallHeight) => computeDamage(ATTACKS.slam, { fallHeight });
  assert.equal(dmg(0), 30);
  assert.equal(dmg(1), 36);
  assert.equal(dmg(2), 42);
  assert.equal(dmg(10 / 3), 50); // exactly at the cap
  assert.equal(dmg(100), 50);
  assert.equal(dmg(Infinity), 50);
  assert.equal(dmg(-5), 30);
  assert.equal(dmg(NaN), 30);
  assert.equal(dmg(undefined), 30);
});

test('U-106 slam damage falls off linearly to 60 % at the edge and is clamped', () => {
  const dmg = (distance) => computeDamage(ATTACKS.slam, { distance });
  assert.equal(dmg(0), 30);
  assert.equal(dmg(ATTACKS.slam.range / 2), 24);
  assert.equal(dmg(ATTACKS.slam.range), 18);
  assert.equal(dmg(ATTACKS.slam.range * 3), 18);
  assert.equal(dmg(-2), 30);
});

test('U-107 slam bonus, falloff and devil multiplier combine, result is rounded', () => {
  assert.equal(computeDamage(ATTACKS.slam, { fallHeight: 50, distance: ATTACKS.slam.range, devil: true }), 60);
  const odd = computeDamage(ATTACKS.slam, { distance: 1 });
  assert.ok(Number.isInteger(odd));
  assert.equal(odd, Math.round(30 * (1 - 0.4 / ATTACKS.slam.range)));
});

test('U-108 non-slam attacks ignore fall height and distance', () => {
  for (const name of ['jab', 'jab2', 'haymaker', 'spin']) {
    assert.equal(computeDamage(ATTACKS[name], { fallHeight: 10, distance: 99 }), ATTACKS[name].damage);
  }
});

test('U-109 wrapAngle maps arbitrary angles to an equivalent angle within one half turn', () => {
  close(wrapAngle(0), 0);
  close(wrapAngle(1.25), 1.25);
  close(wrapAngle(-1.25), -1.25);
  close(wrapAngle(2 * PI + 0.5), 0.5);
  close(wrapAngle(-2 * PI - 0.5), -0.5);
  close(wrapAngle(PI + 0.1), -PI + 0.1);
  close(wrapAngle(-PI - 0.1), PI - 0.1);
  for (let a = -30; a <= 30; a += 0.37) {
    const w = wrapAngle(a);
    assert.ok(w >= -PI - 1e-9 && w <= PI + 1e-9, `wrapAngle(${a}) = ${w}`);
    close(Math.sin(w), Math.sin(a), 1e-9);
    close(Math.cos(w), Math.cos(a), 1e-9);
  }
});

test('U-110 wrapAngle honours its documented half-open interval (-PI, PI] at the seam', () => {
  // Combat.js documents: "Wrap an angle to (-PI, PI]." So +/-PI must both map to +PI.
  close(wrapAngle(PI), PI);
  close(wrapAngle(-PI), PI);
});

test('U-111 range limit is inclusive of the target radius', () => {
  const arc = 110 * DEG;
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 2.5 }, 2, arc, 0.5), true);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 2.501 }, 2, arc, 0.5), false);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 2.8 }, 2, arc, 1.0), true); // bigger target reached
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 2.001 }, 2, arc, 0), false);
});

test('U-112 arc boundary is half-arc plus the angular size of the target, on both sides', () => {
  const arc = 110 * DEG, d = 2, r = 0.5;
  const limit = arc / 2 + Math.atan2(r, d);
  for (const side of [1, -1]) {
    assert.equal(inAttackArc(O, 0, polar(side * (limit - 0.001), d), 2, arc, r), true);
    assert.equal(inAttackArc(O, 0, polar(side * (limit + 0.001), d), 2, arc, r), false);
  }
  assert.equal(inAttackArc(O, 0, polar(PI, d), 2, arc, r), false); // directly behind
});

test('U-113 yaw convention: yaw 0 faces +Z, yaw PI/2 faces +X', () => {
  const arc = 90 * DEG;
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 1.5 }, 2, arc), true);
  assert.equal(inAttackArc(O, 0, { x: 1.5, y: 0, z: 0 }, 2, arc), false);
  assert.equal(inAttackArc(O, PI / 2, { x: 1.5, y: 0, z: 0 }, 2, arc), true);
  assert.equal(inAttackArc(O, PI / 2, { x: 0, y: 0, z: 1.5 }, 2, arc), false);
});

test('U-114 arc test wraps correctly across the +/-PI seam and for unwrapped yaw', () => {
  const arc = 60 * DEG;
  const behind = polar(-PI + 0.05, 1.5);
  assert.equal(inAttackArc(O, PI - 0.05, behind, 2, arc), true);
  assert.equal(inAttackArc(O, -PI + 0.05, polar(PI - 0.05, 1.5), 2, arc), true);
  assert.equal(inAttackArc(O, PI, polar(PI, 1.5), 2, arc), true);
  assert.equal(inAttackArc(O, -PI, polar(PI, 1.5), 2, arc), true);
  assert.equal(inAttackArc(O, 7 * PI, polar(PI, 1.5), 2, arc), true); // yaw accumulated over many turns
  assert.equal(inAttackArc(O, -8 * PI, polar(0, 1.5), 2, arc), true);
  assert.equal(inAttackArc(O, PI - 0.05, polar(0, 1.5), 2, arc), false);
});

test('U-115 vertical limit: |dy| up to maxDy hits, beyond misses', () => {
  const arc = 110 * DEG;
  const at = (y) => inAttackArc(O, 0, { x: 0, y, z: 1 }, 2, arc);
  assert.equal(at(2.2), true);
  assert.equal(at(-2.2), true);
  assert.equal(at(2.201), false);
  assert.equal(at(-2.201), false);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 3, z: 1 }, 2, arc, 0.5, 3.5), true);
  assert.equal(inAttackArc({ x: 0, z: 0 }, 0, { x: 0, z: 1 }, 2, arc), true); // missing y treated as 0
  assert.equal(inAttackArc(O, 0, { x: 0, y: 5, z: 1 }, 2, 2 * PI), false); // also for 360-degree attacks
});

test('U-116 overlapping targets are hit from any facing; 360-degree attacks hit behind', () => {
  const arc = 30 * DEG;
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: -0.3 }, 2, arc, 0), true);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: -0.36 }, 2, arc, 0), false);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: 0 }, 2, arc), true);
  assert.equal(inAttackArc(O, 0, { x: 0, y: 0, z: -2 }, 2, 2 * PI), true);
});

test('U-117 findTargets skips dead and out-of-arc targets and sorts by distance', () => {
  const mk = (id, x, z, extra = {}) => ({ id, pos: { x, y: 0, z }, radius: 0.5, alive: true, ...extra });
  const list = [mk('far', 0, 2.2), mk('behind', 0, -1.5), mk('near', 0.2, 1), mk('corpse', 0, 1.1, { alive: false }), mk('out', 0, 9)];
  const res = findTargets(list, O, 0, ATTACKS.jab);
  assert.deepEqual(res.map((r) => r.target.id), ['near', 'far']);
  close(res[0].distance, Math.hypot(0.2, 1));
  close(res[1].distance, 2.2);
  assert.deepEqual(findTargets([], O, 0, ATTACKS.jab), []);
});

test('U-118 findTargets honours rangeOverride and a default radius of 0.5', () => {
  const t = { pos: { x: 0, y: 0, z: 2.45 }, alive: true }; // no radius
  assert.equal(findTargets([t], O, 0, ATTACKS.jab).length, 1);
  assert.equal(findTargets([t], O, 0, ATTACKS.jab, 1.9).length, 0);
  t.pos.z = 2.51;
  assert.equal(findTargets([t], O, 0, ATTACKS.jab).length, 0);
  assert.equal(findTargets([t], O, 0, ATTACKS.jab, 3).length, 1);
});

test('U-119 spin (360 degrees) hits targets on every side', () => {
  const list = [0, PI / 2, PI, -PI / 2].map((a) => ({ pos: polar(a, 2), radius: 0.4, alive: true }));
  assert.equal(findTargets(list, O, 1.234, ATTACKS.spin).length, 4);
  assert.equal(findTargets(list, O, 0, ATTACKS.jab).length, 1);
});

test('U-120 knockback pushes away from the origin with the attack strength', () => {
  const k = knockback({ x: 1, y: 0, z: 1 }, { x: 4, y: 7, z: 5 }, ATTACKS.haymaker);
  close(Math.hypot(k.x, k.z), ATTACKS.haymaker.knock);
  close(k.x, 0.6 * 10);
  close(k.z, 0.8 * 10);
  assert.equal(k.y, ATTACKS.haymaker.up);
  const back = knockback(O, { x: 0, y: 0, z: -2 }, ATTACKS.jab);
  close(back.x, 0);
  close(back.z, -ATTACKS.jab.knock);
});

test('U-121 devil knockback is stronger (x1.35 horizontal, x1.2 vertical)', () => {
  const t = { x: 2, y: 0, z: 0 };
  const k = knockback(O, t, ATTACKS.jab, true);
  close(k.x, ATTACKS.jab.knock * 1.35);
  close(k.y, ATTACKS.jab.up * 1.2);
});

test('U-122 knockback with coincident positions is finite (no NaN)', () => {
  const k = knockback(O, O, ATTACKS.slam);
  assert.deepEqual(k, { x: 0, y: ATTACKS.slam.up, z: 0 });
});
