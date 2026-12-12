import { buildMenu } from './Menu.js';
import { BUBBLE_CONFIG } from '../game/Bubbles.js';
import { buildReef } from './Reef.js';
// DOM user interface: menus, HUD, toasts, overlays. Talks to the Game through its public methods.
import './ui.css';
import './release.css';
import { TouchControls } from './TouchControls.js';

const CONTROLS = [
  ['W A S D', 'Move'], ['Shift', 'Run · C dash · R dodge'], ['Space', 'Jump'], ['J / Left click', 'Punch combo (jab, jab, HAYMAKER)'],
  ['Left click in air / F', 'Belly slam'], ['Right click / E', 'Star Spin'], ['Q', 'Devil Mode (when the meter is full)'],
  ['K / L or mouse', 'Look around'], ['Mouse wheel', 'Zoom'], ['Esc / P', 'Pause'], ['M', 'Mute'], ['F3', 'Performance overlay'],
];
const TOUCH_CONTROLS = [
  ['Joystick', 'Move'], ['Drag the scene', 'Look around'], ['Sprint', 'Toggle run · Dash or Dodge to burst'], ['Jump', 'Jump'],
  ['Attack', 'Punch combo or belly slam in the air'], ['Slam', 'Belly slam'], ['Spin', 'Star Spin'],
  ['Devil', 'Activate Devil Mode when the meter is full'], ['Pause', 'Pause and open settings'],
];

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class UI {
  constructor(root, game) {
    this.root = root; this.game = game;
    game.ui = this;
    this.screens = {};
    this.build();
    this.lastHud = {};
  }

  build() {
    const g = this.game;
    const controlsHtml = (kind, controls) => `<div class="controls-grid ${kind}">${controls.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('')}</div>`;

    this.screens.loading = h(`<div class="screen loading"><div class="title-wrap"><h1 class="title">Devil Patrick</h1><p class="sub">Loading Coral Row…</p></div></div>`);

    buildMenu(this, h);
    buildReef(this, h);
    this.screens.controls = h(`<div class="screen panel-screen"><div class="panel"><h2>Controls</h2>
      ${controlsHtml('desktop-guide', CONTROLS)}${controlsHtml('touch-guide', TOUCH_CONTROLS)}
      <p class="hint">Cause chaos to fill the <b>Devil Meter</b>. Violence raises your <b>Heat</b> and the police fish come running. Out-run them or fight back! Gold rings heal 12 HP. On Hard, move off the marked path or jump over police bubbles.</p>
      <button class="btn" data-act="back" data-testid="btn-back">Back</button></div></div>`);

    this.screens.settings = h(`<div class="screen panel-screen"><div class="panel"><h2>Settings</h2>
      <label>Master volume <input type="range" min="0" max="1" step="0.05" data-set="master"></label>
      <label>Music volume <input type="range" min="0" max="1" step="0.05" data-set="music"></label>
      <label>Effects volume <input type="range" min="0" max="1" step="0.05" data-set="sfx"></label>
      <label>Camera sensitivity <input type="range" min="0.3" max="2.5" step="0.1" data-set="sensitivity"></label>
      <label class="row">Invert Y <input type="checkbox" data-set="invertY"></label>
      <label class="row">Mute <input type="checkbox" data-set="muted"></label>
      <label class="row">Graphics quality <select data-set="quality"><option value="auto">Auto</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
      <label class="row">Input mode <select data-set="controls"><option value="auto">Auto</option><option value="touch">Touch</option><option value="desktop">Keyboard &amp; mouse</option></select></label>
      <button class="btn" data-act="fullscreen" data-ref="fullscreen" hidden>Fullscreen</button>
      <p class="hint" data-ref="fullscreenStatus" role="status" hidden></p>
      <button class="btn" data-act="back" data-testid="btn-back">Back</button></div></div>`);

    this.screens.credits = h(`<div class="screen panel-screen"><div class="panel credits"><h2>Credits</h2>
      <p>AI-assisted game design, code, procedural art and testing by Codex, Gemini and the original research team.</p>
      <p><b>Music:</b> "Carefree" and "Daily Beetle" by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0 — creativecommons.org/licenses/by/4.0/ · Re-encoded as Ogg Vorbis, metadata removed.</p>
      <p><b>Sound effects:</b> Kenney (kenney.nl), CC0; remaining sounds procedurally synthesised.</p>
      <p><b>Fonts:</b> Luckiest Guy (Apache 2.0), Fredoka (SIL OFL 1.1).</p>
      <p><b>Engine:</b> three.js (MIT), Vite (MIT).</p>
      <p>All characters, buildings, textures and the town of Coral Row are original procedural designs made for this game.</p>
      <p><a href="${import.meta.env.BASE_URL}licenses/THIRD_PARTY_NOTICES.txt" target="_blank" rel="noopener">Third-party notices and licences</a></p>
      <button class="btn" data-act="back" data-testid="btn-back">Back</button></div></div>`);

    this.screens.hud = h(`
      <div class="screen hud">
        <div class="objective"><span data-ref="objective"></span><progress data-ref="regent" aria-label="Tide Regent health" hidden></progress></div>
        <div class="cooldowns" data-ref="cooldowns"></div>
        <div class="warning" role="status" data-ref="warning"></div>
        <div class="hud-tl">
          <div class="bar hp"><div class="fill" data-ref="hp"></div><span class="label">HP</span></div>
          <div class="bar devil" data-ref="devilBar"><div class="fill" data-ref="devil"></div><span class="label" data-ref="devilLabel">DEVIL</span></div>
          <div class="heat" data-ref="heat"></div>
        </div>
        <div class="hud-tr">
          <div class="score" data-ref="score" data-testid="score">0</div>
          <div class="mult" data-ref="mult"></div>
          <div class="defeats" data-ref="defeats" data-testid="defeats">KO'd: 0</div>
          <div class="earnings" data-ref="xp"></div>
          <div class="timer" data-ref="timer">0:00</div>
        </div>
        <div class="hud-left">
          <button class="challenge-toggle" data-act="challenges" data-ref="challengeToggle" aria-controls="challenge-list" aria-expanded="false">Challenges</button>
          <div class="challenges" id="challenge-list" data-ref="challenges"></div>
        </div>
        <div class="rotate-tip">Rotate to landscape for more room</div>
        <div class="hud-bottom" data-ref="hint">J / click: punch · Right click: spin · Q: Devil Mode · Esc: pause</div>
        <div class="lockhint" data-ref="lockhint">Click for mouse look · K / L to turn</div>
      </div>`);

    this.screens.pause = h(`<div class="screen panel-screen"><div class="panel"><h2>Paused</h2>
      <button class="btn big" data-act="resume" data-testid="btn-resume">Resume</button>
      <button class="btn" data-act="restart" data-testid="btn-restart">Restart</button>
      <button class="btn" data-act="controls">Controls</button>
      <button class="btn" data-act="settings">Settings</button>
      <button class="btn" data-act="menu" data-testid="btn-menu">Main Menu</button></div></div>`);

    this.screens.gameover = h(`<div class="screen panel-screen gameover"><div class="panel">
      <h2 class="go-title" data-ref="endTitle">K.O.!</h2><p class="go-sub" data-ref="endNote">The reef fights back.</p>
      <div class="stats" data-ref="stats"></div>
      <button class="btn big" data-act="restart" data-testid="btn-restart-go">Play again</button>
      <button class="btn" data-act="menu" data-testid="btn-menu-go">Main Menu</button></div></div>`);

    this.overlay = h(`<div class="overlay"><div class="vignette" data-ref="vignette"></div><div class="devil-tint" data-ref="devilTint"></div><div class="toasts" data-ref="toasts"></div><div class="debug" data-ref="debug"></div></div>`);
    this.root.append(this.overlay);
    for (const s of Object.values(this.screens)) { s.style.display = 'none'; this.root.append(s); }
    this.refs = {};
    this.root.querySelectorAll('[data-ref]').forEach((el) => { this.refs[el.dataset.ref] = el; });
    this.touchControls = new TouchControls(this.screens.hud, g);
    this.fullscreenTarget = g.canvas.parentElement;
    this.refs.fullscreen.hidden = !(document.fullscreenEnabled && this.fullscreenTarget.requestFullscreen);
    document.addEventListener('fullscreenchange', () => {
      this.refs.fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
      this.refs.fullscreenStatus.hidden = true;
    });

    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      this.onAction(btn.dataset.act);
    });
    this.root.addEventListener('mouseover', (e) => { if (e.target.matches?.('.btn')) this.game.audio.play('ui_hover', { volume: 0.4 }); });
    this.screens.settings.addEventListener('input', (e) => {
      const k = e.target.dataset.set; if (!k) return;
      g.settings[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : +e.target.value;
      g.applySettings();
    });
    this.refreshSettings();
  }

  onAction(act) {
    const g = this.game;
    g.audio.play(act === 'back' ? 'ui_back' : 'ui_click');
    switch (act) {
      case 'play': this.returnTo = 'menu'; this.openSetup(); this.show('setup'); break;
      case 'start':
        for (const key of ['map','time','hard','mode']) g.settings[key] = this.plan[key];
        g.saveSettings();
        this._startWithAudio(() => g.start());
        break;
      case 'tree': case 'pass': this.show(act === 'tree' ? 'tree' : 'reef'); break;
      case 'resume': g.resume(); break;
      case 'restart': this._startWithAudio(() => g.restart()); break;
      case 'menu': g.enterMenu(); break;
      case 'skins': case 'reef': case 'controls': case 'settings': case 'credits': this.returnTo = this.current; this.show(act); break;
      case 'back':
        if (this.current === 'setup') {
          g.world.configure(g.settings.map, g.settings.time);
        }
        this.show(this.returnTo || 'menu'); break;
      case 'challenges': this.setChallengesOpen(this.refs.challengeToggle.getAttribute('aria-expanded') !== 'true'); break;
      case 'fullscreen': void this.toggleFullscreen(); break;
    }
  }

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await this.fullscreenTarget.requestFullscreen();
    } catch {
      this.refs.fullscreenStatus.textContent = 'Fullscreen is unavailable. You can continue in this window.';
      this.refs.fullscreenStatus.hidden = false;
    }
  }

  setChallengesOpen(open) {
    this.refs.challengeToggle.setAttribute('aria-expanded', String(open));
  }

  updateInputMethod() {
    const touch = this.game.input.usingTouch;
    this.root.toggleAttribute('data-touch', touch);
    const playing = this.current === 'hud';
    this.touchControls.show(touch && playing);
    this.refs.challengeToggle.inert = !playing;
    this.setChallengesOpen(false);
  }

  /** CR-001: start synchronously (keeps the click's user activation for pointer lock) and unlock audio in parallel. */
  _startWithAudio(startFn) {
    const g = this.game;
    const ready = g.ensureAudio().catch(() => {});
    startFn();
    ready.then(() => { if (g.state === 'playing') g.audio.playMusic('game'); });
  }

  show(name, data) {
    for (const [k, s] of Object.entries(this.screens)) s.style.display = k === name ? '' : 'none';
    if (name === 'pause' || name === 'gameover' || name === 'controls' || name === 'settings' || name === 'credits') this.screens.hud.style.display = this.game.state === 'menu' ? 'none' : '';
    if (name === 'pause' || name === 'gameover') this.screens.hud.style.display = '';
    this.current = name;
    this.root.dataset.screen = name;
    if (name !== 'hud') this.refs.toasts.replaceChildren();
    this.refreshReef(name);
    this.updateInputMethod();
    if ((window.top === window || navigator.userActivation?.hasBeenActive) && name !== 'hud' && name !== 'loading') this.screens[name].querySelector('button:enabled')?.focus({preventScroll:true});
    if (name === 'menu') { const b = this.game.bestScore; this.refs.best.textContent = b ? `Best score · ${b.toLocaleString()}` : ''; }
    if (name === 'gameover' && data) this.renderStats(data);
    if (name === 'hud') { this.renderChallenges(); this.refs.toasts.innerHTML = ''; document.activeElement?.blur?.(); }
    this.refreshSettings();
  }

  refreshSettings() {
    const s = this.game.settings;
    this.screens.settings.querySelectorAll('[data-set]').forEach((el) => {
      const v = s[el.dataset.set];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    });
  }

  renderStats(sum) {
    const d = sum.defeats;
    const {director,settings,profile} = this.game;
    this.refs.endTitle.textContent = sum.won ? 'Mission clear!' : 'K.O.!';
    this.refs.endNote.textContent = sum.won ? 'Three beacons shine again. The Tide Regent has fallen.' :
      settings.mode === 'infinite' ? 'Waves cleared · ' + director.cleared + ' / Personal best · ' + profile.best(settings.map,settings.hard) :
      'Beacons restored · ' + director.index + ' / 3';
    this.refs.stats.innerHTML = `
      <div><b>Score</b><span data-testid="final-score">${sum.score.toLocaleString()}</span></div>
      <div><b>Best</b><span>${sum.best.toLocaleString()}${sum.newBest ? ' ★ NEW!' : ''}</span></div>
      <div><b>Fish KO'd</b><span>${d.total} (patrol ${d.police} · raiders ${(d.tank||0)+(d.elite||0)+(d.flanker||0)})</span></div>
      <div><b>Survived</b><span>${fmtTime(sum.time)}</span></div>
      <div><b>Run XP</b><span>+${this.game.runXP}</span></div>
      <div><b>Best combo</b><span>×${sum.bestMultiplier}</span></div>
      <div><b>Challenges</b><span>${sum.challenges}/${sum.challengesTotal}</span></div>`;
  }

  renderChallenges() {
    const cs = this.game.rules.challenges;
    this.refs.challengeToggle.textContent = `Challenges ${cs.filter((c) => c.done).length}/${cs.length}`;
    this.refs.challenges.innerHTML = `<div class="ch-title">Rampage challenges</div>` + cs.map((c) => `<div class="ch ${c.done ? 'done' : ''}">${c.done ? '✔' : '○'} ${c.text}</div>`).join('');
  }

  toast(text, sub = '', color = '#ffe14d') {
    if (text.startsWith('CHALLENGE')) this.renderChallenges();
    const box = this.refs.toasts;
    // the same message already on screen: bump its counter instead of stacking duplicates
    for (const old of box.children) {
      if (old.dataset.text === text && !old.classList.contains('out')) {
        old.dataset.count = String((+old.dataset.count || 1) + 1);
        old.querySelector('span').textContent = `${text} x${old.dataset.count}`;
        clearTimeout(old._t1); clearTimeout(old._t2);
        old._t1 = setTimeout(() => old.classList.add('out'), 2600);
        old._t2 = setTimeout(() => old.remove(), 3200);
        return;
      }
    }
    const el = h(`<div class="toast" style="--c:${color}"><span>${text}</span>${sub ? `<b>${sub}</b>` : ''}</div>`);
    el.dataset.text = text;
    box.append(el);
    // at most 3 messages at once: retire the oldest
    while (box.children.length > 3) box.firstElementChild.remove();
    el._t1 = setTimeout(() => el.classList.add('out'), 2600);
    el._t2 = setTimeout(() => el.remove(), 3200);
  }

  damageFlash(amount) {
    const v = this.refs.vignette;
    v.style.opacity = Math.min(0.85, 0.35 + amount / 25);
    clearTimeout(this._vt); this._vt = setTimeout(() => { v.style.opacity = 0; }, 120);
  }

  onHeat(level, rising) {
    if (rising && level > 0) this.toast(`HEAT LEVEL ${level}`, '', '#ff7a3d');
    this.refs.heat.classList.remove('pulse'); void this.refs.heat.offsetWidth; this.refs.heat.classList.add('pulse');
  }
  onDevil(active) { this.refs.devilTint.classList.toggle('on', active); if (active) this.toast('DEVIL MODE!', 'x2 damage', '#ff3b3b'); }
  onMultiplier(m) { const el = this.refs.mult; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); void m; }
  onScore() { const el = this.refs.score; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }

  toggleDebug() { this.debugOn = !this.debugOn; this.refs.debug.style.display = this.debugOn ? 'block' : 'none'; }

  update(dt) {
    const g = this.game;
    if (this.debugOn) {
      this._dbgT = (this._dbgT || 0) - dt;
      if (this._dbgT <= 0) {
        this._dbgT = 0.25;
        const i = g.renderer.info.render, c = g.npcs.counts();
        this.refs.debug.textContent = `FPS ${g.perf.fps.toFixed(0)}  frame ${g.perf.frameMs.toFixed(1)}ms  px ${g.perf.pixelRatio.toFixed(2)}\ncalls ${i.calls}  tris ${(i.triangles / 1000).toFixed(0)}k\nNPC cit ${c.citizen} tough ${c.tough} pol ${c.police} corpses ${c.corpses}\nparticles ${g.fx.pmesh.count} decals ${g.fx.dmesh.count}`;
      }
    }
    if (g.state !== 'playing' && g.state !== 'paused') return;
    const r = g.rules, p = g.player;
    const set = (k, v, fn) => { if (this.lastHud[k] !== v) { this.lastHud[k] = v; fn(v); } };
    set('objective',g.director.guidance,v => { this.refs.objective.textContent = v; });
    const boss = g.director.boss;
    this.refs.regent.hidden = !boss?.alive;
    if (boss?.alive) {
      this.refs.regent.max = boss.maxHp;
      this.refs.regent.value = boss.hp;
    }
    const cd = t => t > 0 ? t.toFixed(1) + 's' : 'Ready';
    set('moves',cd(p.dashCD)+'/'+cd(p.dodgeCD), () => {
      this.refs.cooldowns.textContent = 'C Dash · ' + cd(p.dashCD) + '    R Dodge · ' + cd(p.dodgeCD);
      for (const key of ['dash','dodge']) {
        const el = this.touchControls.element.querySelector('.touch-' + key);
        el.disabled = p[key+'CD'] > 0;
        el.querySelector('span').textContent = el.disabled ? cd(p[key+'CD']) : key;
      }
    });
    const b = g.bubbles;
    let warning = '';
    if (b.warning) {
      const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z;
      const distance = dx * b.dir.x + dz * b.dir.z;
      const inLane = Math.abs(dx * b.dir.z - dz * b.dir.x) < 1.1;
      if (b.phase === 'telegraph') warning = 'Bubble path! Sidestep';
      else if (inLane && distance > 0) {
        warning = distance / BUBBLE_CONFIG.bubbleSpeed <= 0.5 ? 'Jump now! Or dodge' : 'Incoming bubble! Sidestep';
      }
    }
    set('warning', g.director.warning || warning, v => { this.refs.warning.textContent = v; });
    set('xp', (g.settings.hard ? 'Hard' : 'Normal') + ' · +' + g.runXP + ' XP · ' + g.trail.count + '/5 pearls', v => { this.refs.xp.textContent = v; });
    set('hp', Math.round(p.hp * 100 / p.maxHp), (v) => { this.refs.hp.style.width = `${v}%`; this.refs.hp.parentElement.classList.toggle('low', v < 30); });
    set('devil', Math.round(r.devilMeter), (v) => { this.refs.devil.style.width = `${v}%`; });
    set('devilReady', r.devilReady, (v) => {
      this.refs.devilBar.classList.toggle('ready', v);
      this.touchControls.devil.disabled = !v;
    });
    const devilLabel = r.devilReady ? (g.input.usingTouch ? 'DEVIL READY' : 'DEVIL READY [Q]') : 'DEVIL';
    set('devilLabel', devilLabel, (v) => { this.refs.devilLabel.textContent = v; });
    set('devilActive', r.devilActive, (v) => this.refs.devilBar.classList.toggle('active', v));
    set('score', r.score, (v) => { this.refs.score.textContent = v.toLocaleString(); });
    set('mult', r.multiplier, (v) => { this.refs.mult.textContent = v > 1 ? `×${v} COMBO` : ''; });
    set('def', r.defeats.total, (v) => { this.refs.defeats.textContent = `KO'd: ${v}`; });
    set('heat', r.heatLevel, (v) => { this.refs.heat.innerHTML = `<span class="heat-label">HEAT</span>` + Array.from({ length: 5 }, (_, i) => `<i class="${i < v ? 'on' : ''}">🔱</i>`).join(''); });
    set('time', Math.floor(r.time), (v) => { this.refs.timer.textContent = fmtTime(v); });
    set('lock', g.input.usingTouch || g.input.locked || g.state !== 'playing', (v) => { this.refs.lockhint.style.display = v ? 'none' : ''; });
  }
}
