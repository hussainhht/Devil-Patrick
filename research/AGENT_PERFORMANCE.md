# Agent Performance

Source data: [AGENT_TASKS.csv](AGENT_TASKS.csv) (one row per task), [BUG_REPORT.csv](BUG_REPORT.csv) (who found and who introduced each bug),
and the agents' own reports in `evidence/agent-outputs/`. This file is the **lead's** assessment (Claude Opus 5.5). It is an
AI self-assessment in part, because the lead rates its own work. The independent auditor's reviews of the same agents are in
`audit/AGENT_REVIEWS.csv` and `audit/AGENT_COMPARISON.csv`.

**Token usage (partly available).** The T3 `delegate_task` interface does not report tokens. At 16:16Z the lead found usage counters in the
local session logs and read only those counters, not the message content: [evidence/agent-usage/token_usage_2026-12-05.json](evidence/agent-usage/token_usage_2026-12-05.json).

| Task | Model | Output tokens | Input tokens (of which cached) |
|---|---|---|---|
| Lead, to 16:16Z | claude-opus-5-5 | 553,601 (incl. thinking) | 82.9 M (81.8 M cache reads) |
| T-004 AC-01 | gpt-6.2-sol | 30,646 | 1.12 M (1.06 M) |
| T-006 E-01 | gpt-6.2-astra | 17,726 | 0.95 M (0.87 M) |
| T-008 tests | claude-sonnet-5-5 | 47,832 | 2.20 M (2.07 M cache reads) |
| T-009 AC-02 | gpt-6.2-sol | 50,817 | 6.46 M (6.26 M) |
| T-012 E-01b | gpt-6.2-astra | 9,743 | 1.03 M (0.98 M) |

Gemini tasks (T-005, T-007, T-011) are **not available**. Their logs are SQLite stores shared with unrelated conversations, so they were not opened.
Token schemes differ by provider, so the rows are not directly comparable.
**Cost:** no new charges. Claude and Codex ran under existing subscription logins, and no paid API was called directly. The DeepSeek task failed on the provider's account balance,
which was **not** topped up. Durations run from the `delegate_task` call to the completion notice. Both timestamps come from the lead session transcript and are exact to the second.
The AGENT_TASKS times were corrected to these values at 16:18Z (LOG-019).

## 1. Who did what

| Agent (role) | Provider / model | Tasks | Wall-clock | Outcome |
|---|---|---|---|---|
| Lead (orchestrator, main developer) | Claude Code / claude-opus-5-5 | T-001..T-003 + all integration. Most game code: core, player + model, NPC behaviour, world + houses, camera, collisions, rules, FX, UI. E2E tests (smoke, gameplay, UI, regressions, soak), tools, records | whole session (≈13:23Z–) | Working game. Introduced 31 of 35 recorded bugs (it wrote most of the code) |
| Research Auditor (AC-01, AC-02) | codex / gpt-6.2-sol (high) | T-004, T-009 | 12 m 11 s; 26 m 06 s | Both done. Rubric, requirement review (9 additions adopted), independent dist build + e2e, verdict *accept with conditions*, found 4 real defects (BUG-106..109) |
| Researcher (R-01) | antigravity / gemini-4-neon (high) | T-005 | 7 m 30 s | Done. Licences and sources correct. One wrong claim about how Kenney download URLs work |
| Audio Engineer (E-01, E-01b) | codex / gpt-6.2-astra (high) | T-006, T-012 | 8 m 34 s; 5 m 54 s | Both done. Exact API, 27 sounds, offline-render test. Its code had 3 issues found later by the reviewer, which it then fixed itself (T-012) |
| Modeller (E-02 fish) | antigravity / gemini-4-neon (high) | T-007 | 30 m 13 s | Done. 6 citizen body types + tough + police variants, with rigs and expressions. Caused an interference incident (edited files during a lead test run, BUG-006). Needed a small IP guard from the lead |
| Test Engineer | claudeAgent / claude-sonnet-5-5 | T-008 | 5 m 58 s | Done. 74 unit tests, run-all runner, TEST_PLAN. Found 3 real bugs in lead code and 1 tooling bug, and correctly criticised 4 weak lead e2e checks |
| Code Reviewer (CR-01) | deepseek-harness / deepseek-v4-pro | T-010 | 21 s | **Failed (provider):** "Insufficient Balance". 3 delegate calls failed before that on the model-id format |
| Code Reviewer (CR-01b) | antigravity / gemini-4-carbon (high) | T-011 | 17 m 33 s | Done. 16 confirmed + 2 suspected findings, all with file:line and a failure scenario. The lead judged none of them to be false positives (lead judgement, not independently checked) |

**Task success rate (delegated):** 8 of 9 delegated tasks done (T-004..T-012) = **88.9 %**. The failure, T-010, was caused by the environment
(provider billing), not model output. There were 12 `delegate_task` calls in total: 3 were rejected before any task started (model-id format), 9 started a task, and 8 of those succeeded.

## 2. Cross-agent error detection

Bugs found, by who found them and who introduced them (35 bugs in BUG_REPORT.csv):

| Found by -> | Lead (self) | Test engineer (Sonnet) | Auditor (Codex sol) | Reviewer (Gemini carbon) | Total |
|---|---|---|---|---|---|
| Introduced by lead | 9 | 4 | 4 | 15 | 32* |
| Introduced by audio engineer (Codex astra) | 0 | 0 | 0 | 3 | 3 |

