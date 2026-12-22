// Data-driven Item Shop & Cosmetic Catalog.
// Pure module (no Three.js or DOM dependencies) for clean unit testing and easy future expansion.

export const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'secret']);

export const RARITY_META = Object.freeze({
  common:    Object.freeze({ label: 'Common',    color: '#a8c2d8', bg: '#1d3452' }),
  uncommon:  Object.freeze({ label: 'Uncommon',  color: '#5be88b', bg: '#153d33' }),
  rare:      Object.freeze({ label: 'Rare',      color: '#52c8ff', bg: '#14385c' }),
  epic:      Object.freeze({ label: 'Epic',      color: '#c97dff', bg: '#311a54' }),
  legendary: Object.freeze({ label: 'Legendary', color: '#ffcb47', bg: '#4d3110' }),
  secret:    Object.freeze({ label: 'Secret',    color: '#ff5d9e', bg: '#4a1230' }),
});

// Active UI categories (future slots like 'accessories', 'trails', 'emotes' are supported by the schema
// without rendering empty tabs until items exist for them).
export const SHOP_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'all',       label: 'All Items' }),
  Object.freeze({ id: 'skins',     label: 'Skins' }),
  Object.freeze({ id: 'christmas', label: 'Christmas Collection' }),
  Object.freeze({ id: 'special',   label: 'Special & Exclusive' }),
  Object.freeze({ id: 'owned',     label: 'Owned' }),
]);

export const COLLECTIONS = Object.freeze(['classic', 'reef', 'christmas', 'abyss', 'secret']);

function item(def) {
  return Object.freeze({
    category: 'skins',
    slot: 'skin',
    currency: 'coins',
    availability: 'permanent',
    compatibility: Object.freeze(['coral', 'dark', 'frozen']),
    assetRef: def.id,
    previewRef: def.id,
    price: 0,
    unlockMethod: 'shop',
    unlockRequirement: def.price ? `${def.price} Coins` : 'Unlocked',
    collection: 'reef',
    ...def,
  });
}

