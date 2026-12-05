# Test Plan — Devil Patrick

v1.0 · 2026-12-05T14:23:56Z · test-engineer (claude-sonnet-5-5) · task T-008

## 1. Scope
In scope: the pure logic modules (`src/combat/Combat.js`, `src/game/GameRules.js`, `src/core/rng.js`, `src/world/Colliders.js`)
and scripted browser play of the production build. Requirement IDs refer to `research/REQUIREMENTS.csv`.
World and character requirements that were replaced by the original-design pivot follow `REQUIREMENT_CHANGES.csv`.

## 2. Test levels
| Level | Tooling | Command | What it can show |
|---|---|---|---|
| Unit | node:test, node:assert, no DOM | `npm run test:unit` | Exact rules, numbers and geometry |
| End to end | Playwright + installed Chrome (headless), Vite preview of `dist/` | `npm run test:e2e` | The systems work together in the built game |
| Visual review | A person or agent reads the screenshots | manual | Layout, readability, style |
| Performance | `window.__GAME__.perf()` recorded by the smoke test | part of smoke | A snapshot only; no thresholds are asserted |

`npm run test:e2e` builds first, then runs smoke and gameplay with `--dist`, so source edits by other agents cannot hot-reload
the page (BUG-006). Screenshots go to `research/evidence/screenshots/test-runs/<stamp>/`, JSON results to
`research/evidence/test-outputs/run-all_<stamp>_<name>.json`. The summary file records the commit and any uncommitted source changes.

## 3. Unit test cases
### combat.test.mjs (22)

| ID | Case | Requirements | Last result |
|---|---|---|---|
| U-101 | ATTACKS table holds the designed damage values and is frozen | R-C01, R-C03 | pass |
| U-102 | combo is jab, jab2, haymaker with a positive queue window | R-C01, R-C03 | pass |
| U-103 | computeDamage returns base damage without context | R-C03 | pass |
| U-104 | devil mode multiplies damage by exactly 2 | R-C03 | pass |
| U-105 | slam height bonus is 6 per metre, capped at +20, never negative | R-C03 | pass |
| U-106 | slam damage falls off linearly to 60 % at the edge and is clamped | R-C03 | pass |
| U-107 | slam bonus, falloff and devil multiplier combine, result is rounded | R-C03 | pass |
| U-108 | non-slam attacks ignore fall height and distance | R-C03 | pass |
| U-109 | wrapAngle maps arbitrary angles to an equivalent angle within one half turn | R-C02 | pass |
| U-110 | wrapAngle honours its documented half-open interval (-PI, PI] at the seam | R-C02 | FAIL (BUG-103) |
| U-111 | range limit is inclusive of the target radius | R-C02 | pass |
| U-112 | arc boundary is half-arc plus the angular size of the target, on both sides | R-C02 | pass |
| U-113 | yaw convention: yaw 0 faces +Z, yaw PI/2 faces +X | R-C02 | pass |
| U-114 | arc test wraps correctly across the +/-PI seam and for unwrapped yaw | R-C02 | pass |
| U-115 | vertical limit: \|dy\| up to maxDy hits, beyond misses | R-C02 | pass |
| U-116 | overlapping targets are hit from any facing; 360-degree attacks hit behind | R-C02 | pass |
| U-117 | findTargets skips dead and out-of-arc targets and sorts by distance | R-C02, R-C06 | pass |
| U-118 | findTargets honours rangeOverride and a default radius of 0.5 | R-C02 | pass |
| U-119 | spin (360 degrees) hits targets on every side | R-C02 | pass |
| U-120 | knockback pushes away from the origin with the attack strength | R-C04 | pass |
| U-121 | devil knockback is stronger (x1.35 horizontal, x1.2 vertical) | R-C04 | pass |
| U-122 | knockback with coincident positions is finite (no NaN) | R-C04 | pass |

### rules.test.mjs (27)

