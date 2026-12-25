// Full test run: unit tests, `npm run build`, then smoke + gameplay + ui-screens + regressions on the
// production build (--dist) and the two audio suites on the dev server
// (so concurrent source edits cannot hot-reload the page, see BUG-006).
// Usage: node tests/e2e/run-all.mjs   (or: npm run test:e2e)
// Writes screenshots to research/evidence/screenshots/test-runs/<stamp>/ and JSON results to
// research/evidence/test-outputs/run-all_<stamp>_<name>.json. Exits non-zero if anything failed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const shotDir = `research/evidence/screenshots/test-runs/${stamp}`;
const outDir = 'research/evidence/test-outputs';
fs.mkdirSync(path.join(root, shotDir), { recursive: true });
fs.mkdirSync(path.join(root, outDir), { recursive: true });

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const save = (name, data) => {
  const rel = `${outDir}/run-all_${stamp}_${name}.json`;
  fs.writeFileSync(path.join(root, rel), `${JSON.stringify(data, null, 2)}\n`);
  return rel;
};
// Identify what was tested: commit plus any uncommitted changes to the game sources.
const git = (args) => (run('git', args).stdout || '').trim();
const source = { head: git(['rev-parse', '--short', 'HEAD']), uncommitted: git(['status', '--short', '--', 'src', 'index.html', 'public']).split('\n').filter(Boolean) };

const results = [];
const t0 = Date.now();

console.log('[run-all] npm run build');
const build = run('npm run build', [], { shell: true, timeout: 300000 });
const buildOk = build.status === 0;
results.push({ name: 'build', pass: buildOk, seconds: (Date.now() - t0) / 1000 });
const buildFile = save('build', { ok: buildOk, exitCode: build.status, stdout: build.stdout, stderr: build.stderr, error: build.error?.message });
results[0].file = buildFile;

console.log('[run-all] unit tests');
{
  const start = Date.now();
  const u = run(process.execPath, ['--test', ...fs.readdirSync(path.join(root, 'tests/unit')).filter((f) => f.endsWith('.test.mjs')).map((f) => `tests/unit/${f}`)], { timeout: 300000 });
  const m = /# pass (\d+)[\s\S]*# fail (\d+)/.exec(u.stdout || '');
  const file = save('unit', { exitCode: u.status, stdout: u.stdout, stderr: u.stderr });
  results.push({ name: 'unit', pass: u.status === 0, exitCode: u.status, seconds: (Date.now() - start) / 1000, detail: m ? `${m[1]} pass, ${m[2]} fail` : 'no TAP summary', file });
}

// Browser suites. Game suites run against the production build (--dist). The audio suites need the
// dev server because they use tools/audio-test.html, which is not part of the build.
const SUITES = [
  { name: 'smoke', dist: true }, { name: 'gameplay', dist: true }, { name: 'ui-screens', dist: true }, { name: 'regressions', dist: true }, { name: 'leak', dist: true, leak: true }, { name: 'evolution', dist: true, plain: true }, { name: 'movement', dist: true, plain: true },
  { name: 'audio-check', dist: false }, { name: 'audio-visibility', dist: false, plain: true },
];
for (const { name, dist, plain } of SUITES) {
  if (dist && !buildOk) { results.push({ name, pass: false, detail: 'skipped: build failed' }); continue; }
  console.log(`[run-all] ${name}${dist ? ' (--dist)' : ' (dev server)'}`);
  const start = Date.now();
  const args = name === 'leak' ? [`tests/e2e/${name}.mjs`, '10'] : [`tests/e2e/${name}.mjs`, shotDir, name];
  const p = run(process.execPath, [...args, ...(dist ? ['--dist'] : [])], { timeout: 600000 });
  if (plain) {
    const last = (p.stdout || '').trim().split(/\r?\n/).pop();
    const file = save(name, { exitCode: p.status, stdout: p.stdout, stderr: p.stderr });
    results.push({ name, pass: p.status === 0, exitCode: p.status, seconds: (Date.now() - start) / 1000, detail: last, file });
    continue;
  }
  let json = null;
  try { json = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'), p.stdout.lastIndexOf('}') + 1)); } catch { /* reported below */ }
  const pass = p.status === 0 && json !== null;
  const file = save(name, json ?? { ok: false, exitCode: p.status, signal: p.signal, error: p.error?.message, stdout: p.stdout, stderr: p.stderr });
  let detail = json ? '' : `no JSON result (exit ${p.status}${p.signal ? `, ${p.signal}` : ''})`;
  if (json?.checks) {
    const failed = json.checks.filter((c) => !c.pass).map((c) => c.id);
    detail = `${json.passed}/${json.total} checks${failed.length ? `, failed: ${failed.join(' ')}` : ''}, ${json.errors.length} console errors`;
  } else if (json && 'stateAfterPlay' in json) {
    detail = `ok=${json.ok}, state=${json.stateAfterPlay}, loadMs=${json.loadMs}, ${json.errors.length} console errors${json.exception ? `, ${json.exception}` : ''}`;
  } else if (json && 'noOrphans' in json) {
    detail = `${json.cycles} cycles, orphan geometries=${Math.max(...json.rows.map((r) => r.orphanGeometries))}, textures stable=${json.texStable}, GPU geometries ${[...new Set(json.rows.map((r) => r.geometries))].join('/')}, heap +${json.heapGrowthFromCycle2MB} MB, ${json.errors.length} errors`;
  } else if (json) {
    detail = `ok=${json.ok}, ${(json.errors || []).length} errors`;
  }
  results.push({ name, pass, exitCode: p.status, seconds: (Date.now() - start) / 1000, detail, file });
}

const passed = results.every((r) => r.pass);
const summaryFile = save('summary', { stamp, passed, source, seconds: (Date.now() - t0) / 1000, screenshots: shotDir, results });
console.log(`\n[run-all] ${stamp}  source ${source.head}${source.uncommitted.length ? ` + ${source.uncommitted.length} uncommitted change(s)` : ''}`);
for (const r of results) console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  ${r.name.padEnd(9)} ${r.seconds ? `${r.seconds.toFixed(1)}s  ` : ''}${r.detail || ''}`);
console.log(`  summary: ${summaryFile}\n  screenshots: ${shotDir}\n[run-all] ${passed ? 'PASSED' : 'FAILED'}`);
process.exit(passed ? 0 : 1);
