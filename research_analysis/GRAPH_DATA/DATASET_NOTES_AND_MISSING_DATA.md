# Graph-Ready Datasets — Provenance & Missing Data Explanation

**Snapshot Timestamp:** `2026-12-05T17:10:23Z` (`2026-12-05T20:10:23+03:00`)

## Summary of Generated Datasets
24 of the 25 candidate datasets (`01`, `03`–`25`) are generated from verified experimental records in `research/` and `research/audit/`. Numeric cells for unavailable measurements are left blank (`""`) rather than zero-filled.

## Intentionally Omitted Dataset (`02_estimated_cost_by_model.csv`)
Per **Section 5**, **Section 15** (*"Only generate datasets supported by available evidence. For unsupported charts, explain which data is missing. Do not fabricate data to complete a chart"*), and **Section 18** (*"Never fabricate: Costs"*), `02_estimated_cost_by_model.csv` is **not generated** because:
1. **No Per-Token API Tariff Sheets Exist in Experimental Evidence:** As recorded in `research/evidence/agent-usage/token_usage_2026-12-05.json` (`"an API-price equivalent was not computed because current price lists were not checked"`) and `research/audit/EXPERIMENT_STATISTICS.json` (`total_development_cost: null, status: "unavailable"`), no verified per-token pricing exists in the repository for the participating late-2026 models (`claude-opus-5-5`, `claude-sonnet-5-5`, `gpt-6.2-sol`, `gpt-6.2-astra`, `gemini-4-neon`, `gemini-4-carbon`, `deepseek-v4-pro`).
2. **Incomplete Token Denominator:** Antigravity/Gemini token counters (`T-005`, `T-007`, `T-011`) reside in shared SQLite databases containing unrelated private conversations and were properly left unopened; Codex `T-013` (`AC-FINAL`) and post-`16:16:28Z` Lead turns ran after the token snapshot.
3. **Subscription Billing Without Invoices:** Claude and Codex ran under pre-existing flat-rate subscriptions whose monthly fees are not documented in project records. Verified incremental expenditure for the experiment was **$0.00 USD** (`EXPERIMENT_METRICS.csv`, `ASSET_SOURCES.csv`).

## Partial-Coverage Caveats in Included Datasets
- **`01_token_usage_by_model.csv` & `12_agent_resource_consumption.csv`:** Cover **95,421,728** recorded tokens across Claude (`claude-opus-5-5`, `claude-sonnet-5-5`) and Codex (`gpt-6.2-sol`, `gpt-6.2-astra`) up to `16:16:28Z`, plus `0` tokens for blocked DeepSeek `T-010`. Gemini tasks and `T-013` have blank token fields marked `unavailable`. Note also that Claude reports `uncached`, `cache_creation`, and `cache_read` separately, whereas Codex `input_tokens` includes `cached_input_tokens`.
- **`04_development_time_by_phase.csv` & `25_development_vs_documentation_time.csv`:** Report sequential wall-clock milestone partitions summing to `227.83 min` (`211.33 min` committed to `879b019`), alongside overlapping parallel delegate task durations (`139.27 min` across 10 delegated tasks). Active vs. idle waiting time within sessions cannot be separated from tool-call logs.
- **`23_resource_usage_over_time.csv`:** Reports the verified 300-second time-series of runtime JS heap memory (`t = 4..305 s`) across both the Lead (`soak_final/soak.json`) and Independent Auditor (`AC-FINAL/soak/soak.json`) production stress tests. Minute-by-minute LLM token burn rate was not persisted in repository artifacts.