| ID | Case | Requirements | Last result |
|---|---|---|---|
| U-201 | initial state is empty and the default emitter is optional | R-U05 | pass |
| U-202 | score per NPC type; unknown types score as citizens | R-U06 | pass |
| U-203 | multiplier grows every 3 chained hits and caps at x5 | R-U05 | pass |
| U-204 | defeat points are multiplied by the current multiplier | R-U05 | pass |
| U-205 | combo survives just under the timeout and resets after it | R-U05 | pass |
| U-206 | each hit restarts the combo timer; timeout also fires at exactly 3 s | R-U05 | pass |
| U-207 | heat thresholds: level rises at whole numbers, with type-dependent gain | R-N08 | pass |
| U-208 | heat level is capped at 5 and raw heat stays below 6 | R-N08 | pass |
| U-209 | heat does not decay until strictly more than 15 s without violence | R-N08 | pass |
| U-210 | BUG-007 regression: decay from an exact integer heat drops exactly one level | R-N08 | pass |
| U-211 | after the first drop, further levels drop one at a time every 5 s | R-N08 | pass |
| U-212 | violence resets the heat decay delay | R-N08 | pass |
| U-213 | sub-level heat decays to zero without a level event | R-N08 | pass |
| U-214 | devil meter fills from hits and defeats and is capped at 100 | R-U05 | pass |
| U-215 | devil mode activates only with a full meter and only once | R-U05 | pass |
| U-216 | devil mode drains over 12 s, blocks meter gain, then expires | R-U05 | pass |
| U-217 | challenge defeat5 completes on the 5th defeat | R-U05 | pass |
| U-218 | challenge combo3 completes only on a finisher hit | R-U05 | pass |
| U-219 | challenge slam3 needs at least 3 fish in one slam | R-U05 | pass |
| U-220 | challenge heat3 completes when heat level 3 is reached through violence | R-U05 | pass |
| U-221 | challenge police completes only for a police fish | R-U05 | pass |
| U-222 | challenge devil completes on activation, not on a full meter | R-U05 | pass |
| U-223 | challenge defeat30 completes on the 30th defeat | R-U05 | pass |
| U-224 | each challenge pays its bonus once and emits progress | R-U05 | pass |
| U-225 | score event carries the new total, the points and the type | R-U06 | pass |
| U-226 | summary reports the run and returns a copy of the defeat counters | R-U06 | pass |
| U-227 | reset() restores a fresh state and does not leak into the CHALLENGES template | R-U07 | pass |

### rng.test.mjs (8)

| ID | Case | Requirements | Last result |
|---|---|---|---|
| U-301 | mulberry32 is deterministic per seed and differs between seeds | infrastructure | pass |
| U-302 | mulberry32 matches an independent reference implementation | infrastructure | pass |
| U-303 | mulberry32 output is in [0,1) with a plausible mean | infrastructure | pass |
| U-304 | RNG.float and RNG.int stay in bounds; int reaches both ends | infrastructure | pass |
| U-305 | RNG.pick, chance and sign behave at their limits | infrastructure | pass |
| U-306 | clamp, lerp, smoothstep, damp | infrastructure | pass |
| U-307 | angleDiff returns the shortest signed difference in (-PI, PI] | R-P07 | pass |
| U-308 | dampAngle turns the short way across the seam | R-P07 | pass |

### colliders.test.mjs (17)

| ID | Case | Requirements | Last result |
|---|---|---|---|
| U-401 | a point inside a circle is pushed out along the radius | R-W10, R-P10 | pass |
| U-402 | no contact when apart or exactly touching a circle | R-W10 | pass |
| U-403 | a point at the exact centre of a circle is also pushed out | R-W10, R-P10 | FAIL (BUG-101) |
| U-404 | box: contact from outside and push-out of a centre that is inside | R-W10 | pass |
| U-405 | rotated boxes use the three.js rotation.y convention | R-W10 | pass |
| U-406 | vertical filtering: standing on top or passing underneath is not pushed | R-P10, R-P06 | pass |
| U-407 | boundary circle keeps entities inside the map | R-W01 | pass |
| U-408 | resolving between two overlapping colliders ends outside both | R-P10 | pass |
| U-409 | spatial hash finds large, negative-coordinate and far colliders without duplicates | R-W10 | pass |
| U-410 | groundAt returns terrain height and standable tops only | R-P06 | pass |
| U-411 | groundAt ignores tall buildings and picks the highest standable top | R-P06 | pass |
| U-412 | blocked respects the margin | R-N05 | pass |
| U-413 | segmentT returns 1 with nothing in the way and the entry t on a circle | R-P02 | pass |
| U-414 | segmentT hits boxes, including rotated ones | R-P02 | pass |
| U-415 | segmentT: nearest hit wins, non-camera colliders and clear overhead lines are ignored | R-P02 | pass |
| U-416 | segmentT returns 0 when the segment starts inside a prism | R-P02 | pass |
| U-417 | segmentT detects a segment that enters a prism through its top face | R-P02 | FAIL (BUG-102) |

## 4. End-to-end cases

### Smoke (`tests/e2e/smoke.mjs`)
S-001: load, menu screenshot, press Play, simulate, walk forward, record player, NPC count and performance.
Requirements: R-U01, R-U02, R-X01; records data for R-N01 and R-D04.
It fails only on an exception or a console error. Title, state, NPC count, movement and performance are recorded but **not asserted**.

