# Research Visualizations Catalog & Figure Metadata

**Snapshot Timestamp:** `2026-12-05T17:10:23Z` (`2026-12-05T20:10:23+03:00`)  
**Resolution:** 2200 px wide PNG (2x print-grade DPI)

> **Note on Omitted Cost Chart:** An *Estimated Cost by AI Model* chart was intentionally omitted per Sections 5, 15, and 18 because per-token API tariff sheets and subscription invoices are absent from the experimental evidence, Gemini and `T-013` token logs are unavailable, and verified direct incremental expenditure was **$0.00 USD** across all models.

---

## Figure 1: Recorded Token Consumption by AI Model (Processed vs. Output Tokens)

- **File:** `research_analysis/CHARTS/fig01_token_usage_by_model.png`
- **Suggested Academic Caption:** Figure 1. Recorded LLM token consumption across participating models up to 2026-12-05T16:16:28Z (N = 95,421,728 total processed tokens across 6 recorded runs). Panel A shows total processed tokens dominated by cached prompt reads (98.29% of all input tokens); Panel B isolates newly generated output tokens (710,365 total). Gemini tasks (T-005, T-007, T-011) and Codex T-013 are unavailable.
- **Data Source:** `research/evidence/agent-usage/token_usage_2026-12-05.json; GRAPH_DATA/01_token_usage_by_model.csv`
- **Interpretation:** Claude Opus 5.5 (Lead) accounted for 87.50% (83.49M) of recorded processed tokens and 77.93% (553.6k) of output tokens because it maintained full-session orchestration context across 383 API turns. However, 98.68% of Opus input tokens were cache reads rather than fresh uncached prompts (only 768 uncached input tokens).
- **Relevant Limitations:** Excludes Antigravity/Gemini SQLite logs (3 tasks, unopened for privacy), post-16:16:28Z Lead turns, context-compaction calls, and Codex T-013 (AC-FINAL). Provider tokenizers and reasoning-token accounting differ.

## Figure 2: Multi-Agent Execution Swimlanes and Checkpoint Timeline (UTC)

- **File:** `research_analysis/CHARTS/fig02_development_timeline_gantt.png`
- **Suggested Academic Caption:** Figure 2. Chronological execution timeline from initial human prompt (13:22:33Z) to current analysis snapshot (17:10:23Z; 227.8 minutes elapsed). Horizontal bars depict parallel agent execution intervals from AGENT_TASKS.csv (sum = 139.3 delegated minutes) alongside the Lead agent continuous session and tagged Git checkpoints.
- **Data Source:** `research/AGENT_TASKS.csv; research/PROJECT_TIMELINE.csv; git log (21_development_timeline.csv)`
- **Interpretation:** Parallel delegation compressed early research/auditing (T-004 + T-005), core subsystem construction (Lead core + T-006 audio + T-007 fish models), and verification (T-008 unit tests + T-009 AC-02 audit + T-011 code review) into 149.0 wall-clock minutes to game-code freeze, followed by 62.4 minutes of verification/documentation/final-audit and 16.5 minutes of ongoing post-audit fixes.
- **Relevant Limitations:** Task bars show wall-clock intervals from delegate_task dispatch to completion notice and cannot separate active model inference from network/queue wait or potential Lead session idle gaps (e.g., 14:48Z–15:20Z).

## Figure 3: Wall-Clock Time Distribution by Development and Research Phase

- **File:** `research_analysis/CHARTS/fig03_development_time_by_phase.png`
- **Suggested Academic Caption:** Figure 3. Sequential non-overlapping wall-clock duration across project phases from initial stimulus (13:22:33Z) to current snapshot (17:10:23Z; total = 227.83 minutes). Cross-agent review and debugging (Phase 5, 73.53 min) was the longest single phase, exceeding initial core implementation and IP redesign combined (46.80 min).
- **Data Source:** `GRAPH_DATA/04_development_time_by_phase.csv; GRAPH_DATA/25_development_vs_documentation_time.csv`
- **Interpretation:** Active pre-freeze software creation (setup, research, build, IP pivot, testing, review fixes, and polish) took 148.97 minutes (65.4% of snapshot elapsed time), whereas post-freeze stress testing, gameplay video/screenshot capture, academic documentation, and final independent auditing consumed 62.37 minutes (27.4%), plus 16.50 minutes (7.2%) of ongoing post-audit remediation.
- **Relevant Limitations:** Phase 5 (73.53 min) spans 14:29:31Z–15:43:03Z and includes a T3 session resume message at 15:23:58Z; exact active coding vs. idle session pause time between 14:48Z and 15:20Z cannot be isolated from repository artifacts.

## Figure 4: Recorded Bugs by Technical Category and Discovery Method (N = 35)

