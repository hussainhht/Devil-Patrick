// Run from the repo after extracting and building the audit-local candidate.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { launch, openGame, startServer } from './node_modules/ac-final-candidate/tests/e2e/lib.mjs';

const server = await startServer({ dist: true });
const result = {};
const requested = new Set(process.argv.slice(2));
if (requested.has('encounters')) requested.add('eventLayout');
const evidence = (name) => fileURLToPath(new URL(name, import.meta.url));
const sections = async (name, run) => {
  if (requested.size && !requested.has(name)) return;
  try {
    result[name] = await run();
  } catch (error) {
    result[name] = { error: error.message };
    process.exitCode = 1;
  }
};

const usingPage = async (size, run) => {
  const { browser, page, errors, warnings } = await launch(size);
  result.browser = browser.version();
  try {
    await page.route('**/*', (route) => {
      const host = new URL(route.request().url()).hostname;
      return host === 'localhost' || !host ? route.continue() : route.abort();
    });
    const loadMs = await openGame(page, server.url);
    return { ...(await run(page)), loadMs, errors, warnings };
  } finally {
    await browser.close();
  }
};
const shot = (page, name) => page.screenshot({ path: evidence(name + '.png') });
const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const wait = (page, ms) => page.waitForTimeout(ms);
const press = (page, key) => page.keyboard.press(key);
const screen = (page) => page.evaluate(() => window.__GAME__.game.ui.current);
const active = (page) => page.evaluate(() => {
  const el = document.activeElement;
  const style = getComputedStyle(el);
  return { label: el.tagName === 'BUTTON' ? el.textContent : el.tagName, focusVisible: el.matches(':focus-visible'),
    outline: style.outline, shadow: style.boxShadow };
});
const trackFocus = async (page, keys) => {
  const steps = [];
  for (const key of keys) {
    await press(page, key);
    steps.push({ key, ...(await active(page)) });
  }
  return steps;
};
const state = (page) => page.evaluate(() => {
  const g = window.__GAME__;
  const gl = g.game.renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return { state: g.state, player: g.player(), rules: g.rules(), fx: g.fxStats(), audio: g.audio(),
    npcs: g.npcs(), lock: !!document.pointerLockElement, camera: [g.game.camCtl.yaw, g.game.camCtl.pitch],
    actualCameraDistance: g.game.camera.position.distanceTo(g.game.camCtl.target),
    ratio: g.perf().pixelRatio, dpr: devicePixelRatio, quality: g.game.settings.quality,
    glRenderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
    score: document.querySelector('[data-testid=score]')?.textContent };
});
const playerAndNpcs = (page) => page.evaluate(() => {
  const g = window.__GAME__;
  return { player: g.player(), npcs: g.npcs().map(({ id, state, x, z, hp }) => ({ id, state, x, z, hp })) };
});
const hold = async (page, keys, ms) => {
  for (const key of keys) await page.keyboard.down(key);
  await wait(page, ms);
  for (const key of keys.toReversed()) await page.keyboard.up(key);
};

