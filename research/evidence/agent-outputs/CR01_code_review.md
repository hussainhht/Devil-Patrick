# Independent Senior Code Review — Devil Patrick (`src/`)

- **Task:** T-011 / CR-01b (Read-Only Senior Code Review)
- **Scope:** Full `src/` tree (26 files, ~6,496 lines of JavaScript ES modules + CSS; Three.js r187, Vite)
- **Start UTC:** `2026-12-05T14:30:33Z`
- **End UTC:** `2026-12-05T14:46:33Z`

---

## Summary

| Severity | Confirmed | Suspected | Total |
| :--- | :---: | :---: | :---: |
| **Critical** | 0 | 0 | **0** |
| **High** | 4 | 0 | **4** |
| **Medium** | 6 | 0 | **6** |
| **Low** | 5 | 2 | **7** |
| **Nit** | 1 | 0 | **1** |
| **Total** | **16** | **2** | **18** |

*(Note: Previously known issues excluded per brief — `Colliders.penetration` at exact circle centre, `Colliders.segmentT` entry through a prism's top face, and `Combat.wrapAngle` at `±π` — are intentionally omitted.)*

---

## Confirmed findings

### CR-001 — HUD click-to-lock handler is unreachable (`pointer-events: none`), and `await ensureAudio()` before `start()` risks losing pointer-lock activation or hanging Play
- **Severity:** `high`
- **Location:** [src/ui/UI.js:111](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/ui/UI.js:111), [src/ui/UI.js:124-126](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/ui/UI.js:124), [src/ui/ui.css:9-11](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/ui/ui.css:9), [src/core/Input.js:22-25](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Input.js:22), [src/core/Game.js:59-60](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:59), [src/audio/AudioEngine.js:106](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:106)
- **Description:** `#ui-root` and `.screen` both declare `pointer-events: none`, and only `.btn`, `input`, `select`, and `.panel` re-enable pointer events. Because `.screen.hud` contains none of those selectors, `this.screens.hud.addEventListener('click', () => { if (g.state === 'playing') g.input.requestLock(); })` in `UI.js:111` can never receive a click event; clicks fall straight through to the sibling `<canvas id="game-canvas">`, which has no click-to-lock listener, while `Input._onMouseDown` drops all mouse buttons when `!this.locked`. In addition, `UI.onAction('play')` awaits `g.ensureAudio()` (`AudioContext.resume()`, with no timeout) before calling `g.start()` / `g.input.requestLock()`.
- **Concrete failure scenario:**
  1. During gameplay, press `P` to pause (`exitLock()`), then press `Escape` to unpause (`Game.js:59-60` calls `this.resume()`). Browsers reject `requestPointerLock()` inside an `Escape` key handler; `game.state` becomes `'playing'` with `input.locked === false`, the HUD displays `"Click to look around"`, and clicking anywhere on the viewport hits `#game-canvas` instead of `.screen.hud` — pointer lock never re-engages, leaving camera look and left/right-click attacks completely dead.
  2. In Firefox/Brave with site autoplay set to "Block Audio" (or on a system with a hung audio endpoint), `this.ctx.resume()` in `AudioEngine.js:106` returns a permanently pending Promise; `await g.ensureAudio()` never resolves and clicking **Play** never starts the game.
- **Suggested fix:** Bind the click-to-lock handler directly to `this.canvas` (when `game.state === 'playing' && !input.locked`), invoke `g.input.requestLock()` synchronously inside the `'play'` / `'restart'` click gesture *before* awaiting audio initialization, and race `this.ctx.resume()` against a short timeout (e.g., 500 ms, matching the font-load guard in `main.js:12`) or run `void g.ensureAudio()` non-blockingly.

---

### CR-002 — Stale Devil Mode overlay, music mood/tension drone, and active NPC simulation leak across `restart()`, `gameOver()`, and `enterMenu()`
- **Severity:** `high`
- **Location:** [src/core/Game.js:124-152](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:124), [src/core/Game.js:208-209](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:208), [src/core/Game.js:308-320](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:308), [src/game/GameRules.js:28-44](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/game/GameRules.js:28), [src/ui/UI.js:201](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/ui/UI.js:201), [src/entities/NPCManager.js:107-114](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:107), [src/audio/AudioEngine.js:271](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:271)
- **Description:** Multiple reset and state-transition paths fail to clean up UI, audio mood, and simulation state:
  1. `GameRules.reset()` clears `this.devilActive = false` silently without emitting `'devil'`, `UI.update()` never syncs `this.refs.devilTint`, and `Game.start()` / `resetRun()` never calls `this.audio.setMusicMood('normal')`.
  2. `Game.enterMenu()` neither resets run state (`player`, `npcs`, `fx`, `rules`, `gameOverT`) nor clears `devilTint`.
  3. `Game.update()` runs `this.npcs.update(dt)` whenever `state` is `'menu'` or `'gameover'`, and `NPCManager.update()` dispatches police whenever `game.rules.heatLevel > 0` regardless of `game.state`.
- **Concrete failure scenario:**
  1. Activate Devil Mode (`Q`), pause (`P`), and click **Restart**: `rules.devilActive` becomes `false`, but `<div class="devil-tint on">` keeps flashing red across the entire new run (until Devil Mode is filled, activated, and expires naturally), and game music stays muffled at 1550 Hz / `0.963x` speed (`mood === 'devil'`).
  2. Die at Heat >= 3 (`mood === 'danger'`) and click **Play again**: `playMusic('game')` calls `AudioEngine._tension()` while `this.mood` is still `'danger'`, starting the Heat-3 pulsing danger bass drone immediately at Heat 0.
  3. Die at Heat 3 with fewer than 3 living police (or pause at Heat >= 2 and click **Main Menu**): on the Game Over / Main Menu screen, `NPCManager.update()` continues spawning police every 5 s, blowing `police_whistle` and popping `"POLICE FISH INBOUND!"` toast banners over the Game Over / Main Menu UI, while the Main Menu backdrop displays the player's corpse and blood decals from the previous run.
- **Suggested fix:** In `Game.resetRun()`, explicitly call `this.audio.setMusicMood('normal')` and `this.ui?.onDevil(false)` (or emit reset events from `GameRules.reset()`). In `Game.enterMenu()`, call `this.resetRun()` (or reset `rules`, `fx`, `player`, `npcs`, and `ui.onDevil(false)`). Gate police dispatch in `NPCManager.update()` on `game.state === 'playing'`.

---

### CR-003 — NPC melee strike angle check breaks due to negative `%` remainder once unbounded `this.yaw` exceeds `2π`
- **Severity:** `high`
- **Location:** [src/entities/NPC.js:203-204](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:203), [src/entities/NPC.js:43](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:43), [src/entities/NPC.js:258-259](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:258), [src/entities/NPCManager.js:151](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:151)
- **Description:** `NPC.yaw` starts in `[0, 2π)` and is updated via `dampAngle()`, which accumulates unboundedly outside `[-π, π]`. In `'windup'`, `NPC.js:203` computes the facing error with `Math.abs(((Math.atan2(toP.x, toP.z) - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)`. Because JavaScript's `%` operator preserves negative signs, whenever `Math.atan2(toP.x, toP.z) - this.yaw < -3π` (which occurs as soon as `this.yaw > 2π` when the target lies near `-π`), the dividend is negative, `(neg % 2π) - π` lands in `(-3π, -π)`, and `ang` evaluates to `(π, 3π)` (`> 3.14`), failing `ang < 1.1`. The same fragile formula appears in `NPCManager.aimAssist()` (`NPCManager.js:151`).
- **Concrete failure scenario:** A police or tough NPC spawns with `this.yaw = 1.9π` (`NPC.js:43`) and turns `+1.3π` clockwise while steering around an obstacle or circling the player, reaching `this.yaw = 3.2π` (equivalent mod `2π` to `-0.8π`). With the player standing directly dead-ahead at bearing `-0.8π` (`dP = 1.2 m`, true angular error `0 rad`), `(-0.8π - 3.2π + 3π) % (2π) - π = (-π % 2π) - π = -2π`, so `ang = 6.283 >= 1.1`. Every melee swing by that NPC completely whiffs at point-blank range until the NPC happens to rotate counterclockwise enough to bring `this.yaw` back below `2π`.
- **Suggested fix:** Import `angleDiff` from `../core/rng.js` (already implemented properly at `src/core/rng.js:27-32`) and replace both expressions in `NPC.js:203` and `NPCManager.js:151` with `Math.abs(angleDiff(this.yaw, Math.atan2(toP.x, toP.z)))` and `Math.abs(angleDiff(yaw, a))`.

---

### CR-004 — Prop colliders (`coral`, `brain`, `rock`) omit terrain elevation `heightAt(x, z)` from `yMax`, disabling solid and camera collision on dunes and map-rim slopes
- **Severity:** `high`
- **Location:** [src/world/props.js:118](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/props.js:118), [src/world/props.js:150](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/props.js:150), [src/world/props.js:164](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/props.js:164), [src/world/Colliders.js:95](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:95), [src/world/Colliders.js:178](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:178)
- **Description:** `buildProps()` places coral trees, brain corals, and rocks at `y = heightAt(x, z)` (which reaches `0.5–1.33 m` on dunes and `1.5–3.5 m` on the `d ∈ [64, 72]` outer slope), but registers their colliders with `yMax` relative to `y = 0` (`3 * s`, `s * 0.9`, and `s * 0.75`) instead of `heightAt(x, z) + ...`. Because `Colliders.resolve()` skips any prism when `pos.y >= c.yMax - STEP` (`STEP = 0.45`), colliders on elevated terrain are treated as already underfoot.
- **Concrete failure scenario:**
  1. On a dune where `heightAt(x, z) = 0.6 m`, a rock with `s = 0.9` renders from `y = 0.69 m` to `~1.3 m`, while its collider has `c.yMax = 0.675 m` (`c.yMax - STEP = 0.225 m`). Walking at `pos.y = 0.6 m >= 0.225 m` causes `Colliders.resolve()` to `continue`, so the player and NPCs ghost straight through the rock.
  2. Near the boundary ring (`d = 70`, `heightAt ≈ 2.3 m`), border rocks (`s = 2.0`, `camera: true`) render up to `y ≈ 4.0 m`, but `c.yMax = 1.5 m` sits completely underground; both entities (`pos.y = 2.3 m`) and the third-person camera (`segmentT` checks `y <= c.yMax + pad = 1.75 m`) pass straight inside the rock mesh.
- **Suggested fix:** Capture `const gy = heightAt(x, z);` when placing each prop instance and pass `yMin: gy - 1, yMax: gy + <localHeight>` to `colliders.addCircle(...)` in `props.js:118`, `150`, and `164`.

---

### CR-005 — Persisted settings (`sensitivity`, `invertY`, `fx.quality`, shadow map resolution) are ignored on page load
- **Severity:** `medium`
- **Location:** [src/core/Game.js:29-48](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:29), [src/core/Game.js:82-104](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:82), [src/ui/UI.js:117](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/ui/UI.js:117)
- **Description:** `Game`'s constructor calls `this.loadSettings()` (`line 29`) and `this.applyQuality()` (`line 36`) *before* `this.world` (`line 40`), `this.camCtl` (`line 42`), and `this.fx` (`line 47`) are instantiated, and never calls `this.applySettings()` afterward (`UI.refreshSettings()` only updates DOM input values without firing `'input'` events).
- **Concrete failure scenario:** Open Settings, enable **Invert Y**, set **Mouse sensitivity** to `2.2`, and set **Graphics quality** to `Low` (or `Medium`), then reload the browser and click **Play**. Although the Settings screen shows those saved values, `camCtl.invertY` remains `false`, `camCtl.sensitivity` remains `1`, `fx.quality` remains `1` instead of `0.5` on `Low`, and `world.sun.shadow.mapSize` remains `2048×2048` instead of `1024×1024` on `Medium` until the user manually touches a control in Settings.
- **Suggested fix:** Call `this.applySettings()` (or `applyQuality()` + camera setting sync without redundant `saveSettings()`) at the end of `Game`'s constructor after `this.world`, `this.camCtl`, `this.fx`, and `this.audio` have been constructed.

---

### CR-006 — Frame-rate dependence in attack aim-snapping (`act.t < 0.05` after `act.t += dt`), Devil fire emission, and dead-player friction
- **Severity:** `medium`
- **Location:** [src/entities/Player.js:112-120](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:112), [src/entities/Player.js:151-155](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:151), [src/entities/Player.js:56](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:56), [src/core/Game.js:321](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:321)
- **Description:** Three gameplay/visual paths ignore or misuse `dt`:
  1. In `Player.update(dt)`, a newly started attack advances `act.t += dt` (`line 112`) and emits `'player:hitframe'` (`line 117`) *before* running the stationary facing/aim-assist snap `else if (act && act.attack && act.t < 0.05 && ml < 0.05)` (`line 151`).
  2. `Game.js:321` spawns Devil aura fire with `this.rng.chance(0.6)` per frame rather than scaling by `dt`.
  3. `Player.js:56` decays post-death horizontal velocity with `this.vel.x *= 0.9; this.vel.z *= 0.9;` per frame.
- **Concrete failure scenario:**
  1. Stand still facing `+X` while rotating the camera to `-Z` toward an enemy, and click Left-Click during a frame where `dt >= 0.05 s` (<= 20 FPS or a single 60–100 ms hitch): `act.t` becomes `>= 0.05` at `line 112` on the very first frame, so `line 151` never executes and the player punches sideways into empty space; if `dt >= 0.09 s` (clamped at `0.1 s`), `jab`'s `0.09 s` hitframe also resolves at `line 117` using the stale pre-snap `this.yaw`.
  2. On a 240 Hz display in Devil Mode, `rng.chance(0.6)` emits ~144 fire particles/s (vs. ~36/s at 60 Hz), consuming nearly half the 300-slot glow pool continuously, while dead-body slide stops ~4× faster.
- **Suggested fix:** Perform the stationary `aimAssist` / camera-forward yaw snap inside `startAction()` (when `attack` is truthy and movement input is near zero) before hitframe checks; change `Game.js:321` to `this.rng.chance(Math.min(1, dt * 36))`; and replace `*= 0.9` in `Player.js:56` with `const drag = Math.exp(-6 * dt); this.vel.x *= drag; this.vel.z *= drag;`.

---

### CR-007 — Ascending jump snaps onto colliders (`pos.y <= ground` ignores `vel.y > 0`), leaving `slamQueued` armed on ground, and `groundAt` vs. `resolve` radius mismatch causes `~0.41 m` edge pop
- **Severity:** `medium`
- **Location:** [src/entities/Player.js:91](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:91), [src/entities/Player.js:106](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:106), [src/entities/Player.js:210-226](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:210), [src/world/Colliders.js:95](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:95), [src/world/Colliders.js:127](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:127)
- **Description:**
  1. Unlike `NPC._vertical` (`NPC.js:289`, which checks `this.vel.y < 0`), `Player._integrateVertical` (`Player.js:211`) snaps `this.pos.y = ground` whenever `this.pos.y <= ground`, even while moving upward (`this.vel.y > 0`), and landing never resets `this.slamQueued = false`.
  2. `Player` calls `groundAt(..., PLAYER.radius * 0.6)` and `Colliders.groundAt` multiplies `radius` by `0.5` again (`0.58 * 0.6 * 0.5 = 0.174 m`), whereas `Colliders.resolve()` uses the full `0.58 m` radius once `pos.y < c.yMax - 0.45`.
- **Concrete failure scenario:**
  1. Stand beside a street bench (`yMax = 0.62 m`) or back fence (`yMax = 1.35 m`), hold `W` toward it, and press `F` (ground Belly Slam): `Player.js:91` sets `vel.y = 7.22`, `grounded = false`, `slamQueued = true`. Within ~30 ms (`pos.y = 0.18 m`, `vel.y = +6.7 >= 2.5`), `groundAt` returns `0.62`, `pos.y <= ground` aborts the jump on the way up (`vel.y = 0`, `grounded = true`), and `slamQueued` stays `true` while walking around. The next time the player steps off the bench or presses `Space` to jump normally, once `vel.y < 2.5` in midair `Player.js:106` fires an uncommanded Belly Slam.
  2. Walk slowly off a bench or porch: at `0.18 m` outside the box edge, `groundAt` drops to `0` and the player begins falling, then once `pos.y` drops below `yMax - 0.45`, `Colliders.resolve()` engages at `0.58 m` and snaps the player `~0.40 m` sideways in one frame.
- **Suggested fix:** Require `this.vel.y <= 0` for airborne landing in `Player.js:211` (`if (this.pos.y <= ground && (this.grounded || this.vel.y <= 0))`), clear `this.slamQueued = false` whenever landing (`wasAir`), and align the support radius in `Colliders.groundAt` with the horizontal collision radius (pass `PLAYER.radius` and test `radius * 0.9` instead of `0.6 * 0.5`).

---

### CR-008 — Post-update entity separation ignores vertical separation and pushes NPCs inside static building colliders
- **Severity:** `medium`
- **Location:** [src/entities/NPCManager.js:62-86](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:62)
- **Description:** `NPCManager.update()` runs 2D XZ separation between NPCs and against `game.player.pos` *after* `n.update()` has already resolved static world colliders and terrain height, without re-running `world.colliders.resolve()` or checking `Math.abs(a.pos.y - pp.y)`.
- **Concrete failure scenario:**
  1. Corner a tough or police NPC against a house wall or fence: `n.update()` pushes the NPC out of the wall, then `NPCManager.js:84` immediately shoves `a.pos` back into the solid building mesh right before `render()`, causing visible wall-clipping every frame.
  2. Jump over a cluster of 3 fish citizens to line up the *"Belly-slam 3 fish at once"* challenge: while the player is 2 m above their heads in midair, `NPCManager.js:81-84` treats the player as an infinite vertical cylinder and pushes the ground NPCs apart horizontally before the slam lands.
- **Suggested fix:** Gate player-NPC separation on vertical overlap (`Math.abs(a.pos.y - pp.y) < 1.8`), and for any NPC displaced during separation, call `game.world.colliders.resolve(a.pos, a.radius, a.height)` and refresh `a.pos.y = game.world.heightAt(a.pos.x, a.pos.z)`.

---

### CR-009 — Audio keeps playing in background when the browser tab is hidden
- **Severity:** `medium`
- **Location:** [src/core/Game.js:65](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:65), [src/audio/AudioEngine.js:151-168](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:151), [src/audio/AudioEngine.js:359-364](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:359)
- **Description:** The `visibilitychange` listener (`Game.js:65`) only calls `this.pause()` when `this.state === 'playing'`, and `AudioEngine.setPaused(true)` (`AudioEngine.js:165`) only ducks music gain to `35%` rather than muting output or suspending `AudioContext`. Moreover, `AudioEngine.bubbleTimer` uses `setTimeout` rather than `requestAnimationFrame`.
- **Concrete failure scenario:**
  1. Play one round, return to Main Menu (or stay on Game Over), and switch to another browser tab (`document.hidden === true`): menu music continues at 100% volume, the ocean noise bed continues at 100%, and `bubbleTimer` keeps scheduling bubble SFX in the background tab.
  2. Switch tabs during active gameplay: the game pauses, but background music keeps playing audibly at 35% volume while the tab is hidden.
- **Suggested fix:** Suspend `this.audio.ctx?.suspend()` (and pause active `<audio>` decks or mute `master` gain) whenever `document.hidden` becomes `true`, and resume when `!document.hidden` if `AudioEngine.ready` is true.

---

### CR-010 — Stopped WebAudio subgraphs in `_tension()` and `stopAmbience()` are never disconnected
- **Severity:** `medium`
- **Location:** [src/audio/AudioEngine.js:324-335](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:324), [src/audio/AudioEngine.js:354-377](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:354)
- **Description:** While one-shot SFX in `_play()` register into `this.voices` so `update()` calls `output.disconnect()`, `_tension()` connects `bass -> tremolo -> gain -> this.music` (`line 324`) and, when turning off (`lines 330-334`), schedules `bass.stop(now + 0.65)` and `pulse.stop(now + 0.65)` and nulls `this.tension` without ever disconnecting `gain` from `this.music`. `stopAmbience()` (`lines 367-376`) does the same with `gain -> this.ambience`.
- **Concrete failure scenario:** Over a long session where Heat repeatedly crosses level 3 or Devil Mode toggles mood between `'danger'` and `'devil'`/`'normal'`, each transition out of `'danger'` leaves a dead `GainNode` + `tremolo` chain permanently attached to the live `this.music` bus's input list in the `AudioContext` graph.
- **Suggested fix:** Register `{ end: now + 0.7, output: gain }` into `this.voices` (or attach `bass.onended = () => { gain.disconnect(); tremolo.disconnect(); depth.disconnect(); }`, and similarly `noise.onended = () => gain.disconnect()` in `stopAmbience()`).

---

### CR-011 — Defeat points are calculated before the killing hit updates `combo` and `multiplier`
- **Severity:** `low`
- **Location:** [src/core/Game.js:214](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:214), [src/core/Game.js:237-250](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:237), [src/core/Game.js:255-265](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:255), [src/entities/NPC.js:121](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:121), [src/entities/NPC.js:142](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:142)
- **Description:** `NPCManager.resolveAttack()` calls `npc.takeHit()`, which immediately invokes `npc.die()` and synchronously emits `'npc:defeated'` -> `this.rules.onDefeat(npc.type)` *before* `onPlayerHitframe` / `onPlayerSlam` iterates `res` to call `this.rules.onHit(...)`.
- **Concrete failure scenario:** Land two jabs (`combo = 2`, `multiplier = 1`) and defeat a police fish (`base = 300`) with the 3rd combo hit (`haymaker`): `onDefeat('police')` runs first and awards `300 * 1 = 300` points instead of `300 * 2 = 600` points, and only afterward does `onHit()` increment `combo` to `3` and `multiplier` to `2`.
- **Suggested fix:** Call `this.rules.onHit(...)` before `this.rules.onDefeat(...)` (e.g., process `onHit` and `onDefeat` from the returned `res` array in `onPlayerHitframe` / `onPlayerSlam` rather than scoring inside the synchronous `'npc:defeated'` side effect, or emit `'npc:defeated'` after recording the hit).

---

### CR-012 — Redundant per-frame GPU instance-buffer uploads in `FX.update()` and avoidable per-frame allocations in `NPCManager` / `NPC` / `ThirdPersonCamera`
- **Severity:** `low`
- **Location:** [src/fx/FX.js:200-222](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/fx/FX.js:200), [src/entities/NPCManager.js:65](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:65), [src/entities/NPCManager.js:89](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:89), [src/entities/NPCManager.js:100](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:100), [src/entities/NPCManager.js:109](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPCManager.js:109), [src/entities/NPC.js:154](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:154), [src/entities/NPC.js:276-281](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:276), [src/camera/ThirdPersonCamera.js:60](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/camera/ThirdPersonCamera.js:60)
- **Description:**
  1. `FX.update()` unconditionally sets `needsUpdate = true` on `pmesh.instanceMatrix` (900 matrices = 57.6 KB), `pmesh.instanceColor` (10.8 KB), `gmesh.instanceMatrix` (19.2 KB), and `gmesh.instanceColor` (3.6 KB) every frame without checking `n > 0` / `gn > 0` or setting `clearUpdateRanges()` + `addUpdateRange(...)`.
  2. `NPCManager.update()` allocates 4 `.filter()` arrays + closures every frame (two just to count living citizens and police even though `counts()` exists), `NPC.update()` and `_steer()` allocate `{x, z}` objects and a 9-element offset array per fleeing/chasing NPC every frame, and `ThirdPersonCamera._place()` allocates `off.clone()` (`new THREE.Vector3()`) every frame.
- **Concrete failure scenario:** When 1 dust particle is active, Three.js uploads all 900 particle matrices + colors (~68 KB) per frame via `gl.bufferSubData`; with 20 fleeing/chasing NPCs at 60 FPS, the update loop allocates ~3,500 short-lived arrays/objects per second, adding avoidable minor-GC churn.
- **Suggested fix:** Only mark `pmesh`/`gmesh` attributes dirty when `n > 0` (or `prevCount > 0`) and restrict upload size via `updateRanges`; hoist the probe array `[0, 0.5, -0.5, ...]` to module scope in `NPC.js`; reuse a scratch `Vector3` in `ThirdPersonCamera._place()`; and count living citizens/police with a single loop in `NPCManager.update()`.

---

### CR-013 — Cross Road (`x = -44`) is ignored by player footstep surface detection
- **Severity:** `low`
- **Location:** [src/entities/Player.js:182](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/Player.js:182), [src/world/terrain.js:8-9](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/terrain.js:8)
- **Description:** `Player.js:182` computes `onRoad: Math.abs(this.pos.z) < 4.6`, checking only the east-west `ROAD` (`z = 0`) and ignoring `CROSS_ROAD` (`x = -44, halfWidth = 4, z ∈ [-60, 60]`).
- **Concrete failure scenario:** Run north or south along the paved asphalt Cross Road at `x = -44, z = 25`: `onRoad` evaluates to `false`, playing muffled sand footsteps (`footstep_snow_002`) and spawning sand-colored dust clouds (`0xf1dfb0`) on top of paved asphalt.
- **Suggested fix:** Import `ROAD` and `CROSS_ROAD` from `../world/terrain.js` and compute `onRoad: Math.abs(this.pos.z - ROAD.z) < ROAD.halfWidth || (Math.abs(this.pos.x - CROSS_ROAD.x) < CROSS_ROAD.halfWidth && Math.abs(this.pos.z) <= CROSS_ROAD.zMax)`.

---

### CR-014 — NPC facial expressions fail to update on witness `alarm()` flee and post-chase de-aggro
- **Severity:** `low`
- **Location:** [src/entities/NPC.js:95-101](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:95), [src/entities/NPC.js:189-191](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:189)
- **Description:** When a citizen enters `'flee'` by witnessing nearby violence (`alarm()`), `this.rig.setExpression('scared')` is never called (only `stagger` recovery at `line 215` sets `'scared'`). Conversely, when a tough or police NPC exits `'chase'` back to `'idle'` (`lines 189-191`), `this.rig.setExpression('normal')` is never called.
- **Concrete failure scenario:** Punch a citizen in a crowd: surrounding witnesses scream `"AAH!"` and sprint away flailing their arms overhead while keeping calm smiling faces (`currentExpr === 'normal'`, including casual idle eye-blinking and slow tail wag in `FishModel.update`); meanwhile, a tough fish you outrun (`dP > 34`) wanders calmly in `'idle'` permanently locked in the `'angry'` teeth-gritting face.
- **Suggested fix:** Call `this.rig.setExpression?.('scared')` inside `NPC.alarm()` when setting `'flee'`, and call `this.rig.setExpression?.('normal')` when `chase` returns to `'idle'` in `NPC.js:189-191`.

---

### CR-015 — `World.build()` mutates module-global `flatZones` without clearing, and `buildUrchinHouse` ignores `rotY` when placing its porch collider
- **Severity:** `low`
- **Location:** [src/world/World.js:64](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/World.js:64), [src/world/terrain.js:12](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/terrain.js:12), [src/world/houses.js:211](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/houses.js:211)
- **Description:** `World.build()` appends 12 lot entries to the exported module-level `flatZones` array in `terrain.js` without clearing prior entries, and `buildUrchinHouse(colliders, x, z, rotY)` places its porch box collider at `(x, z + R + 0.1)` instead of rotating the `(0, R + 0.1)` offset around `(x, z)` by `rotY`.
- **Concrete failure scenario:** Constructing `World` multiple times in automated test suites accumulates 12 duplicate `flatZones` entries per run, linearly degrading every `heightAt(x, z)` call; calling `buildUrchinHouse(c, x, z, Math.PI)` places the visual porch on `-Z` (`z - 4.8`) while leaving the solid porch collider on `+Z` (`z + 4.8`).
- **Suggested fix:** Clear `flatZones.length = 0` at the start of `World.build()`, and compute the porch collider center in `buildUrchinHouse` as `(x + Math.sin(rotY) * (R + 0.1), z + Math.cos(rotY) * (R + 0.1))`.

---

### CR-016 — Minor dead code, unremoved `contextmenu` listener in `Input.dispose()`, and hardcoded shadow-map texel snap
- **Severity:** `nit`
- **Location:** [src/core/Input.js:13-14](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Input.js:13), [src/core/Input.js:50](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Input.js:50), [src/core/Input.js:91-100](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Input.js:91), [src/world/props.js:95-96](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/props.js:95), [src/world/props.js:155](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/props.js:155), [src/world/houses.js:25](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/houses.js:25), [src/world/World.js:157](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/World.js:157)
- **Description:**
  1. `Input` defines unused `this.sensitivity` / `this.invertY` properties (`lines 13-14`) and registers `canvas.addEventListener('contextmenu', this._onContext)` (`line 50`) without removing it in `Input.dispose()` (`lines 91-100`).
  2. `tubeCoralGeometry` (`props.js:95-96`) constructs a `new THREE.TorusGeometry(...)` and immediately `parts.pop()`s it on every loop iteration; `rockMat` (`props.js:155, 169`) is unused; `onSurface` (`houses.js:25`) computes `-Math.atan(slope) * -1 * -1` into an unused `rot` field.
  3. `World.update()` (`World.js:157`) hardcodes `const texel = (34 * 2) / 2048` instead of reading `sun.shadow.mapSize.x` (`1024` on Medium quality).
- **Concrete failure scenario:** Calling `input.dispose()` leaves `contextmenu` blocked on the canvas; Medium quality snaps the directional shadow frustum to half-texels rather than full texels, allowing slight shadow-edge shimmer while moving.
- **Suggested fix:** Remove the dead fields/allocations, add `this.canvas.removeEventListener('contextmenu', this._onContext)` to `Input.dispose()`, and compute `const texel = (34 * 2) / (sun.shadow.mapSize.x || 2048)` in `World.update()`.

---

## Suspected findings

### CR-017 — Ogg Vorbis-only music files lack a codec or procedural fallback on older WebKit / iOS Safari builds
- **Severity:** `low`
- **Location:** [src/audio/AudioEngine.js:256-278](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:256)
- **Description:** Whereas SFX `.ogg` decode failures in `_load()` cleanly fall back to procedural WebAudio synthesis via `sampleFallback` (`AudioEngine.js:133-135, 232`), background music (`daily-beetle.ogg`, `carefree.ogg`) uses `new Audio(audioRoot + 'music/' + tracks[track] + '.ogg')` with no `.m4a`/`.mp3` fallback source.
- **Concrete failure scenario:** On iOS/iPadOS Safari prior to 18.4 or stripped WebKit desktop builds without native Ogg Vorbis `<audio>` support, `deck.element.play()` rejects with `NotSupportedError`; `_switchMusic` catches it and sets `this.track = null`, leaving gameplay and menus without music (SFX and ambience still work).
- **Suggested fix:** Provide `.mp3` / `.m4a` alternate sources checked via `audio.canPlayType('audio/ogg; codecs="vorbis"')`, or synthesize a lightweight procedural loop fallback when media playback is unsupported.

---

### CR-018 — Potential GLSL `0.0 / 0.0` (`NaN`) singularity in `causticAt()` fragment shader
- **Severity:** `low`
- **Location:** [src/render/toon.js:144](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/render/toon.js:144), [src/render/toon.js:164](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/render/toon.js:164)
- **Description:** `CAUSTIC_GLSL` evaluates `1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)))` without guarding denominators against exact zero.
- **Concrete failure scenario:** At the exact world XZ point where `vCWorld.xz * scale + vec2(3.1, 7.3) == vec2(0.0)` (e.g., `(-10.333, -24.333)` on terrain) on a frame where `sin(tt)` or `cos(tt)` hits `0.0`, `0.0 / 0.0` produces `NaN`; on mobile GPUs whose `clamp(NaN, 0.0, 1.0)` propagates `NaN`, single pixels can flash corrupt values.
- **Suggested fix:** Add small epsilons to the denominators: `max(abs(sin(i.x + tt)), 1e-4)` (preserving sign or taking `length(...) + 1e-4`) so neither inner divisions nor `length(...)` can divide by zero.

---

## Checked and OK

- **NPC & FishModel GPU memory lifecycle ([src/entities/NPC.js:376-379](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/entities/NPC.js:376), [src/characters/FishModel.js:771-780](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/characters/FishModel.js:771), [src/characters/FishModel.js:847-852](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/characters/FishModel.js:847), [src/characters/fishParts.js:23-129](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/characters/fishParts.js:23)):** Verified thoroughly. Canonical geometry templates are built once into flat `Float32Array`s (`templateCache`), per-NPC `BufferGeometry` instances (including lazily generated facial expression meshes) are all tracked in `ownedGeos` and disposed in `NPC.dispose()`, outline meshes share parent geometries and discrete cached `outlineMaterial` widths (only 5 shader programs total), and emote/health-bar `Sprite`s reuse cached `SpriteMaterial`s and `CanvasTexture`s. Repeated NPC spawning/sinking/clearing does **not** leak WebGL geometries, materials, or textures.
- **Oriented-box XZ rotation math ([src/world/Colliders.js:61-82](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:61), [src/world/Colliders.js:160-175](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:160)):** Verified against Three.js right-handed `+Y` rotation (`X' = (cos θ, -sin θ)`, `Z' = (sin θ, cos θ)`). Both world-to-local transpose and local-to-world normal reconstruction match visual `group.rotation.y = rotY`.
- **Spatial hash key injectivity ([src/world/Colliders.js:16](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/world/Colliders.js:16)):** `ix * 100003 + iz` with `cellSize = 8` is collision-free for all map coordinates (`|iz| < 50001`).
- **Event bus isolation ([src/core/events.js:10-16](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/events.js:10)):** Iterates a shallow snapshot `[...set]` and wraps each listener in `try/catch`, preventing a throwing subscriber or mid-emit unsubscribe from breaking gameplay.
- **`localStorage` access ([src/core/Game.js:76-81](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:76), [src/core/Game.js:107-108](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/Game.js:107)):** All `getItem`/`setItem` calls are wrapped in `try/catch`, surviving private-browsing or sandboxed storage restrictions.
- **Deterministic RNG & pure rule/combat testability ([src/core/rng.js:2-33](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/core/rng.js:2), [src/combat/Combat.js:1-83](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/combat/Combat.js:1), [src/game/GameRules.js:1-139](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/game/GameRules.js:1)):** `mulberry32`, `angleDiff`, `Combat.js`, and `GameRules.js` have zero DOM/Three.js imports and clean deterministic contracts.
- **Music deck crossfade race protection ([src/audio/AudioEngine.js:244-291](C:/Users/hanwd/Desktop/01_Projects/Active/Devil-Patrick/src/audio/AudioEngine.js:244)):** `this.musicRevision` and `clearTimeout(deck.timer)` properly guard overlapping async track switches.

---

## Overall assessment

- **Architecture:** Cleanly layered and modular for a ~6.5k-line vanilla ES-module game. Separating pure domain logic (`Combat.js`, `GameRules.js`, `rng.js`) from Three.js scene/entity presentation (`World`, `Player`, `NPCManager`, `FX`) and decoupling cross-cutting effects (audio, particles, camera trauma, HUD) via a synchronous `Events` bus keeps dependencies acyclic and easy to trace. The `window.__GAME__` debug/test harness (`setManual`, `advance`, `setInput`, telemetry snapshots) is particularly well designed for deterministic E2E verification.
- **Maintainability:** High readability overall, concise file sizes (most modules 80–380 lines), and thoughtful procedural rendering engineering — especially the flat-typed-array slot-template caching in `FishModel.js` / `fishParts.js`, discrete outline-width shader caching in `toon.js`, and pooled instanced particles/decals in `FX.js`. The main recurring weakness lies at **integration boundaries and lifecycle transitions**: state resets (`resetRun`, `enterMenu`, `GameRules.reset`), CSS pointer-event layering vs. pointer-lock acquisition, terrain elevation vs. prop collider heights, and hand-rolled angle math duplicating `rng.angleDiff`.
- **Code-Quality Score: 7.8 / 10**
  - **Justification:** Strong architecture, zero NPC GPU resource leaks, cohesive procedural visuals/audio, and testable pure rules earn high marks (+8.5 baseline). Deducted ~0.7 points for four confirmed high-severity integration/math bugs (unreachable HUD pointer-lock recovery, stale Devil Mode/heat/corpse state across restarts and menus, broken NPC melee angle modulo once `yaw > 2π`, and missing terrain `y` offsets on prop colliders) plus medium-severity startup settings, jump/slam edge cases, and tab-visibility audio issues — all of which have localized, low-risk fixes.
