// Unit tests for src/game/GameRules.js. IDs (U-2xx) are catalogued in research/TEST_PLAN.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GameRules, SCORE, CHALLENGES, CHALLENGE_BONUS, MAX_MULT, COMBO_TIMEOUT, HEAT_DECAY_DELAY, DEVIL_DURATION, MAX_HEAT,
} from '../../src/game/GameRules.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${b}, got ${a}`);
function make() {
  const events = [];
  const r = new GameRules((type, payload) => events.push({ type, payload }));
  const of = (type) => events.filter((e) => e.type === type).map((e) => e.payload);
  return { r, events, of };
}
const done = (r, id) => r.challenges.find((c) => c.id === id).done;
const hits = (r, n, opts) => { for (let i = 0; i < n; i++) r.onHit(opts); };

test('U-201 initial state is empty and the default emitter is optional', () => {
  const r = new GameRules();
  assert.equal(r.score, 0);
  assert.deepEqual(r.defeats, { citizen: 0, tough: 0, police: 0, total: 0 });
  assert.equal(r.multiplier, 1);
  assert.equal(r.heatLevel, 0);
  assert.equal(r.devilMeter, 0);
  assert.equal(r.devilReady, false);
  assert.equal(r.challenges.length, 7);
  assert.ok(r.challenges.every((c) => !c.done));
  r.onHit(); r.onDefeat(); r.update(0.1); // must not throw without an emitter
});

test('U-202 score per NPC type; unknown types score as citizens', () => {
  assert.deepEqual({ ...SCORE }, { citizen: 100, tough: 250, police: 300, tank: 400, flanker: 325, elite: 650 });
  for (const [type, pts] of Object.entries(SCORE)) {
    const r = new GameRules();
    assert.equal(r.onDefeat(type), pts);
    assert.equal(r.defeats[type], 1);
    assert.equal(r.defeats.total, 1);
  }
  const r = new GameRules();
  assert.equal(r.onDefeat('mystery'), 100);
  assert.equal(r.defeats.mystery, 1);
  assert.equal(r.onDefeat(), 100);
  assert.equal(r.defeats.citizen, 1);
  assert.equal(r.defeats.total, 2);
});

test('U-203 multiplier grows every 3 chained hits and caps at x5', () => {
  const { r, of } = make();
  const expected = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5];
  for (const m of expected) { r.onHit(); assert.equal(r.multiplier, m, `after hit ${r.combo}`); }
  assert.equal(MAX_MULT, 5);
  assert.equal(r.combo, expected.length);
  assert.equal(r.bestMultiplier, 5);
  assert.deepEqual(of('multiplier').map((p) => p.multiplier), [2, 3, 4, 5]); // one event per change
  assert.equal(of('combo').length, expected.length);
  assert.deepEqual(of('combo').at(-1), { combo: 18, multiplier: 5 });
});

test('U-204 defeat points are multiplied by the current multiplier', () => {
  const r = new GameRules();
  hits(r, 6); // x3
  const before = r.score;
  assert.equal(r.onDefeat('police'), 900);
  assert.equal(r.score - before, 900 + CHALLENGE_BONUS); // police challenge bonus on top
  assert.equal(r.onDefeat('tough'), 750);
});

test('U-205 combo survives just under the timeout and resets after it', () => {
  const { r, of } = make();
  assert.equal(COMBO_TIMEOUT, 3);
  hits(r, 3);
  r.update(COMBO_TIMEOUT - 0.01);
  assert.equal(r.combo, 3);
  assert.equal(r.multiplier, 2);
  r.update(0.02);
  assert.equal(r.combo, 0);
  assert.equal(r.multiplier, 1);
  assert.equal(r.bestMultiplier, 2); // best is retained
  assert.deepEqual(of('multiplier').map((p) => p.multiplier), [2, 1]);
});

test('U-206 each hit restarts the combo timer; timeout also fires at exactly 3 s', () => {
  const r = new GameRules();
  r.onHit(); r.update(2.9); r.onHit(); r.update(2.9); r.onHit();
  assert.equal(r.combo, 3);
  r.update(COMBO_TIMEOUT);
  assert.equal(r.combo, 0);
});

test('U-207 heat thresholds: level rises at whole numbers, with type-dependent gain', () => {
  const gains = { citizen: 0.4, tough: 0.55, police: 0.8 };
  for (const [type, g] of Object.entries(gains)) {
    const r = new GameRules();
    r.onDefeat(type);
    close(r.heat, g);
  }
  const { r, of } = make();
  r.onDefeat('citizen'); r.onDefeat('citizen');
  assert.equal(r.heatLevel, 0); // 0.8
  assert.equal(of('heat').length, 0);
  r.onDefeat('citizen');
  assert.equal(r.heatLevel, 1); // 1.2
  assert.deepEqual(of('heat'), [{ level: 1, rising: true }]);
  r.onHit();
  close(r.heat, 1.3);
});

