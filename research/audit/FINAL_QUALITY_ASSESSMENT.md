# Final independent quality assessment

## AC-FINAL · 2026-12-05

Candidate `bcba0c8210cb168d4d48c54a9bc8a53f6cc50dbc`, with game files frozen at `ce6a8da26967e3521f7dccca625df1e620f80749`. Independent rebuild `index-01cdXtmz.js`. Windows 10.0.26300, Node 22.19.0, installed headless Google Chrome 158.0.8127.89, ANGLE AMD Radeon D3D11. Default high quality, 1280×720 CSS pixels at DPR 1. Keyboard checks also ran at 1920×1080. Views and inputs are in the [evidence index](EVIDENCE_INDEX.csv) and [play runner](evidence/AC-FINAL/independent-play.mjs).

The scores are AI judgments using [rubric 1.0](AUDIT_PROTOCOL.md). Human ratings and listening observations are unavailable. The [comparison ledger](QUALITY_COMPARISON.csv) preserves the AC-02 values and records the evidence behind each change.

| Category | Score | Evidence IDs and justification |
| --- | --- | --- |
| Visual quality | 7 | E-ACF-03, 08, 09, 15. Warm terrain, bright landmark colors, coordinated outlines, shadows and water lighting read clearly in spawn, street and route views. The wall view shows only steps and ground, and a close KO graphic obscures the avatar's head. |
| Character modeling | 8 | E-ACF-03, 08, 09 and E-AC02-46–49. The original wrestler is legible from rear, front and side. Citizen forms, clothes and palettes are varied. Model files are unchanged from the AC-02 lineup. Some poses and figures still overlap in play. |
| Environment design | 8 | E-ACF-03, 08, 09, 13. Roads and three distinctive landmarks orient the route. Diner and road signs read clearly. Sand, rocks, plants and the playable rim are visible. Camera framing near scenery can reduce local orientation. |
| Gameplay quality | 8 | E-ACF-04, 06, 08, 09, 15. Two input-driven encounters with prepared targets went from ordinary attacks through witness flight, KO, HUD update and restart. The wider game supports clear score, Heat and challenge feedback. Wall and close-fight visibility limit the higher anchor. |
| Character movement | 7 | E-ACF-04, 08, 09, 11. Actual walk, Shift diagonal run, jump, landing, pointer lock, mouse orbit and wheel zoom responded in the sampled sessions. One-frame input latency was uninstrumented. At the aligned wall, the camera temporarily intersects the collider and then hides the avatar. |
| Animation quality | 7 | E-ACF-04, 06, 08, 09. Jump and landing, punches, spin, slam, NPC stagger, flight and defeat are distinct in captured frames and state transitions. The sampled mixed actions and character intersections are insufficient for a fully smooth-motion judgment. |
| Combat mechanics | 8 | E-ACF-02, 04, 05, 08, 09, 11. Unit boundaries, real inputs, multiple targets and defeat counting verify. Isolated nonlethal versus lethal blood, corpse re-hit and cap were checked. In-world defeat text interferes with feedback at close zoom. |
| NPC behavior | 8 | E-ACF-04, 05, 09, 13, 15. Idle, wander, notice, stagger, fleeing and hostile responses appear in the sampled runs. NPC recovery from the lighthouse center and map rim is observed. Extended crowded navigation and unobstructed recovery across the full route remain under-sampled. |
| Physics reliability | 7 | E-ACF-02, 04, 05, 08, 09, 11, 15. Direct center/top-entry and normal contact/jump/landing probes pass, as do sampled player and citizen boundary states. The five-minute run completed, and its harness leaves penetration, stuck states and transform finiteness unasserted. |
| User interface | 9 | E-ACF-03, 05, 06, 08, 09. Visible forward and reverse focus, activation, Back fit, restart, score and menu return verified across the desktop probes. The defeat graphic overlaps the avatar at close zoom. |
| Audio quality | unavailable | E-ACF-07, 09. Nine decoded samples, 27 cue calls, 18 synth renders, active production audio and lifecycle tests verify availability. No by-ear evaluation of balance, clipping, separation or transitions was available. |
| Performance | unavailable | E-ACF-01, 03, 10, 12, 15. Independent soak averaged 58.6 FPS and its worst brief crowded sample reached 33.40 ms p95. Ten restart samples and launch timings are recorded. Neither candidate's deposited final benchmark offers three 60 s samples per scene following 30 s warm-up with raw intervals. The AC-02 number remains in the ledger as a historically provisional score. |
| Stability | 8 | E-ACF-03–10, 15. Multiple play/restart loops and the complete 300 s mixed run finished with zero crashes, reported runtime errors or forced restarts. The run failed only its crowded performance threshold. Fifteen minutes of mixed play and longer persistent-state checks are unavailable. |
| Code quality | 7 | E-ACF-02, 05, 07, 08, 11, 12. Entry point, Game/Input, Colliders, Player, NPC manager, combat, UI and audio have traceable responsibilities. World/camera transients, weak test predicates, and the default evidence overwrite reduce confidence in failure paths. |
| Maintainability | 8 | E-ACF-01, 02, 05, 07, 12. README and architecture map to code and focused tests. A cue change traces from attack definitions and Game events through AudioEngine and the audio harness. Locked Vite's Node floor is narrower than the README, and some assertions overstate their predicates. |
| Requirement compliance | 7 | E-ACF-01–12, 14–15. 46/64 canonical verified (71.875%), with core play functioning. Thirteen are partial and five policy deviations count as non-passes. Across all 66 rows, including the two tracked overlaps, there are 48 verified. See the [requirement ledger](REQUIREMENT_VERIFICATION.csv). |

## AC-01 scaffold

**Status** — Pending the final playable candidate.  
**Candidate SHA and environment** — unavailable  
**Rubric** — [Version 1.0, frozen during AC-01](AUDIT_PROTOCOL.md)

Scores will be AI-generated independent judgments. AC-01 evidence does not support a score for any category.

| Category | Score | Evidence IDs and justification |
| --- | --- | --- |
| Visual quality | unavailable | Pending playable candidate and category evidence. |
| Character modeling | unavailable | Pending playable candidate and category evidence. |
| Environment design | unavailable | Pending playable candidate and category evidence. |
| Gameplay quality | unavailable | Pending playable candidate and category evidence. |
| Character movement | unavailable | Pending playable candidate and category evidence. |
| Animation quality | unavailable | Pending playable candidate and category evidence. |
| Combat mechanics | unavailable | Pending playable candidate and category evidence. |
| NPC behavior | unavailable | Pending playable candidate and category evidence. |
| Physics reliability | unavailable | Pending playable candidate and category evidence. |
| User interface | unavailable | Pending playable candidate and category evidence. |
| Audio quality | unavailable | Pending playable candidate and category evidence. |
| Performance | unavailable | Pending playable candidate and category evidence. |
| Stability | unavailable | Pending playable candidate and category evidence. |
| Code quality | unavailable | Pending playable candidate and category evidence. |
| Maintainability | unavailable | Pending playable candidate and category evidence. |
| Requirement compliance | unavailable | Pending playable candidate and category evidence. |
