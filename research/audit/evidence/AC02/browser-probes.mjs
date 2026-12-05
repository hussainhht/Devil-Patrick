import { writeFile } from 'node:fs/promises';
import { startServer, launch, openGame } from '../AC-02-candidate/tests/e2e/lib.mjs';

const mode = process.argv[2] ?? 'input';
const server = await startServer({ dist: true });
const { browser, page, errors, warnings } = await launch();
const out = { mode, chrome: browser.version(), checks: {}, errors, warnings };
const read = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: new URL(name + '.png', import.meta.url).pathname.slice(1) });
const finish = (name, pass, result) => { out.checks[name] = { pass, result }; };
const player = () => read(() => window.__GAME__.player());
const state = () => read(() => window.__GAME__.state);
const locked = () => read(() => document.pointerLockElement?.id ?? null);
const play = () => page.getByTestId('btn-play').click();

try {
  await page.route(/^https?:\/\//, (route) => {
    const { hostname } = new URL(route.request().url());
    return hostname === 'localhost' ? route.continue() : route.abort();
  });
  out.loadMs = await openGame(page, server.url);
  out.environment = await read(() => {
    const g = window.__GAME__.game;
    const ctx = g.renderer.getContext();
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    return { width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
      renderer: ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
      quality: g.settings.quality };
  });
  if (mode === 'input') {
    for (const width of [1280, 1920]) {
      await page.setViewportSize({ width, height: width === 1280 ? 720 : 1080 });
      await page.reload();
      await page.waitForFunction(() => window.__READY__);
      await page.keyboard.press('Tab');
      const focused = await read(() => document.activeElement.outerHTML.slice(0, 90).split('>')[0]);
      finish('tab-' + width, focused.startsWith('<button'), focused);
      await page.getByRole('button', { name: 'Controls' }).click();
      const rows = await page.locator('.controls-grid kbd').allTextContents();
      await shot('controls-' + width);
      await page.getByRole('button', { name: 'Back' }).click();
      await play();
      await wait(250);
      const playLock = await locked();
      await page.keyboard.press('p');
      await wait(150);
      const paused = await state();
      await shot('pause-' + width);
      await page.getByTestId('btn-resume').click();
      await wait(150);
      finish('ui-' + width, paused === 'paused' && await state() === 'playing' && rows.length === 12,
        { playLock, paused, resumed: await state(), resumedLock: await locked(), rows });
      await page.keyboard.press('p');
      await page.getByTestId('btn-restart').click();
      finish('restart-' + width, await state() === 'playing' && (await player()).hp === 100,
        { state: await state(), player: await player() });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await read(() => { window.__GAME__.setManual(true); });
    const snapshots = await read(() => window.__GAME__.npcs().slice(0, 6));
    const hold = async (keys, seconds) => {
      for (const key of keys) await page.keyboard.down(key);
      await read((s) => window.__GAME__.advance(s), seconds);
      const result = await player();
      for (const key of keys) await page.keyboard.up(key);
      return result;
    };
    const spawn = await player();
    const walk = await hold(['w'], 0.45);
    await shot('audit-walk');
    const run = await hold(['Shift', 'w'], 0.45);
    await shot('audit-run');
    const diag = await hold(['w', 'd'], 0.45);
    const jump = await hold(['Space'], 0.25);
    await shot('audit-jump');
    await read(() => window.__GAME__.advance(1.2));
    const land = await player();
    const npcAfter = await read(() => window.__GAME__.npcs().slice(0, 6));
    finish('movement', walk.speed > 0 && run.speed > walk.speed && diag.x > run.x && jump.y > land.y && land.grounded,
      { spawn, walk, run, diag, jump, land, npcBefore: snapshots, npcAfter });
    await read(() => {
      const g = window.__GAME__;
      g.setCamera(Math.PI, 0.3, 6.8);
      g.advance(0.6);
    });
    await shot('audit-player-front');
    await read(() => { window.__GAME__.setCamera(Math.PI / 2, 0.3, 6.8); window.__GAME__.advance(0.6); });
    await shot('audit-player-side');
    const controlled = await read(() => {
      const g = window.__GAME__;
      g.clearNpcs();
      g.teleport(5, 9, 0);
      g.setCamera(0, 0.3, 6.8);
      g.advance(0.2);
      return [
        g.spawn('citizen', 5, 7.2),
        g.spawn('citizen', 5, 11),
        g.spawn('citizen', 5, 5.6),
        g.spawn('citizen', 9.2, 9),
      ].map((id) => g.npcs().find((n) => n.id === id));
    });
    await page.mouse.down();
    await read(() => window.__GAME__.advance(0.14));
    await page.mouse.up();
    const struck = await read((ids) => window.__GAME__.npcs().filter((n) => ids.includes(n.id)), controlled.map((n) => n.id));
    await shot('audit-jab');
    finish('mouse-arc', struck[0].hp < controlled[0].hp && struck.slice(1).every((n, i) => n.hp === controlled[i + 1].hp),
      { lock: await locked(), before: controlled, after: struck });
    const faceHouse = await read(() => {
      const g = window.__GAME__, { x, z } = g.houses.buoy;
      g.teleport(x, z + 7, Math.PI);
      g.setCamera(0, 0.3, 6.8);
      g.advance(0.2);
      return g.player();
    });
    const wall = await hold(['Shift', 'w'], 2);
    const wallJump = await hold(['Shift', 'w', 'Space'], 0.35);
    await shot('audit-wall-jump');
    const wallResult = await read(() => {
      const g = window.__GAME__;
      return { player: g.player(), camera: g.game.camera.position.toArray(), center: g.houses.buoy };
    });
    const distance = (p) => Math.hypot(p.x - wallResult.center.x, p.z - wallResult.center.z);
    finish('wall-jump', distance(faceHouse) - distance(wall) > 2 && distance(wall) >= 3.8
      && distance(wallJump) >= 3.8 && wallJump.y > wall.y, { faceHouse, wall, wallJump, ...wallResult });
  } else if (mode === 'soak') {
    await play();
    out.memory = [];
    for (let run = 0; run < 5; run++) {
      await page.keyboard.press('p');
      await page.getByTestId('btn-restart').click();
      await wait(400);
      out.memory.push(await read(() => ({ state: window.__GAME__.state, ...window.__GAME__.perf() })));
    }
    const durations = { warmMs: 30000, sampleMs: 60000 };
    out.durations = durations;
    out.runs = [];
    for (let run = 0; run < 6; run++) {
      const busy = run >= 3;
      if (await state() === 'gameover') {
        await page.getByTestId('btn-restart-go').click();
      } else {
        await page.keyboard.press('p');
        await page.getByTestId('btn-restart').click();
      }
      const result = await read(async ({ busy, warmMs, sampleMs }) => {
        const g = window.__GAME__;
        if (busy) {
          for (let i = 0; i < 12; i++) {
            const angle = i * Math.PI / 6;
            g.spawn('citizen', Math.sin(angle) * 4, 8 + Math.cos(angle) * 4);
          }
          g.game.rules.heat = 2.5;
        }
        const started = performance.now();
        const samples = [], positions = [];
        let prev;
        let stage = -1;
        return await new Promise((resolve) => {
          function tick(now) {
            const t = now - started;
            const phase = Math.floor(t / 2600);
            if (phase !== stage) {
              stage = phase;
              const sides = [{ forward: 1 }, { right: 1 }, { forward: -1 }, { right: -1 }];
              g.setInput({ forward: 0, right: 0, run: false, ...sides[phase % 4],
                ...(busy ? { attack: true, jump: phase % 3 === 0 } : {}) });
              positions.push({ ms: Math.round(t), coordinate: g.player(), state: g.state,
                npcCount: g.npcs().length, scale: g.perf().pixelRatio });
            }
            if (t >= warmMs && prev !== undefined) samples.push(Math.round((now - prev) * 100) / 100);
            prev = now;
            if (t < warmMs + sampleMs) requestAnimationFrame(tick);
            else {
              g.setInput(null);
              resolve({ rawFrameMs: samples, positions, elapsedMs: t, perf: g.perf() });
            }
          }
          requestAnimationFrame(tick);
        });
      }, { busy, ...durations });
      const sorted = [...result.rawFrameMs].sort((a, b) => a - b);
      const percentile = (p) => sorted[Math.ceil(sorted.length * p) - 1];
      out.runs.push({ scene: busy ? 'synthetic crowded' : 'ordinary square inputs', ...result,
        p50Ms: percentile(0.5), p95Ms: percentile(0.95), maxMs: sorted.at(-1) });
      await writeFile(new URL('soak.json', import.meta.url), JSON.stringify(out, null, 2));
      console.log({ run: run + 1, p50Ms: percentile(0.5), p95Ms: percentile(0.95), state: await state() });
    }
  }
} catch (err) {
  out.failure = String(err.stack ?? err);
  process.exitCode = 1;
} finally {
  await writeFile(new URL(mode + '.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  await browser.close();
  await server.close();
}