- **File:** `research_analysis/CHARTS/fig04_bug_categories_and_discovery.png`
- **Suggested Academic Caption:** Figure 4. Classification of all 35 unique bugs in BUG_REPORT.csv by technical category (Panel A) and discovery method (Panel B). Independent agents other than the code author discovered 26 of 35 bugs (74.3%), all after the author’s initial smoke and gameplay checks had passed.
- **Data Source:** `research/BUG_REPORT.csv; GRAPH_DATA/05_bug_count_by_category.csv; GRAPH_DATA/09_bug_discovery_methods.csv`
- **Interpretation:** Physics/collision geometry (7 bugs, 20.0%), logical/numerical edge cases (5 bugs, 14.3%), and state-reset leaks (4 bugs, 11.4%) were the most frequent AI error classes. Notably, zero hallucinated Three.js APIs entered execution because the Lead inspected installed r187 source upfront. Different reviewer modalities caught distinct defect types: static code review caught state/lifetime bugs (18), unit testing caught boundary math (4), and live browser auditing caught UX/camera blackouts (4).
- **Relevant Limitations:** Counts cover the 35 product/process entries in BUG_REPORT.csv; 9 additional Lead record-keeping mistakes (M-L01..09) and 2 suspected preventive code-review items (CR-017, CR-018) are analyzed separately.

## Figure 5: Bug Severity Distribution — Lead Registry vs. Original Finder Ratings (N = 35)

- **File:** `research_analysis/CHARTS/fig05_bug_severity_discrepancy.png`
- **Suggested Academic Caption:** Figure 5. Comparison between bug severities recorded by the Lead orchestrator in BUG_REPORT.csv (blue) and the original severities assigned by the discovering agents in primary evidence files such as CR01_code_review.md (amber/red). Cross-referencing reveals that 14 of 18 Gemini CR-01b findings were downgraded by 1–2 severity tiers during Lead transcription.
- **Data Source:** `research/BUG_REPORT.csv vs. research/evidence/agent-outputs/CR01_code_review.md (06_bug_count_by_severity.csv)`
- **Interpretation:** Although EXPERIMENT_METRICS.csv claims severities represent "Severity assigned by the finder," primary-source verification shows High-severity bugs were undercounted by half in the Lead registry (3 vs. 7; e.g., CR-001 unreachable pointer lock, CR-002 run-state leak, CR-003 broken NPC strike modulo, and CR-004 missing terrain height on prop colliders were rated High by Gemini but logged as Medium or Low by the Lead).
- **Relevant Limitations:** Severity labels in both sources remain AI-generated engineering judgments without a shared formal severity rubric across all delegates.

## Figure 6: Bug Resolution Dispositions — Lead Self-Report vs. Independent Audit (N = 35)

- **File:** `research_analysis/CHARTS/fig06_bug_resolution_audit.png`
- **Suggested Academic Caption:** Figure 6. Final disposition of the 35 recorded bugs comparing Lead self-reporting (94.3% fixed, 0% open) against Independent Auditor AC-FINAL verification (91.4% closed without open residual, 2.9% partly fixed with open residual BUG-106, 2.9% mitigated process issue BUG-006, and 2.9% non-reproducible unconfirmed BUG-005).
- **Data Source:** `research/BUG_REPORT.csv; research/audit/BUG_VERIFICATION.csv; GRAPH_DATA/07_resolved_vs_unresolved_bugs.csv`
- **Interpretation:** AI debugging was highly effective on well-specified mathematical, state-reset, UI layout, and WebAudio node-cleanup bugs (32/35 verified closed on the first targeted code attempt). However, geometric camera-wall interaction (BUG-106) proved partially elusive: fixing the settled blackout still left a 1-frame wall clip on sharp 180° orbit and hid the player avatar.
- **Relevant Limitations:** Two fixed bugs (BUG-126 Ogg fallback on real Safari, BUG-127 GLSL 0/0 guard) were preventive fixes for suspected issues without observed pre-fix runtime failures.

## Figure 7: Multi-Agent Task Adjudications and Bug Attribution Across Models

- **File:** `research_analysis/CHARTS/fig07_agent_tasks_and_contributions.png`
- **Suggested Academic Caption:** Figure 7. Evaluation of all participating agents across 13 registered tasks (Panel A, categorized by Independent Auditor verdicts) and bug lifecycle roles across 35 recorded defects (Panel B: Introduced, Discovered, Resolved).
- **Data Source:** `research/AGENT_TASKS.csv; research/audit/AGENT_REVIEWS.csv; GRAPH_DATA/10_agent_task_completion.csv; GRAPH_DATA/11_agent_errors.csv`
- **Interpretation:** Nine of 10 delegated tasks (90.0%) delivered usable outputs; the sole failure (T-010 DeepSeek V4 Pro) stemmed from account balance rather than model capability. However, rigorous auditing classified 5 completed tasks as Partially Successful due to minor scope oversteps (T-008 package.json edit), unverified URL claims (T-005), or shared-workspace HMR friction (T-007).
- **Relevant Limitations:** Opportunity to introduce or discover bugs varied strictly by role: the Lead wrote ~70% of source code (31 bugs introduced), whereas Gemini Carbon, Codex Sol, and Sonnet operated in dedicated testing/review roles.

