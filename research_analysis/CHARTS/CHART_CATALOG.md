# Research Visualizations Catalog & Figure Metadata

**Snapshot Timestamp:** `2026-12-05T18:32:00Z` (`2026-12-05T21:32:00+03:00`)  
**Last Observed Development Activity:** `2026-12-05T18:03:01Z` (`280.47 min` from stimulus; HEAD `01bebb7`)  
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
- **Suggested Academic Caption:** Figure 2. Chronological execution timeline from initial human prompt (13:22:33Z) through post-audit remediation and 900-second soak completion (18:03:01Z; 280.5 minutes active span). Horizontal bars depict parallel agent execution intervals from AGENT_TASKS.csv (sum = 139.3 delegated minutes across 10 tasks) alongside the Lead agent continuous session and Git checkpoints.
- **Data Source:** `research/AGENT_TASKS.csv; research/PROJECT_TIMELINE.csv; git log (21_development_timeline.csv)`
- **Interpretation:** Parallel delegation compressed early research/auditing (T-004 + T-005), core subsystem construction (Lead core + T-006 audio + T-007 fish models), and verification (T-008 + T-009 + T-011) into 149.0 wall-clock minutes to initial code freeze (ce6a8da), followed by 62.4 minutes of verification/docs/AC-FINAL audit (879b019) and 69.1 minutes of post-audit remediation (01bebb7) and 300s/900s soak validation.
- **Relevant Limitations:** Task bars show wall-clock intervals from delegate_task dispatch to completion notice and cannot separate active model inference from network/queue wait or potential Lead session idle gaps (e.g., 14:48Z–15:20Z).

## Figure 3: Wall-Clock Time Distribution by Development and Research Phase (280.47 Minutes)

- **File:** `research_analysis/CHARTS/fig03_development_time_by_phase.png`
- **Suggested Academic Caption:** Figure 3. Sequential non-overlapping wall-clock duration across project phases from initial stimulus (13:22:33Z) through completion of the 900-second post-remediation soak (18:03:01Z; total = 280.47 minutes). Cross-agent review and debugging (Phase 5, 73.53 min) and post-audit remediation/soaking (Phase 8, 69.13 min) dominated wall-clock effort.
- **Data Source:** `GRAPH_DATA/04_development_time_by_phase.csv; GRAPH_DATA/25_development_vs_documentation_time.csv`
- **Interpretation:** Pre-freeze software creation (Phases 1–6a) took 148.97 minutes (53.1% of the 280.47-minute active span), post-freeze testing/documentation/AC-FINAL auditing took 62.37 minutes (22.2%), and post-audit remediation plus formal 3x60s benchmarking and 300s/900s soaking took 69.13 minutes (24.7%).
- **Relevant Limitations:** Phase 5 (73.53 min) includes a T3 session resume message at 15:23:58Z; active coding vs. idle session wait time cannot be separated.

## Figure 4: Recorded Bugs by Technical Category and Discovery Method (N = 43)

- **File:** `research_analysis/CHARTS/fig04_bug_categories_and_discovery.png`
- **Suggested Academic Caption:** Figure 4. Classification of all 43 unique bugs in BUG_REPORT.csv (35 through AC-FINAL plus 8 post-audit entries BUG-128..135) by technical category (Panel A) and discovery method (Panel B). Non-author agents discovered 33 of 43 bugs (76.7%; 26/35 = 74.3% at AC-FINAL).
- **Data Source:** `research/BUG_REPORT.csv; GRAPH_DATA/05_bug_count_by_category.csv; GRAPH_DATA/09_bug_discovery_methods.csv`
- **Interpretation:** Physics/camera collision (8 bugs, 18.6%), logical/numerical edge cases (5 bugs, 11.6%), and test/tooling defects (5 bugs, 11.6%) were the largest AI error classes. Different agent roles caught distinct blind spots: Gemini Carbon static review caught state/audio lifetime leaks (18), Codex Sol live auditing caught UX/camera/predicate gaps (10 across AC-02 & AC-FINAL), and Claude Sonnet unit tests caught exact math boundaries (4).
- **Relevant Limitations:** Counts reflect all 43 rows in working-tree BUG_REPORT.csv (EXPERIMENT_METRICS.csv remained un-updated at 35); 10 Lead record-keeping mistakes (M-L01..10) are tracked separately.

## Figure 5: Bug Severity Distribution — Lead Registry vs. Original Finder Ratings (N = 43)

- **File:** `research_analysis/CHARTS/fig05_bug_severity_discrepancy.png`
- **Suggested Academic Caption:** Figure 5. Comparison between bug severities recorded by the Lead orchestrator in BUG_REPORT.csv (blue) and the original severities assigned by the discovering agents in primary evidence files such as CR01_code_review.md (amber). Cross-referencing reveals that 14 of 18 Gemini CR-01b findings were downgraded by 1–2 severity tiers during Lead transcription.
- **Data Source:** `research/BUG_REPORT.csv vs. research/evidence/agent-outputs/CR01_code_review.md (06_bug_count_by_severity.csv)`
- **Interpretation:** Although EXPERIMENT_METRICS.csv claims severities represent "Severity assigned by the finder," primary-source verification shows High-severity bugs were undercounted by more than half in the Lead registry (3 vs. 7; High+Critical = 9.3% Lead vs. 18.6% Finder across N=43, or 11.4% vs. 22.9% across AC-FINAL N=35).
- **Relevant Limitations:** Severity labels in both sources remain AI-generated engineering judgments without a shared formal severity rubric across all delegates.

