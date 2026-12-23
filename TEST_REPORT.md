# Test & QA Verification Report — Devil Patrick: The Christmas Nightmare

**Branch:** `christmas-nightmare`
**Build Target:** Production bundle (`vite build` -> `dist/`, 64 modules, 1.28 s)
**Test Environment:** Windows, Node.js v22.19.0, Playwright Chromium headless WebGL

---

## 1. Automated Test Suite Summary

| Suite | Command | Result | Details |
|---|---|---|---|
| **Production Build** | `npm run build` | **PASS** | 64 modules, `index-*.js` 1,159.75 kB (gzip 327.56 kB), 0 errors |
| **Unit Tests** | `npm run test:unit` | **PASS (93 / 93)** | 88 original tests + 5 new suites (`christmas-update.test.mjs`) |
| **Smoke E2E** | `tests/e2e/smoke.mjs --dist` | **PASS** | `ok=true`, `loadMs=3954`, 16 NPCs, 0 console errors |
| **Gameplay E2E** | `tests/e2e/gameplay.mjs --dist` | **PASS (18 / 18)** | Combat, blood/decals, slam, spin, devil, police, pause, game-over, restart |
| **UI Screens E2E** | `tests/e2e/ui-screens.mjs --dist` | **PASS (9 / 9)** | Controls, settings, credits, real-time combat, pause -> menu |
| **Regressions E2E** | `tests/e2e/regressions.mjs --dist` | **PASS (14 / 14)** | Keyboard nav, 1280x720 zero-scroll panels, camera walls (7,488 frames), sign fit, corpse cap, comic guard |
| **Memory & GPU Leak E2E** | `tests/e2e/leak.mjs 10 --dist` | **PASS** | 10 cycles, **0 orphan geometries**, **34/34 constant textures**, **191 constant geometries**, heap +0.59 MB, 0 errors |
| **Audio Engine E2E** | `tests/e2e/audio-check.mjs` | **PASS** | 9/9 samples, 18/18 offline synth, spatial pan/cull, 24-voice cap, crossfade |
| **Audio Visibility E2E** | `tests/e2e/audio-visibility.mjs` | **PASS** | Pause/resume/hide suspension, 30 node disconnects, Ogg fallback |
| **Christmas Nightmare E2E** | `tests/e2e/christmas-update.mjs --dist` | **PASS (10 / 10)** | v1->v2 migration, Shop 0-coin & exact-coin buy, dup block, reload persist, Lost Visitor dialogue, Frozen Night map, Nightmare diff, Christmas presents, all Christmas monsters, Frost Regent boss & Nightmare Sovereign unlock |
| **Mobile Responsive E2E** | Headless `390x844` & `844x390` probe | **PASS (10 / 10)** | Zero horizontal overflow (`scrollWidth <= innerWidth`) across Shop, Inventory, Achievements, Stats, Setup; 0 errors |

---

## 2. Before-and-After Performance Measurements (Headless Chromium WebGL)

| Metric | Baseline (`main`, Coral Row) | Post-Update (Coral Row) | Post-Update (The Frozen Night) |
|---|---:|---:|---:|
| Cold Load (`loadMs`) | 5,461 ms | **3,954 ms** (-27.6%) | **2,209 ms** |
| Build / Warmup (`buildTimeMs`) | 1,233.7 ms | 1,355.7 ms | **1,079.5 ms** |
| Draw Calls (`calls`) | 307 | 324 (+Lost Visitor + Secrets) | **259** (-15.6%) |
| Triangles (`triangles`) | 691,792 | **668,048** (-3.4%) | **357,444** (-48.3%) |
| GPU Textures (Leak 10-cycle) | Stable | **34 constant** (pre-uploaded comics/emotes) | 38 |
| Orphan GPU Geometries | 0 | **0** | **0** |
| Heap Growth (10 restart cycles) | <= 3.0 MB | **+0.59 MB** | — |
| Headless FPS | 38.73 FPS | 23.3–38 FPS (software GL) | **51.21 FPS** |

---

## 3. Verified QA Checklist

- [x] Existing maps (`Coral Row`, `The Dark`) work
- [x] Christmas map (`The Frozen Night`) works with snow, aurora sky, 7 landmarks, 3 objectives
- [x] Mission Mode and Infinite Play work across all 3 maps
- [x] Nightmare difficulty works (dense fog, smart LOS/memory/noise AI, 2x Coins, exclusive unlock)
- [x] Christmas monsters (`frost_brute`, `jingle_stalker`, `haunted_snowman`, `gift_mimic`, `frost_regent`) spawn, awaken from disguise with audio/visual cues, and attack cleanly
- [x] The Lost Visitor NPC is interactive on Coral Row with head-tracking, nervous animations, and multi-branch dialogue
- [x] Secrets & Hidden Christmas Presents are discoverable with persistent one-time rewards
- [x] Achievements (20 total) & Statistics track accurately and pay one-time rewards
- [x] Shell Coins earn, persist, and enforce atomic Shop purchases (zero-coin, exact-coin, duplicate-click, non-purchasable exclusives)
- [x] 18 new 3D skins (26 total) preview in live rotatable/zoomable 3D, equip, and persist across reload
- [x] Legacy v1 saves migrate losslessly to v2 inside `'coral-row-profile-v1'`
- [x] Zero console errors, zero orphan GPU geometries, zero mobile overflow, clean production build

## 4. Remaining Limitations (Honest Accounting)
- Physical mobile hardware (iOS Safari / Android GPU) and live itch.io / GitHub Pages hosting were not tested; mobile checks used Chromium viewport emulation.
- Local saves use browser `localStorage` without a remote backend; saves are validated against corruption/malformed shapes, not hardened against a user manually editing browser storage.
- Vite emits a standard large-bundle advisory (~1.16 MB uncompressed, ~328 kB gzipped) because Three.js and all procedural worlds/rigs bundle into one chunk.
- `tests/e2e/itch.mjs` requires running `tools/itch.ps1` to generate `artifacts/devil-patrick.zip` first; not executed so we do not create unsolicited release archives.