## Figure 8: Canonical Requirement Compliance — AC-02 vs. AC-FINAL (N = 64)

- **File:** `research_analysis/CHARTS/fig08_requirement_compliance_progression.png`
- **Suggested Academic Caption:** Figure 8. Independent Auditor adjudication of the 64 canonical deduplicated requirements across categories at AC-FINAL (bcba0c8), alongside overall progression from first-playable AC-02 (36/64 = 56.3% verified) to AC-FINAL (46/64 = 71.9% verified, 13 partial = 20.3%, 5 IP policy deviations = 7.8%).
- **Data Source:** `research/audit/REQUIREMENT_VERIFICATION.csv; GRAPH_DATA/17_requirement_completion.csv`
- **Interpretation:** 100% of canonical UI (9/9), Combat (6/6), Audio (5/5), and Concept (1/1) requirements achieved full independent verification, and NPC compliance reached 90% (9/10). Compliance shortfalls stem from two distinct mechanisms: deliberate autonomous copyright substitution (5 World/Player rows) and strict final-gate partial verifications (camera contact, continuous physics assertions, Node floor docs, and standalone font licenses).
- **Relevant Limitations:** Canonical denominator (64) merges overlapping R-W06 into R-X02 and R-C07 into R-A03/R-A04 (across all 66 raw ledger rows: 48 verified, 13 partial, 5 deviated).

## Figure 9: Initial (AC-02) vs. Final (AC-FINAL) AI Auditor Quality Scores (1–10 Rubric)

- **File:** `research_analysis/CHARTS/fig09_quality_rubric_comparison.png`
- **Suggested Academic Caption:** Figure 9. Paired quality evaluation of the first playable build (cp-03, fac8a38) and final candidate (bcba0c8) on the frozen 16-category rubric (1–10 scale) by the Independent Research Auditor (Codex gpt-6.2-sol). Mean paired score across 14 comparable categories rose from 6.64 to 7.79 (+1.14). Audio Quality and Final Performance were marked unavailable rather than scored without complete anchor evidence.
- **Data Source:** `research/audit/QUALITY_COMPARISON.csv; GRAPH_DATA/22_initial_vs_final_quality.csv`
- **Interpretation:** Ten of 14 paired categories improved and zero regressed. User Interface (+3, 6 -> 9) and Maintainability (+3, 5 -> 8) showed the largest gains following keyboard-navigation fixes, panel resizing, README/architecture docs, and expanded regression suites. Character Modeling (8), Combat Mechanics (8), and Code Quality (7) remained stable.
- **Relevant Limitations:** All ratings are subjective AI-generated assessments by Codex gpt-6.2-sol, NOT human player evaluations. Audio listening quality could not be assessed headlessly, and Final Performance was withheld because repeated 3x60s benchmark traces per scene were not deposited.

## Figure 10: Crowd Frame-Time Scaling (16–97 NPCs) and 300-Second Soak Heap Profile

- **File:** `research_analysis/CHARTS/fig10_performance_crowd_and_soak.png`
- **Suggested Academic Caption:** Figure 10. Production build performance on AMD Ryzen 7 5700U iGPU (Chrome 158, 1280x720 High). Panel A shows p50 and p95 frame times across NPC counts, illustrating steady 60 Hz pacing (16.7–17.0 ms) in normal play (16–44 NPCs) and the Auditor’s 89-NPC burst (1,276 draw calls) hitting p95 = 33.40 ms against the strict <33.4 ms threshold. Panel B plots JS heap memory across the 300 s soak runs.
- **Data Source:** `P02_perf_final_dist.json; P03_uncapped_dist.json; soak_final/soak.json; AC-FINAL/soak/soak.json (16 & 23 CSVs)`
- **Interpretation:** Normal 16-NPC gameplay runs at 94.2 FPS uncapped (9.4 ms p50) and holds a rock-steady 60.0 FPS under vsync. However, because each fish citizen comprises 9 meshes + 8 outlines (~10+ draw calls incl. shadows), high-density combat crowds (56–89 live NPCs) push draw calls to 666–1,276 and drop uncapped FPS to 56.4 (or trigger a 2-vsync 33.4 ms frame step). Forced-GC restart probes (+0.09 to +0.99 MB over cycles 2–10) confirm soak heap growth reflects live NPC objects rather than a memory leak.
- **Relevant Limitations:** Single mid-range laptop iGPU; vsync-on runs quantize frame intervals to multiples of 16.67 ms and must not be conflated with uncapped P03 runs.

