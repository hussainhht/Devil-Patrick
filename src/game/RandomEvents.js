// Phase 11: Controlled Random Events & Atmospheric Tension Director.
// Manages conditions, probabilities, cooldowns, map & difficulty compatibility, durations, and conflict prevention.
import { RNG } from '../core/rng.js';

const EVENT_DEFS = Object.freeze([
  Object.freeze({
    id: 'light_flicker',
    maps: ['dark', 'frozen', 'coral'],
    difficulties: ['normal', 'hard', 'nightmare'],
    weight: 1.0,
    duration: 4.5,
    cooldown: 38,
    requiresNightOrDark: true,
  }),
  Object.freeze({
    id: 'distant_bells',
    maps: ['frozen', 'dark'],
    difficulties: ['easy', 'normal', 'hard', 'nightmare'],
    weight: 1.25,
    duration: 3.5,
    cooldown: 30,
  }),
  Object.freeze({
    id: 'blizzard_gust',
    maps: ['frozen'],
    difficulties: ['easy', 'normal', 'hard', 'nightmare'],
    weight: 1.35,
    duration: 7.5,
    cooldown: 36,
  }),
  Object.freeze({
    id: 'phantom_footsteps',
    maps: ['dark', 'frozen', 'coral'],
    difficulties: ['hard', 'nightmare'],
    weight: 1.1,
    duration: 3.0,
    cooldown: 34,
  }),
  Object.freeze({
    id: 'rift_whisper',
    maps: ['coral', 'dark', 'frozen'],
    difficulties: ['easy', 'normal', 'hard', 'nightmare'],
    weight: 0.9,
    duration: 4.0,
    cooldown: 45,
  }),
]);

const WHISPERS = Object.freeze([
  '...that isn\'t him...',
  '...how is it snowing down here...?',
  '...look behind the workshop...',
  '...the snowglobe remembers Coral Row...',
  '...something is following your footsteps...',
]);

export class RandomEventManager {
  constructor(game) {
    this.game = game;
    this.rng = new RNG(1225);
    this.reset();
  }

  reset() {
    this._endEvent(); // give back borrowed fog and sunlight
    this.active = null;
    this.checkTimer = 18;
    this.cooldowns = new Map();
    this.baseFogNear = null;
    this.baseFogFar = null;
    this.baseSunIntensity = null;
    this.stepTick = 0;
  }

  /** End any running event now and stay quiet for `sec` seconds. */
  suspend(sec) { this._endEvent(); this.checkTimer = Math.max(this.checkTimer, sec); }

  _eligibleEvents() {
    const g = this.game;
    const map = g.world.map;
    const diff = g.getDifficulty().id;
    const now = g.time;
    const isDarkLighting = map === 'dark' || map === 'frozen' || g.world.time === 'night' || g.world.time === 'dusk' || diff === 'nightmare';

    return EVENT_DEFS.filter((ev) => {
      if (!ev.maps.includes(map)) return false;
      if (!ev.difficulties.includes(diff)) return false;
      if (ev.requiresNightOrDark && !isDarkLighting) return false;
      const until = this.cooldowns.get(ev.id) ?? -Infinity;
      if (now < until) return false;
      return true;
    });
  }

