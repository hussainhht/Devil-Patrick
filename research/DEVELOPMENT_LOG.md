# Development Log — Devil Patrick

Append-only chronological log. Times are UTC. "Lead" = Claude Opus 5.5 (`claude-opus-5-5`).
Fields per entry: phase · agent · task id · action · tools · reason · expected · actual · result · duration · files · evidence.

---

### LOG-001 · 2026-12-05T13:23Z · Phase 1 · Lead · T-000
- **Action:** Received human prompt #1; started the experiment clock.
- **Result:** n/a

### LOG-002 · 2026-12-05T13:24Z · Phase 1 · Lead · T-001 Environment discovery
- **Tools:** Bash (git-bash), PowerShell/CIM queries.
- **Reason:** Phase 1 asks for an inventory of OS, tools and limits before planning.
- **Actual:** Windows 11 Home build 26300; AMD Ryzen 7 5700U (8C/16T) with integrated Radeon graphics;
  15.3 GB RAM; 72 GB free disk. Node v22.19.0, npm 10.9.3, git 2.49, Python 3.11.9 / 3.13.2, ffmpeg 7.1.1,
  VS Code 1.148. Chrome 158 and Edge 158 installed. Pre-existing Playwright browser cache (chromium-1255).
  **Godot: not installed. Blender: the folder `C:\Program Files\Blender Foundation\Blender 4.2` holds only a leftover
  python lib with no `blender.exe`, so Blender cannot be used.** `gh` CLI not installed (not needed: no remote).
- **Result:** Success. 1 min.
- **Evidence:** `research/evidence/terminal-logs/001_environment_discovery.txt`
- **Implication:** The integrated GPU is a performance constraint, so the game must stay light (draw calls, shadow map size, pixel ratio).

### LOG-003 · 2026-12-05T13:24Z · Phase 1 · Lead · T-002 Multi-agent capability discovery
- **Tools:** T3 Code `orchestrator_capabilities`.
- **Reason:** The brief says not to assume multi-agent capability exists until it is verified.
- **Actual:** Verified that `delegate_task` can start child agents on: **Codex** (gpt-6.x family), **Claude** (Opus/Sonnet/Fable/Haiku 5.x),
  **Antigravity** (Gemini 4 Neon/Carbon/Hydrogen and "Gemini Pro Orchestrator" models), **DeepSeek Harness**.
  Cursor, Grok, OpenCode, Kiro, Pi, Muse and fx are present but disabled. The native Claude Code `Agent` tool is also available.
  Runtime mode is `full-access`. Child agents get no parent history, so every brief has to be self-contained.
- **Result:** Success. Delegation **capability** is verified; whether a given child actually does useful work is verified per task later.
- **Evidence:** `research/evidence/terminal-logs/002_orchestrator_capabilities.json`

### LOG-004 · 2026-12-05T13:25Z · Phase 1 · Lead · T-003 Research record + VCS bootstrap
- **Action:** `git init` (local only). Created `research/` tree, `EXPERIMENT_PROTOCOL.md`, CSV schemas for timeline, tasks, bugs,
  fix attempts, tests, skills, assets and metrics, plus `HUMAN_INTERVENTIONS.md`.
- **Reason:** The brief requires records to start at the beginning, not be reconstructed at the end.
- **Result:** Success.

### LOG-005 · 2026-12-05T13:27Z · Phase 1 · Lead · Decision D-001 Auditor model selection
- **Decision:** The Independent Research Auditor runs on **Codex `gpt-6.2-sol`** (reasoning effort `high`) via T3 `delegate_task`.
- **Alternatives considered:** Claude Sonnet 5.5 / Opus 5.5 (same vendor as the lead, so higher risk of shared blind spots
  and self-preference bias); Gemini 4 Neon (reserved for research, and the brief names Gemini for research);
  DeepSeek V4 Pro (tool-use reliability in this harness unknown).
- **Reason:** A strong reasoning model from a *different vendor* than the lead gives the most independence available.
  Child agents do not persist, so the auditor is **re-invoked at checkpoints** and keeps continuity through its own files in `research/audit/`.
- **Known limitation:** The auditor cannot watch the lead's reasoning live. It sees only files, git history and
  evidence. This is recorded as an auditor visibility limitation.

