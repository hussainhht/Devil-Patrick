# Experimental Methodology

**Project:** *The Impact of Generative AI on Indie Game Development* (ENGL219)  
**Case Study Artifact:** *Devil Patrick* — Autonomous Multi-Agent 3D Web Action Game  
**Analysis Snapshot:** `2026-12-05T18:32:00Z`

---

## 1. Research Design

This investigation employs an **exploratory, single-case empirical software engineering case study (`N = 1`)** with embedded longitudinal checkpoints and cross-vendor automated auditing. Rather than testing a statistical hypothesis against a human or single-agent control group, the protocol (`research/EXPERIMENT_PROTOCOL.md`, `research/audit/AUDIT_PROTOCOL.md`) was designed to observe what a coordinated multi-agent LLM workflow can build, verify, and document end-to-end under strict autonomy and zero incremental budget constraints.

Three methodological controls structured the case study:
1. **Single-Stimulus Autonomy:** A single comprehensive human prompt (`40,881 bytes`, SHA-256 verified at `AC-01` in `research/evidence/agent-outputs/000_original_human_prompt.md`) defined functional requirements, multi-agent rules, and research logging schemas at `2026-12-05T13:22:33Z`, after which the system operated in full-access mode without human approvals or technical assistance.
2. **Pre-Registered Evaluation Rubric (`AC-01`):** Before game implementation began in Phase 3, an independent AI auditor froze a 16-category 1–10 scoring rubric (`research/audit/AUDIT_PROTOCOL.md`, completed `13:37:46Z`) and expanded the initial 57-item requirement list by 9 edge-case and research obligations (`R-X01..R-X09`, yielding 66 ledger rows / 64 canonical obligations).
3. **Append-Only Evidence & Git Checkpointing:** Every milestone was anchored to local Git commits/tags (`cp-01-protocol` through `cp-06-final-candidate`, plus post-audit remediation `01bebb7`), raw JSON test outputs, and timestamped PNG/WebM visual artifacts.

---

## 2. Hardware, Software, and Runtime Environment

All development, compilation, and automated browser evaluations executed locally on a single consumer laptop (`research/evidence/terminal-logs/001_environment_discovery.txt`):

| Component | Verified Specification |
| :--- | :--- |
| **Operating System** | Microsoft Windows 11 Home `10.0.26200` (x64) |
| **Processor & Graphics** | AMD Ryzen 7 5700U with integrated Radeon Graphics (8 cores / 16 threads, Direct3D11 / ANGLE WebGL2) |
| **System Memory** | 16 GB physical (`15.3 GB` usable) |
| **Runtime & Build Stack** | Node.js `v22.19.0`, npm `10.9.3`, Python `3.11.0`, Git `2.50.1.windows.1`, Three.js `0.187.0`, Vite `8.0.5` |
| **Browser & Media Harness** | Google Chrome `158.0.8127.89` controlled via Playwright `1.65.2`; cached Playwright `ffmpeg` for WebM/PNG capture |
| **Unavailable Local Tools** | Godot 4 absent; Blender directory lacked executable (`blender.exe` missing); 7-Zip absent (`.7z` archives unreadable) |

---

## 3. Multi-Agent Architecture and Participating Models

Orchestration ran inside **T3 Code** using native `delegate_task` child sessions (`research/evidence/terminal-logs/002_orchestrator_capabilities.json`). Seven distinct models across four providers were invoked or attempted across **13 registered tasks (`T-001..T-013`)**:

| Role | Provider | Model Identifier | Tasks | Scope & Isolation |
| :--- | :--- | :--- | :--- | :--- |
| **Lead Orchestrator & Core Dev** | Claude Code (`claudeAgent`) | `claude-opus-5-5` | `T-001..003` + Core/Fixes/Docs | Full-access main checkout and isolated `dev-polish` Git worktree (from Phase 4) |
| **Independent Research Auditor** | OpenAI Codex (`codex`) | `gpt-6.2-sol` (`high`) | `T-004` (`AC-01`), `T-009` (`AC-02`), `T-013` (`AC-FINAL`) | Fresh session per checkpoint; restricted strictly to writing under `research/audit/` |
| **Audio Software Engineer** | OpenAI Codex (`codex`) | `gpt-6.2-astra` (`high`) | `T-006` (`E-01`), `T-012` (`E-01b`) | Scoped to `src/audio/`, `public/audio/sfx/`, and audio E2E scripts |
| **Researcher & Asset Scout** | Antigravity | `gemini-4-neon` (`high`) | `T-005` (`R-01`) | Read/web research only (`R01_research_report.md`, `R01_assets.csv`) |
| **3D Procedural Modeller** | Antigravity | `gemini-4-neon` (`high`) | `T-007` (`E-02`) | Scoped to `src/characters/FishModel.js` + model viewer screenshots |
| **Independent Test Engineer** | Claude Code (`claudeAgent`) | `claude-sonnet-5-5` | `T-008` | Scoped to `tests/unit/`, `tests/e2e/run-all.mjs`, `TEST_PLAN.md` (1 disclosed `package.json` fix) |
| **Attempted Code Reviewer** | DeepSeek Harness | `deepseek-v4-pro` (`high`) | `T-010` (`CR-01`) | Aborted pre-turn on provider `"Insufficient Balance"` after 3 model-ID syntax rejections |
| **Replacement Code Reviewer** | Antigravity | `gemini-4-carbon` (`high`) | `T-011` (`CR-01b`) | Read-only static review of `src/` (`CR01_code_review.md`, 18 findings) |

