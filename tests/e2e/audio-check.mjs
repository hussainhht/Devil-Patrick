import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
// The report goes to stdout. It is written to a file only with --out=<file>: the default used to overwrite the
// archived T-006 evidence E01_audio_check.json on every run (LOG-020, BUG-132).
const outFile = (process.argv.find((a) => a.startsWith('--out=')) || '').slice(6) || null;
const required = ('footstep footstep_road jump land whoosh whoosh_heavy punch punch_heavy slam spin splat ' +
  'body_fall scream yelp gasp police_whistle baton_hit player_hurt devil_on devil_off combo challenge ' +
  'ui_click ui_hover ui_back game_over bubble').split(' ');
const sampled = 'footstep footstep_road punch punch_heavy body_fall baton_hit ui_click ui_hover ui_back'.split(' ');
const report = { ok: false, errors: [] };
let browser, server;

try {
  server = await createServer({ root, logLevel: 'error', server: { port: 0, strictPort: false } });
  await server.listen();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  report.chrome = browser.version();
  const page = await browser.newPage();
  page.on('pageerror', (error) => report.errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') report.errors.push(message.text());
  });
  const url = 'http://localhost:' + server.httpServer.address().port + '/tools/audio-test.html';
  await page.goto(url);
  await page.waitForFunction(() => window.__READY__);
  assert.deepEqual((await page.evaluate(() => [...window.SOUND_NAMES])).sort(), [...required].sort());
  assert.equal(await page.locator('#sounds button').count(), required.length);
  assert.equal(await page.evaluate(() => engine.getDebugInfo().contextState), 'uninitialized');
  // Real transient browser activation. No Chrome autoplay override.
  await page.getByRole('button', { name: 'Enable audio' }).click();
  await page.evaluate(async () => { await Promise.all([engine.init(), engine.init()]); });
  await page.waitForFunction((count) => {
    const info = engine.getDebugInfo();
    return engine.ready && info.loadedSamples + info.failedSamples.length === count;
  }, sampled.length);
  report.live = await page.evaluate(async () => {
    for (const name of SOUND_NAMES) {
      const count = engine.getDebugInfo().playedCount;
      engine.play(name);
      if (engine.getDebugInfo().playedCount !== count + 1) throw new Error('Dropped live cue ' + name);
      await new Promise((resolve) => setTimeout(resolve, 65));
    }
    return engine.getDebugInfo();
  });
  assert.deepEqual(report.live.failedSamples, []);
  assert.equal(report.live.loadedSamples, sampled.length);
  assert.equal(report.live.playedCount, required.length);

  report.offline = await page.evaluate(async (sampleNames) => {
    const rows = {};
    for (const name of SOUND_NAMES) {
      const sr = 32000;
      const ctx = new OfflineAudioContext(1, sr * 6, sr);
      const duration = synthesize(ctx, ctx.destination, name, 0, { rate: 1, volume: 1 });
      if (sampleNames.includes(name)) {
        if (duration !== 0) throw new Error(name + ' sample classification');
        continue;
      }
      if (!(duration > 0 && duration < 6)) throw new Error(name + ' duration ' + duration);
      const data = (await ctx.startRendering()).getChannelData(0);
      let peak = 0;
      let lastAudible = 0;
      for (let i = 0; i < data.length; i++) {
        if (!Number.isFinite(data[i])) throw new Error(name + ' nonfinite sample ' + i);
        peak = Math.max(peak, Math.abs(data[i]));
        if (Math.abs(data[i]) > 0.0001) lastAudible = i / sr;
      }
      if (!(peak > 0.01 && lastAudible <= duration + 0.01)) throw new Error(name + ' bad render');
      rows[name] = { seconds: +duration.toFixed(3), peak: +peak.toFixed(4) };
    }
    return rows;
  }, sampled);
  assert.equal(Object.keys(report.offline).length, required.length - sampled.length);

  await page.waitForFunction(() => engine.getDebugInfo().activeVoices === 0);
  report.spatialAndLimits = await page.evaluate(() => {
    engine.setListener({ x: 0, y: 0, z: 0 }, { x: 0, z: -1 });
    const before = engine.getDebugInfo().playedCount;
    engine.play('scream', { pos: { x: 46, y: 0, z: 0 } });
    const culled = engine.getDebugInfo().playedCount === before;
    engine.play('scream', { pos: { x: 4, y: 0, z: 0 } });
    engine.play('scream');
    const voice = [...engine.voices][0];
    const retriggerLimited = engine.getDebugInfo().playedCount === before + 1;
    const rightPan = voice.panner.pan.value;
    const fullGainAt4m = Math.abs(voice.output.gain.value - voice.level) < 0.00001;
    for (const name of SOUND_NAMES) engine.play(name);
    return { culled, retriggerLimited, rightPan, fullGainAt4m, voiceCap: engine.getDebugInfo().activeVoices };
  });
  assert.deepEqual(report.spatialAndLimits, {
    culled: true, retriggerLimited: true, rightPan: 1, fullGainAt4m: true, voiceCap: 24,
  });

  await page.evaluate(() => { engine.startAmbience(); engine.playMusic('menu'); });
  await page.waitForFunction(() => engine.decks.get('menu')?.gain.gain.value > 0.98);
  await page.evaluate(() => { engine.playMusic('game'); engine.setMusicMood('danger'); });
  await page.waitForFunction(() => {
    const menu = engine.decks.get('menu');
    const game = engine.decks.get('game');
    return game?.gain.gain.value > 0.12 && menu.gain.gain.value > 0.12 && engine.tension;
  });
  await page.waitForFunction(() => engine.decks.get('menu').element.paused && engine.decks.get('game').element.currentTime > 0);
  await page.evaluate(() => { engine.setMusicMood('devil'); engine.setPaused(true); });
  await page.waitForFunction(() => engine.music.gain.value < 0.071 && engine.ambience.gain.value < 0.001 &&
    engine.musicFilter.frequency.value < 1700 && engine.decks.get('game').element.playbackRate < 1);
  await page.evaluate(() => {
    engine.setMuted(true);
    engine.setVolumes({ music: 0.5 });
    engine.setPaused(false);
    engine.stopAmbience();
    engine.playMusic(null);
  });
  await page.waitForFunction(() => engine.muted && engine.master.gain.value < 0.001 &&
    Math.abs(engine.music.gain.value - 0.1) < 0.001 && engine.decks.get('game').element.paused);
  report.musicAndAmbience = 'both tracks played, crossfade overlapped, danger and devil moods, pause, mute and stop passed';

  // Return a successful HTTP response with invalid Ogg bytes to exercise decoder failure.
  await page.route('**/impactPunch_medium_000.ogg', (route) => route.fulfill({
    contentType: 'audio/ogg', body: 'invalid',
  }));
  await page.reload();
  await page.getByRole('button', { name: 'Enable audio' }).click();
  await page.waitForFunction(() => engine.getDebugInfo().failedSamples.includes('punch'));
  report.fallback = await page.evaluate(async () => {
    const meter = engine.ctx.createAnalyser();
    engine.sfx.connect(meter);
    const data = new Float32Array(meter.fftSize);
    engine.play('punch');
    let peak = 0;
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 12));
      meter.getFloatTimeDomainData(data);
      for (const value of data) peak = Math.max(peak, Math.abs(value));
    }
    return { failedSamples: engine.getDebugInfo().failedSamples, peak: +peak.toFixed(4) };
  });
  assert.deepEqual(report.fallback.failedSamples, ['punch']);
  assert.ok(report.fallback.peak > 0.01);
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.reload();
  report.missingContext = await page.evaluate(async () => {
    await engine.init();
    engine.startAmbience();
    engine.playMusic('game');
    engine.setMusicMood('devil');
    engine.play('slam');
    return { ready: engine.ready, played: engine.getDebugInfo().playedCount };
  });
  assert.deepEqual(report.missingContext, { ready: false, played: 0 });
  report.rejectedContext = await page.evaluate(async () => {
    window.AudioContext = class { constructor() { throw new Error('Device unavailable'); } };
    await engine.init();
    engine.play('challenge');
    return { ready: engine.ready, played: engine.getDebugInfo().playedCount };
  });
  assert.deepEqual(report.rejectedContext, { ready: false, played: 0 });
  assert.deepEqual(report.errors, []);
  report.ok = true;
} catch (error) {
  report.errors.push(error.stack ?? String(error));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server?.close();
  const json = JSON.stringify(report, null, 2);
  console.log(json);
  if (outFile) await writeFile(path.resolve(root, outFile), json + '\n');
}
