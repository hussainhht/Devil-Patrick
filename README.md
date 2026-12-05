# Devil Patrick

A small 3D third-person cartoon "rampage sandbox" that runs in the browser. You play a masked sea-star wrestler
loose in **Coral Row**, an underwater cartoon neighbourhood. You punch, spin and belly-slam the fish citizens, who
fall over with cartoon blood splats. Violence raises your Heat level and police fish come after you. Filling the
Devil Meter turns you into **Devil Patrick** for a while: double damage and a fire aura.

The game was built autonomously by AI agents as an academic case study. The full research record is in [`research/`](research/).

> **Original designs.** The original brief asked for a well-known cartoon character and that show's houses. Those were
> replaced with original designs: the masked sea-star wrestler, an urchin-dome house, a striped buoy/lighthouse house and a
> conch-shell house. The game is not affiliated with any existing franchise. See `research/REQUIREMENT_CHANGES.csv`
> (RC-001..RC-003). The game contains cartoon violence.

## Requirements

- **Node.js 20.19+ or 22.12+** (the range required by the locked Vite 8: `^20.19.0 || >=22.12.0`; developed and tested with Node 22.19.0) and npm.
- A desktop browser with **WebGL 2** (tested with Google Chrome 158 on Windows 11, AMD GPU). A mouse is recommended.

## Run it

```bash
npm install          # project-local dependencies only (three, vite, fonts, playwright)
npm run dev          # development server -> http://localhost:5173
```

Production build:

```bash
npm run build        # writes dist/
npm run preview      # serves dist/ -> http://localhost:4173
```

`dist/` is a static site. Any static file server can serve it. Opening `index.html` straight from disk (`file://`) is not supported
because browsers block module scripts and audio loading there.

## Controls

| Key / mouse                 | Action                                                 |
| --------------------------- | ------------------------------------------------------ |
| W A S D (or arrow keys)     | Move (camera-relative)                                 |
| Shift                       | Run                                                    |
| Space                       | Jump                                                   |
| Left click                  | Punch combo: jab, jab, HAYMAKER                        |
| Left click in the air, or F | Belly slam                                             |
| Right click, or E           | Star Spin (hits all around you)                        |
| Q                           | Devil Mode (when the Devil Meter is full)              |
| Mouse                       | Look around (click the game view to capture the mouse) |
| Mouse wheel                 | Zoom                                                   |
| Esc / P                     | Pause                                                  |
| M                           | Mute                                                   |
| F3                          | Performance overlay                                    |

The menus also work with the keyboard: Tab / Shift+Tab move between buttons, Enter or Space activates.

## How to play

- Defeated fish give points. Hits within a short window build a **combo** that raises the score **multiplier**.
- Witnesses scream and flee. Violence raises **Heat** (up to 5 levels). At Heat 1 or more, **police fish** are dispatched, and their number grows with Heat. Heat cools down when you stop fighting.
- Tough fish and police fight back. HP regenerates slowly when you avoid damage. At 0 HP the run ends, and the game-over screen shows your stats.
- Seven **Rampage Challenges** (shown on the HUD) give bonus points.
- Settings (volume, mouse sensitivity, invert Y, graphics quality) are saved in the browser.

## Tests and tools

```bash
npm run test:unit    # 74 node:test unit tests (combat maths, rules, RNG, collisions)
npm run test:e2e     # unit + production build + browser suites (smoke, gameplay, UI, regressions, leak, audio)
```

The browser suites use the project-local Playwright library with the installed **Google Chrome** (`channel: 'chrome'`). Each suite can also run on its own:

| Script                                                  | What it checks                                                                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/smoke.mjs`                                 | Boots, menu -> play, movement, no console errors                                                                                                           |
| `tests/e2e/gameplay.mjs`                              | 18 deterministic gameplay checks: hits, defeat, per-stage blood FX (burst, live particles, decals for a hit and for the defeating blow), score, witnesses, collisions, slam, spin, devil mode, police, pause, game over, restart |
| `tests/e2e/fx-mutation.mjs <outDir> [--dist]`         | Runs `gameplay.mjs` unmodified and with each blood-FX path disabled (`--mutate=burst|blood|decal`); passes only if every mutation makes the FX checks fail |
| `tests/e2e/ui-screens.mjs`                            | Menu sub-screens, real-time fight, pause, return to menu                                                                                                   |
| `tests/e2e/regressions.mjs`                           | 14 regression checks for audited defects: camera inside walls, keyboard navigation, panel fit, settings at boot, frame-rate independence, menu reset, signs, proximity notice, corpse re-hit, corpse cap, camera at wall contact during fast and slow orbits, combat text clear of the avatar, target and HUD messages |
| `tests/e2e/leak.mjs [out.json] [cycles] [--dist]`     | Spawn / defeat / restart cycles with forced GC; checks GPU geometry and texture counts and heap growth                                                     |
| `tests/e2e/audio-check.mjs`, `audio-visibility.mjs` | Every sound cue, sample loading, offline renders, tab-hidden suspension, node clean-up, codec fallback                                                     |
| `tests/e2e/soak.mjs <outDir> [seconds] [--dist]`      | Real-time bot play (default 300 s) plus 3 crowded samples. Records frame-time percentiles and the heap                                                     |
| `tools/bench.mjs <outDir> [--dev]`                    | Benchmark protocol: ordinary route and busiest natural scene (~45 fish), 3 cold runs each, 30 s warm-up + 60 s raw frame intervals, launch time, heap over 5 restarts; production build by default |
| `tools/perf.mjs <out.json> [secs] [--dist]`           | Real-time performance probe with a triangle / draw-call breakdown                                                                                          |
| `tools/shot.mjs <outDir> <tag> [--dist]`              | Fixed-viewpoint screenshots for visual review                                                                                                              |
| `tools/record.mjs <outDir> [secs] [--dist]`           | Records a WebM video of bot play                                                                                                                           |

In the browser, `window.__GAME__` exposes a small debug API that the tests use (manual stepping, teleport, spawn, state queries).

## Project structure

```
index.html            entry page
src/
  core/               Game loop + state machine, input, events, seeded RNG
  camera/             third-person orbit camera with collision pull-in
  characters/         procedural player model (PatrickModel.js) and fish models (FishModel.js)
  entities/           Player controller, NPC behaviour, NPC manager (spawning, police, separation)
  combat/             attack definitions, damage maths
  game/               rules: score, combo, heat, devil mode, challenges
  world/              terrain, roads, houses, props, sky, collision prisms (Colliders.js)
  render/             toon materials, outlines, caustics, canvas textures
  fx/                 particles, blood, decals, comic-style hit text
  audio/              Web Audio engine (samples + procedural synthesis)
  ui/                 DOM menus, HUD, toasts, styles
public/audio/         music and sound-effect files
public/licenses/      third-party licence texts and notices (shipped in the build)
tests/unit, tests/e2e automated tests
tools/                perf / screenshot / audio-test / model-viewer helpers
research/             experiment records (logs, CSV datasets, audits, evidence)
vendor-assets/        original downloaded asset packs (licences included)
```

All 3D models, textures and the sky are generated procedurally at runtime from code in `src/`. No model files are downloaded.

## Credits and licences

- **Music:** "Carefree" and "Daily Beetle" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0,
  [https://creativecommons.org/licenses/by/4.0/](https://creativecommons.org/licenses/by/4.0/). Converted from MP3 to Ogg Vorbis.
- **Sound effects:** Kenney (kenney.nl) Impact Sounds, Interface Sounds, RPG Audio. CC0 1.0. The remaining sounds are synthesised in code.
- **Fonts:** Luckiest Guy (Apache License 2.0) and Fredoka (SIL Open Font License 1.1), via the `@fontsource` npm packages.
- **Libraries:** three.js (MIT), Vite (MIT), Playwright (Apache 2.0, tests only).
- The full licence texts ship with the game in [`public/licenses/`](public/licenses/) (copied to `dist/licenses/` by the build), with a summary in `THIRD_PARTY_NOTICES.txt`.
- Full source, licence and modification details: [`research/ASSET_SOURCES.csv`](research/ASSET_SOURCES.csv).

## Research record

Start with [`research/FINAL_EXPERIMENT_REPORT.md`](research/FINAL_EXPERIMENT_REPORT.md). Known limitations and unresolved issues are listed in
[`research/LIMITATIONS.md`](research/LIMITATIONS.md). The independent auditor's files are in [`research/audit/`](research/audit/).