  _startEvent(ev) {
    const g = this.game;
    const reducedFlash = !!g.settings.reducedFlashing;
    this.active = { def: ev, t: 0, duration: ev.duration };
    this.cooldowns.set(ev.id, g.time + ev.duration + ev.cooldown);
    this.stepTick = 0;

    if (ev.id === 'light_flicker') {
      this.baseSunIntensity = g.world.sun.intensity;
      g.audio?.playExtra?.('frost_crack', { volume: 0.5 });
      if (!reducedFlash) g.ui?.showSubtitle?.('The reef lights flicker nervously...', 2.8);
    } else if (ev.id === 'distant_bells') {
      const angle = this.rng.float(0, Math.PI * 2);
      const pos = { x: g.player.pos.x + Math.cos(angle) * 18, y: g.player.pos.y + 3, z: g.player.pos.z + Math.sin(angle) * 18 };
      g.audio?.playExtra?.('bell_distant', { pos, rate: this.rng.float(0.82, 1.08), volume: 0.75 });
      g.ui?.showSubtitle?.('Distant sleigh bells echo through the dark water...', 3.2);
    } else if (ev.id === 'blizzard_gust') {
      this.baseFogNear = g.scene.fog?.near ?? 24;
      this.baseFogFar = g.scene.fog?.far ?? 140;
      g.audio?.playExtra?.('winter_wind', { volume: 0.65 });
      g.ui?.showSubtitle?.('A freezing squall sweeps across The Frozen Night!', 3.2);
    } else if (ev.id === 'phantom_footsteps') {
      g.ui?.showSubtitle?.('Quick footsteps crunch behind you...', 2.6);
    } else if (ev.id === 'rift_whisper') {
      const msg = this.rng.pick(WHISPERS);
      g.audio?.playExtra?.('frost_crack', { volume: 0.35, rate: 0.72 });
      g.ui?.showSubtitle?.(`Rift Whisper: "${msg}"`, 3.6);
    }
  }

  _endEvent() {
    const g = this.game;
    if (!this.active) return;
    const id = this.active.def.id;
    if (id === 'light_flicker' && this.baseSunIntensity !== null) {
      g.world.sun.intensity = this.baseSunIntensity;
      this.baseSunIntensity = null;
    }
    if (id === 'blizzard_gust' && g.scene.fog && this.baseFogNear !== null) {
      g.scene.fog.near = this.baseFogNear;
      g.scene.fog.far = this.baseFogFar;
      this.baseFogNear = this.baseFogFar = null;
    }
    this.active = null;
  }

  update(dt) {
    const g = this.game;
    if (g.state !== 'playing' || g.player.dead) {
      if (this.active) this._endEvent();
      return;
    }

    if (this.game.director.twist.active?.id === 'abyss') return; // a Blackout wave owns the fog and the sun

    if (this.active) {
      const a = this.active;
      a.t += dt;
      const frac = a.t / a.duration;
      if (a.def.id === 'light_flicker' && this.baseSunIntensity !== null) {
        const reduced = !!g.settings.reducedFlashing;
        const dip = reduced ? 0.78 : (Math.sin(a.t * 24) > 0.25 ? 0.32 : 0.85);
        g.world.sun.intensity = this.baseSunIntensity * dip;
      } else if (a.def.id === 'blizzard_gust' && g.scene.fog && this.baseFogNear !== null) {
        const env = Math.sin(Math.min(1, frac) * Math.PI);
        g.scene.fog.near = this.baseFogNear * (1 - 0.36 * env);
        g.scene.fog.far = this.baseFogFar * (1 - 0.32 * env);
      } else if (a.def.id === 'phantom_footsteps') {
        this.stepTick += dt;
        if (this.stepTick >= 0.42) {
          this.stepTick = 0;
          const behind = (g.player.yaw || 0) + Math.PI + this.rng.float(-0.6, 0.6);
          const pos = { x: g.player.pos.x + Math.sin(behind) * 5.5, y: g.player.pos.y, z: g.player.pos.z + Math.cos(behind) * 5.5 };
          g.audio?.playExtra?.('footstep_snow', { pos, volume: 0.7, rate: this.rng.float(0.9, 1.15) });
        }
      }
      if (a.t >= a.duration) this._endEvent();
      return;
    }

    this.checkTimer -= dt;
    if (this.checkTimer > 0) return;
    const isNightmare = g.getDifficulty().id === 'nightmare';
    this.checkTimer = isNightmare ? this.rng.float(14, 22) : this.rng.float(22, 34);
    if (!this.rng.chance(isNightmare ? 0.68 : 0.45)) return;

    const candidates = this._eligibleEvents();
    if (!candidates.length) return;
    const totalW = candidates.reduce((s, e) => s + e.weight, 0);
    let pick = this.rng.float(0, totalW);
    for (const ev of candidates) {
      pick -= ev.weight;
      if (pick <= 0) { this._startEvent(ev); break; }
    }
  }
}
