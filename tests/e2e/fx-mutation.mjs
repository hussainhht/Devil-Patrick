// Mutation check for the blood FX assertions in gameplay.mjs (AC-FINAL condition 4a).
// Runs gameplay.mjs once unmodified and once per mutation. Each mutation disables one FX emission
// path in the page before the fight starts:
//   burst - fx.blood() does nothing (no burst counted, no particles)
//   blood - fx.blood() counts a burst but spawns no particles
//   decal - fx.splat() does nothing (no ground decals)
// The script passes only if the unmodified run passes C4h and C4, and every mutation makes both
// C4h (non-lethal hit) and C4 (defeating blow) fail, while the combat checks C1/C2 still pass
// (so the failure comes from the FX check, not from a broken fight).
// Usage: node tests/e2e/fx-mutation.mjs <outDir> [--dist]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = process.argv[2] || 'research/evidence/test-outputs/fx-mutation';
const dist = process.argv.includes('--dist');
fs.mkdirSync(path.resolve(root, outDir), { recursive: true });

const FX_IDS = ['C4h', 'C4'];
const runs = [];
for (const mutation of [null, 'burst', 'blood', 'decal']) {
  const tag = `fxmut_${mutation || 'none'}`;
  const args = ['tests/e2e/gameplay.mjs', outDir, tag, ...(dist ? ['--dist'] : []), ...(mutation ? [`--mutate=${mutation}`] : [])];
  const p = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 600000 });
  let res = null;
  try { res = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'))); } catch { /* reported below */ }
  const get = (id) => res?.checks.find((c) => c.id === id);
  const fx = Object.fromEntries(FX_IDS.map((id) => [id, { pass: get(id)?.pass ?? null, actual: get(id)?.actual ?? null }]));
  const combatOk = !!(get('C1')?.pass && get('C2')?.pass);
  const expectFxPass = mutation === null;
  const ok = !!res && combatOk && FX_IDS.every((id) => fx[id].pass === expectFxPass);
  runs.push({ mutation: mutation || 'none', exitCode: p.status, combatOk, fx, expected: expectFxPass ? 'C4h and C4 pass' : 'C4h and C4 fail', ok });
  console.log(`[fx-mutation] ${mutation || 'none'}: C4h=${fx.C4h.pass} C4=${fx.C4.pass} combat=${combatOk} -> ${ok ? 'as expected' : 'UNEXPECTED'}`);
}
const result = { when: new Date().toISOString(), dist, runs, pass: runs.every((r) => r.ok) };
fs.writeFileSync(path.resolve(root, outDir, 'fx-mutation.json'), `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({ pass: result.pass }, null, 2));
process.exit(result.pass ? 0 : 1);
