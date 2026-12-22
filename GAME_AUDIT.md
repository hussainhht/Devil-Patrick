# Devil Patrick — Complete Game Audit (Phase 0 Baseline)

**Branch:** `christmas-nightmare` (branched from `main` at `631e238`)
**Engine & Stack:** Three.js `0.187.0` + Vite `8.4.1` + Vanilla ES Modules + Web Audio API + HTML/CSS DOM UI + Playwright E2E + Node Test Runner

---

## 1. Baseline Verification & Performance Measurements

Executed prior to any code changes:

| Metric | Baseline Value | Notes |
|---|---|---|
| Unit Tests (`npm run test:unit`) | **88 / 88 PASS** (1.06 s) | Covers colliders, combat, rules, profile, pearls, bubbles, nightfall, rng |
| Production Build (`npm run build`) | **PASS** (2.16 s) | `dist/assets/index-*.js` = 941.50 kB (gzip 263.43 kB) |
| Smoke E2E (`smoke.mjs --dist`) | **PASS** (0 console errors) | Title, play state, movement, 16 NPCs verified |
| Cold Load Time (`loadMs`) | **5,461 ms** | Headless Chromium WebGL |
| Scene Build Time (`buildTimeMs`) | **1,233.7 ms** | Includes Coral Row construction + warmup |
| Render Calls (`calls`) | **307** | Coral Row active with 16 NPCs |
| Rendered Triangles (`triangles`) | **691,792** | High due to 200x200 terrain (80k tris) + house details + outlines |
| GPU Geometries (`geometries`) | **182** | Cached templates + scene meshes |
| GPU Textures (`textures`) | **21** | Procedural canvas textures |
| JS Heap (`heapMB`) | **55.34 MB** | Post-boot gameplay |
| Headless FPS (`fps`) | **38.73 FPS** (`16.5 ms` frame) | Software/headless WebGL baseline |

---

## 2. Architecture Overview

- **Game Loop & State Machine:** `src/core/Game.js` owns the WebGLRenderer, PerspectiveCamera, Scene, `World`, `Player`, `NPCManager`, `Director`, `GameRules`, `Profile`, `Bubbles`, `PearlTrail`, `FX`, `AudioEngine`, and `UI`.
- **Maps (`src/world/`):** `World.js` caches map scene graphs in `_mapCache` (`coral`, `dark`) and swaps visibility + `Colliders` + `terrain.js` height state + `sky.js` atmosphere presets cleanly without leaking GPU resources.
- **Characters & Skins (`src/characters/`):** `PatrickModel.js` + `skinGeometries.js` + `skins.js` support 8 procedural toon-shaded skins across 6 silhouettes (`star`, `jelly`, `starKnight`, `crab`, `sponge`, `squirrel`). Enemies use `FishModel.js` (citizens, toughs, police) and `RaidModels.js` (`tank`, `flanker`, `elite`) with `RaidTelegraph.js`.
- **Modes & Objectives (`src/game/Director.js`):** Mission Mode (3 beacon defense encounters + Tide Regent boss) and Infinite Mode (rotating raid waves).
- **Persistence (`src/game/Profile.js`):** Single `localStorage` key `'coral-row-profile-v1'` storing XP, Skill Points, Skills, Claimed Skins, Equipped Skin, and Wave Records. Settings use `'coral-row-settings'`, high score uses `'coral-row-best'`.

---

## 3. Confirmed Bugs, Exploits & Gameplay Gaps Identified

| ID | Area | Issue Found | Planned Fix |
|---|---|---|---|
| AUD-01 | `src/world/PearlTrail.js` | Pearls sit at hardcoded `y = 1.1` along `z = 0`, ignoring `world.heightAt(x, z)` and map layout; do not reward Coins. | Sample `world.heightAt(x, z) + 1.0`, adapt positions per map (including The Frozen Night), and grant Coins alongside XP. |
| AUD-02 | `src/entities/Player.js` | `onRoadAt()` only detects Coral Row's `ROAD` and `CROSS_ROAD`; footstep SFX has no winter snow surface support. | Emit surface type (`snow`, `road`, `sand`) based on active map & corridors so Frozen Night uses crisp snow footsteps. |
| AUD-03 | `src/entities/NPC.js` | Enemies are omniscient during chase (always read live `player.pos` directly), lack line-of-sight checks, last-known-position memory, sound investigation, and robust anti-stuck recovery. | Add LOS (`colliders.segmentT`), last-known-position + short-term memory, sound investigation, `investigate`/`search` AI states, and lateral detour anti-stuck recovery (amplified on Nightmare). |
| AUD-04 | `src/game/Director.js` | `place()` fallback via `navPoints` skips resetting `vel`, `aggro`, `stalled`, and `chase` state. Boss is always Tide Regent even on different maps. | Normalize `place()` fallback initialization and support map-specific bosses (`Frost Regent` on The Frozen Night) and Christmas monster squads. |
| AUD-05 | `src/core/Game.js` | `gameOver()` has no idempotency guard against double-invocation on simultaneous death/victory frames; Escape-key back navigation uses a narrow hardcoded screen list. | Add `_matchCommitted` guard for one-time reward/stat commitment, and generalize back-navigation across all new menus and dialogue. |
| AUD-06 | `src/game/Profile.js` | Unversioned save payload; no currency, inventory, secret tracking, achievements, or statistics; records limited to `coral0/1` and `dark0/1`. | Add versioned v2 schema inside `'coral-row-profile-v1'` with lossless v1 migration, strict validation, and full backward compatibility with all existing unit tests. |
| AUD-07 | `src/game/Difficulty.js` (missing) | Difficulty settings are scattered booleans (`settings.hard`) across `NPC.js`, `Director.js`, `Game.js`, `Bubbles.js`, and `UI.js`. | Introduce centralized `Difficulty.js` supporting `easy`, `normal`, `hard`, and `nightmare` while keeping `settings.hard` synced for backward compatibility. |
| AUD-08 | `src/ui/UI.js` & `src/ui/Menu.js` | No Item Shop, Inventory/Loadout filters, Achievements, Statistics, Accessibility toggles (subtitles, reduced flash/shake/motion), or animated Match Results breakdown. | Build full cohesive game UI matching existing underwater-arcade art direction without breaking any existing `data-testid` or `data-act` hooks. |
| AUD-09 | `src/world/` Performance | Terrain uses 200x200 segments (~80k triangles) unconditionally even on Low quality; new maps need strict instancing and geometry merging to stay fast. | Keep Frozen Night heavily instanced/merged with shared toon materials, pool snow particles with zero per-frame allocations, and respect quality presets for snow density & shadows. |
| AUD-10 | `src/audio/AudioEngine.js` | Only one generic underwater ambience bed regardless of map; missing cues for coins, shop purchases, unlocks, secrets, NPC talk, winter wind, distant bells, and festive monsters. | Add map-aware ambience (winter wind + icy resonance on Frozen Night) and synthesized SFX for all new gameplay and UI interactions. |
