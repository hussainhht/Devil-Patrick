# Data-Driven Item & Cosmetic System Architecture

## Separation of Concerns
1. **Catalog (`src/game/Catalog.js`):** Pure frozen item definitions. Adding a new cosmetic requires adding a data entry here and referencing its skin/asset definition in `src/characters/skins.js` (+ optional accessory geometry in `src/characters/skinGeometries.js`).
2. **Persistence & Economy (`src/game/Profile.js`):** Owns `coins`, `ownedItems`, `equipped` slots (`{ skin, accessory, trail, emote }`), `claimedRewards`, `secrets`, `presents`, `achievements`, and `stats`.
3. **3D Appearance (`src/characters/PatrickModel.js`, `skins.js`, `skinGeometries.js`):** Reads skin configuration (`silhouette`, `accessory`, palette, trunks texture) without altering collision radius, height, or combat hitboxes.
4. **Shop & Inventory UI (`src/ui/Shop.js`):** Consumes `Catalog` + `Profile` + live renderer preview; renders only active populated categories (`All`, `Skins`, `Christmas`, `Special`, `Owned`) while the underlying schema supports `accessory`, `trail`, and `emote` slots for future updates.

## Item Definition Schema
```js
{
  id: 'santa_devil',
  name: 'Krampus Claus',
  description: 'A fur-trimmed festive menace crowned with twisted holiday horns.',
  category: 'skins',           // 'skins' | (future: 'accessories' | 'trails' | 'emotes')
  slot: 'skin',                // equipment slot
  rarity: 'rare',              // 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'secret'
  price: 650,                  // Coin cost (0 for XP / achievement / secret exclusives)
  currency: 'coins',           // 'coins' | 'xp' | 'achievement' | 'secret'
  assetRef: 'santa_devil',     // Skin ID in SKIN_CONFIGS
  previewRef: 'santa_devil',   // Live 3D preview ID
  unlockMethod: 'shop',        // 'free' | 'xp' | 'shop' | 'achievement' | 'secret' | 'nightmare'
  unlockRequirement: '650 Coins',
  availability: 'permanent',   // 'permanent' | 'seasonal_permanent'
  compatibility: ['coral', 'dark', 'frozen'],
  collection: 'christmas',     // 'classic' | 'reef' | 'christmas' | 'abyss' | 'secret'
}
```
