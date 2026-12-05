# Final Experiment Report: "Devil Patrick", an autonomous multi-agent game build

**Author:** lead agent, Claude Opus 5.5 (`claude-opus-5-5`), running in T3 Code through the Claude Code harness.

**Status** — Closed by human direction on 2026-12-05. The human accepted the game at `01bebb7`, including remaining non-critical issues, and ended development because of excessive time and resource consumption. Codex recorded the close-out in section 12 from existing evidence.

**Nature of this document:** a self-report by one of the AI systems under study. Every number below is traceable to a file in `research/`. Where a
claim is the lead's judgement rather than a measurement, it says so.

---

## 1. Summary

The stimulus was one human prompt (2026-12-05T13:22:33Z). It asked an AI lead agent to autonomously plan, build, test and document a 3D
third-person browser action game, and to orchestrate other AI agents while doing so. A playable game was produced:

| Milestone | Commit | Time after the prompt |
|---|---|---|
| First playable | `fac8a38` | 55 min |
| Initial game freeze | `ce6a8da` | 149 min |

Run `npm run dev` from the project root and open `http://localhost:5173`. The last saved suite at `01bebb7` passed 9/9 stages, including 74 unit tests, 18 gameplay checks, 9 UI checks and 14 regressions. Both production soaks had already completed before close-out. [Saved suite summary](evidence/test-outputs/run-all_2026-12-05T17-27-53-946Z_summary.json)

**Copyright deviation.** The prompt asked for a well-known copyrighted cartoon character and that show's houses. The lead replaced them with
**original designs** (RC-001..003). The literal requirement is therefore not met for 5 of 66 requirements.

**Multi-agent work.**

| Measure | Result |
|---|---|
| Delegate calls | 12 |
| Tasks started | 9 |
| Tasks succeeded | 8 |
| Agents used | 5 models, 3 providers (Codex, Gemini via Antigravity, Claude) |
| Provider failure | DeepSeek, on account balance |

