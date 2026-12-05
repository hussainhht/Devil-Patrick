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
  let duration = 0;

  function envelope(start, length, gain, attack, hold = 0) {
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(gain * level, start + attack);
    env.gain.setValueAtTime(gain * level, start + attack + hold);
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

  function tone(type, from, to, length, gain, offset = 0, attack = 0.006, vibrato = 0) {
    const start = when + offset;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from * pitch, start);
    osc.frequency.exponentialRampToValueAtTime(to * pitch, start + length);
    if (vibrato) wobble(osc.frequency, start, length, 9, vibrato);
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
    filter.frequency.setValueAtTime(from * pitch, start);
    filter.frequency.exponentialRampToValueAtTime(to * pitch, start + length);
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
    reed.frequency.setValueAtTime(from * pitch, start);
    reed.frequency.exponentialRampToValueAtTime(apex * pitch, start + length * 0.28);
    reed.frequency.exponentialRampToValueAtTime(to * pitch, start + length);
    wobble(reed.frequency, start, length, 12, vibrato);
    const env = envelope(start, length, gain, 0.018, length * 0.44);
    const filters = formants.map((hz) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = 3;
      reed.connect(filter).connect(env);
      return filter;
    });
    disconnectOnEnd(reed, env, ...filters);
    reed.start(start);
    reed.stop(start + length);
  }

  switch (name) {
    case 'jump':
      tone('triangle', 165, 590, 0.21, 0.39);
      hiss(850, 2000, 0.12, 0.12, 0, 0.025);
      break;
    case 'land': case 'flop':
      tone('sine', 125, 47, 0.18, 0.51);
      hiss(1100, 260, 0.15, 0.44);
      break;
    case 'whoosh':
      hiss(550, 2800, 0.19, 0.6, 0, 0.065);
      break;
    case 'whoosh_heavy':
      hiss(1950, 230, 0.31, 0.85, 0, 0.095);
      tone('triangle', 180, 63, 0.22, 0.22, 0.055, 0.04);
      break;
    case 'slam':
      tone('sine', 155, 38, 0.68, 0.64);
      hiss(1500, 150, 0.4, 0.58);
      hiss(760, 290, 0.17, 0.32, 0.09);
      tone('triangle', 94, 43, 0.24, 0.21, 0.105);
      break;
    case 'spin':
      for (let i = 0; i < 3; i++) hiss(400 + i * 100, 2400, 0.22, 0.61, i * 0.185, 0.09);
      break;
    case 'splat':
      hiss(2500, 380, 0.19, 0.65);
      for (let i = 0; i < 4; i++) {
        tone('sine', 510 + i * 130, 90 + i * 24, 0.095, 0.29, i * 0.039);
      }
      break;
    case 'scream':
      vowel(335, 725, 390, [870, 1560], 0.52, 0.85, 33);
      break;
    case 'yelp':
      vowel(355, 960, 580, [1120, 2380], 0.18, 0.73, 17);
      break;
    case 'gasp':
      hiss(1150, 3300, 0.115, 0.57, 0, 0.042);
      vowel(178, 316, 276, [610, 1150], 0.15, 0.65, 4, 0.073);
      break;
    case 'police_whistle':
      for (const offset of [0, 0.21]) {
        tone('sine', 2080, 2330, 0.16, 0.28, offset, 0.014, 66);
        tone('sine', 2225, 2475, 0.14, 0.10, offset + 0.011, 0.018);
      }
      break;
    case 'player_hurt':
      vowel(152, 173, 68, [400, 790], 0.26, 0.79, 6);
      break;
    case 'devil_on':
      tone('triangle', 42, 112, 1.08, 0.39, 0, 0.43);
      hiss(160, 1240, 0.87, 0.30, 0, 0.39);
      vowel(69, 137, 61, [520, 1030], 0.85, 0.68, 17, 0.19);
      break;
    case 'devil_off':
      tone('triangle', 280, 52, 0.62, 0.42, 0, 0.035);
      hiss(1800, 280, 0.45, 0.48, 0.025, 0.08);
      break;
    case 'combo':
      tone('sine', 690, 1035, 0.16, 0.44);
      tone('sine', 1380, 2070, 0.09, 0.1);
      break;
    case 'challenge':
      [523, 659, 784, 1047].forEach((hz, i) => {
        tone('triangle', hz, hz, i === 3 ? 0.48 : 0.21, 0.43, i * 0.115);
        tone('sine', hz * 2, hz * 2, 0.14, 0.09, i * 0.115);
      });
      break;
    case 'game_over':
      [233, 220, 196, 156].forEach((hz, i) => {
        vowel(hz * 1.045, hz, hz * (i === 3 ? 0.72 : 0.94),
          [430, 870], i === 3 ? 0.87 : 0.28, 0.78, i === 3 ? 5 : 1, i * 0.30);
      });
      break;
    case 'bubble':
      tone('sine', 450, 1290, 0.095, 0.37, 0, 0.012);
      break;
    case 'sand': case 'heel':
      hiss(name === 'sand' ? 1400 : 850, 330, 0.1, 0.44);
      tone('sine', 114, 58, 0.09, 0.22);
      break;
    case 'knock': case 'thud': case 'wood':
      hiss(name === 'wood' ? 2600 : 1500, 390, 0.13, 0.61);
      tone('triangle', name === 'wood' ? 350 : 158, name === 'thud' ? 42 : 76, 0.2, 0.52);
      break;
    case 'click': case 'tick': case 'back':
      tone('triangle', name === 'tick' ? 1400 : 850, name === 'back' ? 320 : 680, 0.085, 0.31);
      break;
  }
  return duration;
}
