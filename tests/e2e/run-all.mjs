// Full e2e run against the production build: `npm run build`, then smoke + gameplay with --dist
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

for (const name of ['smoke', 'gameplay']) {
  if (!buildOk) { results.push({ name, pass: false, detail: 'skipped: build failed' }); continue; }
  console.log(`[run-all] ${name} (--dist)`);
  const start = Date.now();
  const p = run(process.execPath, [`tests/e2e/${name}.mjs`, shotDir, name, '--dist'], { timeout: 600000 });
  let json = null;
  try { json = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'), p.stdout.lastIndexOf('}') + 1)); } catch { /* reported below */ }
  const pass = p.status === 0 && json !== null;
  const file = save(name, json ?? { ok: false, exitCode: p.status, signal: p.signal, error: p.error?.message, stdout: p.stdout, stderr: p.stderr });
  let detail = json ? '' : `no JSON result (exit ${p.status}${p.signal ? `, ${p.signal}` : ''})`;
  if (json?.checks) {
    const failed = json.checks.filter((c) => !c.pass).map((c) => c.id);
    detail = `${json.passed}/${json.total} checks${failed.length ? `, failed: ${failed.join(' ')}` : ''}, ${json.errors.length} console errors`;
  } else if (json) {
    detail = `ok=${json.ok}, state=${json.stateAfterPlay}, loadMs=${json.loadMs}, ${json.errors.length} console errors${json.exception ? `, ${json.exception}` : ''}`;
  }
  results.push({ name, pass, exitCode: p.status, seconds: (Date.now() - start) / 1000, detail, file });
}

const passed = results.every((r) => r.pass);
const summaryFile = save('summary', { stamp, passed, source, seconds: (Date.now() - t0) / 1000, screenshots: shotDir, results });
console.log(`\n[run-all] ${stamp}  source ${source.head}${source.uncommitted.length ? ` + ${source.uncommitted.length} uncommitted change(s)` : ''}`);
for (const r of results) console.log(`  ${r.pass ? 'PASS' : 'FAIL'}  ${r.name.padEnd(9)} ${r.seconds ? `${r.seconds.toFixed(1)}s  ` : ''}${r.detail || ''}`);
console.log(`  summary: ${summaryFile}\n  screenshots: ${shotDir}\n[run-all] ${passed ? 'PASSED' : 'FAILED'}`);
process.exit(passed ? 0 : 1);
