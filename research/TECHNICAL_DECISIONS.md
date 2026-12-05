# Technical Decisions and Architecture

Scope: the architecture of the delivered game (game code frozen at commit `ce6a8da`) and the main technical decisions, with the reasons
and the evidence for each. The choice of engine and libraries is covered in [TECHNOLOGY_SELECTION.md](TECHNOLOGY_SELECTION.md).
Decisions made under the copyright policy are covered in [REQUIREMENT_CHANGES.csv](REQUIREMENT_CHANGES.csv).

## 1. Architecture overview

Stack: Three.js r187 + Vite 8, plain JavaScript ES modules, no framework. About 6.8k lines of code in 27 source files.

```
main.js -> Game (core/Game.js) owns everything and runs the loop
  World (world/)        terrain, roads, houses, props, sky, lights; static Colliders + flat zones
  Player (entities/)    controller + PatrickModel rig; emits player:* events
  NPCManager (entities/) NPC list, spawning, police dispatch, separation, witnesses, attack resolution
     NPC                per-fish finite-state machine + FishModel rig
  ThirdPersonCamera     orbit camera, collision pull-in, shake, FOV kick
  GameRules (game/)     score, combo/multiplier, heat, devil meter, challenges (pure logic, unit-tested)
  FX (fx/)              instanced particles, glows, blood decals, comic text sprites
  AudioEngine (audio/)  Web Audio: samples + procedural synthesis, music decks, ambience
  UI (ui/)              DOM screens + HUD; talks to Game only through public methods
  Input (core/)         keyboard/mouse/pointer lock + "virtual" input for tests
  Events (core/)        tiny synchronous event bus (decouples gameplay from audio/FX/UI)
```

**Frame (Game.update).** dt is clamped to 0.1 s. Hit-stop scales time to 0.08 for 40–100 ms on hits.
Order: rules (timers, heat decay) -> player -> NPCs (+ separation, police, respawn) -> FX (+ devil fire) -> camera -> world animation + sky -> audio listener/update -> HUD.

**State machine.** States are `loading -> menu -> playing <-> paused -> gameover`, and `restart` / `enterMenu` reset the run
through a single `resetRun()`.

**Event bus.** Gameplay code emits events and does not call audio, FX or UI directly:
- Player events: `player:swing`, `player:hitframe`, `player:slam`, `player:hurt`.
- NPC events: `npc:defeated`, `npc:scream`, `npc:whistle`.
- Rules events: `rules:heat`, `rules:devil`, `rules:challenge`.

Game wires these to FX, audio and UI. As a result, the audio engine (written by another agent, Codex) could be integrated by
writing only `wireEvents()` handlers.

**Debug / test API.** `window.__GAME__` exposes setManual / advance (deterministic fixed-step simulation), setInput (virtual input),
teleport, setCamera, spawn, clearNpcs and state queries. It is the backbone of the deterministic e2e tests. Shipping it in the build is
a deliberate trade-off: it is useful for the research audit, and the game is single-player with nothing to cheat against.

## 2. Key decisions

