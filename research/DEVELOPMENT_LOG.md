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
