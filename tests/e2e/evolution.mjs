// Evolution update: mutations, fusions, perfect dodge, domino KOs, raider traits, champion waves, PostFX.
// Usage: node tests/e2e/evolution.mjs [outDir] [--dist]
import { startServer, launch, openGame } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--')) || 'research/evidence/screenshots/evolution';
mkdirSync(dir, { recursive: true });
const srv = await startServer({ dist: args.includes('--dist') });
const { browser, page, errors } = await launch();
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(detail)}`); };
const run = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `${dir}/${n}.png` });
try {
  await openGame(page, srv.url);
  await run(() => {
    const G = __GAME__, g = G.game;
    window.fresh = (map = 'coral') => { g.settings.mode = 'infinite'; g.settings.map = map; g.settings.difficulty = 'normal'; G.start(); G.setManual(true); G.advance(0.1); };
    // own exactly these mutations, with no offer or slow motion pending
    window.build = (ids) => { g.evo.choices = []; g.evo.shells.forEach((s) => { s.root.visible = false; }); g.evo.levels.clear(); g.evo.fusions = []; for (const [id, lv] of Object.entries(ids)) g.evo.levels.set(id, lv); g.evo.fusions = fusionsOf(ids); g.evo.apex = false; g.slowT = 0; g.evo.queue = []; g.ui.renderEvolution(); };
    const pairs = { maelstrom: ['storm', 'vortex'], thermal: ['vent', 'frost'], bloodmoon: ['leech', 'pop'], kraken: ['ink', 'urchin'], thunderfist: ['titan', 'storm'] };
    window.fusionsOf = (ids) => Object.entries(pairs).filter(([, n]) => n.every((i) => ids[i])).map(([id, needs]) => ({ id, needs, icon: '', name: id }));
    // an arena of inert fish at offsets from the player, in a running raid
    window.arena = (list) => {
      const d = g.director; g.npcs.clear(); d.phase = 'raid'; d.wave = Math.max(1, d.wave); d.enemies = []; g.slowT = g.hitStopT = 0; g.rules.devilActive = false;
      G.teleport(0, 7, 0); G.setInput({ forward: 0, right: 0 }); g.player.action = null; g.player.hp = g.player.maxHp; g.player.spinCD = g.player.dodgeCD = 0; g.player.vel.set(0, 0, 0);
      return list.map(([dx, dz, hp = 500, type = 'police']) => { const n = g.npcs.spawn(type, g.player.pos.x + dx, g.player.pos.z + dz); n.hp = n.maxHp = hp; n.attackCD = 99; n.specialCD = 99; n.runSpeed = n.walkSpeed = 0; d.enemies.push(n); return n; });
    };
    window.act = (input, sec) => { G.setInput(input); G.advance(sec); };
  });

  // --- choosing
  await run(() => fresh());
  const offer = await run(() => ({ ...__GAME__.evolution(), cards: document.querySelectorAll('.evo-card').length, shown: !document.querySelector('.evo-offer').hidden }));
  check('a run opens with three distinct choices', offer.offer.length === 3 && new Set(offer.offer).size === 3 && offer.cards === 3 && offer.shown, offer);
  await shot('offer');
  await page.keyboard.press('2');
  const keyed = await run(() => { __GAME__.advance(0.05); return { ...__GAME__.evolution(), timer: __GAME__.game.director.timer }; });
  check('key 2 takes the second mutation and hurries the wave', keyed.levels[offer.offer[1]] === 1 && !keyed.offer.length && keyed.timer <= 3, keyed);
  const walked = await run(() => { fresh(); const c = __GAME__.game.evo.choices[2], id = c.m.id; __GAME__.teleport(c.x, c.z); __GAME__.advance(0.05); return { id, ...__GAME__.evolution() }; });
  check('walking into a shell takes it', walked.levels[walked.id] === 1, walked);
  const clicked = await run(() => { fresh(); const id = __GAME__.evolution().offer[0]; document.querySelector('.evo-card').click(); return { id, ...__GAME__.evolution() }; });
  check('clicking a card takes it', clicked.levels[clicked.id] === 1, clicked);
  const auto = await run(() => { fresh(); __GAME__.advance(12.5); return { ...__GAME__.evolution(), phase: __GAME__.game.director.phase }; });
  check('an ignored offer settles itself when the raid starts', Object.keys(auto.levels).length === 1 && !auto.offer.length && auto.phase === 'raid', auto);

  // --- mutations, each measured against the same attack without it
  const m = await run(() => {
    const G = __GAME__, g = G.game, out = {}; fresh();
    const lost = (n) => n.maxHp - n.hp;
    const measure = (ids, list, input, sec) => { build(ids); const ns = arena(list); act(input, sec); return ns; };
    const front = g.camCtl.forward, F = (d, side = 0) => [front.x * d + front.z * side, front.z * d - front.x * side];
    const pair = [[...F(1.5)], [...F(5.5)]];
    out.storm = [measure({}, pair, { attack: true }, 0.4).map(lost), measure({ storm: 1 }, pair, { attack: true }, 0.4).map(lost)];
    out.vortex = [0, 1].map((k) => { const [n] = measure(k ? { vortex: 1 } : {}, [[...F(5)]], { spin: true }, 0.5); return Math.hypot(n.pos.x - g.player.pos.x, n.pos.z - g.player.pos.z); });
    out.frost = [0, 1].map((k) => measure(k ? { frost: 1 } : {}, [[...F(1.8)]], { spin: true }, 0.5)[0].chillT || 0);
    out.vent = [0, 1].map((k) => measure(k ? { vent: 3 } : {}, [[...F(7)]], { slam: true }, 1.9).map(lost)[0]);
    out.urchin = [0, 1].map((k) => measure(k ? { urchin: 3 } : {}, [[...F(2.4)]], {}, 1).map(lost)[0]);
    out.titan = [0, 1].map((k) => { build(k ? { titan: 3 } : {}); const [n] = arena([[...F(1.4)]]); for (let i = 0; i < 3; i++) act({ attack: true }, 0.33); return lost(n); });
    out.leech = [0, 1].map((k) => { build(k ? { leech: 2 } : {}); arena([[...F(1.5), 5], [...F(-12), 500]]); g.player.hp = 40; act({ attack: true }, 0.3); return g.player.hp; });
    out.pop = [0, 1].map((k) => { build(k ? { pop: 2 } : {}); const ns = arena([[...F(1.5), 5], [...F(3.4, 2.6), 500]]); act({ attack: true }, 0.9); return lost(ns[1]); });
    out.ink = [0, 1].map((k) => { build(k ? { ink: 1 } : {}); const [n] = arena([[...F(2)]]); g.input.touch.pressed.add('dodge'); act({}, 1.2); return lost(n); });
    out.thermal = [{ vent: 1 }, { vent: 1, frost: 1 }].map((ids) => { build(ids); const [n] = arena([[...F(1.6), 2000]]); n.chillT = 5; act({ slam: true }, 0.75); return lost(n); });
    out.thunder = [{ titan: 1 }, { titan: 1, storm: 1 }].map((ids) => { build(ids); const ns = arena([[...F(1.4), 900], [...F(11), 900]]); g.evo.levels.get('storm') && 0; for (let i = 0; i < 3; i++) act({ attack: true }, 0.33); G.advance(0.7); return lost(ns[1]); });
    out.maelstrom = [{ vortex: 1 }, { vortex: 1, storm: 1 }].map((ids) => { build(ids); const [n] = arena([[...F(5), 900]]); act({ spin: true }, 0.8); return lost(n); });
    return out;
  });
  check('Storm Knuckles arcs to a fish out of reach', m.storm[0][1] === 0 && m.storm[1][1] > 0, m.storm);
  check('Whirlpool drags fish in', m.vortex[0] > 4 && m.vortex[1] < 3, m.vortex);
  check('Cold Current freezes', m.frost[0] === 0 && m.frost[1] > 1, m.frost);
  check('Vent Slam reaches past the slam', m.vent[0] === 0 && m.vent[1] > 0, m.vent);
  check('Urchin Guard shreds on contact', m.urchin[0] === 0 && m.urchin[1] > 0, m.urchin);
  check('Titan Mitt raises combo damage', m.titan[1] > m.titan[0] * 1.3, m.titan);
  check('Leech Kiss heals on KO', Math.abs(m.leech[1] - m.leech[0] - 10) < 0.01, m.leech);
  check('Popped fish hurt their neighbours', m.pop[0] === 0 && m.pop[1] > 0, m.pop);
  check('Ink Decoy bursts after a dodge', m.ink[0] === 0 && m.ink[1] > 0, m.ink);
  check('Thermal Shock triples slams on frozen fish', m.thermal[1] > m.thermal[0] * 2.2, m.thermal);
  check('Thunderfist crosses the street', m.thunder[0] === 0 && m.thunder[1] > 0, m.thunder);
  check('Maelstrom adds lightning to the whirlpool', m.maelstrom[1] > m.maelstrom[0], m.maelstrom);

  // --- perfect dodge and counter, with the real key
  await run(() => { build({}); const [n] = arena([[0, -1.5]]); n.attackCD = 0; n.aggro = true; n.setState('chase'); let i = 0; while (!__GAME__.game.evo.threatened() && i++ < 600) __GAME__.advance(1 / 60); window.waited = i; });
  await page.keyboard.press('r');
  const dodge = await run(() => {
    const g = __GAME__.game; __GAME__.advance(2 / 60);
    const o = { waited, slow: g.slowT, scale: g.timeScale, counter: g.evo.counterT, perfects: g.evo.perfects, hp: g.player.hp, max: g.player.maxHp };
    const ready = !document.querySelector('.counter-ready').hidden;
    const f = g.camCtl.forward, hit = (counter) => { const [n] = arena([[f.x * 1.5, f.z * 1.5]]); g.evo.counterT = counter; act({ attack: true }, 0.25); return n.maxHp - n.hp; };
    const plain = hit(0), countered = hit(2); return { ...o, ready, plain, countered, spent: g.evo.counterT };
  });
  check('dodging a telegraphed attack slows time unharmed', dodge.waited < 600 && dodge.perfects === 1 && dodge.slow > 0 && dodge.scale < 0.5 && dodge.hp === dodge.max && dodge.ready, dodge);
  const late = await run(() => { build({}); const [n] = arena([[0, -1.5]]); n.attackCD = 0; n.aggro = true; n.setState('chase'); let early = null, i = 0; while (n.state !== 'strike' && i++ < 600) { __GAME__.advance(1 / 60); if (n.state === 'windup' && early === null) early = __GAME__.game.evo.threatened(); } return { early, afterHit: __GAME__.game.evo.threatened(), hurt: __GAME__.game.player.hp < __GAME__.game.player.maxHp }; });
  check('dodging too early or after the hit is not perfect', late.early === false && !late.afterHit && late.hurt, late);
  check('the counter hits for 2.5x once', dodge.countered === dodge.plain * 2.5 && dodge.spent === 0, dodge);

  // --- domino, traits, final blow, champion
  const world = await run(() => {
    const G = __GAME__, g = G.game, out = {}; build({});
    const f = g.camCtl.forward;
    let ns = arena([[f.x * 1.4, f.z * 1.4, 3], [f.x * 3.6, f.z * 3.6, 500]]); g.evo.dominoes = 0;
    g.player.comboStep = 2; g.player.comboT = 0.5; act({ attack: true }, 0.8); out.domino = [g.evo.dominoes, ns[1].maxHp - ns[1].hp];
    ns = arena([[f.x * 1.4, f.z * 1.4, 3]]); act({ attack: true }, 0.12); out.finalBlow = [g.slowT, g.camCtl.punchV];
    ns = arena([[f.x * 1.6, f.z * 1.6, 100], [30, 0]]); g.evo.adapt(ns[0], 'giant'); out.giant = [ns[0].maxHp, ns[0].root.scale.x];
    g.evo.adapt(ns[0], 'volatile'); g.evo.strike(ns[0], 9999, g.player.pos, { knock: 0.1 }); act({}, 1.4); out.volatile = g.player.maxHp - g.player.hp;
    g.director.wave = 4; g.director.phase = 'rest'; g.director.timer = 0.01; g.npcs.clear(); G.advance(0.1);
    const c = g.director.champion; out.champion = { name: c.name, hp: c.npc?.maxHp, bar: !g.ui.refs.regent.hidden, wave: g.director.wave, traits: g.director.enemies.filter((n) => n.trait).length };
    return out;
  });
  check('a flying body bowls over the next fish', world.domino[0] >= 1 && world.domino[1] > 0, world.domino);
  check('the last KO lands in slow motion', world.finalBlow[0] > 0 && world.finalBlow[1] > 0, world.finalBlow);
  check('giants grow and toughen', world.giant[0] === 170 && world.giant[1] > 1.2, world.giant);
  check('volatile fish punish standing still', world.volatile > 0, world.volatile);
  check('wave 5 brings a champion with a health bar', world.champion.wave === 5 && world.champion.hp > 400 && world.champion.bar, world.champion);
  const anchors = await run(() => {
    const G = __GAME__, g = G.game, c = g.director.champion; const keep = c.npc;
    for (const n of g.director.enemies) { n.runSpeed = n.walkSpeed = 0; n.attackCD = n.specialCD = 99; n.pos.x += 14; }
    G.teleport(0, 7, 0); g.player.hp = g.player.maxHp; g.player.invulnT = 0; c.timer = 0.01; G.advance(0.9);
    return { live: c.anchors.filter((a) => a.t >= 0).length, warned: c.anchors.filter((a) => a.edge.visible).length, npc: !!keep };
  });
  await shot('champion');
  const landed = await run(() => { const g = __GAME__.game; __GAME__.advance(0.9); return { hurt: g.player.maxHp - g.player.hp }; });
  check('anchors are telegraphed, then hurt whoever stays', anchors.live >= 4 && anchors.warned >= 4 && landed.hurt > 0, { ...anchors, ...landed });
  const paid = await run(() => { const g = __GAME__.game, d = g.director; for (const n of [...d.enemies]) { n.shielded = false; g.evo.strike(n, 99999, g.player.pos); } __GAME__.advance(0.6); const first = g.evo.offering, hp = g.player.hp; g.evo.take(0); const second = g.evo.offering; g.evo.take(0); return { first, second, third: g.evo.offering, hp, max: g.player.maxHp, bar: g.ui.refs.regent.hidden }; });
  check('sinking the captain heals and pays two mutations', paid.first && paid.second && !paid.third && paid.hp === paid.max, paid);

  const second = await run(() => {
    const G = __GAME__, g = G.game, d = g.director; g.evo.choices = []; d.wave = 5; d.phase = 'rest'; d.timer = 0.01; g.player.maxHp = g.player.hp = 1e5; G.advance(0.1);
    const held = d.reserve.length, first = d.enemies.length; g.slowT = 0; for (const n of [...d.enemies]) g.evo.strike(n, 99999, g.player.pos); const slow = g.slowT; G.advance(0.1);
    const o = { held, first, slow, arrived: d.enemies.length, phase: d.phase }; for (const n of [...d.enemies]) g.evo.strike(n, 99999, g.player.pos); G.advance(0.6); return { ...o, after: d.phase, cleared: d.cleared };
  });
  check('wave 6 holds a second squad and clears only after it', second.held === 2 && second.slow === 0 && second.arrived === 2 && second.phase === 'raid' && second.after === 'rest' && second.cleared === 6, second);

  // --- Jib the companion and the wave twists
  const jib = await run(() => {
    const G = __GAME__, g = G.game, j = g.jib, out = {}; fresh(); build({}); out.start = [j.level, j.root.visible];
    j.grow(); let [n] = arena([[4, 0, 500]]); act({}, 3.2); out.zap = [j.zaps, n.maxHp - n.hp, j.root.visible];
    j.grow(); arena([[30, 0, 500]]); g.player.hp = 50; g.player.sinceDamage = 0; j.healT = 0.05; G.advance(0.2); out.heal = g.player.hp;
    j.grow(); out.capped = j.grow(); g.player.invulnT = 0; const hp = g.player.hp; g.player.takeDamage(30, { x: 1, z: 7 }); out.block = [hp - g.player.hp, j.blocks];
    g.player.invulnT = 0; g.player.takeDamage(30, { x: 1, z: 7 }); out.second = hp - g.player.hp;
    fresh(); out.reset = [j.level, j.root.visible, j.bubble.visible]; return out;
  });
  check('Jib hatches, zaps, heals and shields one hit', jib.start[0] === 0 && !jib.start[1] && jib.zap[0] >= 1 && jib.zap[1] > 0 && jib.zap[2] && jib.heal > 53 && jib.capped === false && jib.block[0] === 0 && jib.block[1] === 1 && jib.second > 0, jib);
  check('a new run starts without Jib', jib.reset[0] === 0 && !jib.reset[1] && !jib.reset[2], jib.reset);
  const twists = await run(() => {
    const G = __GAME__, g = G.game, d = g.director, out = {};
    const light = () => [g.world.sun.intensity, g.world.hemi.intensity, g.scene.fog.near, g.scene.fog.far, g.scene.fog.color.getHex(), g.world.sky.material.uniforms.uDim.value].join();
    const wave = (w) => { build({}); d.wave = w - 1; d.phase = 'rest'; d.timer = 0.01; g.player.maxHp = g.player.hp = 1e5; G.advance(0.05); return d.twist.active?.id; };
    const jump = () => { G.setInput({ forward: 0, right: 0 }); g.npcs.clear(); for (let i = 0; i < 90 && !g.player.grounded; i++) G.advance(1 / 60); const y = g.player.pos.y; let top = 0; act({ jump: true }, 1 / 60); for (let i = 0; i < 90; i++) { g.update(1 / 60); top = Math.max(top, g.player.pos.y - y); } return top; };
    fresh(); const base = light(); d.phase = 'idle'; G.teleport(0, 7, 0); const low = jump();
    out.moon = [wave(2)]; d.phase = 'idle'; out.moon.push(low, jump());
    out.gold = [wave(4)]; const c = g.profile.coins; g.evo.strike(d.enemies[0], 1e6, g.player.pos); out.gold.push(g.profile.coins - c);
    out.abyss = [wave(7), light() !== base]; g.enterMenu(); out.abyss.push(light() === base);
    fresh(); wave(7); g.settings.map = 'frozen'; G.restart(); G.advance(0.05); const swapped = light(); g.world.configure('frozen', g.settings.time, 'normal'); out.abyss.push(swapped === light()); g.settings.map = 'coral';
    fresh(); const speed = d.enemies.length; void speed; out.frenzy = [wave(9), g.rules.meterGain]; fresh(); out.frenzy.push(g.rules.meterGain, g.gravity);
    return out;
  });
  check('low gravity more than doubles the jump', twists.moon[0] === 'moon' && twists.moon[2] > twists.moon[1] * 1.9, twists.moon);
  check('gold rush pays on every KO', twists.gold[0] === 'gold' && twists.gold[1] === 4, twists.gold);
  check('blackout restores the light, also across a map change', twists.abyss[0] === 'abyss' && twists.abyss.slice(1).every(Boolean), twists.abyss);
  check('frenzy triples the meter and ends with the run', twists.frenzy.join() === 'frenzy,3,1,1', twists.frenzy);

  // --- growth, reset, quality, leaks
  const apex = await run(() => { fresh(); const g = __GAME__.game; for (let i = 0; i < 6; i++) { if (!g.evo.offering) g.evo.offer(); g.evo.take(0); } __GAME__.advance(3); return { ...__GAME__.evolution(), scale: g.player.root.scale.x, halo: g.evo.halo.count }; });
  check('six levels grow Patrick into Apex Form', apex.apex && apex.scale > 1.1 && apex.halo === 6, apex);
  await shot('apex');
  const reset = await run(() => { __GAME__.restart(); __GAME__.advance(0.05); const g = __GAME__.game; return { ...__GAME__.evolution(), scale: g.player.root.scale.x, strip: document.querySelectorAll('.evo-build > span').length }; });
  check('a restart clears the whole build', !Object.keys(reset.levels).length && !reset.apex && reset.scale === 1 && reset.strip === 0, reset);
  const quality = await run(() => { const g = __GAME__.game, s = []; for (const q of ['low', 'medium', 'high']) { __GAME__.setQuality(q); __GAME__.advance(0.05); s.push(g.post.enabled); } return s; });
  check('the cinematic pass is off on Low only', !quality[0] && quality[1] && quality[2], quality);
  const leak = await run(() => {
    const g = __GAME__.game, seen = [];
    for (let k = 0; k < 5; k++) { fresh(); build({ storm: 3, vortex: 3, vent: 3, frost: 3, urchin: 3, pop: 3, ink: 3, titan: 3, leech: 3 }); arena([[2, 0, 60], [-2, 0, 60], [0, 2, 60], [0, -2, 60], [3, 3, 60]]); act({ spin: true }, 0.8); act({ slam: true }, 1.4); g.input.touch.pressed.add('dodge'); act({ attack: true }, 1.2); g.enterMenu(); __GAME__.advance(0.1); seen.push(g.renderer.info.memory.geometries); }
    return seen;
  });
  check('repeated effect-heavy runs do not leak geometry', leak[4] <= leak[1] + 2, leak);
  const mission = await run(() => { const g = __GAME__.game; g.settings.mode = 'mission'; __GAME__.start(); __GAME__.advance(0.1); const before = g.evo.offering, t = g.director.target; __GAME__.teleport(t.x, t.z); __GAME__.advance(0.1); for (const n of [...g.director.enemies]) g.evo.strike(n, 9999, g.player.pos); __GAME__.advance(1.2); return { before, after: g.evo.offering, index: g.director.index, phase: g.director.phase }; });
  check('mission beacons also evolve you', !mission.before && mission.after && mission.index === 1, mission);
  check('no console errors', errors.length === 0, errors.slice(0, 3));
} catch (e) { check('suite completed', false, e.message.slice(0, 600)); } finally { await browser.close(); await srv.close(); }
const failed = checks.filter((c) => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exitCode = failed.length ? 1 : 0;
