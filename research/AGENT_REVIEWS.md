# Agent Output Reviews (by the lead)

For each delegated task, this file records what the lead received, how it checked the output before using it, and what it accepted, changed or
rejected. "Verified" means the lead re-ran the agent's test or command, or checked the claim against a primary source. "Spot-checked" means
only some claims were checked. The independent auditor reviews the same work separately in `audit/AGENT_REVIEWS.csv`.

| Task | Agent | Output | Verification by lead | Decision |
|---|---|---|---|---|
| T-004 AC-01 | Codex gpt-6.2-sol | 19 audit files, frozen 16-category rubric, verbatim copy of the prompt, 9 requirement additions | Checked that every 23.10 file existed. Read the rubric and additions | **Accepted.** Additions adopted as R-X01..R-X09 in REQUIREMENTS.csv |
| T-005 R-01 | Gemini gemini-4-neon | Research report, asset CSV (licences, URLs), skills shortlist, tips | Spot-checked: npm `three` version; Kenney CC0 and Incompetech CC BY 4.0 licences on the source pages; skill repos read before deciding (SKILLS_LOG) | **Accepted with one correction:** the claimed Kenney download URL pattern was wrong (downloads go through a signed endpoint). House-order facts could not be checked without images and were not used |
| T-006 E-01 | Codex gpt-6.2-astra | `src/audio/AudioEngine.js`, `synth.js`, 27 named cues, `tests/e2e/audio-check.mjs`, report | **Verified:** re-ran audio-check independently (pass). Checked that the API matched the brief exactly. Integrated through `wireEvents()` with no changes to the engine | **Accepted.** 3 lifetime issues found later by the reviewer (CR-009/010/017) |
| T-007 E-02 | Gemini gemini-4-neon | `src/characters/FishModel.js`, `fishParts.js`: 6 citizen body types + tough + police variants, rig pivots, expressions, hit flash, 3 screenshot iterations | Ran the game with 16 fish: no errors (TR-003..005). Looked at the screenshots for IP risk. Agent-reported budget 2,044–2,418 tris per fish; the final perf probe measured 2,198–2,418 for the fish in view (P02), which is consistent | **Accepted with change:** the lead added a guard so a puffer body never gets a sailor hat (too close to an existing character). Process issue: the agent edited files during a lead test run (BUG-006) |
| T-008 Tests | Claude Sonnet 5.5 | 74 unit tests (4 files), `tests/e2e/run-all.mjs`, TEST_PLAN.md, TEST_RESULTS rows, critique of the lead's e2e | **Verified:** re-ran `npm run test:unit` and reproduced 71/74. The 3 failures were real bugs (BUG-101..103), fixed by the lead -> 74/74. Checked each e2e criticism against the code; all 4 were valid | **Accepted.** Out-of-scope fix to package.json (BUG-104) accepted because it was disclosed and correct |
| T-009 AC-02 | Codex gpt-6.2-sol | Checkpoint audit: independent dist build + e2e, initial quality assessment, requirement verification (36 verified / 15 partial / 5 deviated / 8 pending), agent reviews, verdict with 5 conditions | **Spot-checked the 2 highest-impact claims:** camera blackout reproduced (pre-fix screenshot is a uniform fill); Tab blocking confirmed in `Input.js`. The lead did not edit audit files | **Accepted.** All 5 conditions acted on (LOG-017) |
| T-010 CR-01 | DeepSeek v4-pro | none | n/a | **Failed (provider billing).** Replaced by T-011; not retried, to avoid new charges |
| T-011 CR-01b | Gemini gemini-4-carbon | `evidence/agent-outputs/CR01_code_review.md`: 16 confirmed + 2 suspected findings, each with file:line, failure scenario and fix suggestion | **Verified:** the lead opened every cited line before fixing. All 16 confirmed findings matched the code. The 2 suspected ones (Ogg fallback, shader 0/0) were plausible and fixed as preventive | **Accepted in full.** 15 fixed by the lead, 3 handed to Codex (T-012) |
| T-012 E-01b | Codex gpt-6.2-astra | AudioEngine/synth fixes, new `tests/e2e/audio-visibility.mjs`, report | **Verified:** read the full diff (162+/45−). Checked the hidden + paused state machine and the timer and listener lifetimes, and read the new test before running it (local server only). Re-ran audio-check and audio-visibility in the merged build: both pass | **Accepted.** Committed by the lead as 8f60109. Safari behaviour unverified (agent-stated) |

## Lead outputs reviewed by agents

| Reviewer | What was reviewed | Result |
|---|---|---|
| Test engineer (T-008) | Lead's collision/combat/rules code and e2e tests | 4 bugs + 4 weak tests found; all fixed |
| Auditor (T-009) | cp-03 first playable, records, decisions | Accept with conditions; 4 defects |
| Code reviewer (T-011) | All of `src/` at cp-03 + T-008 | 18 findings; all fixed |
| Auditor (final gate) | Final build and records | See `audit/FINAL_INDEPENDENT_AUDIT.md` |

## Observations

- Every agent produced exactly the API or file set requested when the brief stated it precisely (audio, fish, tests). Vaguer research
  questions produced a mix of verified and unverified claims (T-005).
- Agent reports were honest about their limitations. Two examples: Safari untested (T-012), and a disclosed out-of-scope edit (T-008). The lead did not find any
  fabricated test result in agent output. Every pass that an agent reported was reproduced when re-run.
- The lead's review time per output was 2–10 minutes (estimated, not measured). Reviews caught 2 problems before integration
  (the Kenney URL claim and the fish IP risk) and 0 functional bugs. The functional bugs in agent code were found by *other agents*.
