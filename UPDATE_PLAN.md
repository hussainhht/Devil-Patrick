# Devil Patrick: The Christmas Nightmare — Master Update Plan

## Vision & Compatibility Guarantee
Deliver a cohesive, official-feeling major content expansion for **Devil Patrick** while preserving 100% of existing maps (`Coral Row`, `The Dark`), modes (`Mission Mode`, `Infinite Play`), 8 classic skins, Reef Pass, Skill Tree, mobile touch controls, save files (`coral-row-profile-v1`), and all 88 existing unit tests + Playwright E2E checks.

## Execution Phases

1. **Phase 0 — Complete Game Audit & Foundation**
   - Audit codebase, establish baseline benchmarks (`GAME_AUDIT.md`), create `christmas-nightmare` branch.
   - Fix confirmed audit issues across `PearlTrail`, `Player`, `Director`, `Game`, `NPC`, and `AudioEngine`.
2. **Phase 1 — The Lost Visitor (`src/entities/LostVisitor.js`)**
   - Add an expressive, procedural 3D Lost Visitor NPC standing in front of a familiar-yet-wrong landmark near Conch Shell House on Coral Row.
   - Idle fidgeting, glancing around, head-tracking, proximity prompt, non-invincible multi-branch dialogue UI with typewriter text, subtitles, skip, contextual lines (progress, secrets, Nightmare, Frozen Night), and audio cues.
3. **Phase 2 — Christmas Map: "The Frozen Night" (`src/world/frozenMap.js`)**
   - Brand-new permanent snowy underwater-horror Christmas map with unique terrain heightmap, procedural snow/frost textures, snowfall particles, aurora sky shader, and 7 distinct landmarks: Central Frost Plaza & Giant Haunted Christmas Tree, Abandoned Gift Workshop, Frozen Lake, Suspicious Kringle Cabin, Abandoned Festive Market, Frozen Residential Street, and Underground Frost Vault.
   - Full support for Mission Mode (3 festive beacon objectives + Frost Regent boss), Infinite Mode, all difficulties, secrets, and hidden Christmas presents.
4. **Phase 3 — Christmas Monsters (`src/characters/ChristmasModels.js`)**
   - Add 5 new festive enemy rigs & behaviors: `frost_brute`, `jingle_stalker`, `haunted_snowman` (motionless disguise -> wake-up telegraph), `gift_mimic` (twitching present disguise -> burst ambush), and `frost_regent` (Christmas boss), plus festive gear on Frozen Night patrols.
5. **Phase 4 — Nightmare Difficulty (`src/game/Difficulty.js`)**
   - Centralized difficulty table (`easy`, `normal`, `hard`, `nightmare`) with synced `settings.hard`.
   - Upgrade enemy AI with LOS checks, last-known position, short-term memory, sound investigation, search state, and anti-stuck recovery.
   - Nightmare fog/tension, higher XP & Coin multipliers (`2.0x`), exclusive achievement, and exclusive skin (`nightmare_king`).
6. **Phase 5–8 — Economy, Item Shop, 18 New Skins, Inventory (`src/game/Catalog.js`, `src/ui/Shop.js`)**
   - Add permanent **Shell Coins** currency alongside XP with anti-duplication & anti-AFK safeguards.
   - Add 18 new visually distinct 3D skins (26 total) across Common, Uncommon, Rare, Epic, Legendary, and Secret/Exclusive tiers with custom 3D accessories, procedural trunks/outfit textures, and materials.
   - Build a game-authentic **Item Shop** & **Inventory/Loadout** with real-time 3D rotatable/zoomable character preview, purchase confirmation, filters (category, rarity, collection), and unlock hints.
7. **Phase 9–11 — Secrets, Achievements, Statistics, Random Events & Secret Ending**
   - 13 secrets across all 3 maps (switch puzzles, rune order puzzle, hidden rooms/vaults, lore bottles/diaries, Lost Visitor, Rift Snowglobe) + 6 hidden Christmas presents on The Frozen Night.
   - 20 achievements (including hidden ones) with one-time rewards + full Statistics page.
   - Controlled `RandomEvents` manager (lighting flickers, distant bells, blizzard gusts, phantom footsteps, anomaly presents, rift whispers) + optional **Secret Ending** ("The Shattered Snowglobe").
8. **Phase 12–15 — Audio, UI/UX, Accessibility, Match Results & Save Migration**
   - Expand `AudioEngine` & `synth.js` with winter ambience and 12+ new SFX cues.
   - Add Accessibility settings (Subtitles, Reduced Flashing, Reduced Camera Shake, Reduced Motion).
   - Overhaul Match Results screen with animated skippable reward breakdown & quick actions.
   - Versioned `Profile` v2 save migration preserving every v1 player's progress.
9. **Phase 16–19 — Optimization, Full QA/Playtesting & Final Polish**
   - Profile draw calls, triangles, leaks, and memory against baseline.
   - Run all unit tests + new unit test suites + full Playwright E2E + new update E2E playtesting + screenshots.
   - Write `TEST_REPORT.md`, `CHANGELOG.md`, `ASSET_CREDITS.md`, and developer-only spoiler doc (`DEV_SECRETS_GUIDE.md`).