test('U-208 heat level is capped at 5 and raw heat stays below 6', () => {
  const r = new GameRules();
  for (let i = 0; i < 40; i++) r.onDefeat('police');
  assert.equal(MAX_HEAT, 5);
  assert.equal(r.heatLevel, 5);
  assert.ok(r.heat <= MAX_HEAT + 0.99);
});

test('U-209 heat does not decay until strictly more than 15 s without violence', () => {
  const r = new GameRules();
  assert.equal(HEAT_DECAY_DELAY, 15);
  r.heat = 2.5; r.sinceViolence = 0;
  r.update(HEAT_DECAY_DELAY);
  assert.equal(r.heatLevel, 2);
  r.update(0.001);
  assert.equal(r.heatLevel, 1);
});

test('U-210 BUG-007 regression: decay from an exact integer heat drops exactly one level', () => {
  for (const start of [5, 4, 3, 2, 1]) {
    const r = new GameRules();
    r.heat = start; r.sinceViolence = 0;
    r.update(HEAT_DECAY_DELAY + 0.01);
    assert.equal(r.heatLevel, start - 1, `from heat ${start}`);
    assert.ok(r.heat >= 0);
  }
});

test('U-211 after the first drop, further levels drop one at a time every 5 s', () => {
  const { r, of } = make();
  r.heat = 3.7; r.sinceViolence = 0;
  r.update(HEAT_DECAY_DELAY + 0.01);
  assert.equal(r.heatLevel, 2);
  r.update(4.9);
  assert.equal(r.heatLevel, 2);
  r.update(0.2);
  assert.equal(r.heatLevel, 1);
  r.update(5.1);
  assert.equal(r.heatLevel, 0);
  r.update(5.1); // clears the sub-level remainder, without another level event
  assert.equal(r.heat, 0);
  r.update(60);
  assert.deepEqual(of('heat'), [{ level: 2, rising: false }, { level: 1, rising: false }, { level: 0, rising: false }]);
});

test('U-212 violence resets the heat decay delay', () => {
  const r = new GameRules();
  r.heat = 2.5; r.sinceViolence = 0;
  r.update(14);
  r.onHit();
  r.update(14);
  assert.equal(r.heatLevel, 2);
  r.update(1.1);
  assert.equal(r.heatLevel, 1);
});

test('U-213 sub-level heat decays to zero without a level event', () => {
  const { r, of } = make();
  r.onDefeat('citizen');
  r.update(HEAT_DECAY_DELAY + 0.1);
  assert.equal(r.heat, 0);
  assert.equal(of('heat').length, 0);
});

test('U-214 devil meter fills from hits and defeats and is capped at 100', () => {
  const r = new GameRules();
  r.onHit();
  close(r.devilMeter, 7.5);
  r.onHit({ damage: 28 });
  close(r.devilMeter, 19.5);
  r.onDefeat('citizen');
  close(r.devilMeter, 29.5);
  hits(r, 50, { damage: 100 });
  assert.equal(r.devilMeter, 100);
  r.onDefeat();
  assert.equal(r.devilMeter, 100);
});

test('U-215 devil mode activates only with a full meter and only once', () => {
  const { r, of } = make();
  r.devilMeter = 99.9;
  assert.equal(r.devilReady, false);
  assert.equal(r.tryActivateDevil(), false);
  assert.equal(r.devilActive, false);
  r.devilMeter = 100;
  assert.equal(r.devilReady, true);
  assert.equal(r.tryActivateDevil(), true);
  assert.equal(r.devilActive, true);
  assert.equal(r.devilTimer, DEVIL_DURATION);
  assert.equal(r.devilCount, 1);
  assert.equal(r.devilReady, false);
  assert.equal(r.tryActivateDevil(), false);
  assert.equal(r.devilCount, 1);
  assert.deepEqual(of('devil'), [{ active: true }]);
});

test('U-216 devil mode drains over 12 s, blocks meter gain, then expires', () => {
  const { r, of } = make();
  assert.equal(DEVIL_DURATION, 12);
  r.devilMeter = 100; r.tryActivateDevil();
  r.update(6);
  close(r.devilMeter, 50);
  r.onHit({ damage: 50 }); r.onDefeat();
  close(r.devilMeter, 50);
  r.update(5.9);
  assert.equal(r.devilActive, true);
  r.update(0.2);
  assert.equal(r.devilActive, false);
  assert.equal(r.devilMeter, 0);
  assert.deepEqual(of('devil'), [{ active: true }, { active: false }]);
  r.update(5);
  assert.equal(of('devil').length, 2);
  r.devilMeter = 100;
  assert.equal(r.tryActivateDevil(), true);
  assert.equal(r.devilCount, 2);
});

