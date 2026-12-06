# Token Consumption and Development Cost Analysis

**Project:** *The Impact of Generative AI on Indie Game Development* (ENGL219)  
**Analysis Snapshot:** `2026-12-05T18:32:00Z`  
**Primary Sources:** `research/evidence/agent-usage/token_usage_2026-12-05.json`, `research/EXPERIMENT_METRICS.csv`, `research/ASSET_SOURCES.csv`, `research/audit/EXPERIMENT_STATISTICS.json`

---

## 1. Financial Cost Summary: Verified Outlay vs. Unavailable Valuations

A central methodological distinction in empirical AI engineering research is separating **verified incremental cash expenditure** from **imputed API-equivalent market value** and **sunk flat-rate subscription overhead**:

| Cost Metric | Verified Value | Status | Analytical Explanation |
| :--- | :--- | :--- | :--- |
| **Direct Incremental Monetary Outlay** | **$0.00 USD** | Measured | Zero paid API credits, model top-ups, asset packs, plugins, or hosting services were purchased during the experiment. |
| **External Asset & Font Licensing Cost** | **$0.00 USD** | Verified | Shipped audio/fonts used open licenses: 9 Kenney SFX (CC0 1.0), 2 Kevin MacLeod tracks (CC-BY 4.0), Fredoka (SIL OFL 1.1), Luckiest Guy (Apache-2.0), Three.js & Vite (MIT). |
| **Estimated API-Equivalent Dollar Cost** | *Unavailable* | Uncomputed | Per-token API tariff tables for the late-2026 model roster (`claude-opus-5-5`, `claude-sonnet-5-5`, `gpt-6.2-sol`, `gpt-6.2-astra`, `gemini-4-neon`, `gemini-4-carbon`) are absent from project evidence, and token telemetry is incomplete. Per research integrity rules, external prices are **not fabricated**. |
| **Pre-Existing Subscription Fees** | *Unavailable* | Undisclosed | Claude Code, Codex/ChatGPT, and Antigravity ran on pre-existing user accounts whose monthly subscription prices were not logged in repository records. |

---

## 2. Recorded LLM Token Consumption (Through `16:16:28Z`)

Although T3 Code did not expose live token meters in its UI (`EXPERIMENT_PROTOCOL.md` §5), the Lead agent extracted post-hoc session telemetry at `2026-12-05T16:16:28Z` from Claude JSONL logs (`~/.claude/projects/`) and Codex SQLite rollouts (`token_usage_2026-12-05.json`), capturing **95,421,728 total processed tokens** across 6 execution streams:

| Model (Provider) | Covered Runs | Uncached Input | Cache-Write Input | Cached Read Input | Total Input | Output Tokens | Total Processed | Cache-Read % | Share of Total |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`claude-opus-5-5`** (Claude) | Lead (`383` turns to `16:16Z`) | 768 | 1,090,880 | 81,849,259 | 82,940,907 | 553,601 | **83,494,508** | 98.68% | 87.50% |
| **`gpt-6.2-sol`** (Codex) | `T-004` (`AC-01`), `T-009` (`AC-02`) | 257,589 | *n/a* | 7,325,440 | 7,583,029 | 81,463 | **7,664,492** | 96.60% | 8.03% |
| **`claude-sonnet-5-5`** (Claude) | `T-008` (`17` turns, Unit Tests) | 34 | 136,930 | 2,067,470 | 2,204,434 | 47,832 | **2,252,266** | 93.79% | 2.36% |
| **`gpt-6.2-astra`** (Codex) | `T-006` (`E-01`), `T-012` (`E-01b`) | 131,089 | *n/a* | 1,851,904 | 1,982,993 | 27,469 | **2,010,462** | 93.39% | 2.11% |
| **`deepseek-v4-pro`** (DeepSeek) | `T-010` (Billing block) | 0 | 0 | 0 | 0 | 0 | **0** | — | 0.00% |
| **`gemini-4-neon`** (Antigravity) | `T-005` (`R-01`), `T-007` (`E-02`) | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | — | — |
| **`gemini-4-carbon`** (Antigravity) | `T-011` (`CR-01b` Review) | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | *Unavailable* | — | — |
| **Total Recorded** | **6 Measured Streams** | **389,480** | **1,227,810** | **93,094,073** | **94,711,363** | **710,365** | **95,421,728** | **98.29%** | **100.00%** |

---

## 3. Structural Insights into Multi-Agent Token Economics

