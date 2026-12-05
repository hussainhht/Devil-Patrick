import { performance } from 'node:perf_hooks';
import { createFish } from '../AC-02-candidate/src/characters/FishModel.js';
import { GameRules } from '../AC-02-candidate/src/game/GameRules.js';
import { ATTACKS, inAttackArc, computeDamage } from '../AC-02-candidate/src/combat/Combat.js';

const cases = Array.from({ length: 60 }, (_, i) => i + 1);
const archetypes = ['citizen', 'tough', 'police'];
const expressions = ['normal', 'blink', 'scared', 'angry', 'hurt', 'dead'];
const createBatch = (offset) => {
  const start = performance.now();
  const batch = Array.from({ length: 20 }, (_, i) => createFish({
    seed: offset + i + 1, archetype: archetypes[i % archetypes.length],
  }));
  const elapsed = performance.now() - start;
  for (const fish of batch) fish.dispose();
  return elapsed;
};
const cold20Ms = createBatch(0);
const warm20Ms = createBatch(20);
const samples = [];
for (const archetype of archetypes) {
  for (const seed of cases) {
    const fish = createFish({ archetype, seed });
    for (const expression of expressions) {
      fish.setExpression(expression);
      const row = { archetype, seed, expression, baseMeshes: 0, outlineMeshes: 0, baseTris: 0, outlineTris: 0 };
      fish.root.traverse((node) => {
        if (!node.isMesh) return;
        const count = node.geometry.index?.count ?? node.geometry.attributes.position.count;
        const isOutline = node.userData.isOutline;
        row[isOutline ? 'outlineMeshes' : 'baseMeshes']++;
        row[isOutline ? 'outlineTris' : 'baseTris'] += count / 3;
      });
      samples.push(row);
    }
    fish.dispose();
  }
}
const baseTriangleRange = [Math.min(...samples.map((s) => s.baseTris)), Math.max(...samples.map((s) => s.baseTris))];
const row = samples.reduce((worst, item) => item.baseTris > worst.baseTris ? item : worst);
const maxMeshes = Math.max(...samples.map((s) => s.baseMeshes));
const maxOutlineMeshes = Math.max(...samples.map((s) => s.outlineMeshes));
const maxTotalTris = Math.max(...samples.map((s) => s.baseTris + s.outlineTris));
const normalMax = Math.max(...samples.filter((s) => s.expression === 'normal').map((s) => s.baseTris));
const heat = [1, 2, 3, 4, 5].map((value) => {
  const events = [];
  const rules = new GameRules((type, payload) => events.push({ type, payload }));
  rules.heat = value;
  rules.update(60);
  return { from: value, to: rules.heatLevel, events };
});
const { range, arc } = ATTACKS.jab;
const origin = { x: 0, y: 0, z: 0 };
const radius = 0.5;
const polar = (distance, angle, y = 0) => ({ x: distance * Math.sin(angle), y, z: distance * Math.cos(angle) });
const edge = arc / 2 + Math.atan2(radius, 2);
const hitArc = [
  ['range-in', polar(2.49, 0), true], ['range-out', polar(2.51, 0), false],
  ['arc-in', polar(2, edge - 0.01), true], ['arc-out', polar(2, edge + 0.01), false],
  ['behind', polar(1.3, Math.PI), false], ['height-out', polar(1.3, 0, 2.21), false],
].map(([test, position, expected]) => ({ test, expected, actual: inAttackArc(origin, 0, position, range, arc, radius) }));
const damage = [
  ['jab', ATTACKS.jab, {}, 12], ['devil jab', ATTACKS.jab, { devil: true }, 24],
  ['haymaker', ATTACKS.haymaker, {}, 28], ['slam centre', ATTACKS.slam, { fallHeight: 2, distance: 0 }, 42],
  ['slam capped edge', ATTACKS.slam, { fallHeight: 10, distance: 4.2 }, 30],
].map(([test, attack, ctx, expected]) => ({ test, expected, actual: computeDamage(attack, ctx) }));

console.log(JSON.stringify({
  node: process.version, fish: { models: cases.length * archetypes.length, expressions, counts: samples.length,
    baseTriangleRange, normalMax, maxMeshes, maxOutlineMeshes, maxTotalTris, maxBaseRow: row, cold20Ms, warm20Ms, samples },
  heat, hitArc, damage,
}, null, 2));