---

## 4. Operational Rules, Allowed Resources, and Human Role

- **Autonomy & Non-Consultation:** The Lead agent was instructed to resolve architectural, tooling, and asset problems autonomously without asking the human for clarifications or approvals.
- **Zero Financial Outlay:** Only pre-existing model subscriptions and free, redistribution-safe open assets (CC0, CC-BY 4.0, SIL OFL 1.1, Apache-2.0) without login walls or API top-ups were permitted. When DeepSeek failed on account balance (`T-010`), the Lead complied with the `$0` rule and pivoted to Gemini 4 Carbon (`T-011`).
- **Security Screening for External Skills:** Candidate third-party agent skills were downloaded to a temporary folder and inspected for executable shell hooks or network exfiltration before installation (`research/SKILLS_LOG.csv`).
- **Human Role:** The human researcher acted solely as passive initiator and environment host (`1` confirmed initial prompt, `0` permission approvals, `0` code or design edits, and `2` unverified minor events: a `"Continue where you left off."` session resume at `15:23:58Z` and a formatting-only save on `README.md` at `16:19:54Z`).

---

## 5. Data Collection, Verification, and Independent Analysis Protocol

1. **Primary Experimental Logging:** During execution, the Lead maintained CSV ledgers (`PROJECT_TIMELINE.csv`, `AGENT_TASKS.csv`, `BUG_REPORT.csv`, `BUG_FIX_ATTEMPTS.csv`, `TEST_RESULTS.csv`, `REQUIREMENTS.csv`, `ASSET_SOURCES.csv`, `SKILLS_LOG.csv`, `EXPERIMENT_METRICS.csv`) and narrative logs (`DEVELOPMENT_LOG.md`). Token telemetry was extracted post-hoc at `16:16:28Z` from Claude JSONL transcripts and Codex SQLite rollouts (`token_usage_2026-12-05.json`).
2. **Deterministic & Live Browser Evaluation:** To enable repeatable automated verification on a real GPU in headless Chrome, the game exposed a deterministic stepping hook (`window.__GAME__.advance(seconds, step)`), seeded RNG (`rng.js`), and scene inspection counters alongside unassisted real-time bot soak scripts (`300 s` and `900 s`) and `3 x 60 s` scene benchmarks (`bench_01bebb7`).
3. **Checkpoint Independent AI Auditing (`AC-01`, `AC-02`, `AC-FINAL`):** At each gate, `gpt-6.2-sol` independently rebuilt `dist/`, re-ran unit and E2E suites, drove live browser sessions with real keyboard/mouse inputs, checked SHA-256 hashes of shipped audio files against downloaded CC0 archives, audited requirement coverage, and scored the frozen 1–10 rubric.
4. **Independent Post-Hoc Data Reconciliation (`research_analysis/`):** Our independent analysis read-only cross-checked every Lead CSV against raw JSON logs, Git commit timestamps, `CR01_code_review.md`, and `research/audit/*`, reconciling discrepancies (such as the 14 downgraded bug severities, stale `EXPERIMENT_METRICS.csv` counts, and unaudited post-`AC-FINAL` commits `038ad59..01bebb7`) without modifying any project or `research/` files.

---

## 6. Methodological Limitations

- **No Control Condition:** Without a matched solo-LLM or human indie developer baseline, the study cannot isolate causal speed, bug-rate, or quality multipliers attributable to multi-agent orchestration.
- **AI-Only Quality Adjudication:** Although vendor-separated (`OpenAI Codex` auditing `Anthropic Claude` and `Google Gemini`), the Independent Research Auditor is an **AI system, not a human evaluator**. Fun, aesthetic appeal, combat "juice," and acoustic mix quality remain unvalidated by human players.
- **Partial Telemetry & Post-Audit Tail:** Antigravity/Gemini token logs (`3` tasks) could not be read without opening a shared private SQLite database; `T-013` hit a ChatGPT usage limit immediately after writing its audit files (`16:52:04Z`), preventing an independent re-audit of the Lead's subsequent `038ad59..01bebb7` remediation commits.