export const CATALOG = Object.freeze([
  // ---------------- Classic & Reef Pass Skins (8) ----------------
  item({
    id: 'ember', name: 'Ember Star', rarity: 'common', collection: 'classic',
    unlockMethod: 'free', currency: 'xp', unlockRequirement: 'Default starter skin',
    description: 'The iconic masked sea-star brawler with crimson luchador mask and flame trunks.',
  }),
  item({
    id: 'pink', name: 'Pink Jelly', rarity: 'common', collection: 'classic',
    unlockMethod: 'free', currency: 'xp', unlockRequirement: 'Free starter skin',
    description: 'A bouncy axolotl-jelly brawler with feathery gill fronds and aqua wave shorts.',
  }),
  item({
    id: 'star', name: 'Rose Knight', rarity: 'uncommon', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 75, unlockRequirement: '75 XP (Reef Pass)',
    description: 'Five-ray celestial knight clad in midnight-navy armor and a fluttering cape.',
  }),
  item({
    id: 'tide', name: 'Tide Reef', rarity: 'uncommon', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 100, unlockRequirement: '100 XP (Reef Pass)',
    description: 'Hydro-crested reef wrestler forged in surging seafoam currents.',
  }),
  item({
    id: 'crab', name: 'Baron Brine', rarity: 'rare', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 200, unlockRequirement: '200 XP (Reef Pass)',
    description: 'Aristocratic merchant crab sporting a silk top hat, monocle, and heavy pincers.',
  }),
  item({
    id: 'gold', name: 'Gold Champ', rarity: 'rare', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 300, unlockRequirement: '300 XP (Reef Pass)',
    description: 'Crowned heavyweight champion in gilded obsidian trunks and ruby belt.',
  }),
  item({
    id: 'sponge', name: 'Kelp Scout', rarity: 'epic', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 350, unlockRequirement: '350 XP (Reef Pass)',
    description: 'Porous deep-sea diver equipped with brass diving yoke, twin tanks, and goggles.',
  }),
  item({
    id: 'squirrel', name: 'Orbit Acorn', rarity: 'epic', collection: 'classic',
    unlockMethod: 'xp', currency: 'xp', price: 550, unlockRequirement: '550 XP (Reef Pass)',
    description: 'Space-diver brawler in a pressurized glass astro-dome and orbital utility suit.',
  }),

  // ---------------- New Shop Skins: Common (3) ----------------
  item({
    id: 'coral_punk', name: 'Reef Punk', rarity: 'common', price: 140, collection: 'reef',
    description: 'Spiked sea-anemone mohawk, studded gauntlet cuffs, and checkered coral-alley shorts.',
  }),
  item({
    id: 'lifeguard', name: 'Baywatch Star', rarity: 'common', price: 180, collection: 'reef',
    description: 'Sun-shield visor, brass rescue whistle, and bright lifeguard stripe trunks.',
  }),
  item({
    id: 'sailor', name: 'Deckhand Swab', rarity: 'common', price: 220, collection: 'reef',
    description: 'Tilted white sailor cap, striped maritime neckerchief, and anchor-buckled shorts.',
  }),

  // ---------------- New Shop Skins: Uncommon (3) ----------------
  item({
    id: 'gingerbread', name: 'Gingerbread Brawler', rarity: 'uncommon', price: 320, collection: 'christmas',
    description: 'Freshly baked cookie warrior with piped icing trim, gumdrop buttons, and a festive bowtie.',
  }),
  item({
    id: 'elf_scrapper', name: 'Workshop Elf', rarity: 'uncommon', price: 380, collection: 'christmas',
    description: 'Pointed jingle-bell workshop cap, scalloped holly collar, and peppermint-striped trunks.',
  }),
  item({
    id: 'deep_diver', name: 'Abyssal Welder', rarity: 'uncommon', price: 440, collection: 'abyss',
    description: 'Riveted brass trench visor, twin shoulder floodlights, and hazard-striped pressure suit.',
  }),

  // ---------------- New Shop Skins: Rare (4) ----------------
  item({
    id: 'santa_devil', name: 'Krampus Claus', rarity: 'rare', price: 620, collection: 'christmas',
    description: 'Fur-trimmed crimson holiday hat pierced by twisted horns, frost beard, and sleigh-buckle belt.',
  }),
  item({
    id: 'frost_snowman', name: 'Frostbite Snowman', rarity: 'rare', price: 680, collection: 'christmas',
    description: 'Chilled snow-packed fighter wearing a battered top hat, coral-carrot nose, and knitted scarf.',
  }),
  item({
    id: 'phantom_reef', name: 'Spectral Wraith', rarity: 'rare', price: 760, collection: 'abyss',
    description: 'Ectoplasmic bioluminescent drifter crowned with a floating phantom halo and tattered drape.',
  }),
  item({
    id: 'cyber_star', name: 'Neon Striker', rarity: 'rare', price: 840, collection: 'reef',
    description: 'Glowing cyan telemetry visor, twin dorsal thruster fins, and circuit-grid combat shorts.',
  }),

  // ---------------- New Shop Skins: Epic (3) ----------------
  item({
    id: 'nutcracker', name: 'Iron Nutcracker', rarity: 'epic', price: 1100, collection: 'christmas',
    description: 'Tall gilded shako drum-major helm, braided regimental tunic, and toy-soldier epaulettes.',
  }),
  item({
    id: 'magma_lord', name: 'Molten Core', rarity: 'epic', price: 1280, collection: 'abyss',
    description: 'Cracked obsidian armor glowing with hydrothermal magma vents and jagged volcanic crest.',
  }),
  item({
    id: 'ice_monarch', name: 'Glacier Monarch', rarity: 'epic', price: 1450, collection: 'christmas',
    description: 'Crystalline ice-shard crown, frosted royal mantle, and jagged glacial gauntlets.',
  }),

  // ---------------- New Shop Skins: Legendary (2) ----------------
  item({
    id: 'void_reaper', name: 'Abyssal Sovereign', rarity: 'legendary', price: 1950, collection: 'abyss',
    description: 'Orbiting dark-matter halo ring, horned obsidian mask, and violet rune-etched war mantle.',
  }),
  item({
    id: 'celestial_star', name: 'Astral Nova', rarity: 'legendary', price: 2400, collection: 'reef',
    description: 'Radiant starlight tiara, twin golden constellation wings, and deep-space nebula trunks.',
  }),

  // ---------------- Secret & Achievement Exclusives (3 — NOT purchasable!) ----------------
  item({
    id: 'nightmare_king', name: 'Nightmare Sovereign', rarity: 'secret', price: 0,
    currency: 'achievement', unlockMethod: 'nightmare', collection: 'secret',
    unlockRequirement: 'Win Mission Mode or clear Wave 5 on Nightmare difficulty',
    description: 'Jagged crimson-obsidian crown, burning stare, and shadow mantle earned only by conquering Nightmare.',
  }),
  item({
    id: 'lost_relic', name: 'Echo of Coral', rarity: 'secret', price: 0,
    currency: 'secret', unlockMethod: 'secret', collection: 'secret',
    unlockRequirement: 'Meet The Lost Visitor and discover 5 secrets across maps',
    description: 'A dimensional anomaly humming between Coral Row and a brighter world that never fell.',
  }),
  item({
    id: 'holiday_spirit', name: 'Winter Legend', rarity: 'secret', price: 0,
    currency: 'secret', unlockMethod: 'secret', collection: 'christmas',
    unlockRequirement: 'Discover all 6 Hidden Christmas Presents in The Frozen Night',
    description: 'Crowned with an illuminated aurora star-tree crest and golden sleigh-bell regalia.',
  }),
]);

export const CATALOG_BY_ID = new Map(CATALOG.map((entry) => [entry.id, entry]));

export function getCatalogItem(id) {
  return typeof id === 'string' ? (CATALOG_BY_ID.get(id) ?? null) : null;
}

export function isShopPurchasable(entry) {
  return Boolean(entry && entry.unlockMethod === 'shop' && entry.currency === 'coins' && entry.price > 0);
}

export function filterCatalog(items, { category = 'all', rarity = 'all', collection = 'all', ownedFn = null } = {}) {
  return items.filter((it) => {
    if (category === 'skins' && it.category !== 'skins') return false;
    if (category === 'christmas' && it.collection !== 'christmas') return false;
    if (category === 'special' && !['secret', 'nightmare', 'achievement', 'xp'].includes(it.unlockMethod) && it.rarity !== 'legendary') return false;
    if (category === 'owned' && ownedFn && !ownedFn(it.id)) return false;
    if (rarity !== 'all' && it.rarity !== rarity) return false;
    if (collection !== 'all' && it.collection !== collection) return false;
    return true;
  });
}
