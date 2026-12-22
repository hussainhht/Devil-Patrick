import { disconnectOnEnd, noiseSource, sampleFallback, synthesize } from './synth.js';
import { EXTRA_SOUND_NAMES, synthesizeExtra } from './extraSynth.js';

export { synthesize, EXTRA_SOUND_NAMES };

export const SOUND_NAMES = Object.freeze([
  'footstep', 'footstep_road', 'jump', 'land', 'whoosh', 'whoosh_heavy', 'punch',
  'punch_heavy', 'slam', 'spin', 'splat', 'body_fall', 'scream', 'yelp', 'gasp',
  'police_whistle', 'baton_hit', 'player_hurt', 'devil_on', 'devil_off', 'combo',
  'challenge', 'ui_click', 'ui_hover', 'ui_back', 'game_over', 'bubble',
]);

const samples = {
  footstep: ['footstep_snow_002', 0.24],
  footstep_road: ['footstep_concrete_001', 0.27],
  punch: ['impactPunch_medium_000', 0.78],
  punch_heavy: ['impactPunch_heavy_003', 0.90],
  body_fall: ['impactSoft_heavy_001', 0.58],
  baton_hit: ['impactWood_medium_002', 0.64],
  ui_click: ['click_002', 0.42],
  ui_hover: ['tick_001', 0.20],
  ui_back: ['back_002', 0.38],
};
const intervals = {
  footstep: 0.06, footstep_road: 0.06, scream: 0.16, yelp: 0.10, gasp: 0.12,
  splat: 0.07, body_fall: 0.08, police_whistle: 0.24, ui_hover: 0.07,
  spin: 0.19, game_over: 0.8, bubble: 0.25,
};
// Brief music ducking (target gain, hold seconds) for high-impact stingers.
const duckCues = {
  devil_on: [0.52, 0.9],
  slam: [0.70, 0.35],
  challenge: [0.68, 0.5],
  game_over: [0.45, 1.2],
};
const tracks = { menu: 'daily-beetle', game: 'carefree' };

// Direct import.meta.env.BASE_URL reference so Vite statically substitutes './' for itch builds
// and '/' in dev, falling back to a relative path outside Vite.
const rawBase = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.BASE_URL : './';
const audioBase = rawBase && rawBase !== '' ? (rawBase.endsWith('/') ? rawBase : rawBase + '/') : './';
const audioRoot = audioBase + 'audio/';

const fadeSeconds = 1.5;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function smooth(param, target, now, seconds = 0.015) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(target, now, seconds);
}

