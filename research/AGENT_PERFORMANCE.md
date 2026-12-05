# Agent Performance

Source data: [AGENT_TASKS.csv](AGENT_TASKS.csv) (one row per task), [BUG_REPORT.csv](BUG_REPORT.csv) (who found and who introduced each bug),
and the agents' own reports in `evidence/agent-outputs/`. This file is the **lead's** assessment (Claude Opus 5.5). It is an
AI self-assessment in part, because the lead rates its own work. The independent auditor's reviews of the same agents are in
`audit/AGENT_REVIEWS.csv` and `audit/AGENT_COMPARISON.csv`.

**Not available:** token usage and cost per task. The T3 `delegate_task` interface does not report tokens or cost to the lead, and the
lead cannot see its own token counter. No paid API was called directly. The DeepSeek task failed on the provider's account balance and
was **not** topped up. Durations are wall-clock times from tool-call timestamps in the session transcript (± about 1 min where noted in AGENT_TASKS).

## 1. Who did what

| Agent (role) | Provider / model | Tasks | Wall-clock | Outcome |
|---|---|---|---|---|
| Lead (orchestrator, main developer) | Claude Code / claude-opus-5-5 | T-001..T-003 + all integration. Most game code: core, player + model, NPC behaviour, world + houses, camera, collisions, rules, FX, UI. E2E tests (smoke, gameplay, UI, regressions, soak), tools, records | whole session (≈13:23Z–) | Working game. Introduced 31 of 35 recorded bugs (it wrote most of the code) |
| Research Auditor (AC-01, AC-02) | codex / gpt-6.2-sol (high) | T-004, T-009 | 9 m 57 s; 26 m 06 s | Both done. Rubric, requirement review (9 additions adopted), independent dist build + e2e, verdict *accept with conditions*, found 4 real defects (BUG-106..109) |
| Researcher (R-01) | antigravity / gemini-4-neon (high) | T-005 | 6 m 45 s | Done. Licences and sources correct. One wrong claim about how Kenney download URLs work |
| Audio Engineer (E-01, E-01b) | codex / gpt-6.2-astra (high) | T-006, T-012 | ≈8 m 55 s; 5 m 54 s | Both done. Exact API, 27 sounds, offline-render test. Its code had 3 issues found later by the reviewer, which it then fixed itself (T-012) |
| Modeller (E-02 fish) | antigravity / gemini-4-neon (high) | T-007 | 29 m 28 s | Done. 7 fish archetypes with rigs and expressions. Caused an interference incident (edited files during a lead test run, BUG-006). Needed a small IP guard from the lead |
| Test Engineer | claudeAgent / claude-sonnet-5-5 | T-008 | 5 m 37 s | Done. 74 unit tests, run-all runner, TEST_PLAN. Found 3 real bugs in lead code and 1 tooling bug, and correctly criticised 4 weak lead e2e checks |
| Code Reviewer (CR-01) | deepseek-harness / deepseek-v4-pro | T-010 | ≈30 s | **Failed (provider):** "Insufficient Balance". 3 delegate calls failed before that on the model-id format |
| Code Reviewer (CR-01b) | antigravity / gemini-4-carbon (high) | T-011 | 17 m 34 s | Done. 16 confirmed + 2 suspected findings, all with file:line and a failure scenario. None were false positives on lead review |

**Task success rate (delegated):** 8 of 9 delegated tasks done (T-004..T-012) = **88.9 %**. The failure, T-010, was caused by the environment
(provider billing), not model output. There were 12 `delegate_task` calls in total: 3 were rejected before any task started (model-id format), 9 started a task, and 8 of those succeeded.

## 2. Cross-agent error detection

Bugs found, by who found them and who introduced them (35 bugs in BUG_REPORT.csv):

| Found by -> | Lead (self) | Test engineer (Sonnet) | Auditor (Codex sol) | Reviewer (Gemini carbon) | Total |
|---|---|---|---|---|---|
| Introduced by lead | 9 | 4 | 4 | 15 | 32* |
| Introduced by audio engineer (Codex astra) | 0 | 0 | 0 | 3 | 3 |

\*Includes BUG-006 (a process issue: Vite hot reload during an agent's edit). 26 of the 35 bugs (74 %) were found by an agent other than
the one that introduced them. All 26 were found *after* the lead's own tests for that code had passed. This is the clearest benefit of the
multi-agent setup in this experiment. The independent reviewers found defect classes that the implementer's own tests did not cover:
camera geometry, keyboard accessibility, state leaks between runs, frame-rate dependence, and audio lifetime.

Cases where one agent corrected another:
- **Test engineer -> lead:** BUG-101..103 found by unit tests; 4 weak e2e assertions exposed (one had an always-true clause). The lead fixed all of them.
- **Auditor -> lead:** camera blackout, Tab navigation, panel clipping, mirrored signs. The lead fixed them and added regression tests that fail on the pre-fix code.
- **Reviewer (Gemini) -> lead and Codex:** 18 findings. The lead fixed 15. The 3 in Codex's audio code went back to Codex, which fixed them.
- **Lead -> Gemini modeller:** added a guard against one fish accessory combination (puffer body + sailor hat) that read as too close to an existing franchise character.
- **Lead -> Gemini researcher:** corrected the claimed Kenney download URL pattern. Downloads go through a signed endpoint.
- **Lead -> itself:** mistakes M-L01..M-L06 (future-dated timestamps twice; model-id transcription; a test that aimed away from its target; an inverted soak-bot aim; a regression check that did not discriminate). Each was found by the lead and recorded in DEVELOPMENT_LOG.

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
- Independent testing and review found 26 bugs that the lead's own process missed, including the highest-severity user-facing one (camera blackout, BUG-106).
- Parallel work: audio (Codex) and fish models (Gemini) were built while the lead built the core game, which saved about 30–40 min of serial work (estimate, not measured).
- Different model families found different classes of bugs:
  - Sonnet (unit tests): numeric edge cases.
  - Codex sol (auditor, browser): UX and visuals.
  - Gemini carbon (code reading): lifetimes and state leaks.

**Added complexity:**
- Concurrent edits caused BUG-006. The fix was a separate worktree and dist-build testing.
- Provider friction: the model-id format, then account billing (about 3 min lost, one task failed).
- Every agent output needed review time. For example, the T-012 diff review and re-run took several minutes.
- Some agents wrote research records in their own style, which the lead had to normalise.

**Net:** positive for quality. Whether it was faster than a single agent cannot be judged, because there was no single-agent control run.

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
| Claude Opus 5.5 (lead, self) | 3 | 4 | 4 | – | Most bugs, as main author. 6 recorded own mistakes. Self-rating; see the auditor for an independent view |