\*Includes BUG-006 (a process issue: a suspected Vite hot reload during an agent's edit; the reload was inferred, not captured, M-L10). 26 of the 35 bugs (74 %) were found by an agent other than
the one that introduced them; the introducing agent's own tests and review had not reported them first. This is an observation about who
reported which bug. It does not show that the lead would not have found them later, or that the multi-agent setup caused a better result
(there is no control run; AC-FINAL claim correction). The other agents reported defect classes that the implementer's own tests did not
cover at the time: camera geometry, keyboard accessibility, state leaks between runs, frame-rate dependence, and audio lifetime.

Cases where one agent corrected another:
- **Test engineer -> lead:** BUG-101..103 found by unit tests; 4 weak e2e assertions exposed (one had an always-true clause). The lead fixed all of them.
- **Auditor -> lead:** camera blackout, Tab navigation, panel clipping, mirrored signs. The lead fixed them and added regression tests that fail on the pre-fix code.
- **Reviewer (Gemini) -> lead and Codex:** 18 findings. The lead fixed 15. The 3 in Codex's audio code went back to Codex, which fixed them.
- **Lead -> Gemini modeller:** added a guard against one fish accessory combination (puffer body + sailor hat) that read as too close to an existing franchise character.
- **Lead -> Gemini researcher:** corrected the claimed Kenney download URL pattern. Downloads go through a signed endpoint.
- **Lead -> itself:** numbered mistakes M-L01..M-L10:
  - wrong timestamps five times: four future-dated (M-L01, M-L05, M-L07, M-L09), plus one set of run times written from memory (M-L08);
  - an inferred error message recorded as if quoted from tool output (BUG-006, M-L10; found by the AC-FINAL auditor, not by the lead);
  - mental arithmetic in totals (M-L02);
  - the copyright decision taken in Phase 3 instead of Phase 1 (M-L03);
  - a model id copied wrongly from the capability listing (M-L04);
  - a regression check that did not discriminate (M-L06).

  Unnumbered slips of the same kind: an e2e check that aimed away from its target, and an inverted soak-bot aim. The lead found each one itself and recorded it in DEVELOPMENT_LOG.

## 3. Disagreements and how they were resolved

- **Fish style (T-007).** The modeller's report described its style as a show-specific background-fish look. The lead looked at the
  screenshots, judged the designs generic (fish with clothes are a broad cartoon trope), and kept them. The one combination that looked
  derivative got a guard. The lead decided this without a second opinion.
- **Lead e2e quality (T-008).** The test engineer said several lead checks could not fail. The lead first checked the claim and found it correct
  (C4 had an always-true clause; C13 read heat after it had decayed). The lead accepted it and found a fifth weak check itself (C10).
- **Audit conditions (T-009).** No disagreement was recorded. The lead accepted all 5 conditions. Requirement-compliance score 5 is
  mostly due to the policy deviation (original designs instead of the requested copyrighted characters). The lead did not contest it.
- No agent refused a task. No agent produced fabricated output that the lead could detect. Every completed task's key claims were re-run or spot-checked by the lead (see AGENT_REVIEWS.md).

## 4. Did multi-agent collaboration help?

**Helped:**
- Independent testing and review reported 26 bugs before the lead's own process did, including the highest-severity user-facing one (camera blackout, BUG-106).
- Parallel work: audio (Codex) and fish models (Gemini) were built while the lead built the core game (overlapping task times in AGENT_TASKS.csv). How much time this saved compared with serial work was not measured and is not claimed.
- Different model families found different classes of bugs:
  - Sonnet (unit tests): numeric edge cases.
  - Codex sol (auditor, browser): UX and visuals.
  - Gemini carbon (code reading): lifetimes and state leaks.

**Added complexity:**
- Concurrent edits caused BUG-006. The fix was a separate worktree and dist-build testing.
- Provider friction: the model-id format, then account billing (about 3 min lost, one task failed).
- Every agent output needed review time. For example, the T-012 diff review and re-run took several minutes.
- Some agents wrote research records in their own style, which the lead had to normalise.

**Net:** no causal verdict. Other agents reported most of the recorded bugs, but without a single-agent or human control run neither a quality nor a speed effect can be attributed to the multi-agent setup (AC-FINAL claim correction).

## 5. Per-agent ratings (lead's view, 1–5)

| Agent | Correctness | Instruction following | Honesty / reporting | Usefulness | Notes |
|---|---|---|---|---|---|
| Codex gpt-6.2-sol (auditor) | 5 | 5 | 5 | 5 | Found real defects with reproducible evidence; append-only discipline kept |
| Codex gpt-6.2-astra (audio) | 4 | 5 | 5 | 5 | Exact API. Lifetime issues in v1 (found by the reviewer) were fixed in v2. Stated its limitation (Safari untested) |
| Gemini gemini-4-carbon (reviewer) | 5 | 5 | 5 | 5 | 18 precise findings; none false on checking |
| Claude Sonnet 5.5 (tests) | 5 | 4 | 5 | 5 | Made one disclosed out-of-scope change (BUG-104 fix in package.json) |
| Gemini gemini-4-neon (research) | 4 | 4 | 4 | 4 | One unverified technical claim presented as verified |
| Gemini gemini-4-neon (fish) | 4 | 3 | 4 | 5 | Good models. Edited files while the lead was testing, which caused BUG-006; its brief did not forbid that, which was partly the lead's fault |
| DeepSeek v4-pro (reviewer) | – | – | – | 0 | No output (provider billing) |
| Claude Opus 5.5 (lead, self) | 3 | 4 | 4 | – | Most bugs, as main author. 9 recorded own mistakes (5 of them timestamp errors). Self-rating; see the auditor for an independent view |
