# Experiment Protocol — "Devil Patrick" Autonomous Multi-Agent Game Development

**Protocol version:** 1.0 (written 2026-12-05T13:25Z, before any development work)
**Author:** Lead agent — Claude Opus 5.5 (`claude-opus-5-5`) running in Claude Code inside T3 Code
**Status:** Active

## 1. Research question
How far can an autonomous, multi-agent AI development team independently develop a playable,
visually coherent 3D indie game from a single natural-language brief, and what kinds of errors,
coordination costs and limitations appear along the way?

## 2. Stimulus
A single human prompt (human prompt #1, received 2026-12-05 ≈13:23Z) describing the game
"Devil Patrick" plus 23 sections of process, documentation and audit requirements.
The prompt text is held in the T3 Code thread `1344c681-bc8b-4947-b987-c723e9393680`; a
copy is stored at `research/evidence/agent-outputs/000_original_human_prompt.md`.

## 3. Roles
| Role | Agent | Provider / model | How invoked |
|---|---|---|---|
| Lead / architect / integrator / final QA | Lead | Claude `claude-opus-5-5` | This session |
| Independent Research Auditor & Experimental Observer | Auditor | Codex `gpt-6.2-sol` (reasoningEffort high) | T3 `delegate_task`, re-invoked at checkpoints (no persistent sub-agent memory, so continuity comes from the files in `research/audit/`) |
| Research & discovery | Researcher | Gemini 4 Neon via Antigravity provider | T3 `delegate_task` |
| Software engineering (isolated subsystems) | Engineer | Codex model(s) | T3 `delegate_task` |
| QA / test execution | QA | different agent from the implementer of the code under test | T3 `delegate_task` or Claude `Agent` |

Role assignments may change; every change is logged in `DEVELOPMENT_LOG.md` and `AGENT_TASKS.csv`.
Agent participation is recorded only when an agent actually ran (task id + output file).

## 4. Data collection rules
1. **Chronological, append-only logs.** `DEVELOPMENT_LOG.md`, `PROJECT_TIMELINE.csv`, `BUG_REPORT.csv`,
   `BUG_FIX_ATTEMPTS.csv`, `TEST_RESULTS.csv` only get new rows. A row is corrected by adding a
   new row that references it, never by editing it (a typo fix in the same session is the only exception).
2. **Timestamps** are UTC ISO-8601 from the machine clock (`date -u`). Local time zone is UTC+3.
3. **Evidence** (terminal output, screenshots, agent reports, test JSON) goes under
   `research/evidence/…`, and every claim in a report should point at an evidence file or git commit.
4. **Data labels.** Every metric is tagged `measured`, `estimated`, `assumed`, `subjective` or `unavailable`.
5. **Unavailable data.** Token counts and API cost are not exposed to the lead agent by the
   harness; they are recorded as `unavailable` unless a provider reports them.
6. **No fabrication.** No test result, screenshot, agent activity or measurement may be written
   unless it was produced by an actual run.
7. **Secrets/privacy.** No credentials, emails or unrelated personal files are copied into the record.
8. **The auditor's records** in `research/audit/` are never edited or deleted by development agents.

## 5. Version control
Local git repository (no remote; nothing is pushed). Checkpoint commits are tagged `cp-NN-<name>`
and listed in `research/checkpoints/CHECKPOINTS.md`.

## 6. Phases
1 Environment discovery → 2 Research & planning → 3 Foundation (first playable, preserved) →
4 Full implementation → 5 Testing & debugging → 6 Visual improvement → 7 Optimisation →
8 Final delivery + final audit gate.

## 7. Quality evaluation
The auditor defines the 1–10 scoring rubric in `research/audit/AUDIT_PROTOCOL.md` **before**
the first playable build is scored. The initial and final builds are scored with that same rubric.
All scores are AI-generated assessments, not human player evaluations.

## 8. Ethics / licensing stance
* SpongeBob SquarePants characters and locations are © Viacom/Paramount (Nickelodeon). This is a
  private, non-commercial academic experiment. To stay clear of distributing ripped commercial
  assets, the team will **not** use models, textures, audio or music extracted from official
  games or the show. Characters and buildings are original procedural interpretations made for
  this project. Any third-party asset must carry an explicit open licence (CC0/CC-BY/MIT etc.),
  recorded in `ASSET_SOURCES.csv`.
* The violence is cartoon violence against fictional cartoon fish in a fictional world.
* No purchases or paid generation credits are used without explicit human authorisation.
