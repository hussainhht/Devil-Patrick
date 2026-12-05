import { noiseSource, sampleFallback, synthesize } from './synth.js';

export { synthesize };

export const SOUND_NAMES = Object.freeze([
  'footstep', 'footstep_road', 'jump', 'land', 'whoosh', 'whoosh_heavy', 'punch',
  'punch_heavy', 'slam', 'spin', 'splat', 'body_fall', 'scream', 'yelp', 'gasp',
  'police_whistle', 'baton_hit', 'player_hurt', 'devil_on', 'devil_off', 'combo',
  'challenge', 'ui_click', 'ui_hover', 'ui_back', 'game_over', 'bubble',
]);

const samples = {
  footstep: ['footstep_snow_002', 0.28],
  footstep_road: ['footstep_concrete_001', 0.32],
  punch: ['impactPunch_medium_000', 0.82],
  punch_heavy: ['impactPunch_heavy_003', 0.94],
  body_fall: ['impactSoft_heavy_001', 0.67],
  baton_hit: ['impactWood_medium_002', 0.70],
  ui_click: ['click_002', 0.47],
  ui_hover: ['tick_001', 0.25],
  ui_back: ['back_002', 0.42],
};
const intervals = {
  footstep: 0.06, footstep_road: 0.06, scream: 0.16, gasp: 0.12,
  police_whistle: 0.24, ui_hover: 0.07, spin: 0.19, game_over: 0.8,
};
const tracks = { menu: 'daily-beetle', game: 'carefree' };
const audioRoot = (import.meta.env?.BASE_URL ?? '/') + 'audio/';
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
    this.musicRevision = 0;
    this.decks = new Map();
    this.mood = 'normal';
    this.ambienceWanted = false;
  }

  get ready() { return this._ready; }
  get muted() { return this._muted; }

  async init() {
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
        this.musicFilter = ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.Q.value = 0.65;
        this.musicFilter.frequency.value = Math.min(20000, ctx.sampleRate / 2);
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -9;
        compressor.knee.value = 9;
        compressor.ratio.value = 5;
        this.musicFilter.connect(this.music).connect(this.master);
        this.sfx.connect(this.master);
        this.ambience.connect(this.master);
        this.master.connect(compressor).connect(ctx.destination);
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      if (this._ready || this.ctx.state !== 'running') return;
      this._ready = true;
      this._mix(true);
      for (const [name, [file]] of Object.entries(samples)) void this._load(name, file);
      this._applyMood();
      if (this.track) void this._switchMusic(this.track, ++this.musicRevision);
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
    if (!SOUND_NAMES.includes(name)) {
      if (!this.unknown.has(name)) {
        this.unknown.add(name);
        console.warn('Unknown sound', name);
      }
      return;
    }
    this._play(name, opts, this.sfx);
  }

  _play(name, opts, bus) {
    if (!this.ready || this.ctx.state !== 'running' || this.muted) return;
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
        source.start(now);
        duration = sample.buffer.duration / rate;
      } else {
        const render = Object.hasOwn(samples, name) ? sampleFallback : synthesize;
        duration = render(ctx, output, name, now, { rate });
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
    if (this.ready) void this._switchMusic(track, ++this.musicRevision);
  }

  async _switchMusic(track, revision) {
    try {
      if (track) {
        let deck = this.decks.get(track);
        if (!deck) {
          const element = new Audio(audioRoot + 'music/' + tracks[track] + '.ogg');
          element.loop = true;
          element.preservesPitch = false;
          const gain = this.ctx.createGain();
          gain.gain.value = 0;
          this.ctx.createMediaElementSource(element).connect(gain).connect(this.musicFilter);
          deck = { element, gain, from: 0, to: 0, start: 0 };
          this.decks.set(track, deck);
        }
        clearTimeout(deck.timer);
        deck.element.playbackRate = this.mood === 'devil' ? 0.963 : 1;
        await deck.element.play();
        if (revision !== this.musicRevision) return;
      }
      for (const [key, deck] of this.decks) this._fadeDeck(deck, key === track ? 1 : 0);
      this._tension();
    } catch {
      if (revision === this.musicRevision) {
        this.track = null;
        for (const deck of this.decks.values()) this._fadeDeck(deck, 0);
        this._tension();
      }
    }
  }

  _fadeDeck(deck, target) {
    clearTimeout(deck.timer);
    const now = this.ctx.currentTime;
    const current = deck.from + (deck.to - deck.from) * clamp((now - deck.start) / fadeSeconds, 0, 1);
    const param = deck.gain.gain;
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(target, now + fadeSeconds);
    Object.assign(deck, { from: current, to: target, start: now });
    if (!target) deck.timer = setTimeout(() => deck.element.pause(), fadeSeconds * 1000 + 30);
  }

  setMusicMood(mood) {
    if (this.mood === mood || !['normal', 'devil', 'danger'].includes(mood)) return;
    this.mood = mood;
    if (this.ready) this._applyMood();
  }

  _applyMood() {
    const devil = this.mood === 'devil';
    smooth(this.musicFilter.frequency, devil ? 1550 : Math.min(20000, this.ctx.sampleRate / 2), this.ctx.currentTime, 0.16);
    for (const { element } of this.decks.values()) element.playbackRate = devil ? 0.963 : 1;
    this._tension();
  }

  _tension() {
    const active = this.mood === 'danger' && this.track !== null;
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
      pulse.frequency.value = 2.3;
      depth.gain.value = 0.4;
      tremolo.gain.value = 0.6;
      gain.gain.value = 0;
      pulse.connect(depth).connect(tremolo.gain);
      bass.connect(tremolo).connect(gain).connect(this.music);
      gain.gain.setTargetAtTime(0.17, now, 0.18);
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

  startAmbience() {
    this.ambienceWanted = true;
    if (!this.ready || this.bed) return;
    const ctx = this.ctx;
    const noise = noiseSource(ctx);
    const filter = ctx.createBiquadFilter();
    const tide = ctx.createOscillator();
    const depth = ctx.createGain();
    const gain = ctx.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = 370;
    filter.Q.value = 0.65;
    tide.frequency.value = 0.095;
    depth.gain.value = 145;
    gain.gain.value = 0;
    tide.connect(depth).connect(filter.frequency);
    noise.connect(filter).connect(gain).connect(this.ambience);
    gain.gain.setTargetAtTime(0.22, ctx.currentTime, 0.19);
    tide.start();
    noise.start();
    this.bed = { gain, noise, tide };
    const bubble = () => {
      if (!this.bed) return;
      if (!this.paused) this._play('bubble', { rate: 0.65 + Math.random(), volume: 0.18 }, this.ambience);
      this.bubbleTimer = setTimeout(bubble, 900 + Math.random() * 2500);
    };
    this.bubbleTimer = setTimeout(bubble, 800 + Math.random() * 1000);
  }

  stopAmbience() {
    this.ambienceWanted = false;
    if (!this.bed) return;
    clearTimeout(this.bubbleTimer);
    const now = this.ctx.currentTime;
    const { gain, noise, tide } = this.bed;
    smooth(gain.gain, 0, now, 0.055);
    noise.stop(now + 0.35);
    tide.stop(now + 0.35);
    this.bed = null;
  }

  update(dt) {
    if (!this.ready) return;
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
      loadedSamples: this.buffers.size,
      failedSamples: [...this.failed],
      activeVoices: this.voices.size,
      playedCount: this.played,
    };
  }
}