try {
  await sections('ordinary', () => usingPage({ width: 1280, height: 720 }, async (page) => {
    const report = { title: await page.title() };
    await click(page, 'Play');
    await page.waitForFunction(() => window.__GAME__.game.audio.ready);
    report.start = await state(page);
    await shot(page, 'play-spawn');
    await hold(page, ['w'], 700);
    report.walk = await state(page);
    await shot(page, 'play-street');
    await hold(page, ['Shift', 'w', 'd'], 850);
    report.runDiagonal = await state(page);
    await press(page, 'Space');
    await wait(page, 160);
    report.jump = await state(page);
    await shot(page, 'play-jump');
    await wait(page, 1700);
    report.land = await state(page);
    await page.mouse.click(640, 360);
    await page.mouse.move(760, 390, { steps: 4 });
    await page.mouse.wheel(0, -120);
    await wait(page, 350);
    report.mouse = await state(page);
    report.route = [];
    for (const [keys, duration] of [[['Shift', 'd'], 2300], [['Shift', 's'], 2800],
      [['Shift', 'a'], 3900], [['Shift', 'w'], 2400], [['Shift', 's'], 10500]]) {
      await hold(page, keys, duration);
      report.route.push(await playerAndNpcs(page));
    }
    await shot(page, 'play-outer-route');
    await press(page, 'p');
    report.pause = await state(page);
    await click(page, 'Resume');
    report.resume = await state(page);
    await press(page, 'p');
    await click(page, 'Restart');
    report.restart = await state(page);
    await press(page, 'p');
    await click(page, 'Main Menu');
    report.menu = await screen(page);
    return report;
  }));

  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await sections('focus' + width, () => usingPage({ width, height }, async (page) => {
      const title = await trackFocus(page, ['Tab', 'Tab', 'Shift+Tab', 'Tab']);
      await shot(page, 'keyboard-title-' + width);
      await press(page, 'Enter');
      const controls = await screen(page);
      const ctrlFocus = await trackFocus(page, ['Tab', 'Shift+Tab', 'Tab']);
      const back = page.getByRole('button', { name: 'Back', exact: true });
      const fit = await back.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const panel = el.closest('.panel');
        const bounds = panel.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: innerHeight, insidePanel: rect.bottom <= bounds.bottom,
          scroll: panel.scrollHeight - panel.clientHeight };
      });
      if ((await active(page)).label !== 'Back') await press(page, 'Tab');
      await shot(page, 'keyboard-controls-' + width);
      const backFocus = await active(page);
      await press(page, 'Space');
      const afterSpace = await screen(page);
      if (afterSpace !== 'menu') await click(page, 'Back');
      await click(page, 'Play');
      await wait(page, 300);
      await press(page, 'p');
      const paused = await screen(page);
      const pauseFocus = await trackFocus(page, ['Tab', 'Tab', 'Shift+Tab']);
      await shot(page, 'keyboard-pause-' + width);
      await press(page, 'Enter');
      const afterEnter = await screen(page);
      return { title, controls, ctrlFocus, backFocus, fit, afterSpace, paused, pauseFocus, afterEnter };
    }));
  }

  await sections('encounters', () => usingPage({ width: 1280, height: 720 }, async (page) => {
    const report = { rounds: [] };
    await click(page, 'Play');
    await page.waitForFunction(() => window.__GAME__.game.audio.ready);
    for (let round = 0; round < 2; round++) {
      const ids = await page.evaluate(() => {
        const g = window.__GAME__;
        g.clearNpcs();
        const p = g.player();
        return [g.spawn('citizen', p.x, p.z - 1.46), g.spawn('citizen', p.x + 5, p.z - 3),
          g.spawn('citizen', p.x - 6, p.z - 5)];
      });
      const sampled = [];
      for (let i = 0; i < 10; i++) {
        if (round === 0 && i === 0) await page.mouse.click(640, 360);
        else {
          // Use the normal attack input. Only adjust the starting distance for the named fixture.
          await page.evaluate((target) => {
            const g = window.__GAME__, n = g.npcs().find((v) => v.id === target);
            if (n?.alive) g.teleport(n.x, n.z + 1.46, Math.PI);
            g.setCamera(0, 0.3, 6.8);
          }, ids[0]);
          await press(page, 'e');
        }
        await wait(page, i === 0 ? 215 : 500);
        const sample = await state(page);
        sampled.push({ lock: sample.lock, fx: sample.fx, score: sample.score, rules: sample.rules,
          npcs: sample.npcs.filter((n) => ids.includes(n.id)), audio: sample.audio });
        if (!sample.npcs.find((n) => n.id === ids[0])?.alive) {
          await shot(page, 'encounter-' + round + '-defeat');
          await wait(page, 1150);
          await shot(page, 'encounter-' + round + '-down');
          break;
        }
        if (i === 0) await shot(page, 'encounter-' + round + '-first');
      }
      await press(page, 'p');
      await click(page, 'Restart');
      report.rounds.push({ ids, sampled, afterRestart: await state(page) });
    }
    await press(page, 'p');
    await click(page, 'Main Menu');
    report.afterMenu = await screen(page);
    return report;
  }));

  await sections('wallAndFx', () => usingPage({ width: 1280, height: 720 }, async (page) => {
    await click(page, 'Play');
    const wall = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game, center = g.houses.buoy;
      const C = game.world.colliders;
      const penetration = C.constructor.penetration;
      const probe = () => {
        const pos = game.camera.position;
        const inside = C.list.filter((c) => c.camera && pos.y >= c.yMin && pos.y <= c.yMax &&
          penetration(c, pos.x, pos.z, 0.02)).map((c) => c.tag);
        return { position: pos.toArray(), inside, avatarVisible: game.player.model.root.visible,
          distance: pos.distanceTo(game.camCtl.target) };
      };
      g.setManual(true);
      g.clearNpcs();
      g.teleport(center.x, center.z + 8, Math.PI);
      g.setCamera(0, 0.3, 6.8);
      g.setInput({ forward: 1, right: 0, run: true });
      g.advance(2);
      const contact = g.player();
      g.setInput({ jump: true });
      const jump = [];
      for (let i = 0; i < 12; i++) {
        g.advance(0.1);
        jump.push(g.player());
      }
      g.setInput(null);
      const beforeOrbit = probe();
      g.setCamera(Math.PI, 0.3, 6.8);
      g.advance(1 / 60);
      const firstOrbitFrame = probe();
      g.advance(0.6);
      return { center, contact, contactDistance: Math.hypot(contact.x - center.x, contact.z - center.z),
        jump, beforeOrbit, firstOrbitFrame, settled: probe() };
    });
    await shot(page, 'wall-contact-settled');

    const fx = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game;
      g.clearNpcs();
      g.teleport(0, 7, Math.PI);
      g.setCamera(0, 0.3, 6.8);
      const id = g.spawn('citizen', 0, 5.6);
      const n = game.npcs.list.find((t) => t.id === id);
      n.setState('idle', 5);
      const snapshot = () => ({ ...g.fxStats(), bloodLive: game.fx.parts.filter((p) => p.alive && p.kind === 1).length,
        hp: n.hp, state: n.state, alive: n.alive, defeats: g.rules().defeats.total });
      const before = snapshot();
      g.setInput({ attack: true });
      g.advance(0.32);
      const hit = snapshot();
      g.advance(2);
      n.hp = 1;
      n.setState('idle', 5);
      g.teleport(n.pos.x, n.pos.z + 1.3, Math.PI);
      const beforeKill = snapshot();
      g.setInput({ attack: true });
      g.advance(0.32);
      const kill = snapshot();
      g.advance(0.6);
      const killAfterFall = snapshot();
      return { before, hit, beforeKill, kill, killAfterFall,
        confirmed: hit.hp < before.hp && hit.alive && hit.bloodBursts > before.bloodBursts && hit.bloodLive > 0 &&
          !kill.alive && kill.defeats === beforeKill.defeats + 1 && kill.bloodBursts > beforeKill.bloodBursts &&
          kill.bloodLive > 0 && killAfterFall.decals > beforeKill.decals };
    });
    await shot(page, 'isolated-kill-fx');

    const notices = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game;
      const ui = game.ui;
      ui.refs.toasts.replaceChildren();
      ui.onHeat(1, true);
      ui.toast('KO!', '+200');
      ui.toast('CHALLENGE COMPLETE: Defeat 5 fish', '+500');
      return Array.from(ui.refs.toasts.children, (el) => el.textContent);
    });
    await wait(page, 450);
    const noticeLayout = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game, camera = game.camera;
      const bounds = (el) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const projected = (root, yOffset, width) => {
        const p = camera.position.clone().copy(root);
        const pixels = [];
        for (const y of [0, yOffset]) for (const x of [-width / 2, width / 2]) {
          p.set(root.x + x, root.y + y, root.z).project(camera);
          pixels.push([(p.x / 2 + 0.5) * innerWidth, (0.5 - p.y / 2) * innerHeight]);
        }
        return { left: Math.min(...pixels.map((p) => p[0])), right: Math.max(...pixels.map((p) => p[0])),
          top: Math.min(...pixels.map((p) => p[1])), bottom: Math.max(...pixels.map((p) => p[1])) };
      };
      const player = projected(game.player.pos, 2.6, 1.5);
      const target = projected(game.npcs.list[0].root.position, 1.7, 1.4);
      const toasts = Array.from(document.querySelectorAll('.toast'), bounds);
      const intersects = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return { player, target, toasts, playerOverlap: toasts.some((b) => intersects(player, b)),
        targetOverlap: toasts.some((b) => intersects(target, b)) };
    });
    await shot(page, 'notice-stack');

    const signInfo = await page.evaluate(() => {
      const { game } = window.__GAME__;
      const signs = [];
      game.scene.traverse((obj) => {
        if (obj.userData.signPanel) signs.push(obj);
      });
      return signs.map((obj) => obj.children[0].material.map.userData.textFit);
    });
    for (const [name, rear] of [['diner', false], ['road', false], ['road', true]]) {
      await page.evaluate(({ name, rear }) => {
        const { game } = window.__GAME__;
        const want = name === 'road' ? 'CORAL ROW' : 'BARNACLE';
        game.scene.traverse((o) => {
          if (!o.userData.signPanel) return;
          const panel = o.children[rear ? 1 : 0];
          if (!panel.material.map.userData.textFit.lines.join(' ').includes(want)) return;
          const p = panel.getWorldPosition(game.camera.position.clone());
          const normal = panel.getWorldDirection(game.camera.position.clone());
          game.camera.position.copy(p).addScaledVector(normal, name === 'road' ? 4 : 7);
          game.camera.lookAt(p);
        });
      }, { name, rear });
      await shot(page, 'sign-' + name + (rear ? '-rear' : '-front'));
    }
    return { wall, fx, notices, noticeLayout, signInfo };
  }));

  await sections('eventLayout', () => usingPage({ width: 1280, height: 720 }, async (page) => {
    await click(page, 'Play');
    const events = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game;
      g.setManual(true);
      g.clearNpcs();
      g.teleport(0, 7, Math.PI);
      g.setCamera(0, 0.3, 6.8);
      const id = g.spawn('citizen', 0, 5.6);
      const n = game.npcs.list.find((n) => n.id === id);
      n.hp = 1;
      n.setState('idle', 5);
      game.rules.defeats.total = 4;
      game.rules.heat = 0.65;
      game.rules.sinceViolence = 0;
      const words = [];
      const comic = game.fx.comic.bind(game.fx);
      game.fx.comic = (word, ...args) => { words.push(word); return comic(word, ...args); };
      g.setInput({ attack: true });
      g.advance(0.24);
      g.setInput(null);
      return { toasts: Array.from(game.ui.refs.toasts.children, (el) => el.textContent), words, rules: g.rules() };
    });
    await wait(page, 385);
    await shot(page, 'native-notice-standard');
    await page.evaluate(() => {
      const g = window.__GAME__;
      g.setCamera(0, -0.2, 3.2);
      g.game.camCtl.effDist = 3.2;
      g.advance(1 / 60);
    });
    await shot(page, 'native-notice-close');
    const scenery = await page.evaluate(() => {
      const g = window.__GAME__, game = g.game;
      g.clearNpcs();
      const h = g.houses.buoy, C = game.world.colliders;
      const id = g.spawn('citizen', h.x, h.z);
      g.advance(1);
      const recovered = g.npcs().find((v) => v.id === id);
      g.clearNpcs();
      const boundId = g.spawn('citizen', C.boundary.r + 3, 0);
      g.advance(1);
      const bounded = g.npcs().find((v) => v.id === boundId);
      const collider = C.list.find((c) => c.tag === 'buoyhouse');
      return { lighthouse: { distance: Math.hypot(recovered.x - h.x, recovered.z - h.z),
        minimumDistance: collider.r + recovered.radius, state: recovered.state },
        boundary: { distance: Math.hypot(bounded.x, bounded.z), maxDistance: C.boundary.r - bounded.radius,
          state: bounded.state } };
    });
    await page.evaluate(() => {
      const g = window.__GAME__;
      g.teleport(0, 65, 0);
      g.setCamera(0, 0.3, 6.8);
      g.setManual(false);
    });
    await hold(page, ['Shift', 's'], 1450);
    const boundaryInput = await page.evaluate(() => {
      const g = window.__GAME__, p = g.player();
      // PLAYER.radius is 0.58 in the frozen controller. The debug player object omits it.
      return { radius: Math.hypot(p.x, p.z), expectedMaximum: g.game.world.colliders.boundary.r - 0.58 };
    });
    await shot(page, 'play-rim');
    return { events, scenery, boundaryInput };
  }));
} finally {
  const output = requested.size ? 'independent-play-' + [...requested].join('-') + '.json' : 'independent-play.json';
  await writeFile(evidence(output), JSON.stringify(result, null, 2) + '\n');
  await server.close();
}