## Figure 6: Bug Resolution Dispositions Across Verification Tiers (N = 43)

- **File:** `research_analysis/CHARTS/fig06_bug_resolution_audit.png`
- **Suggested Academic Caption:** Figure 6. Disposition of all 43 recorded bugs comparing Lead self-reporting (41/43 = 95.3% fixed) against independent verification tiers: 32 bugs (74.4%) independently verified closed at AC-FINAL, 9 bugs (20.9%: BUG-106 residual + BUG-128..135) fixed post-AC-FINAL with Lead E2E/mutation verification but no second independent audit, 1 mitigated process issue (BUG-006), and 1 non-reproducible unconfirmed bug (BUG-005).
- **Data Source:** `research/BUG_REPORT.csv; research/audit/BUG_VERIFICATION.csv; GRAPH_DATA/07_resolved_vs_unresolved_bugs.csv`
- **Interpretation:** AI debugging achieved 97% first-attempt closure on pre-AC-FINAL math/state/audio bugs (32/33), while complex geometric/screen-space fixes in post-audit remediation required multi-iteration refinement (FA-115 pad 0.3 caused 1,288 R13 failures before pad 0.02 succeeded; FA-116 per-rect nudge oscillated before candidate search succeeded).
- **Relevant Limitations:** Post-AC-FINAL commits (038ad59..01bebb7) passed run-all (9/9) and soak900, but Codex T-013 had hit a ChatGPT usage limit so no post-remediation independent audit was run.

## Figure 7: Multi-Agent Task Adjudications and Bug Attribution Across Models (N = 43 Bugs)

- **File:** `research_analysis/CHARTS/fig07_agent_tasks_and_contributions.png`
- **Suggested Academic Caption:** Figure 7. Evaluation of all participating agents across 13 registered tasks (Panel A, categorized by Independent Auditor verdicts) and bug lifecycle roles across all 43 recorded defects (Panel B: Introduced, Discovered, Resolved).
- **Data Source:** `research/AGENT_TASKS.csv; research/audit/AGENT_REVIEWS.csv; GRAPH_DATA/10_agent_task_completion.csv; GRAPH_DATA/11_agent_errors.csv`
- **Interpretation:** Nine of 10 delegated tasks (90.0%) delivered usable outputs; the sole failure (T-010 DeepSeek V4 Pro) stemmed from account balance rather than model capability. Across all 43 recorded bugs, independent review/audit/test agents discovered 32 bugs (Gemini Carbon 18, Codex Sol 10, Claude Sonnet 4) and the Lead caught 1 delegate tooling bug (BUG-132), totaling 33/43 (76.7%) cross-agent finds.
- **Relevant Limitations:** Opportunity to introduce or discover bugs varied strictly by role: the Lead wrote ~70% of source code (38 bugs introduced), whereas Gemini Carbon, Codex Sol, and Sonnet operated in dedicated testing/review roles.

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

## Figure 10: Crowd Frame-Time Scaling (Pre- vs. Post-LOD) and Soak Heap Profile

- **File:** `research_analysis/CHARTS/fig10_performance_crowd_and_soak.png`
- **Suggested Academic Caption:** Figure 10. Production build performance on AMD Ryzen 7 5700U iGPU (Chrome 158, 1280x720 High). Panel A compares pre-LOD (ce6a8da) and post-LOD (01bebb7) p50/p95 frame times across 16–97 NPCs, showing how NPC shadow/render LOD resolved the Auditor’s 89-NPC p95 = 33.40 ms miss down to 16.9–17.0 ms in 3x60s benchmarks and 300s/900s soaks. Panel B plots JS heap memory across the 300 s soak runs.
- **Data Source:** `P02, P03, soak_final/soak.json, AC-FINAL/soak.json, bench_01bebb7, soak900_01bebb7 (16 & 23 CSVs)`
- **Interpretation:** Normal 16-NPC gameplay runs at 94.2 FPS uncapped (9.4 ms p50). Pre-LOD (ce6a8da), 89 live/visible NPCs generated 1,276 draw calls and hit p95 = 33.40 ms. After commit 038ad59 disabled off-screen fish shadows and face shadow-casting, busiest-scene 3x60s benchmark p95 held at 16.9 ms, 300s 92-NPC soak p95 held at 17.0 ms, and a 900s (15-min) 87-NPC soak averaged 60.0 FPS (p95 = 17.0 ms, p99 = 17.2 ms, 0 errors).
- **Relevant Limitations:** Single mid-range laptop iGPU; post-LOD 01bebb7 runs were executed by the Lead harness without a second Independent Auditor run.

