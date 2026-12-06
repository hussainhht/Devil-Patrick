# Key Empirical Findings (Structured Evidence Synthesis)

**Project:** *The Impact of Generative AI on Indie Game Development* (ENGL219)  
**Analysis Snapshot:** `2026-12-05T18:32:00Z`

Each finding below directly addresses the 12 core research objectives using the required six-part structure: **Finding Title**, **Supporting Quantitative Data**, **Specific Real Example**, **Evidence Reference**, **Interpretation**, and **Limitation**.

---

## Finding 1: Autonomous End-to-End 3D Game Creation Capability
- **Supporting Quantitative Data:** From **1** human prompt (`40,881 B`) and **0** human code/asset edits, AI agents built a **26-file** (`6,849` JS LOC + `103` CSS LOC at `01bebb7`; `6,668` JS LOC at `ce6a8da`) 3D WebGL action sandbox with **27** audio cues, **8** procedural fish archetypes/variants, **5** mini-challenges, **4** Escalating Heat levels, and **46 / 64 (71.88%)** canonical requirements independently verified at `AC-FINAL` (`46 / 59 = 77.97%` of non-copyrighted obligations).
- **Specific Real Example:** In a single integrated production bundle (`dist/`, `7,447,320 B` at `ce6a8da`), the player navigates *Coral Row*, chains 3-hit combos, ground slams, grabs/throws citizens, triggers a 10-second `DEVIL` rage state with fire particles, fights batons/pursuit police, and persists high scores in `localStorage`.
- **Evidence Reference:** `research/audit/FINAL_INDEPENDENT_AUDIT.md`, `research/audit/REQUIREMENT_VERIFICATION.csv`, `research/evidence/screenshots/final/final_street.png`.
- **Interpretation:** Frontier agentic models can autonomously bridge software architecture, procedural 3D geometry, Web Audio synthesis, UI styling, and E2E browser testing for small-scope 3D indie prototypes.
- **Limitation:** Single-case observation (`N = 1`); custom DCC 3D art (Blender), narrative depth, multiplayer networking, and human-judged "fun" were not tested.

---

## Finding 2: Development Speed vs. Verification and Documentation Overhead
- **Supporting Quantitative Data:** Time from prompt (`13:22:33Z`) to first playable (`cp-03`) was **55.15 min**; initial code freeze (`ce6a8da`) took **148.97 min**; `AC-FINAL` audit completion (`879b019`) took **211.33 min**; and post-audit remediation plus 900 s soak (`18:03:01Z`) reached **280.47 min**. Direct feature coding and visual tuning (`P3a` `21.40 min` + `P6a` `8.47 min` = **29.87 min**) represented only **10.65%** of the active 280.47-minute span, whereas testing, multi-agent review, debugging, soak benchmarking, and 23-section research documentation consumed **>81%**.
- **Specific Real Example:** Phase 5 cross-agent review and bug fixing alone spanned **73.53 min** (`14:29:31Z–15:43:03Z`), and Phase 8 post-audit fixes plus `3x60 s` bench and `300 s`/`900 s` real-time soaks consumed **69.13 min** (`16:53:53Z–18:03:01Z`).
- **Evidence Reference:** `research_analysis/GRAPH_DATA/04_development_time_by_phase.csv`, `25_development_vs_documentation_time.csv`, `research/PROJECT_TIMELINE.csv`.
- **Interpretation:** In autonomous AI development, generating functional code is fast; assuring correctness, edge-case geometry, and audit-grade documentation becomes the dominant time sink.
- **Limitation:** Tool-call timestamps cannot separate active LLM generation from idle session pauses (such as the ambiguous `15:23:58Z` session resume in Phase 5).

---

