// Unit tests for src/world/Colliders.js. IDs (U-4xx) are catalogued in research/TEST_PLAN.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Colliders } from '../../src/world/Colliders.js';

const PI = Math.PI;
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `expected ${b}, got ${a}`);
const P = (x, z, y = 0) => ({ x, y, z });

test('U-401 a point inside a circle is pushed out along the radius', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 2);
  const p = P(1, 0);
  const contact = w.resolve(p, 0.5, 1.8);
  close(p.x, 2.5);
  close(p.z, 0);
  close(contact.nx, 1);
  close(contact.nz, 0);
});

test('U-402 no contact when apart or exactly touching a circle', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 2);
  assert.equal(w.resolve(P(5, 0), 0.5, 1.8), null);
  const p = P(2.5, 0);
  assert.equal(w.resolve(p, 0.5, 1.8), null);
  assert.equal(p.x, 2.5);
});

test('U-403 a point at the exact centre of a circle is also pushed out', () => {
  const w = new Colliders();
  w.addCircle(3, 4, 2);
  const p = P(3, 4);
  w.resolve(p, 0.5, 1.8);
  const d = Math.hypot(p.x - 3, p.z - 4);
  assert.ok(d >= 2.5 - 1e-3, `entity still ${d.toFixed(4)} m from the centre (needs >= 2.5)`);
});

test('U-404 box: contact from outside and push-out of a centre that is inside', () => {
  const w = new Colliders();
  w.addBox(0, 0, 3, 1);
  const outside = P(0, 1.3);
  w.resolve(outside, 0.5, 1.8);
  close(outside.z, 1.5);
  const inside = P(0.5, 0.4); // nearest face is +Z
  w.resolve(inside, 0.5, 1.8);
  close(inside.x, 0.5);
  close(inside.z, 1.5);
  const insideX = P(-2.8, 0); // nearest face is -X
  w.resolve(insideX, 0.5, 1.8);
  close(insideX.x, -3.5);
  const centre = P(0, 0);
  w.resolve(centre, 0.5, 1.8);
  close(Math.abs(centre.z), 1.5);
});

test('U-405 rotated boxes use the three.js rotation.y convention', () => {
  const w = new Colliders();
  w.addBox(0, 0, 3, 1, PI / 2); // long axis now along Z
  const p = P(1.2, 0);
  w.resolve(p, 0.5, 1.8);
  close(p.x, 1.5);
  close(p.z, 0);
  assert.equal(w.blocked(0, 2.5, 0.1), true);
  assert.equal(w.blocked(2.5, 0, 0.1), false);
  const w45 = new Colliders();
  w45.addBox(0, 0, 3, 0.5, PI / 4); // local +X points to world (+x, -z)
  assert.equal(w45.blocked(1.5, -1.5, 0.1), true);
  assert.equal(w45.blocked(1.5, 1.5, 0.1), false);
});

test('U-406 vertical filtering: standing on top or passing underneath is not pushed', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 2, { yMin: 3, yMax: 5 });
  assert.equal(w.resolve(P(1, 0, 4.6), 0.5, 1.8), null); // within STEP below the top
  assert.equal(w.resolve(P(1, 0, 5), 0.5, 1.8), null);
  assert.equal(w.resolve(P(1, 0, 0), 0.5, 1.8), null); // head below yMin
  assert.notEqual(w.resolve(P(1, 0, 4.4), 0.5, 1.8), null);
  assert.notEqual(w.resolve(P(1, 0, 2), 0.5, 1.8), null);
});

test('U-407 boundary circle keeps entities inside the map', () => {
  const w = new Colliders();
  w.setBoundary(0, 0, 72);
  const p = P(0, 100);
  const contact = w.resolve(p, 0.58, 2);
  close(p.z, 71.42);
  assert.equal(contact.collider, 'boundary');
  close(contact.nz, -1);
  const diag = P(-80, 80);
  w.resolve(diag, 0.5, 2);
  close(Math.hypot(diag.x, diag.z), 71.5);
  assert.equal(w.resolve(P(10, 10), 0.5, 2), null);
  assert.equal(w.blocked(0, 71.8, 0.5), true);
  assert.equal(w.blocked(0, 71, 0.5), false);
});

test('U-408 resolving between two overlapping colliders ends outside both', () => {
  const w = new Colliders();
  w.addCircle(-1.5, 0, 2);
  w.addCircle(1.5, 0, 2);
  const p = P(0, 1);
  w.resolve(p, 0.5, 1.8, 20);
  for (const cx of [-1.5, 1.5]) assert.ok(Math.hypot(p.x - cx, p.z) >= 2.5 - 0.02, `still overlapping at ${p.x},${p.z}`);
});