test('U-217 challenge defeat5 completes on the 5th defeat', () => {
  const r = new GameRules();
  for (let i = 0; i < 4; i++) r.onDefeat();
  assert.equal(done(r, 'defeat5'), false);
  r.onDefeat();
  assert.equal(done(r, 'defeat5'), true);
});

test('U-218 challenge combo3 completes only on a finisher hit', () => {
  const r = new GameRules();
  hits(r, 10);
  assert.equal(done(r, 'combo3'), false);
  r.onHit({ damage: 28, finisher: true });
  assert.equal(done(r, 'combo3'), true);
});

test('U-219 challenge slam3 needs at least 3 fish in one slam', () => {
  const r = new GameRules();
  r.onSlam(0); r.onSlam(2); r.onSlam(2);
  assert.equal(done(r, 'slam3'), false);
  r.onSlam(3);
  assert.equal(done(r, 'slam3'), true);
  const r2 = new GameRules();
  r2.onSlam(7);
  assert.equal(done(r2, 'slam3'), true);
});

test('U-220 challenge heat3 completes when heat level 3 is reached through violence', () => {
  const r = new GameRules();
  for (let i = 0; i < 3; i++) r.onDefeat('police'); // 2.4
  assert.equal(r.heatLevel, 2);
  assert.equal(done(r, 'heat3'), false);
  r.onDefeat('police'); // 3.2
  assert.equal(r.heatLevel, 3);
  assert.equal(done(r, 'heat3'), true);
});

test('U-221 challenge police completes only for a police fish', () => {
  const r = new GameRules();
  r.onDefeat('citizen'); r.onDefeat('tough');
  assert.equal(done(r, 'police'), false);
  r.onDefeat('police');
  assert.equal(done(r, 'police'), true);
});

test('U-222 challenge devil completes on activation, not on a full meter', () => {
  const r = new GameRules();
  r.devilMeter = 100;
  assert.equal(done(r, 'devil'), false);
  r.tryActivateDevil();
  assert.equal(done(r, 'devil'), true);
});

test('U-223 challenge defeat30 completes on the 30th defeat', () => {
  const r = new GameRules();
  for (let i = 0; i < 29; i++) r.onDefeat();
  assert.equal(done(r, 'defeat30'), false);
  r.onDefeat();
  assert.equal(done(r, 'defeat30'), true);
});

test('U-224 each challenge pays its bonus once and emits progress', () => {
  const { r, of } = make();
  assert.equal(CHALLENGE_BONUS, 500);
  assert.deepEqual(CHALLENGES.map((c) => c.id), ['defeat5', 'combo3', 'slam3', 'heat3', 'police', 'devil', 'defeat30']);
  assert.equal(r.complete('slam3'), true);
  assert.equal(r.complete('slam3'), false);
  assert.equal(r.complete('nope'), false);
  assert.equal(r.score, 500);
  assert.deepEqual(of('challenge'), [{ id: 'slam3', text: 'Belly-slam 3 fish at once', bonus: 500, completed: 1, total: 7 }]);
  for (const c of CHALLENGES) r.complete(c.id);
  assert.equal(r.score, 7 * 500);
  assert.equal(of('challenge').at(-1).completed, 7);
});

test('U-225 score event carries the new total, the points and the type', () => {
  const { r, of } = make();
  r.onDefeat('tough');
  assert.deepEqual(of('score'), [{ score: 250, points: 250, type: 'tough' }]);
});

test('U-226 summary reports the run and returns a copy of the defeat counters', () => {
  const r = new GameRules();
  hits(r, 3);
  r.onDefeat('police');
  r.update(2.5);
  const s = r.summary();
  assert.equal(s.score, 600 + CHALLENGE_BONUS);
  assert.deepEqual(s.defeats, { citizen: 0, tough: 0, police: 1, total: 1 });
  assert.equal(s.time, 2.5);
  assert.equal(s.bestMultiplier, 2);
  assert.equal(s.challenges, 1);
  assert.equal(s.challengesTotal, 7);
  assert.equal(s.hits, 3);
  assert.equal(s.devilCount, 0);
  s.defeats.total = 999;
  assert.equal(r.defeats.total, 1);
});

test('U-227 reset() restores a fresh state and does not leak into the CHALLENGES template', () => {
  const r = new GameRules();
  for (let i = 0; i < 30; i++) { r.onHit({ finisher: true }); r.onDefeat('police'); }
  r.onSlam(3); r.devilMeter = 100; r.tryActivateDevil(); r.update(1);
  assert.ok(r.challenges.every((c) => c.done));
  r.reset();
  const strip = ({ emit, ...state }) => state;
  assert.deepEqual(strip(r), strip(new GameRules()));
  assert.equal(r.heatLevel, 0);
  assert.equal(r.devilActive, false);
  assert.ok(CHALLENGES.every((c) => !('done' in c)));
});