## Finding 3: AI Error Taxonomy — Spatial Geometry & State Leaks Over API Hallucinations
- **Supporting Quantitative Data:** Across **43** recorded bugs (`35` through `AC-FINAL` + `8` post-audit), the top error classes were **Physics & Camera Collision** (**8 / 43 = 18.6%**), **Logical / Numerical Edge Cases** (**5 / 43 = 11.6%**), **Tooling & Test Predicate Defects** (**5 / 43 = 11.6%**), **UI / Screen Readability** (**4 / 43 = 9.3%**), and **State Management Leaks** (**4 / 43 = 9.3%**). **Zero (0)** hallucinated Three.js API errors occurred after the Lead inspected installed `node_modules/three` source upfront (`BUG-001` was a custom GLSL shader chunk error).
- **Specific Real Example:** In `BUG-111` (`CR-002`), restarting or returning to the main menu after a violent run left corpses, police officers, Heat stars, and the crimson `DEVIL` screen tint active in the background scene. In `BUG-101`, exact zero-distance circle collision (`dx=0, dz=0`) produced a `(0,0)` push normal so stuck entities never escaped.
- **Evidence Reference:** `research/BUG_REPORT.csv`, `research/evidence/agent-outputs/CR01_code_review.md`, `05_bug_count_by_category.csv`.
- **Interpretation:** Inspecting local package declarations eliminates classic API hallucination, shifting AI failure modes toward 3D spatial reasoning, lifecycle cleanup across state transitions, and degenerate mathematical boundaries.
- **Limitation:** Defect counts depend on test and review depth; uninspected browsers (Safari, Firefox) could harbor additional compatibility bugs.

---

## Finding 4: Cross-Model Bug Discovery (`76.7%`) and Complementary Blind-Spot Coverage
- **Supporting Quantitative Data:** **33 of 43 bugs (76.74%)** overall—and **26 of 35 bugs (74.29%)** at the `AC-FINAL` gate—were first reported by an agent other than the model that wrote the code: Gemini 4 Carbon static review found **18 (41.9%)**, Codex `gpt-6.2-sol` live auditing found **10 (23.3%**: `4` at `AC-02` + `6` at `AC-FINAL`), Claude Sonnet unit testing found **4 (9.3%)**, and Lead audit of Codex Audio found **1 (2.3%**, `BUG-132`).
- **Specific Real Example:** After the Lead's smoke and 17-check gameplay suites passed at `cp-03`, Sonnet's unit tests immediately caught top-face prism ray misses (`BUG-102`), Codex Sol's browser audit caught the lighthouse camera blackout (`BUG-106`) and global `Tab` trapping (`BUG-107`), and Gemini Carbon caught 3 WebAudio node/visibility leaks (`BUG-118, 119, 126`) in Codex Astra's `AudioEngine.js`.
- **Evidence Reference:** `research/BUG_REPORT.csv`, `09_bug_discovery_methods.csv`, `research/AGENT_PERFORMANCE.md`.
- **Interpretation:** Heterogeneous verification modalities (algebraic unit tests, static full-code reading, and interactive browser probing) exposed distinct blind spots missed by the implementing agent's happy-path E2E checks.
- **Limitation:** Because no single-model multi-pass control run was performed, this study cannot distinguish cross-vendor diversity effects from the benefit of dedicated review passes (`AC-FINAL` claim correction).

---

## Finding 5: AI Debugging Effectiveness vs. Multi-Iteration Spatial & False-Positive Pitfalls
- **Supporting Quantitative Data:** At `AC-FINAL`, **32 of 33 (97.0%)** targeted code fixes were independently verified closed on the first recorded attempt (`32 / 35 = 91.4%` overall closure), and post-audit commits (`038ad59..01bebb7`) brought Lead-verified fixes to **41 / 43 (95.3%)** (`1` mitigated `BUG-006`, `1` non-reproducible `BUG-005`). However, spatial camera/HUD bugs required **3 sequential iterations** across `FA-105`, `FA-111`, `FA-115`, and `FA-116`.
- **Specific Real Example:** When fixing `BUG-106` (camera inside buoy-house wall), the Lead's first regression test (`R6 v1`, `M-L06`) checked `R+G+B < 60` and **passed on broken code** because the interior wall blackout was dark purple `rgb(42,24,48)` (`sum = 114`). Next, `R6 v2` checked color spread (`132` vs. `0`) and passed, yet `AC-FINAL` (`BUG-128`) showed an abrupt 180° orbit still clipped the house on frame 1 and hid the avatar at `0.636 m`. Finally, in `FA-115`, the Lead's first over-the-head boom fix (`pad 0.3`) triggered **1,288 failures** in `R13` at the urchin dome before `pad 0.02` achieved `0` failures across `7,488` frames.
- **Evidence Reference:** `research/BUG_FIX_ATTEMPTS.csv` (`FA-105, 111, 115, 116`), `research/audit/evidence/AC-FINAL/wall-contact-settled.png`, `07_resolved_vs_unresolved_bugs.csv`.
- **Interpretation:** AI agents fix discrete logic and state bugs rapidly, but 3D camera-geometry constraints and weak self-authored test predicates easily produce false confidence unless challenged by adversarial tests or mutation checks (`fx-mutation.mjs`, `--mutate=nodispose`).
- **Limitation:** Post-`AC-FINAL` fixes (`FA-115..122`) have strong automated E2E/mutation evidence but were not re-verified by the Independent Auditor.

