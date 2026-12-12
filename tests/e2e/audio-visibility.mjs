import assert from 'node:assert/strict';
import { launch, openGame, startServer } from './lib.mjs';

const server = await startServer();
let browser;
try {
  const session = await launch();
  browser = session.browser;
  const { page, errors, warnings } = session;
  await openGame(page, server.url);
  await page.evaluate(async () => {
    const game = window.__GAME__.game;
    game.enterMenu();
    await game.ensureAudio();
    window.engine = game.audio;
    window.setHidden = (value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await page.waitForFunction(() => engine.decks.get('menu')?.element.currentTime > 0);
  await page.evaluate(() => setHidden(true));
  const suspended = async () => {
    await page.waitForFunction(() => {
      const info = window.__GAME__.audio();
      return info.hiddenSuspended && info.contextState === 'suspended' && !info.bubbleScheduled &&
        [...engine.decks.values()].every((deck) => deck.element.paused);
    });
  };
  await suspended();
  const before = await page.evaluate(() => {
    engine.play('slam');
    return [engine.ctx.currentTime, engine.decks.get('menu').element.currentTime, engine.played];
  });
  // Outlast a full deck fade and the longest possible bubble interval.
  await page.waitForTimeout(3550);
  assert.deepEqual(await page.evaluate(() =>
    [engine.ctx.currentTime, engine.decks.get('menu').element.currentTime, engine.played]), before);
  await page.evaluate(() => { setHidden(false); setHidden(true); setHidden(false); });
  await page.waitForFunction((time) => window.__GAME__.audio().bubbleScheduled &&
    engine.decks.get('menu').element.currentTime > time, before[1]);

  await page.evaluate(() => window.__GAME__.start());
  await page.waitForFunction(() => engine.decks.get('game')?.gain.gain.value > 0.1);
  await page.evaluate(() => setHidden(true));
  await suspended();
  await page.evaluate(() => setHidden(false));
  await suspended();
  assert.equal(await page.evaluate(() => window.__GAME__.state), 'paused');
  await page.evaluate(() => window.__GAME__.resume());
  await page.waitForFunction(() => !engine.decks.get('game').element.paused &&
    engine.decks.get('menu').element.paused && window.__GAME__.audio().bubbleScheduled);
  await page.evaluate(() => window.__GAME__.game.gameOver());
  await page.waitForFunction(() => engine.decks.get('game').element.paused);
  await page.evaluate(() => {
    setHidden(true);
    engine.setPaused(true);
    engine.setPaused(false);
    engine.playMusic('menu');
    engine.playMusic(null);
  });
  await suspended();
  await page.evaluate(() => setHidden(false));
  await page.waitForFunction(() => window.__GAME__.audio().contextState === 'running' &&
    window.__GAME__.audio().bubbleScheduled);
  assert.equal(await page.evaluate(() => [...engine.decks.values()].every((deck) => deck.element.paused)), true);

  // Observe native disconnect calls on every node allocated for these beds and drones.
  await page.evaluate(() => {
    engine.stopAmbience();
    engine.playMusic('menu');
    const pending = window.pendingNodes = new Set();
    const methods = ['createGain', 'createBiquadFilter', 'createOscillator', 'createBufferSource'];
    for (const method of methods) {
      const create = engine.ctx[method];
      engine.ctx[method] = function (...args) {
        const node = create.apply(this, args);
        pending.add(node);
        const disconnect = node.disconnect;
        node.disconnect = function (...args) {
          disconnect.apply(this, args);
          pending.delete(this);
        };
        return node;
      };
    }
    for (let i = 0; i < 3; i++) {
      engine.startAmbience();
      engine.setMusicMood('danger');
      engine.stopAmbience();
      engine.setMusicMood('normal');
    }
    for (const method of methods) delete engine.ctx[method];
    if (pending.size !== 30 || engine.tension) throw new Error('Expected three fading drone and ambience pairs');
  });
  await page.waitForFunction(() => window.pendingNodes.size === 0);

  const infos = [];
  page.on('console', (message) => {
    if (message.type() === 'info' && message.text().includes('Ogg Vorbis music')) infos.push(message.text());
  });
  for (const failure of ['unsupported type', 'rejected play']) {
    await page.goto(new URL('/tools/audio-test.html', server.url).href);
    await page.getByRole('button', { name: 'Enable audio' }).click();
    await page.waitForFunction(() => engine.ready);
    await page.evaluate((mode) => {
      HTMLMediaElement.prototype.canPlayType = () => mode === 'unsupported type' ? '' : 'probably';
      HTMLMediaElement.prototype.play = () => {
        if (mode === 'unsupported type') throw new Error('Unexpected play after a negative codec probe');
        return Promise.reject(new DOMException('Unsupported', 'NotSupportedError'));
      };
      engine.playMusic('menu');
    }, failure);
    await page.waitForFunction(() => engine.musicUnsupported);
    const count = await page.evaluate(() => {
      engine.playMusic('game');
      engine.setMusicMood('danger');
      engine.startAmbience();
      engine.play('jump');
      return [engine.decks.size, Boolean(engine.tension), Boolean(engine.bed), engine.played];
    });
    assert.deepEqual(count, [0, false, true, 1]);
  }
  assert.equal(infos.length, 2);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings.filter((line) => line.includes('Ogg Vorbis')), []);
  console.log('PASS menu, game pause, game over, rapid visibility changes, 30 node disconnects, and both Ogg fallback paths');
} finally {
  await browser?.close();
  await server.close();
}
