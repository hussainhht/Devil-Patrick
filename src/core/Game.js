import { Director } from '../game/Director.js';
import { Profile, TRACK } from '../game/Profile.js';
import { Bubbles } from '../game/Bubbles.js';
import { PearlTrail } from '../world/PearlTrail.js';
import { LostVisitor } from '../entities/LostVisitor.js';
import { SecretManager } from '../game/Secrets.js';
import { RandomEventManager } from '../game/RandomEvents.js';
import { getDifficultyConfig, normalizeDifficulty } from '../game/Difficulty.js';
import { evaluateAchievements } from '../game/Achievements.js';
import { CATALOG_BY_ID } from '../game/Catalog.js';
// Game orchestrator: renderer, state machine, main loop, event wiring between systems, debug API.
import * as THREE from 'three';
import { Events } from './events.js';
import { Input } from './Input.js';
import { World, PLAYER_START, HOUSES } from '../world/World.js';
import { Player } from '../entities/Player.js';
import { NPCManager } from '../entities/NPCManager.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { FX } from '../fx/FX.js';
import { GameRules } from '../game/GameRules.js';
import { ATTACKS } from '../combat/Combat.js';
import { globalUniforms } from '../render/toon.js';
import { comicTexture, emoteTexture } from '../render/textures.js';
import { AudioEngine } from '../audio/AudioEngine.js';
import { RNG } from './rng.js';
import { Evolution } from '../game/Evolution.js';
import { PostFX } from '../render/PostFX.js';
import { Companion } from '../game/Companion.js';
import { NPC, NPC_TYPES } from '../entities/NPC.js';