test('U-409 spatial hash finds large, negative-coordinate and far colliders without duplicates', () => {
  const w = new Colliders();
  const big = w.addCircle(0, 0, 20);
  const neg = w.addBox(-60, -60, 1, 1);
  assert.deepEqual(w.query(0, 0, 10), [big]);
  assert.deepEqual(w.query(-60, -60, 1), [neg]);
  assert.deepEqual(w.query(60, 60, 1), []);
  assert.equal(w.blocked(19.5, 0, 0.1), true);
  assert.equal(w.blocked(-60.5, -60.5, 0.1), true);
});

test('U-410 groundAt returns terrain height and standable tops only', () => {
  const w = new Colliders((x) => x * 0.1);
  close(w.groundAt(10, 0), 1);
  w.addBox(0, 0, 2, 2, 0, { yMax: 0.62 });
  close(w.groundAt(0, 0), 0.62); // default footY = Infinity
  close(w.groundAt(0, 0, 0.62), 0.62);
  close(w.groundAt(0, 0, 0.2), 0.62); // within STEP below the top: step up
  close(w.groundAt(0, 0, 0), 0); // too far below to step up
  close(w.groundAt(5, 0, 5), 0.5); // outside the footprint
});

test('U-411 groundAt ignores tall buildings and picks the highest standable top', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 2); // default yMax 50
  assert.equal(w.groundAt(0, 0), 0);
  w.addCircle(10, 0, 2, { yMax: 3 });
  w.addCircle(10, 0, 1, { yMax: 4 });
  assert.equal(w.groundAt(10, 0), 4);
  assert.equal(w.groundAt(11.8, 0), 3);
});

test('U-412 blocked respects the margin', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 1);
  assert.equal(w.blocked(1.6, 0, 0.5), false);
  assert.equal(w.blocked(1.4, 0, 0.5), true);
  assert.equal(w.blocked(1.4, 0, 0.1), false);
});

test('U-413 segmentT returns 1 with nothing in the way and the entry t on a circle', () => {
  const w = new Colliders();
  const a = P(-10, 0, 1), b = P(10, 0, 1);
  assert.equal(w.segmentT(a, b), 1);
  w.addCircle(0, 0, 2, { yMax: 12 });
  close(w.segmentT(a, b, 0), 8 / 20);
  close(w.segmentT(a, b, 0.5), 7.5 / 20);
  assert.equal(w.segmentT(P(-10, 5, 1), P(10, 5, 1), 0.25), 1);
  assert.equal(w.segmentT(P(-10, 0, 1), P(-5, 0, 1), 0.25), 1); // stops short
});

test('U-414 segmentT hits boxes, including rotated ones', () => {
  const w = new Colliders();
  w.addBox(0, 0, 1, 3, 0, { yMax: 8 });
  close(w.segmentT(P(-10, 0, 1), P(10, 0, 1), 0), 9 / 20);
  const r = new Colliders();
  r.addBox(0, 0, 1, 3, PI / 2, { yMax: 8 }); // now 3 wide in X
  close(r.segmentT(P(-10, 0, 1), P(10, 0, 1), 0), 7 / 20);
  assert.equal(r.segmentT(P(-10, 2, 1), P(10, 2, 1), 0), 1);
});

test('U-415 segmentT: nearest hit wins, non-camera colliders and clear overhead lines are ignored', () => {
  const w = new Colliders();
  w.addCircle(5, 0, 1, { yMax: 4 });
  w.addCircle(0, 0, 1, { yMax: 4 });
  w.addCircle(-5, 0, 1, { yMax: 4, camera: false });
  close(w.segmentT(P(-10, 0, 1), P(10, 0, 1), 0), 9 / 20);
  assert.equal(w.segmentT(P(-10, 0, 6), P(10, 0, 6), 0.25), 1);
});

test('U-416 segmentT returns 0 when the segment starts inside a prism', () => {
  const w = new Colliders();
  w.addCircle(0, 0, 2, { yMax: 6 });
  w.addBox(20, 0, 2, 2, 0, { yMax: 6 });
  assert.equal(w.segmentT(P(0, 0, 1), P(10, 0, 1)), 0);
  assert.equal(w.segmentT(P(20, 0, 1), P(30, 0, 1)), 0);
});

test('U-417 segmentT detects a segment that enters a prism through its top face', () => {
  // Documented: "returns the smallest t in [0,1] where segment a->b enters a camera-blocking prism, or 1".
  const w = new Colliders();
  w.addCircle(0, 0, 2, { yMax: 3 });
  // From (-5, y=8) down to the axis at y=1: crosses y=3 while inside the radius, so the end point is inside the prism.
  const t = w.segmentT(P(-5, 0, 8), P(0, 0, 1), 0.25);
  assert.ok(t < 1, `segment ends inside the prism but segmentT returned ${t}`);
});