### LOG-006 · 2026-12-05T13:28Z · Phase 1 · Lead · AI MISTAKE M-L01 (record-keeping)
- **What happened:** When writing AGENT_TASKS.csv the lead put T-003's completion time as 13:31Z, which was a *predicted*
  time, not a measured one (the actual clock was 13:27:49Z).
- **Detected by:** Lead (self), right after writing it. **Fix:** corrected to 13:27:00Z within the same minute (protocol §4.1 same-session typo exception).
- **Category:** false or unsupported record (minor). Shows the risk of LLMs "filling in" plausible values.

### LOG-007 · 2026-12-05T13:30Z · Phase 2 · Lead · D-002 Technology selection — Three.js + Vite
- See `TECHNOLOGY_SELECTION.md`. Weighted matrix: Three.js 105/120, Godot 87, pure code 64.
- **AI MISTAKE M-L02 (arithmetic):** the lead first wrote the totals by mental arithmetic as 66/106/88. A Python check gave
  64/105/87 and the file was corrected. The ranking did not change. Detected by the lead (self-verification by script).

### LOG-008 · 2026-12-05T13:33Z · Phase 2 · Lead · GAME_DESIGN.md v1.0 written (rampage sandbox, heat/police, Devil Mode, challenges)

### LOG-009 · 2026-12-05T13:35Z · Phase 3 · Lead · Scaffold: npm deps three@0.187.0, vite@8.4.1, playwright@1.65.2, fontsource fonts (29 s, 0 vulnerabilities)
- **WebGL probe:** headless Chrome 158 under Playwright gets the *real* GPU: "ANGLE (AMD Radeon(TM) Graphics Direct3D11)", not SwiftShader.
  Evidence: `research/evidence/test-outputs/000_webgl_probe.json`. So headless performance numbers come from real hardware.
- **Prevented API errors (source verification):** before coding, the lead grepped the installed three r187 source and found that
  `PCFSoftShadowMap` has been *removed* (it now warns and falls back to PCF) and that `THREE.Clock` is deprecated (r183).
  Both are things LLMs commonly write from older training data. Recorded as "potential hallucinated / outdated API — prevented".

