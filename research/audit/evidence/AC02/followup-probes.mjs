import { writeFile } from 'node:fs/promises';
import { startServer, launch, openGame } from '../AC-02-candidate/tests/e2e/lib.mjs';

const server = await startServer({ dist: true });
const { browser, page, errors, warnings } = await launch();
const result = { errors, warnings };
const read = (fn, arg) => page.evaluate(fn, arg);
const shot = (name) => page.screenshot({ path: new URL(name + '.png', import.meta.url).pathname.slice(1) });
const wait = (ms) => page.waitForTimeout(ms);
const hud = () => read(() => ({ state: window.__GAME__.state, ...window.__GAME__.player(), ...window.__GAME__.rules() }));
const click = (id) => page.getByTestId(id).click();

try {
  await page.route(/^https?:\/\//, (route) => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
  await openGame(page, server.url);
  await page.getByRole('button', { name: 'Controls' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await click('btn-play');
  await page.waitForFunction(() => window.__GAME__.game.audio.ready);
  await read(() => {
    const { ctx, master } = window.__GAME__.game.audio;
    const destination = ctx.createMediaStreamDestination();
    master.connect(destination);
    const recorder = new MediaRecorder(destination.stream);
    const chunks = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    window.auditAudio = { recorder, chunks };
    recorder.start();
  });
  await wait(1200);
  result.spawn = await hud();
  await page.keyboard.down('w');
  await wait(900);
  await page.keyboard.up('w');
  result.afterWalk = await hud();
  await page.keyboard.press('Space');
  await wait(850);
  // Deterministic target placement in the current street, then normal browser attack inputs.
  result.attackSetup = await read(() => {
    const g = window.__GAME__, p = g.player(), f = g.game.camCtl.forward;
    g.clearNpcs();
    return [1.25, 2.1].map((d) => g.spawn('citizen', p.x + f.x * d, p.z + f.z * d));
  });
  await page.mouse.down();
  await page.mouse.up();
  await wait(290);
  await page.keyboard.press('e');
  await wait(620);
  await page.keyboard.press('f');
  await wait(1000);
  result.afterCombat = await hud();
  await shot('audit-alternate-combat');
  await page.keyboard.press('p');
  await wait(450);
  result.paused = await hud();
  await click('btn-resume');
  await wait(400);
  result.resumed = await hud();
  await page.keyboard.press('p');
  await click('btn-restart');
  await wait(550);
  result.restarted = await hud();
  const bytes = await read(async () => {
    const { recorder, chunks } = window.auditAudio;
    await new Promise((resolve) => { recorder.onstop = resolve; recorder.stop(); });
    return Array.from(new Uint8Array(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer()));
  });
  await writeFile(new URL('game-mix.webm', import.meta.url), Uint8Array.from(bytes));
  result.recordedAudioBytes = bytes.length;

  result.wall = await read(() => {
    const g = window.__GAME__, center = g.houses.buoy;
    g.setManual(true);
    g.clearNpcs();
    g.game.input.endFrame();
    g.teleport(center.x, center.z + 8, Math.PI);
    g.setCamera(0, 0.3, 6.8);
    const before = g.player();
    g.setInput({ forward: 1, right: 0, run: true });
    g.advance(2);
    const contact = g.player();
    g.setInput({ jump: true });
    const checkpoints = [];
    for (let i = 0; i < 12; i++) {
      g.advance(0.1);
      checkpoints.push(g.player());
    }
    g.setInput(null);
    g.setCamera(Math.PI, 0.3, 6.8);
    g.advance(0.6);
    return { center, before, contact, checkpoints, camera: g.game.camera.position.toArray() };
  });
  await shot('audit-wall-aligned');
  const { center, before, contact, checkpoints } = result.wall;
  const distance = (p) => Math.hypot(p.x - center.x, p.z - center.z);
  result.wall.passed = distance(before) - distance(contact) > 2 && Math.min(...checkpoints.map(distance), distance(contact)) >= 3.8
    && checkpoints.some((p) => !p.grounded && p.y > contact.y + 0.4) && checkpoints.at(-1).grounded;
} catch (error) {
  result.failure = String(error.stack ?? error);
  process.exitCode = 1;
} finally {
  await writeFile(new URL('followup.json', import.meta.url), JSON.stringify(result, null, 2) + '\n');
  await browser.close();
  await server.close();
}