const BEST_KEY = 'coral-row-best';
// Detail steps taken when the frame rate stays low. All keep the same shader programs, so a step
// does not trigger a recompile hitch in the middle of a fight.
const DETAIL_STEPS = [
  { samples: 4, packed: false, ratio: 9, shadow: 2048 },
  { samples: 4, packed: true, ratio: 9, shadow: 2048 },
  { samples: 2, packed: true, ratio: 1, shadow: 2048 },
  { samples: 0, packed: true, ratio: 1, shadow: 1024 },
  { samples: 0, packed: true, ratio: 0.85, shadow: 1024 },
  { samples: 0, packed: true, ratio: 0.75, shadow: 1024 },
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.events = new Events();
    this.state = 'loading';
    this.time = 0;
    this.timeScale = 1; this.hitStopT = 0; this.slowT = 0; this.slowScale = 1; this.slowPlayer = false;
    this.gravity = 1; // scaled by the Low Gravity wave twist
    this.manual = false;
    this._resolving = false; this._pendingDefeats = []; this.fireAcc = 0;
    this._matchCommitted = false;
    this.runXP = 0; this.runCoins = 0;
    this._runNewAchievements = []; this._runNewCosmetics = [];
    this._survivalMinT = 0; this._survivalDistMark = 0; this._survivalHitsMark = 0;
    this.settings = {
      map: 'coral', mode: 'mission', time: 'afternoon', hard: false, difficulty: 'normal',
      quality: 'auto', controls: 'auto',
      master: 0.8, music: 0.55, sfx: 0.9, sensitivity: 1, invertY: false, muted: false,
      subtitles: true, reducedFlashing: false, reducedShake: false, reducedMotion: false,
    };
    this.perf = { frames: 0, fpsWindow: [], fps: 0, frameMs: 0, lowFpsT: 0, pixelRatio: 1, detail: 0, settleT: 0, trial: null, locked: false };
    this.rng = new RNG(99);
    this._warmed = new Set();
    this.loadSettings();

    const t0 = performance.now();
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.input = new Input(canvas);
    this.input.setPreference(this.settings.controls);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.post = new PostFX(this.renderer);
    this.applyQuality();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 600);

    this.world = new World(this.scene).build();
    this.camCtl = new ThirdPersonCamera(this.camera, this.world.colliders, this.world.heightAt);
    this.rules = new GameRules((type, payload) => this.events.emit(`rules:${type}`, payload));
    this.profile = new Profile();
    if (!this.profile.dark && this.settings.map === 'dark') {
      this.settings.map = 'coral';
      this.settings.time = 'afternoon';
    }
    this.world.configure(this.settings.map, this.settings.time, this.settings.difficulty);
    this.player = new Player(this);
    this.player.model.setSkin(this.profile.skin);
    this.bubbles = new Bubbles(this);
    this.trail = new PearlTrail(this);
    this.visitor = new LostVisitor(this);
    this.secrets = new SecretManager(this);
    this.randomEvents = new RandomEventManager(this);
    this.scene.add(this.player.root);
    this.npcs = new NPCManager(this);
    this.director = new Director(this);
    this.fx = new FX(this.scene, this.world.heightAt);
    this.fx.screenGuard = (out) => this._comicGuard(out);
    this.audio = new AudioEngine();
    this.evo = new Evolution(this);
    this.jib = new Companion(this);
    this.buildTimeMs = performance.now() - t0;

    this.wireEvents();
    this.applySettings(); // CR-005: persisted sensitivity / invertY / quality now take effect at boot
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    // CR-001: clicking the game view while playing (pointer not locked) re-captures the mouse
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button === 0 && this.state === 'playing') this.input.requestLock();
    });
    this.input.canLock = () => this.state === 'playing';
    this.input.onMethodChange = () => {
      if (this.input.usingTouch) {
        this.hadLock = false;
        this.input.exitLock();
      }
      this.ui?.updateInputMethod();
    };
    this.input.onLockChange = (locked) => {
      if (locked && (this.input.usingTouch || !this.input.canLock())) { this.input.exitLock(); return; }
      if (locked) this.hadLock = true;
      if (locked || this.state !== 'playing' || !this.hadLock) return;
      // the browser takes Escape for itself while the mouse is captured: close an open dialogue first
      if (!this.ui?.dialogue?.open) { this.pause(); return; }
      this.hadLock = false; this.ui.closeDialogue();
      // switching to another window releases the mouse too, and that must still pause
      setTimeout(() => { if (this.state === 'playing' && !document.hasFocus()) this.pause(); }, 60);
    };
    // Dialogue controls while playing (non-blocking — player can still close/advance anytime). Capture
    // phase, so the key that turns a page does not also reach Input and make Patrick jump.
    window.addEventListener('keydown', (e) => {
      if (!this.ui?.dialogue?.open || this.state !== 'playing' || !['Space', 'Enter', 'Tab', 'Escape'].includes(e.code)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') this.ui.advanceDialogue(); else this.ui.closeDialogue();
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && this.ui?.closeShopModal?.()) return;
      if (e.code === 'Escape' && ['controls', 'settings', 'credits', 'reef', 'skins', 'setup', 'tree', 'shop', 'inventory', 'achievements', 'stats'].includes(this.ui?.current)) {
        this.ui.onAction('back');
        return;
      }
      if (e.code === 'KeyP' || (e.code === 'Escape' && !this.input.locked)) {
        if (this.state === 'playing') this.pause(); else if (this.state === 'paused') this.resume();
      }
      if (e.code === 'KeyM') this.setMuted(!this.settings.muted);
      if (e.code === 'F3') { this.ui?.toggleDebug(); e.preventDefault(); }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });

    // menu backdrop: the player stands in front of the urchin-dome home, citizens wander
    this.player.reset({ x: PLAYER_START.x, z: PLAYER_START.z, yaw: PLAYER_START.yaw });
    // Warm the live roster. Disposing temporary rigs during parallel shader
    // compilation can invalidate pending programs in embedded Chromium.
    this.npcs.spawnInitial();
    // Pre-upload KO comic & witness emote textures during boot warmup to avoid mid-combat GPU upload hitches
    for (const word of ['K.O.!', 'SPLAT!', 'FWOOMP!', 'BYE!']) {
      this.renderer.initTexture(comicTexture(word, '#ffffff', '#3a0d0d', '#c0102a'));
    }
    for (const txt of ['AAH!', 'HELP!', 'EEK!', '!!']) {
      this.renderer.initTexture(emoteTexture(txt, '#ffe3e3'));
    }
    for (const txt of ['STOP!', 'HEY!']) {
      this.renderer.initTexture(emoteTexture(txt, '#fff2a8'));
    }
    for (const txt of ['?', 'Hi!', '?!', 'Uh...']) {
      this.renderer.initTexture(emoteTexture(txt, '#ffffff'));
    }
    this.renderer.setRenderTarget(this.post.enabled ? this.post.scene : null); // warm the programs the first frame will use
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this._warmScene();
    this.camCtl.reset(this.player.pos, 0);
    this.warmupDone = performance.now() - t0;
    this.last = performance.now();
    this.setupDebugApi();
  }

  /**
   * Draw everything a run on this map can show once, before play. The graphics driver finishes a shader
   * and uploads a mesh on its first draw, which otherwise stalls the game for up to a quarter second when
   * a new raider, effect or street comes into view. The next real frame covers what this draws.
   */
  _warmScene() {
    const key = `${this.settings.map}:${this.post.enabled}:${this.renderer.shadowMap.enabled}`;
    if (this._warmed.has(key)) return;
    this._warmed.add(key);
    // One of each raider, kept off-stage for good: three.js frees a program with its last material.
    this._warmRigs ||= Object.keys(NPC_TYPES).map((type, i) => new NPC(this.npcs, { type, seed: i + 1, x: this.player.pos.x, z: this.player.pos.z }).root);
    this.scene.add(...this._warmRigs);
    const otherMaps = new Set([...this.world._mapCache.values()].map((m) => m.group).filter((group) => !group.visible));
    const saved = [], hiddenLights = [];
    const visit = (o, shown) => {
      if (otherMaps.has(o)) return;
      shown &&= o.visible;
      saved.push([o, o.visible, o.frustumCulled, o.count]);
      if (o.isLight && !shown) hiddenLights.push(o); // the number of lights is part of every program
      o.visible = true; o.frustumCulled = false;
      if (o.isInstancedMesh) o.count = Math.max(1, o.count);
      for (const c of o.children) visit(c, shown);
    };
    visit(this.scene, true);
    for (const l of hiddenLights) l.visible = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.post.render(this.scene, this.camera);
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // wait here, not in the first fight
    for (const [o, visible, culled, count] of saved) { o.visible = visible; o.frustumCulled = culled; if (o.isInstancedMesh) o.count = count; }
    this.scene.remove(...this._warmRigs);
  }

  // ------------------------------------------------------------------ settings
  getDifficulty() {
    return getDifficultyConfig(this.settings);
  }

  loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem('coral-row-settings') || 'null');
      if (!s || typeof s !== 'object' || Array.isArray(s)) return;
      if (['coral', 'dark', 'frozen'].includes(s.map)) this.settings.map = s.map;
      if (['mission', 'infinite'].includes(s.mode)) this.settings.mode = s.mode;
      if (['morning', 'afternoon', 'dusk', 'night'].includes(s.time)) this.settings.time = s.time;
      if (['auto', 'high', 'medium', 'low'].includes(s.quality)) this.settings.quality = s.quality;
      if (['auto', 'touch', 'desktop'].includes(s.controls)) this.settings.controls = s.controls;
      for (const k of ['master', 'music', 'sfx']) {
        if (typeof s[k] === 'number' && Number.isFinite(s[k])) this.settings[k] = Math.max(0, Math.min(1, s[k]));
      }
      if (typeof s.sensitivity === 'number' && Number.isFinite(s.sensitivity)) {
        this.settings.sensitivity = Math.max(0.3, Math.min(2.5, s.sensitivity));
      }
      for (const k of ['invertY', 'muted', 'subtitles', 'reducedFlashing', 'reducedShake', 'reducedMotion']) {
        if (typeof s[k] === 'boolean') this.settings[k] = s[k];
      }
      const diff = normalizeDifficulty(s.difficulty, !!s.hard);
      this.settings.difficulty = diff;
      this.settings.hard = getDifficultyConfig(diff).hardFlag;
    } catch { /* storage unavailable */ }
  }
  saveSettings() {
    this.settings.difficulty = normalizeDifficulty(this.settings.difficulty, !!this.settings.hard);
    this.settings.hard = getDifficultyConfig(this.settings.difficulty).hardFlag;
    try { localStorage.setItem('coral-row-settings', JSON.stringify(this.settings)); } catch { /* ignore */ }
  }
  applySettings() {
    this.input.setPreference(this.settings.controls);
    if (this.camCtl) {
      this.camCtl.sensitivity = this.settings.sensitivity;
      this.camCtl.invertY = this.settings.invertY;
      this.camCtl.reducedShake = !!this.settings.reducedShake;
    }
    this.audio?.setVolumes({ master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx });
    this.audio?.setMuted(this.settings.muted);
    this.applyQuality();
    this.saveSettings();
    this.ui?.refreshSettings?.();
  }
  applyQuality() {
    const q = this.settings.quality === 'auto' ? (this.input.touchDevice ? 'low' : 'high') : this.settings.quality;
    if (this._qualityFor !== this.settings.quality) { // a new choice starts again at full detail
      this._qualityFor = this.settings.quality;
      Object.assign(this.perf, { detail: 0, lowFpsT: 0, settleT: 0, trial: null, locked: false });
    }
    const step = DETAIL_STEPS[this.perf.detail];
    const pr = Math.min(step.ratio, q === 'low' ? 0.8 : q === 'medium' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.perf.pixelRatio = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
    if (this.post) { this.post.enabled = q !== 'low'; this.post.setDetail(step.samples, step.packed); }
    if (this.fx) this.fx.quality = q === 'low' ? 0.5 : 1;
    this.world?.snowfall?.setDensity?.(q === 'low' ? 0.45 : q === 'medium' ? 0.75 : 1.0);
    if (this.world?.sun) {
      const size = q === 'high' ? step.shadow : 1024;
      if (this.world.sun.shadow.mapSize.x !== size) {
        this.world.sun.shadow.mapSize.set(size, size);
        this.world.sun.shadow.map?.dispose(); this.world.sun.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true; // the map may have been replaced while paused
    if (this.camera && this.canvas.clientWidth) this.resize();
  }
  setMuted(m) { this.settings.muted = m; this.audio.setMuted(m); this.saveSettings(); this.ui?.refreshSettings(); }

  get bestScore() { try { const v = Number(localStorage.getItem(BEST_KEY)); return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0; } catch { return 0; } }
  set bestScore(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* ignore */ } }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ state machine
  async ensureAudio() {
    await this.audio.init();
    this.audio.setVolumes({ master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx });
    this.audio.setMuted(this.settings.muted);
    this.audio.startAmbience();
  }

  enterMenu() {
    const fromRun = this.state !== 'menu' && this.state !== 'loading';
    this.state = 'menu';
    this.input.exitLock();
    if (fromRun) { this.resetRun(); this.runs--; } // CR-002: no corpses, police or heat behind the title screen
    this.audio.setPaused(false);
    this.audio.playMusic('menu');
    this.audio.setMusicMood('normal');
    this.ui?.show('menu');
  }

  start() {
    if (this.settings.map === 'dark' && !this.profile.dark) return;
    this.settings.difficulty = normalizeDifficulty(this.settings.difficulty, !!this.settings.hard);
    this.settings.hard = this.getDifficulty().hardFlag;
    this.director.twist.end(); this.randomEvents.suspend(0); // restore borrowed light and fog before the map sets its own
    this.world.configure(this.settings.map, this.settings.time, this.settings.difficulty);
    this.audio.setEnvironment?.(this.settings.map);
    this.resetRun({ crowd: this.settings.mode !== 'infinite' }); // Infinite Play starts on an empty street
    this.director.begin();
    this._warmScene(); // only the first run on a map
    this.state = 'playing';
    this.input.requestLock();
    this.audio.setPaused(false);
    this.audio.playMusic('game');
    this.ui?.show('hud');
    this.events.emit('game:start', {});
  }

  resetRun({ crowd = true } = {}) {
    this.hadLock = false;
    this._matchCommitted = false;
    this.input.clear();
    this.npcs.clear();
    this.fx.clear();
    this.evo.reset(); this.jib.reset(); this.post.clear();
    this.rules.reset();
    this.director.reset();
    this.runXP = 0;
    this.runCoins = 0;
    this._runNewAchievements = [];
    this._runNewCosmetics = [];
    this._survivalMinT = 0;
    this._survivalDistMark = 0;
    this._survivalHitsMark = 0;
    this.bubbles.reset();
    this.trail.reset();
    this.visitor?.syncMap();
    this.secrets?.resetRun();
    this.randomEvents?.reset();
    this.player.model.setDevil(false);
    this.player.model.setSkin(this.profile.skin);
    this.player.reset({ x: PLAYER_START.x, z: PLAYER_START.z, yaw: PLAYER_START.yaw });
    this.camCtl.reset(this.player.pos, 0);
    if (crowd) this.npcs.spawnInitial();
    this.timeScale = 1; this.hitStopT = 0; this.slowT = 0; this.gameOverT = 0; this.fireAcc = 0;
    this._resolving = false; this._pendingDefeats = [];
    this.ui?.onDevil(false); // CR-002: clear the devil overlay left by the previous run
    this.ui?.closeDialogue?.();
    this.audio.setMusicMood('normal');
    this.runs = (this.runs || 0) + 1;
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hadLock = false;
    this.input.clear();
    this.input.exitLock();
    this.audio.setPaused(true);
    this.ui?.show('pause');
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.input.requestLock();
    this.audio.setPaused(false);
    this.ui?.show('hud');
  }
  restart() { this.audio.setPaused(false); this.start(); }

  gameOver(won = false, opts = {}) {
    if (this._matchCommitted) return;
    this._matchCommitted = true;
    this.state = 'gameover';
    this.input.exitLock();
    this.ui?.closeDialogue?.();
    const sum = this.rules.summary();
    sum.won = won;
    sum.secretEnding = Boolean(opts?.secretEnding);
    const best = this.bestScore;
    sum.newBest = sum.score > best;
    if (sum.newBest) this.bestScore = sum.score;
    sum.best = Math.max(best, sum.score);

    // Commit persistent match statistics & achievements BEFORE showing end screen
    this.profile.recordMatch({
      map: this.settings.map,
      won,
      time: sum.time,
      defeats: sum.defeats.total,
      tasks: this.director.index,
      waves: this.director.cleared,
      score: sum.score,
      difficulty: this.getDifficulty().id,
      secretEnding: sum.secretEnding,
    });
    this.checkAchievements();

    sum.runXP = this.runXP;
    sum.runCoins = this.runCoins;
    sum.secretsFound = this.secrets?.runSecretsFound || 0;
    sum.newAchievements = [...this._runNewAchievements];
    sum.newCosmetics = [...this._runNewCosmetics];

    this.audio.play(won ? 'challenge' : 'game_over');
    this.audio.playMusic(null);
    this.ui?.show('gameover', sum);
    this.events.emit('game:over', sum);
  }

  // ------------------------------------------------------------------ events & progression
  award(amount) {
    if (this.state !== 'playing') return;
    const before = this.profile.xp;
    this.profile.earn(amount);
    this.runXP += amount;
    for (const tier of TRACK) {
      if (before < tier.xp && tier.xp <= this.profile.xp) {
        this.ui.toast('REEF PASS', tier.label, '#73ffdb');
        this.audio.play('challenge');
      }
    }
  }

  awardCoins(baseAmount, { scaled = true, silent = false } = {}) {
    if (this.state !== 'playing') return 0;
    const mult = scaled ? this.getDifficulty().coinMult : 1;
    const coins = Math.max(1, Math.round(baseAmount * mult));
    if (this.profile.addCoins(coins)) {
      this.runCoins += coins;
      if (!silent) this.audio?.playExtra?.('coin', { volume: 0.65 });
      return coins;
    }
    return 0;
  }

  checkAchievements() {
    const unlocked = evaluateAchievements(this.profile);
    for (const a of unlocked) {
      this._runNewAchievements.push(a);
      if (a.coinReward) this.runCoins += a.coinReward;
      if (a.xpReward) this.runXP += a.xpReward;
      if (a.unlockSkin) {
        const name = CATALOG_BY_ID.get(a.unlockSkin)?.name || a.unlockSkin;
        this._runNewCosmetics.push(name);
      }
      this.audio?.playExtra?.('unlock');
      this.ui?.toast(`ACHIEVEMENT: ${a.icon} ${a.name}`, a.coinReward ? `+🪙 ${a.coinReward} Coins` : 'Unlocked!', '#ffdc62');
    }
    return unlocked;
  }

  tryContextInteract(explicit = false) {
    if (this.state !== 'playing' || this.player.dead) return false;
    if (this.ui?.dialogue?.open) {
      if (explicit) return this.ui.advanceDialogue();
      return false;
    }
    if (this.visitor?.canInteract?.()) {
      const dlg = this.visitor.startConversation();
      if (dlg) {
        this.ui.openDialogue(dlg);
        this.checkAchievements();
        return true;
      }
    }
    if (this.secrets?.interactNearest?.()) {
      return true;
    }
    return false;
  }

  wireEvents() {
    const E = this.events;
    const A = () => this.audio;
    E.on('player:swing', ({ attack, pos }) => A().play(attack.sfx, { pos }));
    E.on('player:footstep', ({ pos, onRoad, run, surface }) => {
      if (surface === 'snow') A().playExtra('footstep_snow', { pos, volume: run ? 0.85 : 0.55 });
      else A().play(onRoad ? 'footstep_road' : 'footstep', { pos, volume: run ? 0.9 : 0.6 });
      if (run && !onRoad && this.rng.chance(0.4)) this.fx.dust(pos, 3, surface === 'snow' ? 0xe8f6ff : 0xf1dfb0, 1);
    });
    E.on('player:jump', ({ pos }) => A().play('jump', { pos }));
    E.on('player:land', ({ pos, fall }) => { A().play('land', { pos, volume: Math.min(1, 0.4 + fall * 0.3) }); this.fx.dust(pos, 6 + Math.min(14, fall * 4)); });
    E.on('player:slamstart', ({ pos }) => A().play('whoosh_heavy', { pos }));
    E.on('player:hitframe', ({ attack, origin, yaw, finisher }) => this.onPlayerHitframe(attack, origin, yaw, finisher));
    E.on('player:slam', ({ pos, fallHeight }) => this.onPlayerSlam(pos, fallHeight));
    E.on('player:hurt', ({ pos, amount }) => {
      if (this.ui?.dialogue?.open) this.ui.closeDialogue();
      A().play('player_hurt', { pos }); A().play('baton_hit', { pos, volume: 0.8 });
      this.camCtl.addTrauma(0.35); this.fx.blood({ x: pos.x, y: pos.y + 1.2, z: pos.z }, { x: 0, y: 0, z: 0 }, 6);
      this.ui?.damageFlash(amount);
    });
    E.on('player:dead', () => { this.camCtl.addTrauma(0.6); this.gameOverT = 2.6; });
    E.on('player:devil', ({ pos }) => {
      A().play('devil_on', { pos }); A().setMusicMood('devil');
      this.camCtl.addTrauma(0.5);
      this.fx.sparks({ x: pos.x, y: pos.y + 1.2, z: pos.z }, 30, 0xff5533);
      for (let i = 0; i < 12; i++) this.fx.fire(pos, 3);
      this.npcs.alert(pos, 22);
    });
    E.on('rules:devil', ({ active }) => { if (!active) { A().play('devil_off'); A().setMusicMood(this.rules.heatLevel >= 3 ? 'danger' : 'normal'); } this.ui?.onDevil(active); });
    E.on('rules:heat', ({ level, rising }) => { if (!this.rules.devilActive) A().setMusicMood(level >= 3 ? 'danger' : 'normal'); this.ui?.onHeat(level, rising); });
    E.on('rules:multiplier', ({ multiplier }) => { if (multiplier > 1) A().play('combo', { rate: 1 + (multiplier - 1) * 0.18 }); this.ui?.onMultiplier(multiplier); });
    E.on('rules:challenge', () => { this.award(20); this.awardCoins(10); });
    E.on('rules:score', () => {
      const diff = this.getDifficulty();
      this.award(Math.round(10 * diff.xpMult));
    });
    E.on('rules:challenge', (c) => { A().play('challenge'); this.ui?.toast(`CHALLENGE COMPLETE: ${c.text}`, `+${c.bonus}`); });
    E.on('rules:score', (s) => this.ui?.onScore(s));
    E.on('npc:defeated', ({ npc, from }) => {
      if (this._resolving) this._pendingDefeats.push(npc.type); else this.rules.onDefeat(npc.type); // CR-011
      const p = { x: npc.pos.x, y: npc.pos.y + 1.1, z: npc.pos.z };
      const kd = npc.fallDir || { x: 0, z: 0 };
      this.fx.blood(p, { x: kd.x, y: 0, z: kd.z }, 44, true);
      this.fx.splat(npc.pos.x, npc.pos.z, 1.6, 0.15);
      this.fx.comic(this.rng.pick(['K.O.!', 'SPLAT!', 'FWOOMP!', 'BYE!']), { x: p.x, y: p.y + 0.8, z: p.z }, 1.9, '#ffffff', '#c0102a', npc);
      A().play('splat', { pos: npc.pos }); A().play('scream', { pos: npc.pos, volume: 0.8, rate: 1.25 });
      this.npcs.alert(npc.pos, 18, npc);
      void from;
    });
    E.on('npc:settled', ({ npc }) => { this.fx.splat(npc.phys.x - (npc.fallDir?.x || 0) * 0.6, npc.phys.z - (npc.fallDir?.z || 0) * 0.6, 2.6, 3.0, 0x8f0016); });
    E.on('npc:bodyfall', ({ npc }) => { A().play('body_fall', { pos: npc.pos }); this.fx.dust(npc.pos, 8); });
    E.on('npc:scream', ({ npc }) => A().play('scream', { pos: npc.pos, rate: 0.9 + ((npc.id * 37) % 40) / 100 }));
    E.on('npc:yelp', ({ npc }) => A().play('yelp', { pos: npc.pos, rate: 0.9 + ((npc.id * 13) % 30) / 100 }));
    E.on('npc:notice', ({ npc }) => A().play('gasp', { pos: npc.pos, volume: 0.7 }));
    E.on('npc:whistle', ({ npc }) => A().play('police_whistle', { pos: npc.pos }));
    E.on('npc:police', ({ npc }) => { A().play('police_whistle', { pos: npc.pos }); this.ui?.toast('POLICE FISH INBOUND!', '', '#7ec8ff'); });
    E.on('npc:strike', ({ npc }) => A().play('whoosh', { pos: npc.pos, volume: 0.6 }));
  }

  hitStop(sec) { this.hitStopT = Math.max(this.hitStopT, sec); }
  /** Bullet time for `sec` real seconds. With `playerFast`, Patrick keeps most of his own speed. */
  slowmo(sec, scale = 0.3, playerFast = false) {
    if (this.slowT <= 0 || playerFast) this.slowPlayer = playerFast;
    this.slowT = Math.max(this.slowT, sec); this.slowScale = scale;
  }

  /**
   * Screen rectangles (NDC) that comic words must not cover: the player, the visible notices and the
   * challenge panel (AC-FINAL condition 3). Called by FX only while a comic word is on screen.
   */
  _comicGuard(out) {
    const pool = this._guardPool || (this._guardPool = [0, 1, 2, 3, 4, 5, 6, 7].map(() => ({ x0: 0, y0: 0, x1: 0, y1: 0 })));
    out.length = 0;
    const p = this.player.pos;
    if (this.player.model.root.visible && this.fx.screenBox(this.camera, p.x, p.z, p.y, p.y + (this.rules.devilActive ? 2.75 : 2.45), 0.75, pool[0])) out.push(pool[0]);
    const cr = this.renderer.domElement.getBoundingClientRect();
    if (!cr.width || !cr.height) return out;
    const toNdc = (b, r) => { r.x0 = (b.left - cr.left) / cr.width * 2 - 1; r.x1 = (b.right - cr.left) / cr.width * 2 - 1; r.y0 = 1 - (b.bottom - cr.top) / cr.height * 2; r.y1 = 1 - (b.top - cr.top) / cr.height * 2; return r; };
    const refs = this.ui?.refs;
    let k = 1;
    if (refs?.toasts) for (const el of refs.toasts.children) { if (k >= pool.length - 1) break; if (!el.classList.contains('out')) out.push(toNdc(el.getBoundingClientRect(), pool[k++])); }
    if (refs?.challenges && refs.challenges.offsetParent !== null) out.push(toNdc(refs.challenges.getBoundingClientRect(), pool[k++]));
    return out;
  }

  /** Resolve a player attack; defeats are scored after the hits that caused them (CR-011). */
  _resolve(attack, origin, yaw, opts) {
    this._resolving = true; this._pendingDefeats = [];
    try { return this.npcs.resolveAttack(attack, origin, yaw, opts); } finally { this._resolving = false; }
  }
  _flushDefeats() { for (const t of this._pendingDefeats) this.rules.onDefeat(t); this._pendingDefeats = []; }

  onPlayerHitframe(attack, origin, yaw, finisher) {
    // Friendly Lost Visitor flinches if punched instead of taking damage
    if (this.visitor?.visible && Math.hypot(origin.x - this.visitor.pos.x, origin.z - this.visitor.pos.z) < (attack.range || 2.2) + 0.8) {
      this.visitor.flinch();
    }
    const res = this._resolve(attack, origin, yaw, { devil: this.rules.devilActive });
    this.evo.onAttack(attack, origin, yaw, res);
    if (!res.length) { this._flushDefeats(); return; }
    const heavy = attack.name === 'haymaker';
    this.hitStop(heavy ? 0.09 : 0.05);
    this.camCtl.addTrauma(heavy ? 0.42 : 0.2);
    this.audio.play(attack.hitSfx, { pos: origin });
    res.forEach((r, i) => {
      const hp = { x: r.npc.pos.x, y: r.npc.pos.y + 1.2, z: r.npc.pos.z };
      const kl = Math.hypot(r.knock.x, r.knock.z) || 1;
      this.fx.blood(hp, { x: r.knock.x / kl, y: 0, z: r.knock.z / kl }, heavy ? 22 : 12);
      this.fx.sparks(hp, 5, 0xffffff);
      if (i === 0 && !r.killed) this.fx.comic(this.rng.pick(attack.comic), hp, heavy ? 1.8 : 1.3, undefined, undefined, r.npc);
      this.rules.onHit({ damage: r.damage, finisher: finisher && heavy });
    });
    this._flushDefeats();
    this.npcs.alert(origin, 15);
  }

  onPlayerSlam(pos, fallHeight) {
    const res = this._resolve(ATTACKS.slam, pos, 0, { devil: this.rules.devilActive, fallHeight });
    this.audio.play('slam', { pos });
    this.camCtl.addTrauma(0.75);
    this.fx.shockwave(pos, ATTACKS.slam.range + 0.5);
    this.fx.dust(pos, 26, 0xf1dfb0, 5);
    this.hitStop(res.length ? 0.1 : 0.04);
    for (const r of res) {
      const kl = Math.hypot(r.knock.x, r.knock.z) || 1;
      this.fx.blood({ x: r.npc.pos.x, y: r.npc.pos.y + 1, z: r.npc.pos.z }, { x: r.knock.x / kl, y: 0, z: r.knock.z / kl }, 16);
      this.rules.onHit({ damage: r.damage });
    }
    this._flushDefeats();
    if (res.length) this.fx.comic(this.rng.pick(ATTACKS.slam.comic), { x: pos.x, y: pos.y + 1.5, z: pos.z }, 2.2, '#ffffff', '#ff8a00');
    this.rules.onSlam(res.length);
    this.evo.onSlam(pos, res);
    this.npcs.alert(pos, 20);
  }

  // ------------------------------------------------------------------ loop
  run() {
    const loop = (now = performance.now()) => {
      requestAnimationFrame(loop);
      // The frame timestamp is locked to the display; performance.now() here also contains however
      // late this callback ran, which shows up as uneven steps while running.
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now;
      this.trackPerf(dt);
      if (!this.manual) this.update(dt);
      this.render();
      if (!window.__READY__) { window.__READY__ = true; window.__READY_AT__ = performance.now(); } // first rendered frame (bench: cold launch)
    };
    loop();
  }

  trackPerf(dt) {
    const p = this.perf;
    p.frames++;
    p.frameMs = dt * 1000;
    p.fpsWindow.push(dt); if (p.fpsWindow.length > 60) p.fpsWindow.shift();
    p.fps = p.fpsWindow.length / p.fpsWindow.reduce((a, b) => a + b, 0);
    if (this.state === 'playing' && p.fpsWindow.length >= 60) this._adaptDetail(dt);
  }

  /**
   * Lower the detail when play stays below a smooth frame rate. On Auto that means 60 fps: a steady
   * 45 fps on a 60 Hz screen alternates 16 and 33 ms frames, which looks like stutter. If three steps
   * in a row do not help (a 30/50 Hz screen, or the CPU is the limit), the detail is given back.
   */
  _adaptDetail(dt) {
    const p = this.perf;
    if (p.locked) return;
    if (p.settleT > 0) { p.settleT -= dt; return; }
    const giveBack = () => { p.detail = p.trial.detail; p.locked = true; p.trial = null; this.applyQuality(); };
    if (p.trial && p.fps < p.trial.fps * 1.04) {
      if (++p.trial.misses >= 3) { giveBack(); return; }
    } else p.trial = null;
    const auto = this.settings.quality === 'auto', limit = auto ? 54 : 38;
    p.lowFpsT = p.fps < limit ? p.lowFpsT + dt : Math.max(0, p.lowFpsT - dt);
    if (!p.trial && p.lowFpsT < (auto ? 1.5 : 3)) return;
    // Without the cinematic pass and shadows (Low), only the resolution of a step matters: skip the others.
    let next = p.detail + 1;
    while (!this.post.enabled && next < DETAIL_STEPS.length && DETAIL_STEPS[next].ratio >= p.pixelRatio) next++;
    if (next >= DETAIL_STEPS.length) { if (p.trial) giveBack(); else p.locked = true; return; }
    p.trial ||= { detail: p.detail, fps: p.fps, misses: 0 };
    p.detail = next; p.lowFpsT = 0; p.settleT = 1.6; // long enough for a fresh 60-frame average
    this.applyQuality();
    this.events.emit('perf:downscale', { pixelRatio: p.pixelRatio, detail: p.detail });
  }

  update(rawDt) {
    const paused = this.state === 'paused'; // hit-stop and bullet time wait for the player too
    if (this.hitStopT > 0) { if (!paused) this.hitStopT -= rawDt; this.timeScale = 0.08; }
    else if (this.slowT > 0) { if (!paused) this.slowT -= rawDt; this.timeScale = this.slowScale; }
    else this.timeScale = 1;
    const dt = rawDt * this.timeScale;
    const playerDt = this.slowT > 0 && this.slowPlayer && this.hitStopT <= 0 ? Math.min(rawDt, dt * 3) : dt;
    globalUniforms.uTime.value += rawDt;
    const playing = this.state === 'playing';
    const simulate = playing || this.state === 'menu' || this.state === 'gameover';
    if (simulate) {
      this.time += dt;
      if (playing) {
        if (!this.player.dead) this.rules.update(dt); // the clock stops at the knockout
        this.camCtl.look(rawDt, this.input);
        this.player.update(playerDt, this.input, this.camCtl);
        if (this.gameOverT > 0) { this.gameOverT -= rawDt; if (this.gameOverT <= 0) this.gameOver(); }
      } else {
        // menu / gameover: idle Patrick
        const previewing = this.ui?.current === 'shop' || this.ui?.current === 'inventory';
        this.player.model.animate(dt, { speed: 0, grounded: true, vy: 0, dead: this.player.dead, hurtT: 0, devil: previewing && !!this.ui.shopState?.previewDevil });
      }
      this.npcs.update(dt);
      if (playing && !this.player.dead) {
        this.trail.update(dt);
        this.director.update(dt);
        if (this.getDifficulty().patrolBubbles && this.state === 'playing') this.bubbles.update(dt);
        this.randomEvents?.update(dt);
        // Anti-AFK survival Coin reward: 5 base Coins per active minute
        this._survivalMinT += dt;
        if (this._survivalMinT >= 60) {
          this._survivalMinT -= 60;
          const activeMoved = (this.player.distanceWalked - this._survivalDistMark) >= 12;
          const activeFought = (this.rules.hits - this._survivalHitsMark) >= 1;
          this._survivalDistMark = this.player.distanceWalked;
          this._survivalHitsMark = this.rules.hits;
          if (activeMoved || activeFought) {
            const c = this.awardCoins(5);
            if (c) this.ui?.toast('SURVIVAL BONUS', `+🪙 ${c} Coins`, '#ffdc62');
          }
        }
      }
      this.visitor?.update(dt);
      this.secrets?.update(dt);
      this.evo.update(dt, playing && !this.player.dead);
      this.jib.update(dt, playing && !this.player.dead);
      if (this.rules.devilActive && playing) { this.fireAcc = (this.fireAcc || 0) + dt * 36; while (this.fireAcc >= 1) { this.fx.fire(this.player.pos, 1); this.fireAcc -= 1; } } // CR-006
    }
    if (playing || this.state === 'gameover') this.camCtl.update(rawDt, this.player.pos, { speed: this.player.speed, devil: this.rules.devilActive, followDt: playing ? playerDt : dt });
    else if (this.ui?.current === 'menu' && this.camera.aspect > 1.1) {
      const { x, y, z } = this.player.pos;
      this.camera.position.set(x + .7, y + 1.28, z - 3.45);
      this.camera.lookAt(x + this.camera.aspect * .91, y + .98, z);
    }
    else if (this.ui?.current === 'shop' || this.ui?.current === 'inventory') {
      // Frame Patrick squarely inside the right-hand 3D preview stage head-to-toe!
      const { x, y, z } = this.player.pos;
      const st = this.ui.shopState || { previewYaw: 0, previewDist: 4.15 };
      this.player.root.rotation.y = Math.PI + st.previewYaw;
      const dist = Math.max(2.5, st.previewDist);
      const wide = this.camera.aspect > 1.15;
      this.camera.position.set(x + (wide ? 0.55 : 0), y + 1.32, z - dist);
      this.camera.lookAt(x + (wide ? dist * 0.34 : 0), y + 0.92, z);
    }
    else if (this.ui?.current === 'skins') {
      const { x, y, z } = this.player.pos;
      this.camera.position.set(x + 0.45, y + 1.42, z - Math.max(3.2, 2 / this.camera.aspect));
      this.camera.lookAt(x, y + 0.9, z);
    }
    else if (this.ui?.current === 'setup' && this.camera.aspect < .95) {
      this.camera.position.set(12,16,22);
      this.camera.lookAt(0,-9,-10);
    }
    else if (this.state === 'menu' || this.state === 'loading') this.camCtl.orbit(rawDt, { x: 0, z: -7 }, 30, 9);
    // when walls squeeze the camera right up to the player, hide the model instead of filling the screen with it
    this.player.model.root.visible = !(playing || this.state === 'gameover') || this.camera.position.distanceTo(this.camCtl.target) > 1.9;
    if (simulate) this.fx.update(dt, this.camera); // glow sprites face the camera, so they wait for its final angle
    this.fx.placeComics(this.camera); // after the camera and player visibility are final for this frame
    if (simulate) this.npcs.updateLod(this.camera);
    this.world.update(rawDt, globalUniforms.uTime.value, this.player.pos, this.camera);
    this.world.sky.material.uniforms.uDevil.value += ((this.rules.devilActive ? 1 : 0) - this.world.sky.material.uniforms.uDevil.value) * Math.min(1, rawDt * 2);
    const f = this.camCtl.forward;
    this.audio.setListener(this.camera.position, { x: f.x, z: f.z });
    this.audio.update(rawDt);
    this.post.update(paused ? 0 : rawDt, { slow: playing && this.slowT > 0 && this.slowPlayer, speed: playing && this.player.burstT > 0 ? 1 : 0, calm: this.settings.reducedFlashing || this.settings.reducedMotion });
    this.ui?.update(rawDt);
    this.input.endFrame();
  }

  render() {
    this.renderer.shadowMap.autoUpdate = this.state !== 'paused'; // nothing moves behind the pause menu
    this.post.render(this.scene, this.camera);
  }

  /** Synchronously advance the simulation (tests). */
  advance(seconds, step = 1 / 60) {
    const n = Math.round(seconds / step);
    for (let i = 0; i < n; i++) this.update(step);
    this.render();
  }

  // ------------------------------------------------------------------ debug API
  setupDebugApi() {
    const game = this;
    window.__GAME__ = {
      game,
      get state() { return game.state; },
      start: () => game.start(),
      pause: () => game.pause(),
      resume: () => game.resume(),
      restart: () => game.restart(),
      menu: () => game.enterMenu(),
      setManual: (m) => { game.manual = !!m; game.last = performance.now(); },
      advance: (s) => game.advance(s),
      setInput: (v) => game.input.setVirtual(v),
      teleport: (x, z, yaw) => { game.player.pos.set(x, game.world.heightAt(x, z), z); if (yaw !== undefined) game.player.yaw = yaw; game.camCtl.reset(game.player.pos, game.camCtl.yaw); },
      setCamera: (yaw, pitch, dist) => { game.camCtl.yaw = yaw; if (pitch !== undefined) game.camCtl.pitch = pitch; if (dist !== undefined) game.camCtl.targetDist = game.camCtl.dist = dist; },
      player: () => ({ x: game.player.pos.x, y: game.player.pos.y, z: game.player.pos.z, yaw: game.player.yaw, hp: game.player.hp, grounded: game.player.grounded, action: game.player.action?.type || null, speed: game.player.speed, dead: game.player.dead, vy: game.player.vel.y }),
      npcs: () => game.npcs.list.map((n) => ({ id: n.id, type: n.type, alive: n.alive, state: n.state, hp: n.hp, maxHp: n.maxHp, x: n.pos.x, y: n.pos.y, z: n.pos.z, phys: n.phys ? { x: n.phys.x, y: n.phys.y, z: n.phys.z } : null, rootY: n.root.position.y, radius: n.radius })),
      rules: () => ({ score: game.rules.score, defeats: { ...game.rules.defeats }, heat: game.rules.heatLevel, multiplier: game.rules.multiplier, devilMeter: game.rules.devilMeter, devilActive: game.rules.devilActive, challenges: game.rules.challenges.map((c) => ({ id: c.id, done: c.done })) }),
      spawn: (type, x, z) => { const n = game.npcs.spawn(type, x, z); return n.id; },
      clearNpcs: () => game.npcs.clear(),
      perf: () => ({ fps: game.perf.fps, frameMs: game.perf.frameMs, pixelRatio: game.perf.pixelRatio, calls: game.renderer.info.render.calls, triangles: game.renderer.info.render.triangles, geometries: game.renderer.info.memory.geometries, textures: game.renderer.info.memory.textures, buildTimeMs: game.buildTimeMs, heapMB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null }),
      fxStats: () => ({ ...game.fx.stats, particles: game.fx.pmesh.count, decals: game.fx.dmesh.count, liveBlood: game.fx.parts.reduce((k, p) => k + (p.alive && p.kind === 1 ? 1 : 0), 0) }),
      audio: () => game.audio.getDebugInfo(),
      colliderCount: () => game.world.colliders.list.length,
      blocked: (x, z, m) => game.world.colliders.blocked(x, z, m),
      groundAt: (x, z) => game.world.heightAt(x, z),
      houses: HOUSES,
      setQuality: (q) => { game.settings.quality = q; game.applyQuality(); },
      interact: () => game.tryContextInteract(true),
      evolution: () => ({ levels: Object.fromEntries(game.evo.levels), fusions: game.evo.fusions.map((f) => f.id), apex: game.evo.apex, offer: game.evo.choices.map((c) => c.m.id), perfects: game.evo.perfects, dominoes: game.evo.dominoes }),
      visitor: () => game.visitor ? { visible: game.visitor.visible, x: game.visitor.pos.x, z: game.visitor.pos.z, talking: game.visitor.talking } : null,
      secrets: () => ({ discovered: [...game.profile.secrets], presents: [...game.profile.presents], armed: !!game.secrets?.secretEndingArmed }),
      economy: () => ({ coins: game.profile.coins, xp: game.profile.xp, level: game.profile.level, owned: game.profile.ownsCount() }),
    };
  }
}
