# Limitations

This file reconciles what the final delivery (game code `ce6a8da`) does **not** do, or does not prove.
Cross-references: [REQUIREMENT_CHANGES.csv](REQUIREMENT_CHANGES.csv), [BUG_REPORT.csv](BUG_REPORT.csv),
[TEST_RESULTS.csv](TEST_RESULTS.csv), and the auditor's `audit/EXPERIMENT_LIMITATIONS.md`.

## 1. Incomplete or deviated requirements

| Requirement | Status | Why |
|---|---|---|
| R-P01 Recognisable copyrighted player character | **Deviated (policy)** | Replaced by an original masked sea-star wrestler (RC-001). The lead does not render well-known copyrighted characters. The title "Devil Patrick" is kept |
| R-W02 Recognisable named neighbourhood from the show | **Deviated (policy)** | Original town "Coral Row" (RC-002) |
| R-W03, R-W04, R-W05 The three named houses | **Deviated (policy)** | Original urchin-dome, striped buoy-lighthouse and conch-shell houses, in a three-landmark layout (RC-002) |
| Definition of Done: "control Patrick in a recognizable 3D underwater environment" | **Met only in substance** | The player controls an original character called Devil Patrick in an original underwater town. It is not recognisable as the copyrighted show |
| R-U01 / R-X01 show-specific UI text | Adapted (RC-003) | Neutral original text; the exact title "Devil Patrick" is present |

No human approved these deviations. The brief asked the lead not to ask for decisions, so they were documented instead.

All other requirements are implemented. Their final verification status is decided by the auditor in `audit/REQUIREMENT_VERIFICATION.csv`.

## 2. Unresolved bugs

| Bug | Status | Notes |
|---|---|---|
| BUG-005 | Not reproducible; root cause unconfirmed | One NaN bounding-sphere error on a merged geometry at first boot (pre-pivot build). The NaN error has not appeared in any later run since the house models were replaced, including the 300 s soak (0 console errors). It may come back if similar geometry is reintroduced |
| BUG-006 | Mitigated (process) | Hot reload during concurrent agent edits. Mitigated by a separate worktree and production-build testing; not "fixed" as such |

**Known issues not filed as bugs (by design or accepted):**
- When the camera is pressed against a wall, the view becomes a close, top-down ground view with the player hidden.
- With 50 or more NPCs the frame rate drops below 60 fps on the test laptop (56 fps uncapped at 56 NPCs).
- In the 300 s soak, 1 % of frames missed a vsync (p99 33 ms), mostly while 77–97 NPCs were present.
- The challenge panel cannot be hidden.

## 3. What could not be verified

| Item | Why | What was done instead |
|---|---|---|
| **Pointer lock / real mouse look** | Headless Chrome cannot grant pointer lock | Camera control was tested through the debug API. The lock request path is code-reviewed, and its rejection is handled (BUG-105) |
| **Audio quality by ear** | No human listened. The headless auditor reported audio as "unavailable" at AC-02 | All 27 cues play without error; offline renders are non-silent; the auditor byte-matched 9 shipped samples against the licensed packs |
| **Other browsers** (Firefox, Safari, Edge), mobile, touch, gamepad | Only Chrome was available for automation; touch and gamepad are not implemented | Ogg fallback simulated in Chrome (T-012); not tested in Safari |
| **Human playtesting / fun** | No humans took part | Bot play (soak, video) and deterministic tests |
| **Visual quality** | Judged by AI agents only (lead + auditor) | Screenshot and video evidence is preserved for human review |
| **Line coverage** | No coverage tool installed | Behavioural coverage table in CODE_QUALITY_REPORT |
| **Shader warm-up benefit in isolation** | No A/B run | After-state measured: 0 new programs after spawns |
| **CPU/GPU utilisation, GPU memory, power** | Not exposed in headless Chrome | Frame times, draw calls, triangles, JS heap |

## 4. Measurement limitations

- **Tokens: partly available.**
  - The figures were read after the fact from local session logs. They exist for the lead (Claude), T-008 (Claude) and the four Codex tasks (`evidence/agent-usage/`).
  - Not available for the three Gemini tasks. Their logs share a database with unrelated conversations, so they were not opened.
  - Not available for context-compaction calls.
  - Token units differ by provider.
- **Cost:** no money beyond the existing subscriptions. An API-price equivalent was not computed. One provider (DeepSeek) refused for lack of balance, and it was not topped up.
- **Timing:** wall-clock times come from tool-call timestamps.
  - Several records were first written with estimated times and later corrected against `date -u` or the transcript (mistakes M-L01, M-L05, M-L07, M-L08).
  - Other times marked "≈" in the CSVs remain approximate.
  Phase durations overlap because agents worked in parallel. Active versus idle time cannot be separated.
- **Overwritten evidence:** `E01_audio_check.json` was overwritten by later audio-check runs. The original Codex T-006 output is kept as `E01_audio_check_T006_original_fac8a38.json` (LOG-020).
- **One machine:** all performance numbers come from one laptop (Ryzen 7 5700U iGPU, Chrome 158 headless, 1280×720).
- **Self-assessment bias:** the lead's quality reports rate its own work. The independent auditor is itself an AI model and was not given human judgements.
- **No control condition:** there is no single-agent or human baseline, so no claim is made that the multi-agent setup is faster or better than alternatives.

## 5. Environment and tooling limitations met

| Limitation | Effect | Workaround |
|---|---|---|
| DeepSeek account had insufficient balance | T-010 failed | Gemini gemini-4-carbon did the review (T-011) |
| DeepSeek model id needed an undocumented JSON-pair format | 3 rejected delegate calls | Found by re-reading the capability listing |
| No 7-Zip / archive tool for `.7z` | Asset A-006 (CC0 squish sounds) not used | Procedural squish sounds synthesised instead |
| Blender not installed (leftover folder only) | No DCC modelling | All models procedural in code |
| No public hosting or push (not authorised) | The game runs locally only | `npm run dev` / `npm run build && npm run preview` |
| Copyright policy | Characters and houses redesigned | Documented deviations (section 1) |