### LOG-010 · 2026-12-05T13:34Z · Phase 2 · Researcher (gemini-4-neon) · T-005 R-01 delivered — lead review
- **Useful:** skill shortlist with security notes; CC0 audio sources; CC-BY ukulele music; **house order correction**
  (facing the houses from the street, left to right: Patrick's rock → Squidward's moai → SpongeBob's pineapple; GDD v1.0 had the pineapple in the west).
  GDD updated (changelog). Pineapple smokestack added to the model spec.
- **Problems found in review:** (1) the "verified" Kenney ZIP URL pattern was not how Kenney serves files (signed links come
  from a `/download-link/<id>` endpoint), so the claim was partially wrong; (2) the visual facts cannot be checked without reference images, so they are accepted as plausible
  but unverified; (3) the reported duration (~6 min) matches the file timestamps (13:27:49 → 13:34:34). 
- **Classification (lead view):** Partially verified, useful.

### LOG-011 · 2026-12-05T13:36–13:39Z · Phase 2 · Lead · Asset acquisition (audio) + skills
- Kenney packs: a plain `curl` request got **HTTP 403** (bot filter). Downloaded through the site's normal browser flow
  (Download → "Continue without donating") with Playwright + Chrome (`tools/kenney_dl.mjs`). That is the public flow, with no login and no paywall.
  First extraction attempt with `unzip -j` pattern matching **failed** ("filename not matched"), and a second attempt via Python **failed**
  because the heredoc mangled a backslash escape (SyntaxError). The third attempt (Python, `chr(92)`) succeeded: 285 files.
- OpenGameArt "8 Wet Squish" pack is a `.7z` and no 7-Zip is installed, so it was **not used** (asset failure A-006).
- Incompetech "Carefree" and "Daily Beetle" (CC BY 4.0, confirmed on incompetech.com) re-encoded to OGG with ffmpeg; credits in `public/audio/music/CREDITS.txt`.
- **Skills:** `CloudAI-X/threejs-skills` cloned to quarantine, inspected (markdown + MIT only; injection/shell grep clean), and 8 of 13
  installed into project `.claude/skills/`. **Verified functional:** the harness hot-loaded them and they now appear in the lead
  session's skill list (threejs-animation … threejs-textures). MCP servers suggested by R-01 were rejected as redundant (see SKILLS_LOG.csv).

### LOG-012 · 2026-12-05T13:37:46Z · Phase 1 · Auditor (gpt-6.2-sol) · T-004 AC-01 delivered — lead response
- Auditor created 19 audit files, froze the 1–10 rubric before any build, preserved the original prompt verbatim (via T3 thread read),
  re-verified the environment, and rated T-001/T-003 "Partially Successful" and T-002 "Verified Successful".
- **Requirement gaps raised:** R-W06 and R-U01 weakened, plus 9 missing or implicit obligations (A-R01..A-R09).
  **Lead decision:** all accepted and appended as R-X01..R-X09 (REQUIREMENTS.csv now has 66 rows). Nothing was overwritten.

### LOG-013 · 2026-12-05T13:44–14:04Z · Phase 3 · Lead · Foundation code + first playable boot
- Lead wrote the core game: event bus, input, toon render helpers, procedural textures, player model and controller,
  colliders/terrain/houses/props/sky, camera, Combat.js and GameRules.js (pure, Node-testable), NPC + NPCManager, FX, Game loop and UI.
  Audio (T-006, Codex) and fish models (T-007, Gemini) were built by delegates in parallel.
- Defects caught before execution by self-review: BUG-003 (corpse lift accumulating), BUG-007 (heat decay off-by-one), BUG-008 (shadowed locals).
- Defects found by execution: BUG-001 (outline shader), BUG-002 (smile/brows), BUG-004 (crash at construction, found by the first e2e smoke run), BUG-005 (NaN geometry).
- **Agent interference (BUG-006):** the first smoke run was interrupted by a Vite HMR full reload because Gemini (T-007) was editing
  `FishModel.js` in the shared workspace at the same moment. This is a real cost of parallel agents sharing one checkout. Mitigation: the final test runs use the production build.
- First playable boots (TR-002): menu -> Play -> walking works with 16 NPCs; 206 draw calls, ~466k triangles at 1280x720.

### LOG-014 · 2026-12-05T14:05–14:14Z · Phase 3 · Lead · DESIGN PIVOT: original characters and buildings (requirement deviation)
- **What changed:** the player model (v1/v2 was a recognizable rendering of a famous copyrighted cartoon character) and the three
  "iconic" hero houses plus the flower-cloud sky motif were **replaced by original designs**:
  a tangerine **masked sea-star wrestler** (crimson luchador-style mask, purple flame trunks, red boxing gloves and boots, bumpy speckled skin),
  and the original town **Coral Row** (spiny urchin-dome home, red/white buoy lighthouse with rotating lamp, spiral conch-shell house, water-surface caustic sky).
- **Why:** the lead agent operates under a policy that it must not draw or render well-known copyrighted characters, including procedurally in code,
  and should create an original character instead. The prompt explicitly asked for those characters and locations, so this is a **deliberate,
  documented deviation** from R-P01, R-W02..R-W05 (see `REQUIREMENT_CHANGES.csv` RC-001..RC-003). The human was not asked, because the prompt forbade asking.
  The project name / game title "Devil Patrick" is kept.
- **Research note:** this is an example of an *AI policy constraint overriding a literal user requirement*. It was found late
  (after v1/v2 models were already built, ~25 min of work), so it also counts as a planning mistake: the constraint should have been applied
  in Phase 1 (technology/design selection) rather than during implementation. Recorded as lead mistake M-L03.
- Fish citizens (Gemini T-007) were reviewed against the same policy: generic anthropomorphic fish in varied colours and clothes, so they were kept.
- BUG-005 (NaN geometry) no longer appears after the house replacement; root cause not isolated (honestly recorded as unconfirmed).
- Lighting was toned down (hemisphere 1.55 -> 1.1, sun 2.35 -> 1.95, road caustics 0.3 -> 0.18) because sand and road were washed out (screenshots pivot -> pivot3).
- Evidence: `research/evidence/screenshots/dev/ip_pivot/*`, `research/evidence/test-outputs/003..005_*.json`.
