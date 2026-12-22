// Centralized difficulty configuration (Easy, Normal, Hard, Nightmare).
// Pure module (no Three.js or DOM dependencies) so it is unit-testable in Node.

export const DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard', 'nightmare']);

export const DIFFICULTY_CONFIG = Object.freeze({
  easy: Object.freeze({
    id: 'easy',
    label: 'Easy',
    shortDesc: 'Relaxed patrols, softer hits, and extra healing pearls.',
    warning: '',
    hardFlag: false,
    xpMult: 0.8,
    coinMult: 0.75,
    enemyHp: 0.82,
    enemyDamage: 0.75,
    enemySpeed: 0.92,
    enemyCooldown: 1.18,
    enemyWindup: 1.12,
    playerHealMult: 1.25,
    patrolBubbles: false,
    bubbleCadenceMult: 1.0,
    fogNearMult: 1.1,
    fogFarMult: 1.1,
    lightMult: 1.05,
    hearingRange: 11,
    sightRange: 18,
    memorySec: 3.0,
    searchSec: 2.0,
    reactionDelay: 0.42,
    bossHp: 380,
    bossPulseDmg: 10,
    extraWaveSize: 0,
    smartAI: false,
  }),
  normal: Object.freeze({
    id: 'normal',
    label: 'Normal',
    shortDesc: 'Balanced arcade brawling. Dodge attacks and collect healing pearls.',
    warning: '',
    hardFlag: false,
    xpMult: 1.0,
    coinMult: 1.0,
    enemyHp: 1.0,
    enemyDamage: 1.0,
    enemySpeed: 1.0,
    enemyCooldown: 1.0,
    enemyWindup: 1.0,
    playerHealMult: 1.0,
    patrolBubbles: false,
    bubbleCadenceMult: 1.0,
    fogNearMult: 1.0,
    fogFarMult: 1.0,
    lightMult: 1.0,
    hearingRange: 15,
    sightRange: 23,
    memorySec: 5.0,
    searchSec: 3.2,
    reactionDelay: 0.25,
    bossHp: 450,
    bossPulseDmg: 13,
    extraWaveSize: 0,
    smartAI: false,
  }),
  hard: Object.freeze({
    id: 'hard',
    label: 'Hard',
    shortDesc: 'Tougher armored patrols, faster attacks, and sweeping patrol bubbles.',
    warning: 'Hard multiplies XP (1.35x) and Coins (1.5x).',
    hardFlag: true,
    xpMult: 1.35,
    coinMult: 1.5,
    enemyHp: 1.35,
    enemyDamage: 1.35,
    enemySpeed: 1.12,
    enemyCooldown: 0.82,
    enemyWindup: 0.88,
    playerHealMult: 0.9,
    patrolBubbles: true,
    bubbleCadenceMult: 1.0,
    fogNearMult: 0.94,
    fogFarMult: 0.92,
    lightMult: 0.95,
    hearingRange: 20,
    sightRange: 28,
    memorySec: 8.0,
    searchSec: 4.8,
    reactionDelay: 0.14,
    bossHp: 600,
    bossPulseDmg: 19,
    extraWaveSize: 1,
    smartAI: true,
  }),
  nightmare: Object.freeze({
    id: 'nightmare',
    label: 'Nightmare',
    shortDesc: 'Relentless hunters track sound & last-known positions through thick fog. Reduced healing, smarter flanks, 2.0x Coins & exclusive rewards.',
    warning: 'NIGHTMARE WARNING: Reduced visibility, sound-tracking AI, tighter healing, and lethal squads. Fair & beatable — earn 2.0x Coins & exclusive cosmetics!',
    hardFlag: true,
    xpMult: 1.75,
    coinMult: 2.0,
    enemyHp: 1.52,
    enemyDamage: 1.55,
    enemySpeed: 1.18,
    enemyCooldown: 0.74,
    enemyWindup: 0.82,
    playerHealMult: 0.65,
    patrolBubbles: true,
    bubbleCadenceMult: 0.78,
    fogNearMult: 0.56,
    fogFarMult: 0.50,
    lightMult: 0.74,
    hearingRange: 28,
    sightRange: 34,
    memorySec: 13.5,
    searchSec: 7.5,
    reactionDelay: 0.05,
    bossHp: 740,
    bossPulseDmg: 23,
    extraWaveSize: 2,
    smartAI: true,
  }),
});

export function normalizeDifficulty(value, hardFallback = false) {
  if (typeof value === 'string') {
    const s = value.toLowerCase();
    if (Object.hasOwn(DIFFICULTY_CONFIG, s)) return s;
    if (s === 'true') return 'hard';
    if (s === 'false') return 'normal';
  }
  if (typeof value === 'boolean') return value ? 'hard' : 'normal';
  return hardFallback ? 'hard' : 'normal';
}

export function getDifficultyConfig(input) {
  if (input && typeof input === 'object') {
    const id = normalizeDifficulty(input.difficulty, !!input.hard);
    return DIFFICULTY_CONFIG[id];
  }
  return DIFFICULTY_CONFIG[normalizeDifficulty(input)];
}

export function isHardOrHigher(input) {
  return getDifficultyConfig(input).hardFlag;
}

export function isNightmare(input) {
  return getDifficultyConfig(input).id === 'nightmare';
}