| # | Decision | Alternatives considered | Reason | Evidence / outcome |
|---|---|---|---|---|
| TD-01 | **All 3D content is procedural** (lathe/extrude/merged primitives, canvas textures) | Download CC0 glTF models; AI image-to-3D | No model fits an underwater cartoon town with consistent style. Procedural geometry gives full control, a uniform toon look and zero licence risk. | Screenshots in `evidence/screenshots/`. Cost: large hand-written model files (fishParts.js 934 lines) |
| TD-02 | **Toon shading + inverted-hull outlines** (MeshToonMaterial with a 3–5 band gradient; BackSide outline meshes via onBeforeCompile) | Post-process edge detection; PBR | Cartoon look at low cost. Outlines need no extra render pass | Auditor visual score 6 at AC-02. Outlines roughly double triangle count on props (PERFORMANCE_REPORT) |
| TD-03 | **Custom collision**: vertical circle/box prisms in a spatial hash, plus `segmentT` for the camera | cannon-es / Rapier physics engine | The game only needs characters vs static props plus simple ballistic knock-back. A physics engine would add size and tuning work, and determinism problems for tests | 17 unit tests on Colliders; real bugs found by the independent test engineer (BUG-101/102) |
| TD-04 | **Merged / instanced static geometry** (`mergeColored` vertex-coloured merges; InstancedMesh for props) | One mesh per part | Draw calls: about 260 per frame at 60 fps | P01 perf baseline |
| TD-05 | **Event bus between gameplay and audio/FX/UI** | Direct calls | Let different agents work in parallel on separate modules with a fixed API | E-01 audio integrated without changing gameplay code |
| TD-06 | **Deterministic manual stepping for tests** (`advance(seconds, step)`) | Real-time-only browser tests | Real-time tests were flaky on timing. Fixed-step tests are reproducible and can check frame-rate independence (R7 runs 30 vs 144 steps/s) | gameplay 17/17 repeatably; R7 |
| TD-07 | **Separate git worktree for lead development** (branch `dev-polish`) | Edit the main checkout while agents test it | BUG-006 (suspected, not captured): a test run could pick up another agent's half-finished edits through Vite hot reload | No repeat after LOG-015 |
| TD-08 | **Production-build (`--dist`) test runs** | Dev server only | Hot reload cannot affect a static build, and the build that ships is the one tested | `tests/e2e/run-all.mjs` |
| TD-09 | **Camera collision floor of 0.35 m** (was 1.3 m) + hide the player model when the camera is closer than 1.9 m | Keep a large minimum distance; fade walls | A large floor overrode the collision result and pushed the camera inside walls (BUG-106, AC-02 condition 1) | R5: 0/230 inside (pre-fix 172/172) |
| TD-10 | **Start game synchronously in the click handler**; unlock audio in parallel | `await ensureAudio()` then start | Pointer lock needs the click's user activation. Awaiting audio first could lose it (CR-001) | ui-screens 9/9; pointer lock itself cannot be tested headless |
| TD-11 | **Signs as two back-to-back FrontSide panels**, text auto-fitted | DoubleSide plane | A DoubleSide plane shows mirrored text from behind (BUG-109) | R9 |
| TD-12 | **Shader warm-up at boot** (one fish of each type, `renderer.compile`) | Compile lazily | Tough/police fish first appear mid-run; compiling then caused a 60–100 ms frame | Spawn of 10 fish: next frame 8–13 ms and no new programs (not A/B-measured in isolation) |
| TD-13 | **Visual constants tuned from screenshots, not code reading** (light levels, sand tint, caustics) | Tune by numbers | The renderer has no tone mapping, so bright albedo clips. Problems were only visible in screenshots | `evidence/screenshots/dev/visual-tuning/before_*` vs `after_*` |
| TD-14 | **No tone mapping / post-processing** | ACES tone mapping, bloom, SSAO | Simplicity and frame budget. Toon bands already define the look | Known side effect: easy clipping (TD-13) |
| TD-15 | **Music as Ogg Vorbis only**, with a capability fallback (music off, SFX continue) | Ship MP3 + Ogg | Halves asset size; the target browser (Chrome) supports Vorbis. Fallback added after review (CR-017) | audio-visibility fallback paths (simulated); Safari not tested |

## 3. Data flow of one punch

1. `Input` -> `Player` starts a `jab` action. If the player is not moving, it aims along the camera forward with an aim assist of 0.9 rad / 4.5 m.
2. At the attack's hit time the Player emits `player:hitframe`.
3. `Game.onPlayerHitframe` calls `NPCManager.resolveAttack()`, which checks arc + range and applies damage, knock-back and stagger.
   Defeats raised during resolution are queued (CR-011).
4. For each hit, Game spawns blood/impact FX and a comic word, plays the hit sound with 3D panning, adds camera trauma and
   hit-stop, and calls `GameRules.onHit()`. After the hit loop, it scores the queued defeats.
5. `NPCManager.alert()` makes witnesses within 15 m flee and raises Heat. Police are dispatched later at Heat 1 or more.

## 4. Known architectural weaknesses

- `Game.js` (400 lines) is a "god object" that wires everything. It is acceptable at this size but would need splitting to grow.
- Fish models are built per instance (unique geometry). Spawning 10 fish uploads about 90 geometries (8–13 ms frame).
  Sharing geometry per archetype would be the next optimisation.
- Fixed-step `advance()` exists only for tests. The real-time loop is a variable step with a clamp, not a fixed-timestep accumulator.
- No automated visual-regression comparison. Visual quality is judged from screenshots by AI agents (self-assessment and auditor), not humans.