### Gameplay (`tests/e2e/gameplay.mjs`)
| ID | Check | Requirements | Limits of the check |
|---|---|---|---|
| C1 | Jab damages an NPC in front | R-C01, R-C02, R-N07, R-N09 | no out-of-arc negative case (unit tests cover that) |
| C2 | Repeated attacks defeat the NPC | R-N09, R-N10 | |
| C3 | Defeat raises score and counter | R-U06 | asserts score > 0 and total >= 1, not "exactly once" |
| C4 | Blood particles and decals produced | R-C05 | only decals > 0 is effective; the particle clause (>= 0) is always true |
| C5 | Defeated NPC rests on the ground | R-N10 | one corpse, one location |
| C6 | Witnesses flee or become alarmed | R-N06, R-N08 | one of two witnesses is enough |
| C7 | Spin damages NPCs on several sides | R-C01, R-C02 | at least 2 of 3 |
| C8 | Belly slam damages nearby NPCs | R-C01, R-C03 | at least 1 of 2; exact damage not checked |
| C9 | Player cannot walk through a house | R-W10, R-P10 | one house, player only |
| C10 | Player stops at the map boundary | R-W01 | one direction |
| C11 | Jump leaves the ground and lands | R-P06 | double jump not probed |
| C12 | Devil mode activates on a full meter | R-C01, R-U05 | meter is set directly |
| C13 | Police dispatched at heat >= 1 | R-N08 | heat is set directly and has decayed to 0 by the time of the check |
| C14 | Pause menu and Resume | R-U03 | Restart, Controls and Main Menu from pause not exercised |
| C15 | Aggressive NPC damages the player | R-N08 | aggression is forced |
| C16 | Death leads to game over | R-U05 | damage is applied directly |
| C17 | Restart resets score, HP, state | R-U07 | one restart; no repeated-restart stress or leak check |

The run also fails on any console error. `audio-check.mjs` and `webgl-probe.mjs` exist but are not part of `run-all.mjs` and were not run in T-008.

## 5. Entry and exit criteria
**Entry:** dependencies installed; Chrome available; for e2e, `npm run build` succeeds (checked by the runner).

**Exit (release candidate):**
1. All unit tests pass, or each failure has a bug ID and a written justification (R-X07).
2. `npm run test:e2e` exits 0 on the build made from the final commit, with no console errors (R-X06).
3. No open Critical or Major bug without justification (R-X07).
4. Screenshots of that run reviewed (R-X05) and results appended to `TEST_RESULTS.csv`.

**Status at v1.0:** unit 71/74, with 3 open low-severity bugs (BUG-101..103); e2e passed on commit fac8a38. Criteria 3-4 are not signed off here.

## 6. Known gaps
Not automatically testable here, needs human or visual judgement:
- Game feel: responsiveness, camera comfort, hit impact, difficulty, fun (R-P03, R-C04).
- Visual quality and character recognisability, animation quality, atmosphere, style (R-W07..R-W09, R-P08, R-P09, R-N02, R-U08, R-X03).
- Audio quality, mix and whether each sound is audibly distinct (R-A01..R-A05, R-C07).

Testable but not yet automated:
- Run speed vs walk speed (R-P05), camera-relative movement and turning (R-P04, R-P07), camera clipping (R-P02).
- Five-minute physics soak (R-P11), tunnelling probes after a jump (R-P10), NPC collision and navigation (R-N05, R-W10).
- NPC count at start, idle and wander behaviour (R-N01, R-N03, R-N04); prop variety (R-W06, R-X02).
- Controls panel (R-U04), repeated restart (R-U07), best-score storage, settings.
- Real pointer-lock mouse and keyboard input: e2e uses injected virtual input and manual stepping.
- Frame rate on real hardware: headless numbers are not a performance measurement (R-D04).
- Delivery and documentation requirements (R-D01..R-D06) are checked by review.

## 7. Observations for the lead (not logged as bugs; confirm intent)
- GAME_DESIGN.md says heat drops one level every 15 s without violence. The code drops the first after 15 s, then one every 5 s.
- GAME_DESIGN.md gives ranges 1.9 / 2.6 / 4.0 for punch / spin / slam; the code uses 2.0 / 2.75 / 4.2 (haymaker 2.3).
- After a decay, raw heat sits just under the next level (e.g. 1.999999999), so a single hit restores the level.
- Ten hits from zero give raw heat 0.9999999999999999 (floating point), so level 1 arrives on the eleventh.
