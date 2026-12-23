// Phase 12: Additional procedural SFX cues for The Christmas Nightmare update.
// Kept separate from src/audio/synth.js so existing 27-sound audio-check.mjs assertions stay untouched.
import { disconnectOnEnd, noiseSource } from './synth.js';

export const EXTRA_SOUND_NAMES = Object.freeze([
  'coin', 'purchase', 'unlock', 'secret', 'npc_talk', 'bell_distant',
  'winter_wind', 'frost_crack', 'snowman_wake', 'gift_open', 'footstep_snow', 'error_buzz',
  'evolve_offer', 'evolve_take', 'fusion', 'zap', 'boom', 'slowmo',
]);

export function synthesizeExtra(ctx, destination, name, when = ctx.currentTime, { rate = 1, volume = 1 } = {}) {
  const pitch = Number.isFinite(rate) ? Math.max(0.25, Math.min(4, rate)) : 1;
  const level = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  if (level <= 0) return 0;
  const maxFreq = Math.max(100, ctx.sampleRate * 0.45);
  const freq = (hz) => Math.max(20, Math.min(maxFreq, hz));
  let duration = 0;

  function env(start, length, gain, attack = 0.008) {
    const peak = Math.max(0.0001, gain * level);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0, start);
    e.gain.linearRampToValueAtTime(peak, start + Math.min(attack, length * 0.5));
    e.gain.exponentialRampToValueAtTime(0.00001, start + length - 0.002);
    e.gain.linearRampToValueAtTime(0, start + length);
    e.connect(destination);
    duration = Math.max(duration, start - when + length);
    return e;
  }

  function tone(type, from, to, length, gain, offset = 0, attack = 0.006) {
    const start = when + offset;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq(from * pitch), start);
    osc.frequency.exponentialRampToValueAtTime(freq(to * pitch), start + length);
    const e = env(start, length, gain, attack);
    osc.connect(e);
    disconnectOnEnd(osc, e);
    osc.start(start);
    osc.stop(start + length);
  }

  function hiss(from, to, length, gain, offset = 0, attack = 0.02, q = 1.2) {
    const start = when + offset;
    const n = noiseSource(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq(from * pitch), start);
    f.frequency.exponentialRampToValueAtTime(freq(to * pitch), start + length);
    const e = env(start, length, gain, attack);
    n.connect(f).connect(e);
    disconnectOnEnd(n, f, e);
    n.start(start, Math.random());
    n.stop(start + length);
  }

  switch (name) {
    case 'coin':
      tone('sine', 987.77, 987.77, 0.09, 0.28, 0);
      tone('sine', 1318.51, 1318.51, 0.24, 0.30, 0.07);
      tone('triangle', 2637.02, 2637.02, 0.16, 0.08, 0.075);
      break;
    case 'purchase':
      [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
        tone('triangle', hz, hz * 1.005, i === 3 ? 0.42 : 0.16, 0.28, i * 0.065);
        tone('sine', hz * 2, hz * 2, 0.18, 0.10, i * 0.065 + 0.01);
      });
      break;
    case 'unlock':
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((hz, i) => {
        tone('triangle', hz, hz, i === 4 ? 0.55 : 0.20, 0.26, i * 0.085);
      });
      break;
    case 'secret':
      [440, 554.37, 659.25, 830.61, 1108.73].forEach((hz, i) => {
        tone('sine', hz, hz * 1.01, 0.38, 0.24, i * 0.09, 0.02);
        tone('triangle', hz * 0.5, hz * 0.5, 0.42, 0.12, i * 0.09, 0.02);
      });
      break;
    case 'npc_talk':
      tone('triangle', 340, 480, 0.08, 0.24, 0);
      tone('triangle', 460, 390, 0.09, 0.20, 0.07);
      tone('sine', 520, 610, 0.07, 0.14, 0.13);
      break;
    case 'bell_distant':
      // Metallic winter sleigh/church bell partials
      tone('sine', 587.33, 586, 1.35, 0.26, 0, 0.004);
      tone('sine', 1174.66, 1170, 0.95, 0.14, 0, 0.004);
      tone('sine', 1760, 1748, 0.65, 0.08, 0, 0.004);
      tone('sine', 2489, 2460, 0.42, 0.05, 0.01, 0.004);
      break;
    case 'winter_wind':
      hiss(260, 920, 1.4, 0.34, 0, 0.35, 2.2);
      hiss(840, 320, 1.4, 0.28, 0.65, 0.30, 1.8);
      break;
    case 'frost_crack':
      hiss(3200, 900, 0.14, 0.36, 0, 0.003, 2.4);
      tone('triangle', 1480, 620, 0.12, 0.18, 0.02);
      hiss(2400, 600, 0.18, 0.22, 0.09, 0.005, 1.9);
      break;
    case 'snowman_wake':
      tone('sawtooth', 145, 78, 0.42, 0.26, 0, 0.02);
      tone('sine', 1046.5, 740, 0.32, 0.20, 0.04, 0.01);
      hiss(1800, 420, 0.28, 0.30, 0, 0.01, 1.5);
      break;
    case 'gift_open':
      hiss(2600, 1100, 0.14, 0.32, 0, 0.004, 1.1);
      [659.25, 880, 1318.5].forEach((hz, i) => tone('sine', hz, hz * 1.02, 0.24, 0.25, 0.05 + i * 0.06));
      break;
    case 'footstep_snow':
      hiss(2600, 980, 0.10, 0.26, 0, 0.006, 1.6);
      tone('sine', 165, 82, 0.075, 0.12, 0);
      break;
    case 'evolve_offer':
      [392, 523.25, 783.99].forEach((hz, i) => { tone('sine', hz, hz * 1.5, 0.5, 0.16, i * 0.11, 0.05); tone('triangle', hz * 2, hz * 2, 0.3, 0.06, i * 0.11 + 0.05, 0.03); });
      hiss(500, 3200, 0.7, 0.10, 0, 0.3, 1.4);
      break;
    case 'evolve_take':
      tone('sawtooth', 110, 440, 0.34, 0.16, 0, 0.02);
      [523.25, 659.25, 987.77].forEach((hz, i) => tone('triangle', hz, hz * 1.01, 0.34, 0.24, 0.10 + i * 0.05));
      hiss(300, 4200, 0.3, 0.22, 0, 0.05, 1.1);
      break;
    case 'fusion':
      tone('sine', 62, 40, 0.9, 0.55, 0, 0.01);
      tone('sawtooth', 146.83, 587.33, 0.55, 0.15, 0, 0.05);
      [587.33, 880, 1174.66, 1760].forEach((hz, i) => tone('triangle', hz, hz, 0.7 - i * 0.08, 0.20, 0.32 + i * 0.06));
      hiss(200, 5200, 0.55, 0.26, 0, 0.3, 0.9);
      break;
    case 'zap':
      tone('sawtooth', 1900, 160, 0.13, 0.20, 0, 0.002);
      tone('square', 2600, 420, 0.07, 0.10, 0.02, 0.002);
      hiss(6200, 1500, 0.16, 0.34, 0, 0.002, 0.8);
      break;
    case 'boom':
      tone('sine', 150, 38, 0.42, 0.62, 0, 0.003);
      tone('triangle', 92, 46, 0.26, 0.26, 0.01, 0.003);
      hiss(1400, 120, 0.36, 0.46, 0, 0.003, 0.7);
      break;
    case 'slowmo':
      tone('sine', 420, 70, 0.75, 0.34, 0, 0.01);
      tone('triangle', 1318.5, 659.25, 0.5, 0.14, 0, 0.004);
      hiss(3600, 240, 0.7, 0.20, 0, 0.02, 1.6);
      break;
    case 'error_buzz':
      tone('sawtooth', 165, 132, 0.16, 0.22, 0, 0.006);
      tone('sawtooth', 140, 112, 0.18, 0.20, 0.09, 0.006);
      break;
  }
  return duration;
}
