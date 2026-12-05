# Technology Selection

**Decision D-002 · 2026-12-05T13:30Z · Lead (claude-opus-5-5)**
**Selected:** Three.js (browser WebGL) + Vite dev server/bundler, plain JavaScript ES modules.
**Status:** Initial selection. Any later change is appended below; this section is not rewritten.

## Evaluation matrix

Scores run 1–5 (5 = best for *this* project in *this* environment). They are subjective lead estimates made before implementation.

| Criterion | Weight | Pure code (raw WebGL2 / custom engine) | Three.js + Vite | Godot 4 |
|---|---|---|---|---|
| Already installed / setup cost | 2 | 5 (nothing needed) | 5 (`npm i three vite`) | 2 (not installed; needs a ~100 MB portable download; web export needs ~1 GB of templates) |
| Autonomous test & screenshot loop | 3 | 4 | **5**: headless Chrome via Playwright plus `page.evaluate` gives direct access to game state; T3 preview tools also work | 2: rendering screenshots needs a window or GPU; headless mode has no renderer; game state is hard to script from outside |
| Visual quality reachable | 3 | 2 (everything hand-written: shadows, materials) | 4 (PBR/toon materials, shadows, post-processing all built in) | 5 (strong renderer, but the iGPU limits it) |
| Physics support | 2 | 1 | 3 (no built-in physics; custom kinematic controller or Rapier WASM) | 5 (built-in) |
| Animation support | 2 | 1 | 4 (AnimationMixer, skinning, procedural bone animation) | 5 |
| Asset compatibility | 1 | 2 | 5 (glTF is native) | 5 |
| Agent code reliability (LLM familiarity) | 3 | 3 | **5** (huge training corpus) | 3 (GDScript 4 API changed a lot from 3.x, so models often mix them up; a known hallucination risk) |
| Debuggability | 2 | 2 | 5 (browser console, source maps, Playwright console capture) | 3 |
| Performance on Ryzen 5700U iGPU | 2 | 5 | 4 | 4 |
| Packaging / distribution | 1 | 4 | 4 (`vite build` gives a static folder; runs with `npm run preview` or any static server) | 5 (native .exe) |
| Expected dev time | 3 | 1 | 4 | 3 |
| **Weighted total** (max 120; computed by script) | | **64** | **105** | **87** |

## Reasons for the selection
1. **Testability is decisive for an autonomous team.** The brief requires executed tests and visual
   inspection, not code reading. With Three.js the team can run the real game in headless Chrome, read its
   state (`window.__GAME__` debug API), inject input, take screenshots, and measure FPS and memory through
   CDP (Chrome DevTools Protocol). Godot would require a visible window plus OS-level automation to do the same.
2. **Nothing to install system-wide.** All dependencies stay project-local in `node_modules`.
3. **Model familiarity.** Three.js and plain JavaScript are among the best-represented stacks in LLM
   training data, which lowers the risk of invented (hallucinated) APIs.
4. **Assets.** glTF is Three.js's native format. Procedural geometry is easy and lets every asset share one art style.

## Rejected alternatives
* **Godot 4:** not installed; harder to run headless for screenshots and scripted tests; GDScript 3/4 API
  confusion is a known LLM failure mode. It would have stronger built-in physics and animation, so it stays as the fallback if Three.js turns out to be unsuitable.
* **Pure code:** shadows, materials, scene graph and loaders would all have to be rebuilt. Poor
  quality-per-hour, and no realistic way to reach "visually appealing" in the time available.

## Supporting libraries (decisions)
| Need | Choice | Why / alternatives |
|---|---|---|
| Bundler / dev server | Vite | Fast HMR, zero config, static build output |
| Collision / physics | **Custom** kinematic capsule-vs-primitives (circles, boxes, analytic ground height) | The world is mostly static and flat-ish. Rapier (WASM, ~1.5 MB) would give real rigid bodies but adds async init, tuning time and cost on the iGPU frame budget. Defeated-NPC "ragdoll-lite" falls are done with a custom rigid-body integrator. Revisit if needed. |
| Toon look | `MeshToonMaterial` with a 3-step gradient map plus inverted-hull outlines on characters and houses | Post-process outlines (OutlinePass / Sobel) cost a full-screen pass, which is expensive on the iGPU |
| Audio | Web Audio API, procedural synthesis (original), optional CC0 samples | No licensing risk; zero download size |
| UI | HTML/CSS overlay; locally bundled OFL/Apache fonts via `@fontsource` | Works offline |
| Tests | Playwright (`playwright` npm) driving the installed Chrome 158, or the cached chromium-1255 | Browsers are already present, so no system install is needed |

## Risks identified at selection time
* An integrated GPU means shadows and overdraw (fog plus transparent particles) can fall below 60 FPS. Mitigation: dynamic pixel-ratio, instancing, a shadow camera that follows the player.
* Headless Chrome may fall back to SwiftShader (software WebGL), so FPS measured headless is **not** representative.
  Mitigation: run performance runs headed, with the GPU enabled, and record the renderer string as evidence.
* Procedural characters may look "primitive". Mitigation: lathe and sculpted geometry, toon shading, outlines and expressive faces, reviewed with screenshots.

## Later changes
_(append here)_