function spatial(pos, listener, forward) {
  const dx = pos.x - listener.x;
  const dz = pos.z - listener.z;
  const horizontal = Math.hypot(dx, dz);
  const distance = Math.hypot(horizontal, pos.y - listener.y);
  return {
    gain: (1 - clamp((distance - 4) / 41, 0, 1)) ** 2,
    pan: clamp((forward.x * dz - forward.z * dx) / (horizontal || 1), -1, 1),
  };
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this._ready = false;
    this._muted = false;
    this.paused = false;
    this.volumes = { master: 0.85, sfx: 1, music: 1 };
    this.buffers = new Map();
    this.failed = [];
    this.voices = new Set();
    this.lastPlayed = new Map();
    this.unknown = new Set();
    this.played = 0;
    this.listener = { x: 0, y: 0, z: 0 };
    this.forward = { x: 0, z: -1 };
    this.track = null;
    this.musicUnsupported = false;
    this.decks = new Map();
    this.mood = 'normal';
    this.ambienceWanted = false;
    this.hiddenSuspended = Boolean(globalThis.document?.hidden);
    globalThis.document?.addEventListener('visibilitychange', () => this._syncVisibility());
  }

  get ready() { return this._ready; }
  get muted() { return this._muted; }

  async init() {
    this.initRequested = true;
    if (this.hiddenSuspended) return;
    if (this.initializing) return this.initializing;
    this.initializing = this._initialize();
    try {
      await this.initializing;
    } finally {
      this.initializing = null;
    }
  }

  async _initialize() {
    const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this.ctx) {
        const ctx = this.ctx = new AudioCtx();
        this.master = ctx.createGain();
        this.sfx = ctx.createGain();
        this.music = ctx.createGain();
        this.ambience = ctx.createGain();

        // Warm tone-shaping and headroom management across buses.
        this.musicFilter = ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.Q.value = 0.65;
        this.musicFilter.frequency.value = Math.min(20000, ctx.sampleRate / 2);

        this.musicDuck = ctx.createGain();
        this.musicDuck.gain.value = 1;

        this.sfxTone = ctx.createBiquadFilter();
        this.sfxTone.type = 'highshelf';
        this.sfxTone.frequency.value = 6500;
        this.sfxTone.gain.value = -2.5;

        const subFilter = ctx.createBiquadFilter();
        subFilter.type = 'highpass';
        subFilter.frequency.value = 28;
        subFilter.Q.value = 0.7;

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -10;
        compressor.knee.value = 12;
        compressor.ratio.value = 4.5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.14;

        this.musicFilter.connect(this.musicDuck).connect(this.music).connect(this.master);
        this.sfx.connect(this.sfxTone).connect(this.master);
        this.ambience.connect(this.master);
        this.master.connect(subFilter).connect(compressor).connect(ctx.destination);
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this._ready || this.hiddenSuspended || this.ctx.state !== 'running') return;
      this._ready = true;
      this._mix(true);
      for (const [name, [file]] of Object.entries(samples)) void this._load(name, file);
      this._applyMood();
      if (this.track) this._switchMusic(this.track);
      if (this.ambienceWanted) this.startAmbience();
    } catch {
      this._ready = false;
      if (this.ctx && this.ctx.state !== 'closed') await this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  async _load(name, file) {
    try {
      const response = await fetch(audioRoot + 'sfx/' + file + '.ogg');
      if (!response.ok) throw new Error('Sample unavailable');
      const buffer = await this.ctx.decodeAudioData(await response.arrayBuffer());
      let peak = 0;
      for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const data = buffer.getChannelData(ch);
        for (const value of data) peak = Math.max(peak, Math.abs(value));
      }
      if (!peak) throw new Error('Empty sample');
      this.buffers.set(name, { buffer, gain: samples[name][1] / peak });
    } catch {
      this.failed.push(name);
    }
  }

  setVolumes(values = {}) {
    for (const key of Object.keys(this.volumes)) {
      if (Number.isFinite(values?.[key])) this.volumes[key] = clamp(values[key], 0, 1);
    }
    this._mix();
  }

  setMuted(value) {
    if (this._muted === Boolean(value)) return;
    this._muted = Boolean(value);
    this._mix();
  }

  setPaused(value) {
    if (this.paused === Boolean(value)) return;
    this.paused = Boolean(value);
    this._mix();
    this._syncVisibility();
    this._scheduleBubble();
  }

  _syncVisibility() {
    // A game pause can outlast the hide that triggered it. Keep its suspension
    // until the player resumes, while preserving the usual visible pause mix.
    const suspend = Boolean(globalThis.document?.hidden) || (this.hiddenSuspended && this.paused);
    if (suspend === this.hiddenSuspended) return;
    this.hiddenSuspended = suspend;
    if (suspend) {
      this._scheduleBubble();
      for (const deck of this.decks.values()) {
        deck.resumePlayback ||= !deck.element.paused;
        this._pauseDeck(deck);
      }
      if (this.ctx) void this.ctx.suspend().catch(() => {});
    } else if (this.initRequested) {
      void this._restorePlayback();
    }
  }

  async _restorePlayback() {
    // Queue resume even when a preceding suspend has not settled yet.
    if (this.ctx) {
      try { await this.ctx.resume(); } catch { return; }
    }
    if (this.hiddenSuspended) return;
    if (!this.ready) await this.init();
    if (!this.ready || this.hiddenSuspended) return;
    for (const deck of this.decks.values()) {
      if (deck.resumePlayback) this._playDeck(deck);
    }
    if (this.pendingMusicChange) {
      this.pendingMusicChange = false;
      this._switchMusic(this.track);
    }
    if (this.ambienceWanted) this.startAmbience();
  }

  _mix(immediate = false) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const adjust = (bus, target) => {
      if (immediate) bus.gain.setValueAtTime(target, now);
      else smooth(bus.gain, target, now);
    };
    adjust(this.master, this.muted ? 0 : this.volumes.master);
    adjust(this.music, 0.20 * this.volumes.music * (this.paused ? 0.35 : 1));
    adjust(this.sfx, this.volumes.sfx);
    adjust(this.ambience, this.paused ? 0 : this.volumes.sfx);
  }

  _duckMusic(level, hold, now) {
    if (!this.musicDuck) return;
    const param = this.musicDuck.gain;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(level, now, 0.03);
    param.setTargetAtTime(1, now + hold, 0.28);
  }

  setListener(pos, forward) {
    if (pos && Number.isFinite(pos.x + pos.y + pos.z)) {
      this.listener.x = pos.x;
      this.listener.y = pos.y;
      this.listener.z = pos.z;
    }
    if (forward && Number.isFinite(forward.x + forward.z)) {
      this.forward.x = forward.x;
      this.forward.z = forward.z;
    }
    this.update();
    for (const voice of this.voices) {
      if (!voice.pos) continue;
      const { gain, pan } = spatial(voice.pos, this.listener, this.forward);
      smooth(voice.output.gain, gain * voice.level, this.ctx.currentTime);
      smooth(voice.panner.pan, pan, this.ctx.currentTime);
    }
  }

  play(name, opts = {}) {
    if (EXTRA_SOUND_NAMES.includes(name)) {
      this._play(name, opts, this.sfx, true);
      return;
    }
    if (!SOUND_NAMES.includes(name)) {
      if (!this.unknown.has(name)) {
        this.unknown.add(name);
        console.warn('Unknown sound', name);
      }
      return;
    }
    this._play(name, opts, this.sfx, false);
  }

  playExtra(name, opts = {}) {
    if (!EXTRA_SOUND_NAMES.includes(name)) return;
    this._play(name, opts, this.sfx, true);
  }

  _play(name, opts, bus, isExtra = false) {
    if (!this.ready || this.hiddenSuspended || this.ctx.state !== 'running' || this.muted) return;
    let output, panner;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      this.update();
      if (this.voices.size >= 24 || now - (this.lastPlayed.get(name) ?? -Infinity) < (intervals[name] ?? 0.045)) return;
      const rate = clamp(Number.isFinite(opts?.rate) ? opts.rate : 1, 0.25, 4) * (0.95 + Math.random() * 0.10);
      const level = clamp(Number.isFinite(opts?.volume) ? opts.volume : 1, 0, 1) * (0.90 + Math.random() * 0.10);
      const pos = opts?.pos ? { x: opts.pos.x, y: opts.pos.y, z: opts.pos.z } : null;
      const { gain, pan } = pos ? spatial(pos, this.listener, this.forward) : { gain: 1, pan: 0 };
      if (!(level * gain > 0)) return;
      output = ctx.createGain();
      output.gain.value = level * gain;
      if (pos) {
        panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        output.connect(panner).connect(bus);
      } else output.connect(bus);
      const sample = this.buffers.get(name);
      let duration;
      if (sample) {
        const source = ctx.createBufferSource();
        source.buffer = sample.buffer;
        source.playbackRate.value = rate;
        const trim = ctx.createGain();
        trim.gain.value = sample.gain;
        source.connect(trim).connect(output);
        disconnectOnEnd(source, trim);
        source.start(now);
        duration = sample.buffer.duration / rate;
      } else {
        const render = isExtra ? synthesizeExtra : (Object.hasOwn(samples, name) ? sampleFallback : synthesize);
        duration = render(ctx, output, name, now, { rate });
      }
      if (Object.hasOwn(duckCues, name)) {
        const [duckLevel, duckHold] = duckCues[name];
        this._duckMusic(duckLevel, duckHold, now);
      }
      this.voices.add({ end: now + duration + 0.01, pos, level, output, panner });
      this.lastPlayed.set(name, now);
      this.played++;
    } catch {
      output?.disconnect();
      panner?.disconnect();
    }
  }

  playMusic(track) {
    if (track !== null && !Object.hasOwn(tracks, track)) return;
    if (this.track === track) return;
    this.track = track;
    if (this.ready) {
      if (this.hiddenSuspended) this.pendingMusicChange = true;
      else this._switchMusic(track);
    }
  }

  _switchMusic(track) {
    if (this.musicUnsupported) return;
    if (track) {
      let deck = this.decks.get(track);
      if (!deck) {
        const element = new Audio();
        if (!element.canPlayType('audio/ogg; codecs="vorbis"')) {
          this._disableMusic();
          return;
        }
        element.loop = true;
        element.preservesPitch = false;
        element.src = audioRoot + 'music/' + tracks[track] + '.ogg';
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        const source = this.ctx.createMediaElementSource(element);
        source.connect(gain).connect(this.musicFilter);
        deck = { track, element, source, gain, from: 0, mid: 0, to: 0, start: 0, playRevision: 0 };
        this.decks.set(track, deck);
      }
      deck.element.playbackRate = this.mood === 'devil' ? 0.963 : 1;
      this._playDeck(deck);
    } else {
      for (const deck of this.decks.values()) this._fadeDeck(deck, 0);
    }
    this._tension();
  }

  _playDeck(deck) {
    deck.resumePlayback = false;
    const revision = ++deck.playRevision;
    void deck.element.play().then(() => {
      if (revision !== deck.playRevision || this.track !== deck.track) return;
      // Keep the outgoing music audible until its replacement can play.
      for (const other of this.decks.values()) {
        const target = other === deck ? 1 : 0;
        if (other.to !== target) this._fadeDeck(other, target);
      }
    }).catch((error) => {
      if (revision !== deck.playRevision || this.track !== deck.track) return;
      if (error.name === 'NotSupportedError') this._disableMusic();
      else this.playMusic(null);
    });
  }

  _pauseDeck(deck) {
    deck.playRevision++;
    deck.element.pause();
  }

  _disableMusic() {
    if (this.musicUnsupported) return;
    this.musicUnsupported = true;
    console.info('Ogg Vorbis music is unavailable. Continuing with sound effects and ambience.');
    for (const deck of this.decks.values()) {
      this._pauseDeck(deck);
      deck.source.disconnect();
      deck.gain.disconnect();
    }
    this.decks.clear();
    this._tension();
  }

  _fadeDeck(deck, target) {
    const now = this.ctx.currentTime;
    const u = clamp((now - deck.start) / fadeSeconds, 0, 1);
    const current = u <= 0.5
      ? deck.from + (deck.mid - deck.from) * (u * 2)
      : deck.mid + (deck.to - deck.mid) * ((u - 0.5) * 2);
    // Two-segment equal-power approximation avoids a mid-crossfade volume dip.
    const mid = current + (target - current) * (target > current ? 0.68 : 0.32);
    const param = deck.gain.gain;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(mid, now + fadeSeconds * 0.5);
    param.linearRampToValueAtTime(target, now + fadeSeconds);
    Object.assign(deck, { from: current, mid, to: target, start: now });
  }

  setMusicMood(mood) {
    if (this.mood === mood || !['normal', 'devil', 'danger'].includes(mood)) return;
    this.mood = mood;
    if (this.ready) this._applyMood();
  }

  _applyMood() {
    const devil = this.mood === 'devil';
    const now = this.ctx.currentTime;
    smooth(this.musicFilter.frequency, devil ? 1550 : Math.min(20000, this.ctx.sampleRate / 2), now, 0.16);
    smooth(this.musicFilter.Q, devil ? 0.85 : 0.65, now, 0.16);
    for (const { element } of this.decks.values()) element.playbackRate = devil ? 0.963 : 1;
    this._tension();
  }

  _tension() {
    const active = this.mood === 'danger' && this.track !== null && !this.musicUnsupported;
    if (active === Boolean(this.tension)) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (active) {
      const bass = ctx.createOscillator();
      const pulse = ctx.createOscillator();
      const depth = ctx.createGain();
      const tremolo = ctx.createGain();
      const gain = ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.value = 73.42;
      pulse.frequency.value = 2.6;
      depth.gain.value = 0.35;
      tremolo.gain.value = 0.65;
      gain.gain.value = 0;
      pulse.connect(depth).connect(tremolo.gain);
      bass.connect(tremolo).connect(gain).connect(this.music);
      disconnectOnEnd(bass, tremolo, gain);
      disconnectOnEnd(pulse, depth);
      gain.gain.setTargetAtTime(0.20, now, 0.18);
      bass.start();
      pulse.start();
      this.tension = { gain, bass, pulse };
    } else {
      const { gain, bass, pulse } = this.tension;
      smooth(gain.gain, 0, now, 0.10);
      bass.stop(now + 0.65);
      pulse.stop(now + 0.65);
      this.tension = null;
    }
  }

  setEnvironment(map = 'coral') {
    this.envMap = map;
    if (!this.ready || !this.bed) return;
    const now = this.ctx.currentTime;
    const freq = map === 'frozen' ? 520 : map === 'dark' ? 210 : 310;
    smooth(this.bed.filter.frequency, freq, now, 0.35);
  }

  startAmbience() {
    this.ambienceWanted = true;
    if (!this.ready || this.hiddenSuspended) return;
    if (this.bed) {
      this._scheduleBubble();
      return;
    }
    const ctx = this.ctx;
    const noise = noiseSource(ctx);
    const filter = ctx.createBiquadFilter();
    const tide = ctx.createOscillator();
    const depth = ctx.createGain();
    const gain = ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = this.envMap === 'frozen' ? 520 : this.envMap === 'dark' ? 210 : 310;
    filter.Q.value = 0.7;
    tide.frequency.value = 0.095;
    depth.gain.value = 115;
    gain.gain.value = 0;
    tide.connect(depth).connect(filter.frequency);
    noise.connect(filter).connect(gain).connect(this.ambience);
    disconnectOnEnd(noise, filter, gain);
    disconnectOnEnd(tide, depth);
    gain.gain.setTargetAtTime(0.14, ctx.currentTime, 0.19);
    tide.start();
    noise.start();
    this.bed = { gain, noise, tide, filter };
    this._scheduleBubble();
  }

  _scheduleBubble() {
    if (!this.bed || this.paused || this.hiddenSuspended) {
      clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
      return;
    }
    if (this.bubbleTimer != null) return;
    this.bubbleTimer = setTimeout(() => {
      this.bubbleTimer = null;
      this._play('bubble', { rate: 0.7 + Math.random() * 0.85, volume: 0.13 }, this.ambience);
      this._scheduleBubble();
    }, 1100 + Math.random() * 2200);
  }

  stopAmbience() {
    this.ambienceWanted = false;
    if (!this.bed) return;
    const now = this.ctx.currentTime;
    const { gain, noise, tide } = this.bed;
    smooth(gain.gain, 0, now, 0.055);
    noise.stop(now + 0.35);
    tide.stop(now + 0.35);
    this.bed = null;
    this._scheduleBubble();
  }

  update(dt) {
    if (!this.ready) return;
    // The audio clock freezes while hidden, including an outgoing track's fade.
    for (const deck of this.decks.values()) {
      if (this.track !== deck.track && !deck.element.paused && deck.to === 0 && this.ctx.currentTime >= deck.start + fadeSeconds) {
        this._pauseDeck(deck);
      }
    }
    for (const voice of this.voices) {
      if (voice.end > this.ctx.currentTime) continue;
      voice.output.disconnect();
      voice.panner?.disconnect();
      this.voices.delete(voice);
    }
  }

  getDebugInfo() {
    this.update();
    return {
      contextState: this.ctx?.state ?? 'uninitialized',
      hiddenSuspended: this.hiddenSuspended,
      bubbleScheduled: this.bubbleTimer != null,
      loadedSamples: this.buffers.size,
      failedSamples: [...this.failed],
      activeVoices: this.voices.size,
      playedCount: this.played,
    };
  }
}
