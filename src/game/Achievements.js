// Persistent achievement system with progress tracking, hidden achievements, and one-time rewards.
// Pure module (no Three.js or DOM dependencies).

export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({
    id: 'first_victory', name: 'Reef Conqueror', icon: '🏆',
    description: 'Win a Mission Mode run on any map.',
    hidden: false, coinReward: 80, xpReward: 30, target: 1,
    current: (p) => p.stats.victories,
  }),
  Object.freeze({
    id: 'first_purchase', name: 'Window Shopper No More', icon: '🛍️',
    description: 'Purchase your first cosmetic item from the Item Shop.',
    hidden: false, coinReward: 50, xpReward: 15, target: 1,
    current: (p) => p.stats.purchases,
  }),
  Object.freeze({
    id: 'first_equip', name: 'Fresh Shell', icon: '✨',
    description: 'Equip a different skin in the Shop or Inventory.',
    hidden: false, coinReward: 40, xpReward: 10, target: 1,
    current: (p) => p.stats.skinChanges,
  }),
  Object.freeze({
    id: 'collector_5', name: 'Wardrobe Raider', icon: '👑',
    description: 'Own 5 cosmetics from the Item Shop.',
    hidden: false, coinReward: 120, xpReward: 35, target: 5,
    current: (p) => p.stats.purchases,
  }),
  Object.freeze({
    id: 'first_secret', name: 'Curiosity Pays', icon: '🔍',
    description: 'Discover your first hidden secret on any map.',
    hidden: false, coinReward: 60, xpReward: 20, target: 1,
    current: (p) => p.secrets.size,
  }),
  Object.freeze({
    id: 'lost_visitor', name: 'A Familiar Stranger', icon: '🧽',
    description: 'Speak with The Lost Visitor on Coral Row.',
    hidden: false, coinReward: 60, xpReward: 20, target: 1,
    current: (p) => (p.visitorTalks > 0 ? 1 : 0),
  }),
  Object.freeze({
    id: 'coral_clear', name: 'Coral Row Champion', icon: '🪸',
    description: 'Complete Mission Mode on Coral Row.',
    hidden: false, coinReward: 75, xpReward: 25, target: 1,
    current: (p) => p.stats.perMap.coral.victories,
  }),
  Object.freeze({
    id: 'dark_clear', name: 'Light in the Trench', icon: '🌑',
    description: 'Complete Mission Mode in The Dark.',
    hidden: false, coinReward: 100, xpReward: 35, target: 1,
    current: (p) => p.stats.perMap.dark.victories,
  }),
  Object.freeze({
    id: 'frozen_clear', name: 'Silent Night Survivor', icon: '❄️',
    description: 'Defeat the Frost Regent in The Frozen Night.',
    hidden: false, coinReward: 120, xpReward: 40, target: 1,
    current: (p) => p.stats.perMap.frozen.victories,
  }),
  Object.freeze({
    id: 'infinite_wave_5', name: 'Tide Breaker', icon: '🌊',
    description: 'Clear Wave 5 in Infinite Play on any map.',
    hidden: false, coinReward: 90, xpReward: 30, target: 5,
    current: (p) => p.maxWave(),
  }),
  Object.freeze({
    id: 'infinite_wave_10', name: 'Endless Menace', icon: '🔱',
    description: 'Clear Wave 10 in Infinite Play on any map.',
    hidden: false, coinReward: 180, xpReward: 60, target: 10,
    current: (p) => p.maxWave(),
  }),
  Object.freeze({
    id: 'survivor_5m', name: 'Five Minutes of Chaos', icon: '⏱️',
    description: 'Survive for 5 minutes in a single match.',
    hidden: false, coinReward: 85, xpReward: 25, target: 300,
    current: (p) => Math.floor(p.stats.longestSurvival),
  }),
  Object.freeze({
    id: 'brawler_100', name: 'Century Knockout', icon: '🥊',
    description: 'Defeat 100 enemies across all matches.',
    hidden: false, coinReward: 100, xpReward: 30, target: 100,
    current: (p) => p.stats.defeats,
  }),
  Object.freeze({
    id: 'presents_3', name: 'Early Unwrapper', icon: '🎁',
    description: 'Find 3 Hidden Christmas Presents in The Frozen Night.',
    hidden: false, coinReward: 75, xpReward: 25, target: 3,
    current: (p) => p.presents.size,
  }),
  Object.freeze({
    id: 'presents_all', name: 'Winter Legend', icon: '🎄',
    description: 'Find all 6 Hidden Christmas Presents in The Frozen Night.',
    hidden: false, coinReward: 180, xpReward: 50, target: 6,
    unlockSkin: 'holiday_spirit',
    current: (p) => p.presents.size,
  }),
  Object.freeze({
    id: 'secrets_5', name: 'Between Worlds', icon: '🌀',
    description: 'Meet The Lost Visitor and uncover 5 secrets across maps.',
    hidden: false, coinReward: 160, xpReward: 50, target: 5,
    unlockSkin: 'lost_relic',
    current: (p) => (p.visitorTalks > 0 ? Math.min(5, p.secrets.size) : Math.min(4, p.secrets.size)),
    check: (p) => p.visitorTalks > 0 && p.secrets.size >= 5,
  }),
  Object.freeze({
    id: 'all_map_secrets', name: 'Master Cartographer', icon: '🗺️',
    description: 'Discover all secrets on any single map.',
    hidden: false, coinReward: 150, xpReward: 45, target: 1,
    current: (p) => {
      const coral = ['coral_visitor', 'coral_switches', 'coral_bottle', 'coral_bell'].every((id) => p.secrets.has(id));
      const dark = ['dark_obelisk', 'dark_sub_log', 'dark_whisper_alcove', 'dark_echo_portal'].every((id) => p.secrets.has(id));
      const frozen = ['frozen_vault', 'frozen_cabin_note', 'frozen_lake_relic', 'frozen_tree_chime', 'frozen_secret_ending_altar'].every((id) => p.secrets.has(id));
      return (coral || dark || frozen) ? 1 : 0;
    },
  }),
  Object.freeze({
    id: 'nightmare_conqueror', name: 'Nightmare Sovereign', icon: '💀',
    description: 'Win Mission Mode or clear Wave 5 on Nightmare difficulty.',
    hidden: false, coinReward: 200, xpReward: 80, target: 1,
    unlockSkin: 'nightmare_king',
    current: (p) => (p.stats.nightmareVictories > 0 || p.bestNightmareWave() >= 5 ? 1 : 0),
  }),
  Object.freeze({
    id: 'rare_fashion', name: 'Abyssal Prestige', icon: '💎',
    description: 'Own an Epic or Legendary cosmetic from the Item Shop.',
    hidden: false, coinReward: 100, xpReward: 30, target: 1,
    current: (p) => (p.hasHighTierCosmetic() ? 1 : 0),
  }),
  Object.freeze({
    id: 'shattered_snowglobe', name: 'The Shattered Snowglobe', icon: '🔮',
    description: 'Uncover the truth behind the rift and trigger the secret ending in The Frozen Night.',
    hidden: true, coinReward: 200, xpReward: 75, target: 1,
    current: (p) => (p.stats.secretEndings > 0 ? 1 : 0),
  }),
]);

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function getAchievementProgress(ach, profile) {
  const done = profile.achievements.has(ach.id);
  const raw = Math.max(0, Number(ach.current(profile)) || 0);
  const current = done ? ach.target : Math.min(ach.target, raw);
  const met = ach.check ? Boolean(ach.check(profile)) : raw >= ach.target;
  return { current, target: ach.target, done, met };
}

/**
 * Evaluate all achievements against `profile`, committing newly earned ones idempotently.
 * Returns array of newly unlocked achievement definitions.
 */
export function evaluateAchievements(profile) {
  const unlockedNow = [];
  for (const ach of ACHIEVEMENTS) {
    if (profile.achievements.has(ach.id)) continue;
    const { met } = getAchievementProgress(ach, profile);
    if (!met) continue;
    if (profile.unlockAchievement(ach)) {
      unlockedNow.push(ach);
    }
  }
  return unlockedNow;
}
