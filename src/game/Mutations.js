// Evolution data and pure rules (no DOM / three.js, unit-testable in Node).
// A run-only build system: pick one of three mutations after every wave or beacon, stack each to
// level 3, and own both halves of a pair to trigger a Fusion.

export const MAX_LEVEL = 3;
export const APEX_AT = 6; // total mutation levels that trigger Apex Form

/** v[level - 1] is the tuning value for that level. */
export const MUTATIONS = Object.freeze([
  { id: 'storm', icon: '⚡', name: 'Storm Knuckles', color: 0x7df9ff, v: [2, 3, 5], text: (n) => `Punches arc lightning to ${n} nearby fish` },
  { id: 'vent', icon: '🌋', name: 'Vent Slam', color: 0xff7a2f, v: [4, 6, 9], text: (n) => `Belly slam erupts ${n} fiery geysers` },
  { id: 'urchin', icon: '🦔', name: 'Urchin Guard', color: 0xc08bff, v: [2, 3, 5], text: (n) => `${n} spiked urchins orbit and shred fish` },
  { id: 'leech', icon: '💗', name: 'Leech Kiss', color: 0xff5c93, v: [6, 10, 15], text: (n) => `Every KO heals ${n} HP` },
  { id: 'pop', icon: '💥', name: 'Pop Goes the Fish', color: 0xffd23f, v: [22, 34, 50], text: (n) => `KO'd fish explode for ${n} damage` },
  { id: 'frost', icon: '❄️', name: 'Cold Current', color: 0xa8ecff, v: [1.8, 2.6, 3.6], text: (n) => `Star Spin freezes fish for ${n}s` },
  { id: 'vortex', icon: '🌀', name: 'Whirlpool', color: 0x35e0c2, v: [5.5, 7, 9], text: (n) => `Star Spin drags in fish from ${n}m` },
  { id: 'ink', icon: '🦑', name: 'Ink Decoy', color: 0x9a6bff, v: [30, 45, 65], text: (n) => `Dodging drops an ink bomb for ${n} damage` },
  { id: 'titan', icon: '👊', name: 'Titan Mitt', color: 0xffa25c, v: [35, 70, 120], text: (n) => `Haymaker reaches further, +${n}% damage` },
].map(Object.freeze));

export const FUSIONS = Object.freeze([
  { id: 'maelstrom', icon: '🌩️', name: 'MAELSTROM', needs: ['storm', 'vortex'], color: 0x8fffff, text: 'Whirlpool calls lightning on every fish it drags' },
  { id: 'thermal', icon: '🧊', name: 'THERMAL SHOCK', needs: ['vent', 'frost'], color: 0xffc9a0, text: 'Slamming frozen fish shatters them for triple damage' },
  { id: 'bloodmoon', icon: '🌕', name: 'BLOOD MOON', needs: ['leech', 'pop'], color: 0xff5470, text: 'Explosions grow wider and heal you per fish hit' },
  { id: 'kraken', icon: '🐙', name: 'KRAKEN INK', needs: ['ink', 'urchin'], color: 0xb07dff, text: 'Ink bombs drag fish in and burst twice as wide' },
  { id: 'thunderfist', icon: '🔱', name: 'THUNDERFIST', needs: ['titan', 'storm'], color: 0xffe37a, text: 'Haymaker fires a shockwave down the street' },
].map(Object.freeze));

export const MUTATION_BY_ID = new Map(MUTATIONS.map((m) => [m.id, m]));

export const value = (levels, id) => {
  const lv = levels.get(id) || 0;
  return lv ? MUTATION_BY_ID.get(id).v[lv - 1] : 0;
};

export const totalLevels = (levels) => [...levels.values()].reduce((a, b) => a + b, 0);

export const activeFusions = (levels) => FUSIONS.filter((f) => f.needs.every((id) => levels.get(id) > 0));

/** The fusion that taking `id` now would complete, or null. */
export function fusionUnlockedBy(levels, id) {
  if (levels.get(id) > 0) return null;
  return FUSIONS.find((f) => f.needs.includes(id) && f.needs.every((n) => n === id || levels.get(n) > 0)) || null;
}

/**
 * Roll `count` distinct mutations that are not maxed out. Mutations that would complete a fusion are
 * weighted up, so builds tend to come together. `random` returns a float in [0, 1).
 */
export function rollOffer(levels, random, count = 3) {
  const pool = MUTATIONS.filter((m) => (levels.get(m.id) || 0) < MAX_LEVEL)
    .map((m) => ({ m, w: fusionUnlockedBy(levels, m.id) ? 2.4 : levels.get(m.id) ? 1.3 : 1 }));
  const out = [];
  while (out.length < count && pool.length) {
    let pick = random() * pool.reduce((s, e) => s + e.w, 0), i = 0;
    while (i < pool.length - 1 && (pick -= pool[i].w) > 0) i++;
    out.push(pool.splice(i, 1)[0].m);
  }
  return out;
}

// ---------------------------------------------------------------- enemy adaptation
/** Raiders adapt too: from wave 3 some arrive with one of these traits. */
export const TRAITS = Object.freeze({
  giant: Object.freeze({ id: 'giant', label: 'GIANT', color: 0xff5a4d, hp: 1.7, speed: 0.86, scale: 1.32 }),
  swift: Object.freeze({ id: 'swift', label: 'SWIFT', color: 0x5dff9b, hp: 0.8, speed: 1.32, scale: 0.9 }),
  volatile: Object.freeze({ id: 'volatile', label: 'VOLATILE', color: 0xffb02e, hp: 1, speed: 1.05, scale: 1.05 }),
});
const TRAIT_ORDER = ['swift', 'volatile', 'giant'];

/** Traits for a raid of `size` fish: none before wave 3, then one more every two waves (at most half + 1). */
export function raidTraits(wave, size) {
  const n = wave < 3 ? 0 : Math.min(Math.floor(size / 2) + 1, 1 + Math.floor((wave - 3) / 2));
  return Array.from({ length: size }, (_, i) => (i < n ? TRAIT_ORDER[(wave + i) % TRAIT_ORDER.length] : null));
}