### 3.1 Context Prefix Caching Dominates Agentic Coding (`98.29%`)
Across the **94,711,363** recorded input tokens, **93,094,073 (98.29%)** were served from prompt caches (`98.68%` for Claude Opus 5.5; `93.39%–96.60%` for Sonnet and Codex). Newly generated model completions (`710,365` output tokens, including Claude extended thinking and `17,715` Codex reasoning tokens) accounted for only **0.74%** of total processed tokens. Because iterative tool-calling re-sends conversation history on every shell command or file read (`408` tool calls in the Lead transcript by `16:15Z`), naive summation of raw processed tokens without distinguishing cached reads from fresh output would overstate generative volume by **134x** and severely distort API cost estimates (since commercial LLM APIs typically discount cache-read tokens by 75%–90% relative to uncached input and 95%+ relative to output tokens).

### 3.2 Orchestrator Context Accumulation vs. Scoped Delegate Efficiency
The Lead agent (`claude-opus-5-5`) consumed **87.50%** of all recorded processed tokens (`83.49M`) and **77.93%** of recorded output tokens (`553.6k`) because it held long-lived project state across Phases 1–7 (requiring three automatic context compactions at `14:05:36Z`, `15:29:10Z`, and `16:11:43Z`). By contrast, isolated child agents started with clean, task-specific contexts:
- **`T-006` (`E-01` AudioEngine, `gpt-6.2-astra`):** Built 27 sound cues and an E2E audio test in **971,253** total tokens (**17,726** output tokens).
- **`T-012` (`E-01b` Audio Fixes, `gpt-6.2-astra`):** Resolved 3 code-review defects plus visibility/fallback tests in **1,039,209** total tokens (**9,743** output tokens).
- **`T-008` (Unit Test Suite, `claude-sonnet-5-5`):** Authored 74 unit tests (`4` files), `run-all.mjs`, and `TEST_PLAN.md` in **2,252,266** total tokens (**47,832** output tokens).
- **`T-004` & `T-009` (`AC-01` & `AC-02` Audits, `gpt-6.2-sol`):** Consumed **1,154,648** (`30,646` output) and **6,509,844** (`50,817` output) tokens respectively, reflecting the heavy file-reading footprint of whole-repository verification (`AC-02` read 5.7x more input tokens than `AC-01` once `src/` and `evidence/` existed).

Across the **5 completed delegated tasks with recorded token logs** (`T-004`, `T-006`, `T-008`, `T-009`, `T-012`), mean output generation was **31,352.8 output tokens per completed task** (`156,764 / 5`).

---

## 4. Provider Billing Friction and Subscription Quota Ceilings

Even at `$0.00` incremental expenditure, real-world account and subscription limits materially shaped workflow execution:
1. **Prepaid API Balance Failure (`T-010` DeepSeek V4 Pro, `14:29:52Z`):** After 3 rejected `delegate_task` calls caused by an undocumented JSON-pair model identifier (`["deepseek-account","deepseek-v4-pro"]`, mistake `M-L04`), the DeepSeek harness aborted after 21 seconds with `"Internal error: turn failed: Insufficient Balance"`. Because top-ups were prohibited without human authorization, the Lead rerouted `CR-01b` to Antigravity `gemini-4-carbon` (`T-011`) 19 seconds later.
2. **Subscription Usage-Limit Cutoff (`T-013` Codex `gpt-6.2-sol`, `16:52:04Z`):** At the end of the 25-minute `AC-FINAL` audit, the Codex child thread terminated on a **ChatGPT subscription usage limit** after writing all 17 audit files (`16:51:07Z`) but before returning its chat summary. Crucially, this quota exhaustion meant that when the Lead subsequently committed three post-audit remediation patches (`038ad59`, `389b241`, `01bebb7` between `17:21Z` and `17:27Z`), no second independent Codex audit (`T-014`) was run to verify closure of the `AC-FINAL` conditions.

---

## 5. Unrecorded Token Segments (Lower-Bound Caveat)

The **95,421,728** token figure is a **strict lower bound** on whole-project token volume because four segments were not captured:
1. **Three Antigravity / Gemini Tasks (`T-005`, `T-007`, `T-011` — `55.27` delegated minutes total):** Stored in a shared Antigravity SQLite database alongside unrelated user conversations and properly left unopened for privacy.
2. **Final Independent Audit (`T-013`, `gpt-6.2-sol` — `24.93` minutes, `16:27:08Z–16:52:04Z`):** Executed after the `16:16:28Z` token snapshot.
3. **Post-`16:16:28Z` Lead Session Work (`claude-opus-5-5`):** Includes final candidate verification (`bcba0c8`), `AC-FINAL` ingestion (`879b019`), and the entire Phase 8 remediation and soak campaign (`038ad59..01bebb7`, `16:54Z–18:03Z`).
4. **Harness Context-Compaction Calls:** Internal summarization passes (`14:05:36Z`, `15:29:10Z`, `16:11:43Z`) were not itemized in the transcript usage objects.
