// Each context owns its noise buffer, including contexts used for offline rendering.
const noiseBuffers = new WeakMap();

// The source and its private processing nodes share an audio-clock lifetime.
export function disconnectOnEnd(source, ...nodes) {
  source.onended = () => {
    source.disconnect();
    for (const node of nodes) node.disconnect();
  };
}

export function noiseSource(ctx) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

const SAMPLE_FALLBACKS = {
  footstep: 'sand', footstep_road: 'heel', punch: 'knock', punch_heavy: 'thud',
  body_fall: 'flop', baton_hit: 'wood', ui_click: 'click', ui_hover: 'tick', ui_back: 'back',
};
const privateRecipes = new Set(Object.values(SAMPLE_FALLBACKS));

export function sampleFallback(ctx, destination, name, when, opts) {
  return render(ctx, destination, SAMPLE_FALLBACKS[name], when, opts);
}

export function synthesize(ctx, destination, name, when = ctx.currentTime, opts = {}) {
  if (Object.hasOwn(SAMPLE_FALLBACKS, name)) return 0;
  // The fallback recipes are private. Unknown public names produce no audio.
  if (privateRecipes.has(name)) return 0;
  return render(ctx, destination, name, when, opts);
}

function render(ctx, destination, name, when, { rate = 1, volume = 1 } = {}) {
  const pitch = Number.isFinite(rate) ? Math.max(0.25, Math.min(4, rate)) : 1;
  const level = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  if (level <= 0) return 0;
  const maxFreq = Math.max(100, ctx.sampleRate * 0.45);
  const freq = (hz) => Math.max(20, Math.min(maxFreq, hz));
  let duration = 0;

  function envelope(start, length, gain, attack, hold = 0) {
    const peak = Math.max(0.0001, gain * level);
    const att = Math.min(attack, length * 0.6);
    const sustainEnd = Math.min(start + length - 0.004, start + att + hold);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(peak, start + att);
    if (sustainEnd > start + att) env.gain.setValueAtTime(peak, sustainEnd);
    env.gain.exponentialRampToValueAtTime(0.00001, start + length - 0.002);
    env.gain.linearRampToValueAtTime(0, start + length);
    env.connect(destination);
    duration = Math.max(duration, start - when + length);
    return env;
  }

  function wobble(param, start, length, hz, depth) {
    const lfo = ctx.createOscillator();
    const amount = ctx.createGain();
    lfo.frequency.value = hz;
    amount.gain.value = depth * pitch;
    lfo.connect(amount).connect(param);
    disconnectOnEnd(lfo, amount);
    lfo.start(start);
    lfo.stop(start + length);
  }

  function tone(type, from, to, length, gain, offset = 0, attack = 0.006, vibrato = 0, vibHz = 9) {
    const start = when + offset;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq(from * pitch), start);
    osc.frequency.exponentialRampToValueAtTime(freq(to * pitch), start + length);
    if (vibrato) wobble(osc.frequency, start, length, vibHz, vibrato);
    const env = envelope(start, length, gain, attack);
    osc.connect(env);
    disconnectOnEnd(osc, env);
    osc.start(start);
    osc.stop(start + length);
  }

  function hiss(from, to, length, gain, offset = 0, attack = 0.005, q = 0.85) {
    const start = when + offset;
    const noise = noiseSource(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq(from * pitch), start);
    filter.frequency.exponentialRampToValueAtTime(freq(to * pitch), start + length);
    const env = envelope(start, length, gain, attack);
    noise.connect(filter).connect(env);
    disconnectOnEnd(noise, filter, env);
    noise.start(start, Math.random());
    noise.stop(start + length);
  }

  // A bent reed-like fundamental through two parallel vowel resonances.
  function vowel(from, apex, to, formants, length, gain, vibrato, offset = 0) {
    const start = when + offset;
    const reed = ctx.createOscillator();
    reed.type = 'sawtooth';
    reed.frequency.setValueAtTime(freq(from * pitch), start);
    reed.frequency.exponentialRampToValueAtTime(freq(apex * pitch), start + length * 0.28);
    reed.frequency.exponentialRampToValueAtTime(freq(to * pitch), start + length);
    wobble(reed.frequency, start, length, 12, vibrato);
    const env = envelope(start, length, gain, 0.018, length * 0.42);
    const filters = formants.map((hz) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq(hz);
      filter.Q.value = 3.2;
      reed.connect(filter).connect(env);
      return filter;
    });
    disconnectOnEnd(reed, env, ...filters);
    reed.start(start);
    reed.stop(start + length);
  }

  switch (name) {
    case 'jump':
      tone('triangle', 170, 570, 0.20, 0.34);
      tone('sine', 360, 920, 0.13, 0.11, 0.015, 0.01);
      hiss(820, 1950, 0.11, 0.09, 0, 0.022);
      break;
    case 'land': case 'flop':
      tone('sine', 128, 44, 0.18, 0.48);
      hiss(940, 220, 0.15, 0.32, 0, 0.005, 0.9);
      break;
    case 'whoosh':
      hiss(480, 2400, 0.19, 0.44, 0, 0.06, 1.05);
      tone('sine', 230, 95, 0.14, 0.11, 0.02, 0.025);
      break;
    case 'whoosh_heavy':
      hiss(1700, 220, 0.31, 0.60, 0, 0.085, 0.95);
      tone('triangle', 190, 58, 0.23, 0.26, 0.05, 0.035);
      break;
    case 'slam':
      tone('sine', 165, 36, 0.66, 0.58);
      tone('triangle', 310, 72, 0.14, 0.22, 0, 0.004);
      hiss(1350, 145, 0.40, 0.46, 0, 0.005, 0.85);
      hiss(640, 185, 0.20, 0.26, 0.085, 0.008, 0.9);
      tone('triangle', 92, 42, 0.24, 0.19, 0.095);
      break;
    case 'spin':
      for (let i = 0; i < 3; i++) {
        hiss(380 + i * 110, 2250, 0.21, 0.45, i * 0.185, 0.08, 1.1);
        tone('sine', 210 + i * 25, 320 + i * 25, 0.17, 0.08, i * 0.185 + 0.02, 0.04);
      }
      break;
    case 'splat':
      hiss(2150, 340, 0.19, 0.48, 0, 0.004, 1.15);
      for (let i = 0; i < 4; i++) {
        tone('sine', 480 + i * 125, 88 + i * 22, 0.095, 0.24, i * 0.038);
      }
      break;
    case 'scream':
      vowel(335, 710, 375, [860, 1540], 0.50, 0.54, 30);
      break;
    case 'yelp':
      vowel(355, 940, 560, [1100, 2320], 0.18, 0.52, 16);
      break;
    case 'gasp':
      hiss(1150, 3100, 0.115, 0.40, 0, 0.04, 1.0);
      vowel(178, 316, 274, [610, 1140], 0.15, 0.46, 4, 0.072);
      break;
    case 'police_whistle':
      for (const offset of [0, 0.21]) {
        tone('sine', 2060, 2310, 0.16, 0.22, offset, 0.012, 72, 28);
        tone('sine', 2210, 2450, 0.14, 0.07, offset + 0.01, 0.016, 40, 26);
      }
      break;
    case 'player_hurt':
      vowel(148, 170, 66, [390, 770], 0.25, 0.56, 6);
      tone('sine', 135, 56, 0.13, 0.22, 0, 0.005);
      break;
    case 'devil_on':
      tone('triangle', 44, 118, 1.06, 0.38, 0, 0.40);
      tone('triangle', 110, 146.8, 0.88, 0.15, 0.08, 0.28);
      tone('triangle', 165, 220, 0.82, 0.11, 0.12, 0.28);
      hiss(180, 1450, 0.86, 0.26, 0, 0.36, 0.95);
      vowel(70, 142, 58, [510, 1020], 0.84, 0.52, 17, 0.18);
      break;
    case 'devil_off':
      tone('triangle', 280, 48, 0.60, 0.36, 0, 0.03);
      hiss(1650, 240, 0.44, 0.34, 0.025, 0.075);
      break;
    case 'combo':
      tone('sine', 660, 990, 0.16, 0.34);
      tone('sine', 1320, 1980, 0.11, 0.12, 0.012);
      break;
    case 'challenge':
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
        tone('triangle', hz, hz, i === 3 ? 0.48 : 0.21, 0.34, i * 0.115);
        tone('sine', hz * 2, hz * 2, i === 3 ? 0.32 : 0.14, 0.09, i * 0.115 + 0.008);
      });
      break;
    case 'game_over':
      [233, 220, 196, 156].forEach((hz, i) => {
        vowel(hz * 1.045, hz, hz * (i === 3 ? 0.72 : 0.94),
          [430, 860], i === 3 ? 0.86 : 0.28, 0.50, i === 3 ? 5 : 1, i * 0.30);
      });
      break;
    case 'bubble':
      tone('sine', 430, 1300, 0.088, 0.30, 0, 0.008);
      break;
    case 'sand': case 'heel':
      hiss(name === 'sand' ? 1350 : 820, 310, 0.095, 0.30);
      tone('sine', 112, 56, 0.085, 0.18);
      break;
    case 'knock': case 'thud': case 'wood':
      hiss(name === 'wood' ? 2450 : 1450, 380, 0.13, 0.48);
      tone('triangle', name === 'wood' ? 340 : 155, name === 'thud' ? 42 : 74, 0.20, 0.46);
      break;
    case 'click': case 'tick': case 'back':
      tone('triangle', name === 'tick' ? 1360 : 820, name === 'back' ? 310 : 660, 0.08, 0.24);
      break;
  }
  return duration;
}
