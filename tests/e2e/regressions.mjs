// Regression e2e for defects found by the AC-02 audit and the CR-01b code review.
// Each check is written so that it fails on the pre-fix code (see research/TEST_RESULTS.csv).
// Usage: node tests/e2e/regressions.mjs [outDir] [tag] [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import fs from 'node:fs';

const outDir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'research/evidence/screenshots/dev';
const tag = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'regressions';
fs.mkdirSync(outDir, { recursive: true });
const srv = await startServer({ dist: process.argv.includes('--dist') });
const { browser, page, errors, warnings } = await launch();
const checks = [];
const check = (id, desc, pass, actual) => { checks.push({ id, desc, pass: !!pass, actual }); };
const G = (fn, arg) => page.evaluate(fn, arg);

try {
  await openGame(page, srv.url);

  // ---------- R1 (AC-02 cond. 1): keyboard navigation of the menus ----------
  await page.mouse.click(5, 5);
  const focusAfterTab = [];
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); focusAfterTab.push(await G(() => document.activeElement?.dataset?.testid || document.activeElement?.tagName)); }
  let onControls = false;
  for (let i = 0; i < 10 && !onControls; i++) {
    onControls = await G(() => document.activeElement?.dataset?.testid === 'btn-controls');
    if (!onControls) await page.keyboard.press('Tab');
  }
  if (onControls) await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const controlsShown = await G(() => window.__GAME__.game.ui.current === 'controls');
  check('R1', 'Tab moves focus through menu buttons and Enter opens Controls', focusAfterTab.some((f) => f && f.startsWith('btn-')) && controlsShown, { focusAfterTab, onControls, controlsShown });

  // ---------- R2 (AC-02 cond. 2): Back button fully visible at 1280x720 on every panel ----------
  const fit = {};
  for (const name of ['controls', 'settings', 'credits']) {
    fit[name] = await G((n) => {
      const ui = window.__GAME__.game.ui; ui.show(n);
      const b = ui.screens[n].querySelector('[data-testid=btn-back]').getBoundingClientRect();
      const panel = ui.screens[n].querySelector('.panel');
      return { top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight, panelScroll: panel.scrollHeight - panel.clientHeight };
    }, name);
  }
  await G(() => window.__GAME__.game.ui.show('controls'));
  await page.screenshot({ path: `${outDir}/${tag}_controls_1280x720.png` });
  check('R2', 'Back button visible without scrolling on Controls/Settings/Credits at 1280x720', Object.values(fit).every((f) => f.top >= 0 && f.bottom <= f.vh && f.panelScroll <= 1), fit);
  // keyboard: Tab to Back, Enter returns to the menu
  let onBack = false;
  for (let i = 0; i < 12 && !onBack; i++) { await page.keyboard.press('Tab'); onBack = await G(() => document.activeElement?.dataset?.testid === 'btn-back' && document.activeElement.offsetParent !== null); }
  if (onBack) await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const backToMenu = await G(() => window.__GAME__.game.ui.current === 'menu');
  check('R3', 'Keyboard Tab + Enter on Back returns to the main menu', onBack && backToMenu, { onBack, backToMenu });

  // ---------- R4 (CR-005): persisted settings take effect at boot ----------
  await G(() => localStorage.setItem('coral-row-settings', JSON.stringify({ sensitivity: 2.1, invertY: true })));
  await page.reload();
  await page.waitForFunction(() => window.__READY__ === true && window.__GAME__, null, { timeout: 90000 });
  const boot = await G(() => ({ sens: window.__GAME__.game.camCtl.sensitivity, inv: window.__GAME__.game.camCtl.invertY }));
  await G(() => localStorage.removeItem('coral-row-settings'));
  check('R4', 'Saved sensitivity / invert-Y are applied to the camera at boot', boot.sens === 2.1 && boot.inv === true, boot);

  // ---------- start a run (manual stepping) ----------
  await page.click('[data-testid=btn-play]'); await page.click('[data-act=start]');
  await page.waitForTimeout(300);
  await G(() => { const g = window.__GAME__; g.setManual(true); g.clearNpcs(); g.teleport(0, 7, Math.PI); g.advance(0.3); });

  // ---------- R5 (AC-02 cond. 1): camera never ends up inside a building when the player hugs it ----------
  const cam = await G(() => {
    const g = window.__GAME__, game = g.game, C = game.world.colliders;
    const P = C.constructor.penetration;
    const blockers = C.list.filter((c) => c.camera && c.yMax - Math.max(c.yMin, 0) > 2.5);
    const inside = (p) => blockers.find((c) => p.y >= c.yMin && p.y <= c.yMax && P(c, p.x, p.z, 0.02));
    let samples = 0; const fails = [];
    for (const c of blockers) {
      const spots = [];
      if (c.type === 'circle') for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; spots.push([c.x + Math.sin(a) * (c.r + 0.75), c.z + Math.cos(a) * (c.r + 0.75)]); }
      else for (const [lx, lz] of [[c.hw + 0.75, 0], [-c.hw - 0.75, 0], [0, c.hd + 0.75], [0, -c.hd - 0.75]]) spots.push([c.x + lx * c.cos + lz * c.sin, c.z - lx * c.sin + lz * c.cos]);
      for (const [x, z] of spots) {
        if (Math.hypot(x, z) > 70 || C.blocked(x, z, 0.5)) continue;
        g.teleport(x, z, 0);
        const p = game.player.pos;
        const yaw = Math.atan2(c.x - p.x, c.z - p.z); // camera offset points into the building
        for (const pitch of [0.15, 0.6]) {
          g.setCamera(yaw, pitch, 6.8); g.advance(0.5);
          samples++;
          const hit = inside(game.camera.position);
          if (hit) fails.push({ tag: c.tag, at: [+x.toFixed(1), +z.toFixed(1)], pitch, cam: game.camera.position.toArray().map((v) => +v.toFixed(2)), inside: hit.tag });
        }
      }
    }
    return { samples, failures: fails.length, firstFails: fails.slice(0, 6) };
  });
  check('R5', 'Camera is never inside a camera-blocking collider while the player hugs buildings (all sides, 2 pitches)', cam.samples >= 40 && cam.failures === 0, cam);
  // screenshot of the hardest case: back against the lighthouse/buoy house
  await G(() => { const g = window.__GAME__; const h = g.houses.buoy; g.teleport(h.x, h.z + 4.1, 0); g.setCamera(Math.PI, 0.3, 6.8); g.advance(0.6); });
  await page.screenshot({ path: `${outDir}/${tag}_camera_against_buoy.png` });
  const px = await G(() => { const gl = window.__GAME__.game.renderer.getContext(); const c = gl.canvas; const buf = new Uint8Array(4 * 9); const pts = [[.25, .25], [.5, .25], [.75, .25], [.25, .5], [.5, .5], [.75, .5], [.25, .75], [.5, .75], [.75, .75]]; window.__GAME__.game.render(); let i = 0; for (const [u, v] of pts) { gl.readPixels(Math.floor(c.width * u), Math.floor(c.height * v), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buf.subarray(i, i + 4)); i += 4; } const ch = (k) => { let lo = 255, hi = 0; for (let j = 0; j < 9; j++) { lo = Math.min(lo, buf[j * 4 + k]); hi = Math.max(hi, buf[j * 4 + k]); } return hi - lo; }; return { spread: Math.max(ch(0), ch(1), ch(2)), first: [buf[0], buf[1], buf[2]] }; });
  // A blackout is a uniform fill (pre-fix: every sample was (42,24,48), spread 0). v1 of this check used a
  // near-black threshold that the dark-purple fill slipped past; replaced after the pre-fix run.
  check('R6', 'View against the buoy-house wall is not a uniform blackout (9-sample colour spread > 30)', px.spread > 30, px);

  // ---------- R7 (CR-006): devil fire emission is frame-rate independent ----------
  const fire = await G(() => {
    const g = window.__GAME__, game = g.game;
    g.clearNpcs(); g.teleport(0, 7, Math.PI);
    const run = (step) => { game.rules.devilMeter = 100; g.setInput({ devil: true }); g.advance(0.05, step); const s0 = game.fx.stats.fireGlows; game.rules.devilTimer = 99; g.advance(1, step); return game.fx.stats.fireGlows - s0; };
    const a = run(1 / 30); const b = run(1 / 144);
    return { at30: a, at144: b, ratio: +(Math.max(a, b) / Math.max(1, Math.min(a, b))).toFixed(2) };
  });
  check('R7', 'Devil fire glows per second agree within 15% at 30 vs 144 steps/s', fire.at30 > 10 && fire.ratio <= 1.15, fire);

  // ---------- R8 (CR-002): returning to the menu clears the run ----------
  await G(() => {
    const g = window.__GAME__, game = g.game;
    g.clearNpcs(); g.teleport(0, 7, Math.PI);
    const id = g.spawn('citizen', 0, 5.6);
    for (let i = 0; i < 14; i++) { const t = game.npcs.list.find((n) => n.id === id); if (!t || !t.alive) break; g.teleport(t.pos.x, t.pos.z + 1.3, Math.PI); g.setInput({ attack: true }); g.advance(0.3); }
    game.rules.heat = 2.5; game.rules.sinceViolence = 0; g.advance(5.5);
    game.rules.devilMeter = 100; g.setInput({ devil: true }); g.advance(0.2);
  });
  const beforeMenu = await G(() => { const g = window.__GAME__, game = g.game; return { dead: game.npcs.list.filter((n) => !n.alive).length, police: game.npcs.list.filter((n) => n.type === 'police').length, heat: game.rules.heatLevel, devilTint: game.ui.refs.devilTint.classList.contains('on'), runs: game.runs }; });
  await G(() => { window.__GAME__.menu(); window.__GAME__.advance(2); });
  const afterMenu = await G(() => { const game = window.__GAME__.game; return { state: game.state, dead: game.npcs.list.filter((n) => !n.alive).length, police: game.npcs.list.filter((n) => n.type === 'police').length, heat: game.rules.heatLevel, score: game.rules.score, devilTint: game.ui.refs.devilTint.classList.contains('on'), decals: game.fx.dmesh.count, runs: game.runs }; });
  await page.screenshot({ path: `${outDir}/${tag}_menu_after_run.png` });
  check('R8', 'Main menu after a violent run shows no corpses, police, heat, decals or devil tint', beforeMenu.dead + beforeMenu.police >= 1 && beforeMenu.devilTint && afterMenu.state === 'menu' && afterMenu.dead === 0 && afterMenu.police === 0 && afterMenu.heat === 0 && afterMenu.score === 0 && !afterMenu.devilTint && afterMenu.decals === 0 && afterMenu.runs === beforeMenu.runs, { beforeMenu, afterMenu });

  // ---------- R9 (AC-02 cond. 3): signs read correctly from both sides and their text fits ----------
  const signs = await G(() => {
    const game = window.__GAME__.game; const panels = [];
    game.scene.traverse((o) => { if (o.userData.signPanel) panels.push(o); });
    const THREE_FRONT = 0;
    const res = panels.map((p) => {
      const [a, b] = p.children; const tex = a.material.map; const fitInfo = tex?.userData?.textFit;
      return { frontSide: a.material.side === THREE_FRONT && b.material.side === THREE_FRONT, opposed: Math.abs(Math.abs(b.rotation.y - a.rotation.y) - Math.PI) < 1e-6, hasFit: !!fitInfo, fits: !!fitInfo && fitInfo.widest <= fitInfo.maxW + 0.5, widest: fitInfo?.widest, maxW: fitInfo?.maxW, lines: fitInfo?.lines };
    });
    let doubleSidedText = 0;
    game.scene.traverse((o) => { if (o.isMesh && o.material?.map?.userData?.textFit && o.material.side !== THREE_FRONT) doubleSidedText++; });
    return { panels: res.length, all: res, doubleSidedText };
  });
  check('R9', 'All text signs are back-to-back single-sided panels, each carries text-fit metadata, and the text fits the board', signs.panels >= 3 && signs.doubleSidedText === 0 && signs.all.every((s) => s.frontSide && s.opposed && s.hasFit && s.fits), signs);

  // ---------- R10 (AC-02 R-N06 partial): a citizen notices the player by proximity alone (no violence) ----------
  const notice = await G(() => {
    const g = window.__GAME__, game = g.game;
    g.start(); g.setManual(true); g.clearNpcs(); game.rules.heat = 0;
    g.teleport(0, 7, Math.PI);
    let events = 0;
    game.events.on('npc:notice', () => { events++; });
    const id = g.spawn('citizen', 0, 3.2); const n = game.npcs.list.find((m) => m.id === id);
    n.setState('idle', 5); const states = new Set();
    for (let i = 0; i < 30; i++) { g.advance(1 / 30); states.add(n.state); }
    return { states: [...states], noticeEvents: events, heat: game.rules.heatLevel, fled: states.has('flee') };
  });
  check('R10', 'A citizen within 5.5 m notices the player (state notice + npc:notice event) without fleeing when heat is 0', notice.states.includes('notice') && notice.noticeEvents >= 1 && !notice.fled && notice.heat === 0, notice);

  // ---------- R11 (AC-02 R-C06 partial): hitting a corpse does not score or KO it again ----------
  const rehit = await G(() => {
    const g = window.__GAME__, game = g.game;
    g.clearNpcs(); g.teleport(0, 7, Math.PI);
    const id = g.spawn('citizen', 0, 5.6); const n = game.npcs.list.find((m) => m.id === id);
    for (let i = 0; i < 14 && n.alive; i++) { g.teleport(n.pos.x, n.pos.z + 1.3, Math.PI); g.setInput({ attack: true }); g.advance(0.3); }
    g.advance(2.5);
    const before = { score: game.rules.score, defeats: game.rules.defeats.total ?? Object.values(game.rules.defeats).reduce((a, b) => a + b, 0), hp: n.hp, state: n.state, ko: game.fx.stats.comics };
    for (let i = 0; i < 6; i++) { g.teleport(n.pos.x, n.pos.z + 1.2, Math.PI); g.setInput({ attack: true }); g.advance(0.35); }
    const after = { score: game.rules.score, defeats: game.rules.defeats.total ?? Object.values(game.rules.defeats).reduce((a, b) => a + b, 0), hp: n.hp, state: n.state, ko: game.fx.stats.comics };
    return { alive: n.alive, before, after };
  });
  check('R11', 'Six further attacks on a corpse change neither score, defeat count, HP nor state', !rehit.alive && rehit.before.defeats >= 1 && rehit.after.score === rehit.before.score && rehit.after.defeats === rehit.before.defeats && rehit.after.hp === rehit.before.hp && rehit.after.state === rehit.before.state, rehit);

  // ---------- R12 (AC-02 R-C06 partial): corpse cap - at most 24 bodies stay; older ones sink and are removed ----------
  const cap = await G(() => {
    const g = window.__GAME__, game = g.game;
    g.clearNpcs(); g.teleport(0, 30, 0); game.rules.heat = 0;
    for (let i = 0; i < 32; i++) g.spawn('citizen', -14 + (i % 8) * 4, 6 + Math.floor(i / 8) * 4);
    const all = { name: 'test-cap', damage: 999, range: 60, arc: Math.PI * 2, knock: 1, up: 0.5 };
    game.npcs.resolveAttack(all, { x: 0, y: 0, z: 12 }, 0, {});
    const killed = game.npcs.list.filter((n) => !n.alive).length;
    g.advance(4); const mid = game.npcs.counts();
    g.advance(6); const end = game.npcs.counts();
    const down = game.npcs.list.filter((n) => !n.alive && n.state === 'down').length;
    return { killed, mid, end, downAtEnd: down };
  });
  check('R12', 'After 32 simultaneous defeats, corpses are capped at 24 (extra bodies sink and are removed)', cap.killed === 32 && cap.downAtEnd <= 24 && cap.end.corpses <= 24, cap);

  // ---------- R13 (AC-FINAL condition 1): exact wall contact, abrupt and stepwise orbits, checked EVERY frame ----------
  // The player walks into each hero house until stopped. The camera is then flicked 180 degrees into the wall
  // in one frame, and also orbited a full turn in 0.05 rad steps, at default and minimum zoom and two pitches.
  // Every frame: camera outside all camera-blocking prisms, player model shown, player's chest on screen.
  const r13 = await G(() => {
    const g = window.__GAME__, game = g.game, C = game.world.colliders, P = C.constructor.penetration;
    const blockers = C.list.filter((c) => c.camera && c.yMax - Math.max(c.yMin, 0) > 2.5);
    const inside = (p) => blockers.find((c) => p.y >= c.yMin && p.y <= c.yMax && P(c, p.x, p.z, 0.02));
    const V = game.camera.position.constructor, chest = new V();
    g.start(); g.setManual(true); g.clearNpcs(); game.rules.heat = 0;
    let frames = 0; const fails = []; const contacts = [];
    const frameCheck = (label) => {
      game.update(1 / 60); frames++; // inspect every camera pose without submitting thousands of redundant GPU frames
      const cam = game.camera.position, hit = inside(cam);
      game.camera.updateMatrixWorld(); // manual stepping renders nothing, so refresh the view matrix
      const p = game.player.pos; chest.set(p.x, p.y + 1.0, p.z).project(game.camera);
      const onScreen = chest.z < 1 && Math.abs(chest.x) <= 1 && Math.abs(chest.y) <= 1;
      const shown = game.player.model.root.visible;
      if (hit || !onScreen || !shown) fails.push({ label, cam: cam.toArray().map((v) => +v.toFixed(2)), inside: hit?.tag, onScreen, shown });
    };
    for (const [name, h] of Object.entries(g.houses)) {
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.3;
        const sx = h.x + Math.sin(a) * 11, sz = h.z + Math.cos(a) * 11;
        if (C.blocked(sx, sz, 0.6)) continue;
        // walk straight at the house centre until the player stops (exact contact)
        const yawIn = Math.atan2(sx - h.x, sz - h.z); // camera behind the player, looking at the house
        g.teleport(sx, sz, 0); g.setCamera(yawIn, 0.3, 6.8);
        g.setInput({ forward: 1, right: 0 });
        let last = 1e9;
        for (let i = 0; i < 400; i++) { game.update(1 / 30); const d = Math.hypot(game.player.pos.x - h.x, game.player.pos.z - h.z); if (Math.abs(last - d) < 1e-3) break; last = d; }
        g.setInput({ forward: 0 }); g.advance(0.3);
        contacts.push({ house: name, side: k, dist: +Math.hypot(game.player.pos.x - h.x, game.player.pos.z - h.z).toFixed(2) });
        for (const dist of [6.8, 3.2]) for (const pitch of [0.3, 0.9]) {
          // abrupt: camera swung straight into the wall in one frame
          g.setCamera(yawIn + Math.PI, pitch, dist); g.setCamera(yawIn, pitch, dist); g.advance(0.6);
          g.setCamera(yawIn + Math.PI, pitch);
          for (let f = 0; f < 30; f++) frameCheck(`${name}/${k} abrupt d${dist} p${pitch}`);
          // stepwise: a full turn in 0.05 rad per frame
          for (let s = 0; s < 126; s++) { g.setCamera(yawIn + Math.PI + s * 0.05, pitch); frameCheck(`${name}/${k} step d${dist} p${pitch}`); }
        }
      }
    }
    // leave the camera pressed into the buoy-house wall for the screenshot
    const b = g.houses.buoy; const yb = 0;
    g.teleport(b.x, b.z + 9, 0); g.setCamera(yb, 0.3, 6.8); g.setInput({ forward: 1 });
    for (let i = 0; i < 300; i++) game.update(1 / 30);
    g.setInput({ forward: 0 }); g.setCamera(yb + Math.PI, 0.3); g.advance(0.8);
    return { frames, failures: fails.length, firstFails: fails.slice(0, 8), contacts };
  });
  await page.screenshot({ path: `${outDir}/${tag}_camera_wall_contact.png` });
  check('R13', 'At exact wall contact, every frame of abrupt and stepwise orbits keeps the camera out of walls and the player shown on screen', r13.frames >= 1000 && r13.failures === 0 && r13.contacts.length >= 6, r13);

  // ---------- R14 (AC-FINAL condition 3): comic words never cover the player, their target or the notices ----------
  // Measured independently of the game's own guard: player and target boxes come from the real mesh bounds,
  // notices from the DOM, the word from its sprite. Every frame of a fight to a KO, at default and minimum zoom.
  const r14 = await G(() => {
    const g = window.__GAME__, game = g.game, cam = game.camera;
    const V = cam.position.constructor, v = new V(), w = new V(), fwd = new V();
    const boxOf = (root) => { // NDC rect of all visible meshes' world-space bounding boxes
      const r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh || !o.visible || o.userData.isOutline) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox;
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).project(cam);
          r.x0 = Math.min(r.x0, v.x); r.x1 = Math.max(r.x1, v.x); r.y0 = Math.min(r.y0, v.y); r.y1 = Math.max(r.y1, v.y);
        }
      });
      return r;
    };
    const cr = game.renderer.domElement.getBoundingClientRect();
    const dom = (b) => ({ x0: (b.left - cr.left) / cr.width * 2 - 1, x1: (b.right - cr.left) / cr.width * 2 - 1, y0: 1 - (b.bottom - cr.top) / cr.height * 2, y1: 1 - (b.top - cr.top) / cr.height * 2 });
    const tanH = Math.tan(cam.fov * Math.PI / 360);
    const words = () => game.fx.comics.filter((c) => c.sprite.visible && c.sprite.material.opacity > 0.2).map((c) => {
      const s = c.sprite; cam.getWorldDirection(fwd); const depth = w.copy(s.position).sub(cam.position).dot(fwd);
      v.copy(s.position).project(cam);
      const hh = s.scale.y / (2 * depth * tanH), hw = s.scale.x / (2 * depth * tanH * cam.aspect);
      return { c, r: { x0: v.x - hw, x1: v.x + hw, y0: v.y - hh, y1: v.y + hh }, hh };
    });
    const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const out = {};
    for (const dist of [6.8, 3.2]) {
      g.clearNpcs(); game.rules.heat = 0; g.teleport(0, 7, Math.PI);
      const id = g.spawn('citizen', 0, 5.6); const n = game.npcs.list.find((m) => m.id === id);
      n.setState('idle', 5);
      const stats = { frames: 0, wordFrames: 0, maxHalfH: 0, playerHits: 0, targetHits: 0, noticeHits: 0, examples: [] };
      for (let a = 0; a < 16 && (n.alive || a < 99); a++) {
        if (!n.alive && stats.afterKill >= 50) break;
        g.teleport(n.pos.x, n.pos.z + 1.3, Math.PI); g.setCamera(0, 0.3, dist);
        if (a === 1) { game.ui.toast('HEAT LEVEL 1', '', '#ff7a3d'); game.ui.toast('CHALLENGE COMPLETE: Defeat 5 fish', '+500'); game.ui.toast('POLICE FISH INBOUND!', '', '#7ec8ff'); }
        if (n.alive) g.setInput({ attack: true });
        for (let f = 0; f < 18; f++) {
          g.advance(1 / 60, 1 / 60); stats.frames++; cam.updateMatrixWorld();
          if (!n.alive) stats.afterKill = (stats.afterKill || 0) + 1;
          const ws = words(); if (!ws.length) continue;
          stats.wordFrames++;
          const pr = boxOf(game.player.model.root), tr = boxOf(n.root);
          const notices = [...game.ui.refs.toasts.children].filter((e) => !e.classList.contains('out')).map((e) => dom(e.getBoundingClientRect()));
          for (const { r, hh } of ws) {
            stats.maxHalfH = Math.max(stats.maxHalfH, +hh.toFixed(3));
            const a1 = ov(r, pr), a2 = ov(r, tr), a3 = notices.reduce((s, b) => s + ov(r, b), 0);
            if (a1 > 0) stats.playerHits++; if (a2 > 0) stats.targetHits++; if (a3 > 0) stats.noticeHits++;
            if ((a1 || a2 || a3) && stats.examples.length < 3) stats.examples.push({ word: r, player: pr, target: tr, alive: n.alive });
          }
        }
      }
      stats.killed = !n.alive;
      out['d' + dist] = stats;
    }
    return out;
  });
  check('R14', 'Comic words never overlap the player, their target or the notices (every frame of a fight to KO, default and minimum zoom)',
    Object.values(r14).every((s) => s.killed && s.wordFrames >= 20 && s.playerHits === 0 && s.targetHits === 0 && s.noticeHits === 0 && s.maxHalfH <= 0.15), r14);
  await G(() => { const g = window.__GAME__; g.setCamera(0, 0.3, 3.2); });
} catch (e) {
  errors.push('test exception: ' + (e.stack || e.message));
} finally {
  const passed = checks.filter((c) => c.pass).length;
  console.log(JSON.stringify({ tag, passed, total: checks.length, checks, errors, warnings }, null, 2));
  await browser.close(); await srv.close();
  process.exitCode = passed === checks.length && checks.length > 0 && errors.length === 0 ? 0 : 1;
}