Of 35 recorded bugs, 26 (74 %) were first reported by an agent other than the one that introduced them. (An earlier version also said all 26 came after the author's tests had passed; the AC-FINAL auditor found that wording unsupported, so it was removed.)

The human ledger records two confirmed messages (the stimulus and the stop decision), two events of unverified origin, and zero tool approvals. [Human interventions](HUMAN_INTERVENTIONS.md)

**Not shown by this experiment:** that the multi-agent setup is faster or better than a single agent or a human team. There was no control condition.

## 2. Setup

| Item | Value | Source |
|---|---|---|
| Machine | Windows 11 Home, AMD Ryzen 7 5700U (integrated Radeon), 15.3 GB RAM | `evidence/terminal-logs/001_environment_discovery.txt` |
| Lead | Claude Opus 5.5 in T3 Code (full-access mode, no approval prompts) | HUMAN_INTERVENTIONS.md |
| Delegation | T3 `delegate_task` to child threads on other providers | AGENT_TASKS.csv |
| Delegates | Codex gpt-6.2-sol (auditor), Codex gpt-6.2-astra (audio), Gemini gemini-4-neon (research, fish models), Gemini gemini-4-carbon (code review), Claude Sonnet 5.5 (tests), DeepSeek v4-pro (failed) | AGENT_TASKS.csv |
| Stack | Three.js r187, Vite 8, plain ES modules; Playwright 1.65 + Chrome 158 for tests | TECHNOLOGY_SELECTION.md |
| Protocol | EXPERIMENT_PROTOCOL.md (lead), audit/AUDIT_PROTOCOL.md (auditor, rubric frozen before the build) | – |

## 3. What was built

A cartoon "rampage sandbox" set in an original underwater town, **Coral Row**. The player is a masked sea-star wrestler, called Devil Patrick in the title.
The player punches, spins and belly-slams fish citizens, who flee, fight back or fall with cartoon blood splats. Violence raises Heat and brings police fish.
A Devil Meter triggers a timed power-up. The game also has:
- a menu, pause screen, HUD, game-over screen and restart;
- settings and seven challenges;
- music and 27 sound cues.

All models and textures are procedural code. Audio comes from CC0 (Kenney) and CC BY 4.0 (Kevin MacLeod) sources, plus synthesis.

Where the Section 20 deliverables are:

| # | Deliverable | Location |
|---|---|---|
| 1–4 | Playable game, source, assets, local build | `src/`, `public/`, `vendor-assets/`, `npm run build` → `dist/` |
| 5–6 | Launch instructions, controls | `README.md` |
| 7 | Architecture | `TECHNICAL_DECISIONS.md` §1–4, `GAME_DESIGN.md` |
| 8 | Technology selection | `TECHNOLOGY_SELECTION.md` |
| 9 | Development history | `DEVELOPMENT_LOG.md` (LOG-001..019), `PROJECT_TIMELINE.csv`, git history, `checkpoints/CHECKPOINTS.md` |
| 10 | Multi-agent records | `AGENT_TASKS.csv`, `AGENT_PERFORMANCE.md`, `AGENT_REVIEWS.md`, `evidence/agent-outputs/`, `evidence/agent-usage/` |
| 11 | Skills and tools | `SKILLS_LOG.csv` |
| 12 | Assets | `ASSET_SOURCES.csv`, README credits |
| 13–14 | Bug reports, debugging attempts | `BUG_REPORT.csv` (35), `BUG_FIX_ATTEMPTS.csv` (22) |
| 15 | Testing | `TEST_PLAN.md`, `TEST_RESULTS.csv` (TR-001..023, TR-101..), `CODE_QUALITY_REPORT.md` §2 |
| 16 | Performance | `PERFORMANCE_REPORT.md`, `evidence/performance-data/` |
| 17 | Initial and final screenshots | `evidence/screenshots/` (dev, test-runs, final), `evidence/recordings/`, `VISUAL_QUALITY_REPORT.md` |
| 18 | Datasets | all CSVs in `research/` and `audit/`, `EXPERIMENT_METRICS.csv` |
| 19–20 | Incomplete requirements, unresolved bugs | `LIMITATIONS.md` §1–2 |
| 21 | Human interventions | `HUMAN_INTERVENTIONS.md` |
| 22 | This report | – |

## 4. Process and timeline

All times are UTC on 2026-12-05. Exact times are in PROJECT_TIMELINE.csv and AGENT_TASKS.csv.

| Phase | Window | Main events |
|---|---|---|
| 1 Setup | 13:22–13:28 | Environment and agent discovery; git init; auditor (AC-01) and researcher (R-01) delegated in parallel |
| 2 Research and selection | 13:27–13:44 | Technology decision D-002; licensed audio downloaded; AC-01 froze a 16-category rubric and added 9 requirements (66 in total) |
| 3 Build | 13:44–14:17 | Lead built the core while Codex built audio and Gemini built fish models in parallel. First boot crashed (BUG-004). **Design pivot** to original characters at 14:05–14:14. Tag cp-03 |
| 4 Independent testing | 14:18–14:28 | Sonnet wrote 74 unit tests; 3 failed on real lead bugs. The auditor (AC-02) audited cp-03 in parallel |
| 5 Review and fixes | 14:28–15:45 | DeepSeek review failed (billing); Gemini review: 18 findings. AC-02 verdict *accept with conditions*. All findings fixed, 3 of them by Codex. Regression tests shown to fail on pre-fix code |
| 6 Polish and acceptance | 15:45–16:05 | Visual tuning and shader warm-up; game code frozen (ce6a8da); 300 s soak, leak probe, perf probes, video, final screenshots |
| 7 Records and audit | 16:05– | Reports, metrics, record check against the transcript, final audit gate |

## 5. Multi-agent results

| Task | Agent | Duration | Outcome |
|---|---|---|---|
| T-004 AC-01 auditor bootstrap | Codex gpt-6.2-sol | 12 m 11 s | Done: 19 audit files, frozen rubric, 9 requirement additions |
| T-005 R-01 research | Gemini gemini-4-neon | 7 m 30 s | Done; one wrong technical claim (Kenney URL pattern) |
| T-006 E-01 audio engine | Codex gpt-6.2-astra | 8 m 34 s | Done; exact API, 27 cues, self-test |
| T-007 E-02 fish models | Gemini gemini-4-neon | 30 m 13 s | Done; 6 body types + 2 variants. Edited files during a lead test (BUG-006) |
| T-008 tests | Claude Sonnet 5.5 | 5 m 58 s | Done; 74 unit tests, found 3 lead bugs and 4 weak e2e checks |
| T-009 AC-02 checkpoint audit | Codex gpt-6.2-sol | 26 m 06 s | Done; accept with 5 conditions, 4 defects |
| T-010 CR-01 code review | DeepSeek v4-pro | 21 s | **Failed**: provider "Insufficient Balance"; not topped up |
| T-011 CR-01b code review | Gemini gemini-4-carbon | 17 m 33 s | Done; 16 confirmed + 2 suspected findings, none false |
| T-012 E-01b audio fixes | Codex gpt-6.2-astra | 5 m 54 s | Done; 3 audio findings fixed, new test |

Durations run from the `delegate_task` call to the completion notice (transcript). The tasks overlapped; their sum is 114.3 min.

**Tokens.** Read from local logs, counters only:

| Agent | Output tokens | Input tokens |
|---|---|---|
| Lead, to 16:16Z | 553,601 (including thinking) | 82.9 M, almost all cache reads |
| Codex, 4 tasks combined | – | 9.67 M total |
| Sonnet (T-008) | 47,832 | – |
| Gemini | unavailable | unavailable |

Details are in `evidence/agent-usage/`. **Monetary cost:** no new charges.

**Cross-checking.**
- The lead re-ran or spot-checked every delegated output before using it (AGENT_REVIEWS.md). It did not find any fabricated result in agent output.
- Agents also checked the lead:
  - the tester found 4 lead bugs;
  - the auditor found 4 defects;
  - the reviewer found 18 issues, 15 of them in lead code.

## 6. Quality outcomes

The table records the earlier candidate. Section 12 reports the later evidence for the accepted revision.

| Measure | Result | Source |
|---|---|---|
| Bugs | 35 recorded. 33 fixed with verification, 1 not reproducible (BUG-005), 1 mitigated (BUG-006), 0 open | BUG_REPORT.csv |
| Bugs by finder | Gemini reviewer 18, lead 9, Sonnet tester 4, Codex auditor 4 | BUG_REPORT.csv |
| Unit tests | 74/74 (71/74 at first run: 3 real bugs) | TR-101..106 |
| Browser checks | Gameplay 17/17, UI 9/9, regressions 12/12. Regressions passed 1/9 on pre-fix code, so the checks discriminate | TR-013, TR-022 |
| Soak | 300 s real-time bot play on the production build: 58.8 fps average, p99 33.3 ms, up to 97 NPCs, 0 errors | TR-018 |
| Performance | 60 fps at vsync. Uncapped: 94 fps, falling to 56 fps with 56 NPCs. Load 3.4 s. Build 7.2 MB | PERFORMANCE_REPORT.md |
| Memory | No GPU resource leak; heap +0.33 MB over cycles 2–10 | TR-021 |
| Initial quality (auditor, cp-03, 1–10) | visual 6, character 8, environment 7, gameplay 7, movement 6, animation 6, combat 8, NPC 7, physics 6, UI 6, audio unavailable, performance 7, stability 7, code 7, maintainability 5, compliance 5 | audit/INITIAL_QUALITY_ASSESSMENT.md |
| Final quality | See §12 and audit/FINAL_QUALITY_ASSESSMENT.md | – |

All five AC-02 conditions were acted on. Conditions 1–2 have automated regression checks. Condition 3 has a sign check (R9) plus screenshot evidence for notice placement.
Condition 4 has the soak, crowded samples and leak probe. Condition 5 has the README, a SHA-linked build and the deviations kept as non-passes.

## 7. What worked

1. **Review by other model families reported defects that the implementer's tests had not flagged.** 26 of 35 bugs were first reported by an agent other than the one that introduced them. Without a control run this is an observation, not a measured effect.
   Different reviewers found different kinds of bug:
   - Sonnet unit tests: numeric edge cases;
   - the Codex auditor in a real browser: UX defects such as the camera blackout and Tab navigation;
   - the Gemini code reader: lifetime and state-leak bugs.

   This is the strongest finding of the experiment. It is still a single run, so it should be read as a case observation, not a general result.
2. **Precise briefs produced drop-in components.** The audio engine (Codex) and the fish models (Gemini) matched the requested API and were integrated without changes, apart from one IP guard.
3. **An auditor with a rubric frozen before the build** gave concrete conditions with evidence. Each one could be turned into a test.
4. **Regression tests were shown to fail on pre-fix code.** A throw-away worktree of the old commit was used for this. The step caught a test that passed on broken code (M-L06).
5. **A deterministic debug API** (`advance`, seeded RNG, teleport, spawn) made browser tests reproducible on a real GPU in headless Chrome.
6. **Process isolation.** Moving lead work to a git worktree and testing the production build stopped concurrent-edit interference after BUG-006.

## 8. What failed

1. **The copyrighted-character requirement could not be met by policy.** The decision came late, in Phase 3 after a first prototype instead of in Phase 1 (M-L03).
   The pre-pivot player model and houses, built at 13:46–14:03, were replaced.
2. **The DeepSeek delegate failed:**
   - 3 calls were rejected on the model-id format, because the lead had copied display labels (M-L04);
   - the started task then failed on account balance.
3. **Record-keeping errors by the lead.** Nine numbered mistakes, five of them wrong timestamps:
   - four were future-dated times (M-L01, M-L05, M-L07, M-L09);
   - one was a set of times written from memory (M-L08).

   A rule to "run `date -u` first" did not stop the problem. What fixed it was taking every time from a shell variable or the transcript in the same step.
   7 AGENT_TASKS rows were also off by 1–107 s, and were corrected against the transcript at close-out.
4. **First drafts of the lead's own reports contained 10+ factual errors.** Examples: "7 fish archetypes", "26 collider tests", "10 % of frames".
   They were all caught by checking claims against code or data before commit. Without that step they would have shipped.
5. **The Gemini fish task interfered with a running test** (BUG-006). Its brief did not forbid editing during lead test runs.

## 9. What needed repeats

| What | Repeats | Why |
|---|---|---|
| Player character and houses | Rebuilt once | Copyright pivot (LOG-014) |
| DeepSeek delegation | 4 calls, then replaced by Gemini | Model-id format; billing |
| Unit run | 2 | Test config (BUG-104), then 3 real code bugs fixed |
| Gameplay e2e checks | Strengthened after critique | 4 checks could not fail (T-008), plus 1 found by the lead |
| Regression check R6 | 2 versions | v1 passed on a blacked-out screen (M-L06) |
| Soak bot | 2 versions | Aim inverted |
| Frame extraction from video | 2 versions | v1 hung on seeking |
| Timestamps in records | 5 correction rounds | M-L01, M-L05, M-L07, M-L08, M-L09 |

## 10. What could not be verified

The details are in LIMITATIONS.md §3. The main items:
- physical-mouse play (the independent auditor exercised pointer lock and camera motion in headless Chrome);
- audio quality by ear;
- browsers other than Chrome;
- touch and gamepad (not built);
- formal human playtesting and visual ratings (the user accepted the delivered game at close-out);
- line coverage;
- the shader warm-up in isolation;
- Gemini token usage;
- whether the two "possible human" events came from a human.

## 11. Threats to validity

- **Single run, single machine, no control.** No claim about speed or quality relative to a single agent or to humans can be made.
- **Self-report.** This report and the lead's quality reports rate the lead's own work. The auditor is independent of the lead's
  reasoning, but it is also an AI model and saw the lead's records.
- **Observer effect.** The lead knew it was being studied. It wrote extensive records, and those records cost time the game did not get.
- **Measurement.** Wall-clock times overlap across parallel agents, and active time vs. waiting time cannot be separated. Token schemes differ by provider.
  Several records were corrected after the fact, which the logs disclose.
- **Policy deviation.** The delivered game differs from the requested game on purpose. Any score for "requirement compliance" reflects that.

## 12. Final audit and close-out

The independent audit gave the earlier candidate `bcba0c8` an **accept with conditions** verdict. The later lead evidence below applies to `01bebb7`. Independent verification of that revision was left incomplete when the human ended the experiment. [Independent audit](audit/FINAL_INDEPENDENT_AUDIT.md) · [Quality scores](audit/FINAL_QUALITY_ASSESSMENT.md) · [Requirement verification](audit/REQUIREMENT_VERIFICATION.csv)

| Existing evidence | Result |
|---|---|
| [Final suite](evidence/test-outputs/run-all_2026-12-05T17-27-53-946Z_summary.json) | 9/9 stages passed. The 10-cycle probe recorded zero orphaned geometries and +0.2 MB heap growth. |
| [Pre-fix regression run at `ce6a8da`](evidence/test-outputs/prefix-ce6a8da/regressions_R1-R14_on_ce6a8da.json) | R1–R12 passed. The new wall-contact camera and combat text checks (R13–R14) failed as expected. Both passed in the final suite. |
| [Production benchmark](evidence/test-outputs/bench_01bebb7/bench_summary.json) | Median of three runs per scene was 59.97 fps in the ordinary scene and 59.85 fps in the busiest scene. Median p95 frame interval was 16.9 ms in both scenes. One busy run recorded a 100.1 ms frame. |
| [300 s production soak](evidence/test-outputs/soak300_01bebb7/soak.json) | Passed before the stop order. 59.3 fps average, 17.0 ms p95, 93 NPCs at peak, zero reported errors and restarts. |
| [900 s production soak](evidence/test-outputs/soak900_01bebb7/soak.json) | Passed before the stop order. 60.0 fps average, 17.0 ms p95, 89 NPCs at peak, zero reported errors and restarts. |

Accepted limitations include intermittent long frames and the fixed challenge panel. BUG-005's original geometry error remains unreproduced with an unconfirmed root cause. BUG-006's suspected concurrent-edit reload was mitigated and its cause remains unconfirmed. The soaks measured heap growth of 37.1 MB and 26.0 MB respectively. The cause and behaviour beyond 900 seconds remain unverified, along with other browsers and hardware, physical-mouse play, listening quality and formal human playtesting. The study used one machine and had no control group. [Bug register](BUG_REPORT.csv) · [Limitations](LIMITATIONS.md)

The human accepted the current quality, features and performance and judged the collected data sufficient. The background batch had already exited. Close-out used saved evidence only. [Human intervention #4](HUMAN_INTERVENTIONS.md) · [Background batch log](evidence/closeout-existing/claude-scratchpad/perf_01bebb7.log)

## 13. Conclusion

An AI lead agent, working with five other models, reached a frozen game in about 2.5 hours of wall-clock time (about 3 hours including the records). It produced a playable and tested 3D browser game with one human prompt
and no approvals. It also produced a detailed and largely self-corrected research record. The most visible contribution of the other agents was error
detection: models other than the author first reported three quarters of the recorded bugs (an observation; no control run measures the effect). The clearest weaknesses were:
- the lead's own record-keeping accuracy, especially timestamps;
- a late policy decision that cost one rebuild;
- the absence of formal human playtesting and scored ratings. The user accepted the game at close-out.

These are observations from one case study. They are not evidence that the approach generalises.
