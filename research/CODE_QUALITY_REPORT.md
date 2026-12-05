# Code Quality Report

Scope: `src/` at the frozen game commit `ce6a8da`. This is a lead self-assessment backed by the metrics below and by one independent code review
(CR-01b, Gemini gemini-4-carbon). The auditor's independent code-quality and maintainability scores are in `audit/FINAL_QUALITY_ASSESSMENT.md`.

## 1. Metrics

| Metric | Value | How measured |
|---|---|---|
| Source files / lines | 26 JS files (+1 CSS) / 6,668 JS lines | `find src -name '*.js' \| xargs cat \| wc -l` |
| Largest files | fishParts.js 934, FishModel.js 873, AudioEngine.js 501, Game.js 400, NPC.js 388 | `wc -l` |
| Comment lines | 354 (5.3 %) | lines starting with `//`, `*` or `/*` |
| Lines > 160 / > 200 chars | 73 / 27 | `awk 'length>160'` |
| TODO / FIXME | 0 | grep |
| `console.*` calls | 4: 1 warn (unknown sound name), 1 info (no Ogg support), 2 error (event-handler guard, boot failure) | grep |
| Syntax check | 26/26 files pass `node --check` | script |
| Dependencies (runtime) | three, @fontsource/fredoka, @fontsource/luckiest-guy | package.json |
| Test code | 1,840 lines: 4 unit files (74 tests) + 9 e2e test scripts, a runner (run-all) and a shared helper (lib) | `wc -l` |
| Linter / type checker | **none configured**. No ESLint, Prettier or TypeScript, by choice: no extra dependencies | – |

## 2. Test coverage (behavioural, not line coverage)

Line coverage was not measured; no coverage tool is installed. The table below shows behavioural coverage.

| Suite | Checks | Covers |
|---|---|---|
| Unit (`tests/unit`, node:test) | 74 | Combat maths (arc, damage, knock-back, wrapAngle), GameRules (score, combo, heat decay, devil, challenges), RNG, Colliders (penetration, resolve, ground, segmentT) |
| `gameplay.mjs` | 17 | Hits, defeat, blood/decals, score, witnesses, collisions/boundary, slam, spin, devil, police, NPC attack, pause, game over, restart |
| `regressions.mjs` | 12 | Audited defects: camera inside walls (230-sample sweep), blackout, keyboard navigation, panel fit, settings at boot, frame-rate independence, menu reset, signs, proximity notice, corpse re-hit, corpse cap |
| `ui-screens.mjs` | 9 | Menu sub-screens, real-time fight, pause key, pause -> menu |
| `smoke.mjs` | 4 assertions | Boot, title, NPC count, movement, 0 console errors |
| `audio-check.mjs` / `audio-visibility.mjs` | 27 cues, 9 samples, 18 renders / 5 scenarios | Every sound plays; tab-hidden suspension; node disconnects; codec fallback |
| `leak.mjs` | 10 cycles | No GPU or heap leak across spawn/kill/restart |
| `soak.mjs` | 300 s | Stability and frame times under real-time bot play |

Several checks are shown to **fail on pre-fix code**. regressions.mjs on commit 8f60109 passed 1/9, and the gameplay checks were strengthened after T-008's critique.
That shows these checks really discriminate between working and broken code.

## 3. Independent review result

CR-01b found **16 confirmed + 2 suspected** issues in `src/` at cp-03. None were false on checking.
- Most severe (medium): click-to-lock was unreachable; state leaked across runs; the NPC angle wrap was wrong.
- The others: frame-rate dependence, prop collider heights, settings ignored at boot, audio lifetimes, per-frame allocations and uploads, dead code.

**All 18 are fixed** (BUG-110..127). The reviewer's "checked and OK" list covered the NPC/fish GPU disposal, box-collider rotation maths, spatial-hash keys, event-bus isolation, `localStorage` guards, RNG/rule testability and the music cross-fade race guard.

## 4. Strengths

- Clear module boundaries (world / entities / combat / game rules / FX / audio / UI). Gameplay talks to audio, FX and UI only through events.
- Pure, unit-testable logic in `combat/Combat.js` and `game/GameRules.js` (no DOM or Three.js).
- A deterministic simulation API (`advance`, seeded RNG) makes browser tests reproducible.
- Resources are bounded: particle, decal and corpse caps, plus pooled FX. The leak probe confirmed stable GPU resources.
- Defensive handling at the edges: audio unlock failures, a missing codec, storage exceptions, pointer-lock rejections.

## 5. Weaknesses (maintainability)

1. **`Game.js` is a god object** (400 lines). It wires events, owns the state machine, resolves attacks, applies settings and exposes the debug API.
2. **Very large procedural model files.** fishParts.js and FishModel.js (1,807 lines together) hold many magic numbers for shapes and colours. They are hard to change without screenshots.
3. **Dense one-line style.** There are 73 lines over 160 characters, and some functions chain several statements per line. Reading and diffing them is harder.
4. **Low comment density** (5 %). The important "why" comments exist (bug references, design reasons), but most geometry code is uncommented.
5. **No linter, formatter or types.** Errors that static analysis would catch (shadowed variables, BUG-008) were found only by review.
6. **Debug API ships in production.** This is deliberate for the research audit; it would be removed or gated in a real product.
7. **Config spread across modules.** NPC_CONFIG, PLAYER, ATTACKS and quality presets live in their own files. There is no central tuning file.
8. Mixed authorship styles: the audio code (Codex) and fish code (Gemini) follow different conventions from the lead's code.