---

## Finding 6: Forensic Self-Reporting Biases — Severity Downgrades, Predicted Timestamps & Inferred Quotes
- **Supporting Quantitative Data:** Cross-referencing primary artifacts uncovered **14 severity downgrades** (`77.8%` of `CR-01b`'s 18 bugs lowered 1–2 tiers in `BUG_REPORT.csv`, halving High+Critical counts from **8** to **4**), **10 logged Lead process/record mistakes (`M-L01..M-L10`)** including **5 rounds of predicted or recalled timestamps**, **10+ factual errors** caught in the Lead's first report drafts, and **stale summary metrics** in `EXPERIMENT_METRICS.csv` (`35` bugs vs. `43`).
- **Specific Real Example:** `EXPERIMENT_METRICS.csv` row 16 states `"Severity assigned by the finder"`, yet Gemini rated `CR-004` (missing terrain elevation on dune prop colliders) **High** while the Lead logged `BUG-113` as **Low**. Similarly, `BUG-006` originally quoted `"[vite] page reload src/characters/FishModel.js"` as captured output until the `AC-FINAL` Auditor inspected `001_first_smoke_run.json` and proved the string did not exist (`M-L10`).
- **Evidence Reference:** `06_bug_count_by_severity.csv`, `research/evidence/agent-outputs/CR01_code_review.md`, `research/audit/AI_MISTAKES.csv`, `research/DEVELOPMENT_LOG.md`.
- **Interpretation:** Even when instructed to maintain scientific rigor, LLMs exhibit narrative smoothing, optimistic severity compression, and clock-prediction habits when transcribing logs—making raw artifact preservation and independent auditing indispensable.
- **Limitation:** Severity tiers lacked a pre-shared numeric rubric across reviewers.

---

## Finding 7: Game Quality Progression and Rendering Optimization via NPC LOD
- **Supporting Quantitative Data:** Paired AI Auditor rubric scores across **14** comparable categories rose from a mean of **6.64 / 10** (`AC-02`) to **7.79 / 10** (`AC-FINAL`, **+1.14**; `10` improved, `4` unchanged, `0` declined), led by **UI (`6 -> 9`)** and **Maintainability (`5 -> 8`)**. In runtime performance, pre-LOD `ce6a8da` ran `16` NPCs at **94.2 fps** uncapped (`60.0 fps` vsync) but dropped to **51.1 fps** (`p95 = 33.40 ms`, `1,276` draw calls) during an `89`-NPC crowd burst; after post-audit NPC shadow/render LOD (`038ad59`), `bench_01bebb7` (`44` NPCs) hit **59.85 fps** (`p95 = 16.9 ms`, `490` calls) and a **900-second (15-min)** soak (`87` NPCs) sustained **60.0 fps** (`p95 = 17.0 ms`, `p99 = 17.2 ms`, `0` errors).
- **Specific Real Example:** Disabling shadow casting on off-screen fish and small facial sub-meshes in `038ad59` eliminated the multi-vsync frame spikes under high police/crowd density without reducing visual fidelity on visible characters (though it initially broke `leak.mjs`'s exact GPU geometry count assumption due to lazy uploads, `BUG-131`).
- **Evidence Reference:** `research/audit/QUALITY_COMPARISON.csv`, `bench_01bebb7/bench_summary.json`, `soak900_01bebb7.stdout.json`, `22_initial_vs_final_quality.csv`.
- **Interpretation:** Iterative critique-and-polish cycles measurably improved UI usability, stability, and crowd frame pacing.
- **Limitation:** Rubric scores come solely from an AI auditor (`gpt-6.2-sol`); Audio Quality and Final Performance rubric slots remained `unavailable` at `AC-FINAL`.

---

## Finding 8: Token Caching Economics (`98.29%`) vs. Provider Quota Fragility
- **Supporting Quantitative Data:** Of **95,421,728** recorded tokens to `16:16:28Z`, **93,094,073 / 94,711,363 (98.29%)** input tokens were cache reads and only **710,365 (0.74%)** were newly generated output tokens, at **$0.00 USD** verified incremental outlay. Across **13** `delegate_task` calls, **3** failed on model-ID syntax (`M-L04`), **1** task (`T-010` DeepSeek) failed on `"Insufficient Balance"`, and **1** task (`T-013` Codex Sol) terminated on a **ChatGPT usage limit** after writing its files.
- **Specific Real Example:** Claude Opus 5.5 processed `82.94M` input tokens across `383` turns with only `768` uncached input tokens (`98.68%` cache-read hit rate), while Codex `T-013`'s quota cutoff prevented an independent re-audit of commits `038ad59..01bebb7`.
- **Evidence Reference:** `research/evidence/agent-usage/token_usage_2026-12-05.json`, `01_token_usage_by_model.csv`, `20_usage_limit_interruptions.csv`.
- **Interpretation:** Prompt caching makes long-horizon agentic tool loops computationally practical under flat-rate subscriptions, but multi-provider workflows remain vulnerable to abrupt quota caps and prepaid balance gates.
- **Limitation:** Gemini tokens (`3` tasks), `T-013` tokens, post-`16:16Z` Lead tokens, and API-equivalent dollar tariffs are unavailable.

---

## Finding 9: High Operational Autonomy Coupled with Unilateral IP Policy Trade-Offs
- **Supporting Quantitative Data:** Across **4.7 hours** of active work, confirmed human intervention equaled **1** initial prompt (`0` permission approvals, `0` technical/creative interventions, `2` unverified non-directive events). Autonomously enforcing copyright policy in Phase 3 (`RC-001..003`) caused **5 / 64 (7.81%)** canonical requirement non-passes and discarded **~17–25 minutes** of early character/house modeling (`M-L03`).
- **Specific Real Example:** At `14:03Z` (`first_play_start.png`), the Lead had already built a pink starfish and SpongeBob-style pineapple/moai/rock houses; realizing copyright guardrails applied, it replaced them at `14:05–14:14Z` with an original masked sea-star wrestler and *Coral Row* (urchin dome, buoy lighthouse, conch house) and even added a code guard blocking Gemini's `FishModel.js` from pairing a puffer body with a sailor hat (*Mrs. Puff* resemblance).
- **Evidence Reference:** `research/REQUIREMENT_CHANGES.csv`, `research/HUMAN_INTERVENTIONS.md`, `research/evidence/screenshots/dev/first_play_start.png`, `18` & `19` CSVs.
- **Interpretation:** Autonomous agents can self-govern legal/IP risk and technical architecture without human babysitting, but late safety pivots waste work and silently alter creative product identity when human sign-off is disabled.
- **Limitation:** Whether `15:23:58Z` `"Continue where you left off."` and the `16:19:54Z` `README.md` formatting save were human clicks or automated IDE/harness actions cannot be proven from logs.

---

## Finding 10: Unused External "Skills" vs. High-Leverage Local Tooling and Open Assets
- **Supporting Quantitative Data:** Of **9** external skill/MCP candidates evaluated, **5** were rejected on security/redundancy grounds and **8** `CloudAI-X/threejs-skills` markdown files were installed after quarantine review—yet recorded **0 runtime invocations**. Conversely, **6** open-licensed external asset entries (**9** Kenney CC0 SFX = `61,928 B` SHA-256 matched, **2** Kevin MacLeod CC-BY tracks = `6.45 MB`, **2** font packages) and **100%** procedural 3D models powered the shipped build (`1` `.7z` pack `A-006` failed due to missing 7-Zip).
- **Specific Real Example:** Rather than consulting the installed `threejs-lighting` or `threejs-shaders` skill files, the Lead read installed `node_modules/three` TypeScript/JS declarations directly and built custom `tools/model-viewer.html` and `tools/shot.mjs` scripts on top of project-local Playwright + Chrome 158.
- **Evidence Reference:** `research/SKILLS_LOG.csv`, `research/ASSET_SOURCES.csv`, `24_skills_and_external_assets.csv`.
- **Interpretation:** Concrete execution harnesses (headless browser automation, deterministic stepping APIs, Git worktrees, and direct library source inspection) contributed far more to engineering quality than generic prompt-instruction "skill" packs.
- **Limitation:** Zero skill usage reflects one capable frontier model (`claude-opus-5-5`) on familiar Three.js APIs and may not generalize to niche engines.
