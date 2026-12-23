# Devil Patrick

[Play in your browser](https://hussainhht.github.io/Devil-Patrick/) · [Release notes](RELEASE.md) · [Controls and credits](release/itch.md)

![Devil Patrick main menu](release/menu.png)

Restore three beacons and face the Tide Regent in Mission Mode, or fight for a personal wave record in Infinite Play. Explore the extended Coral Row and unlock The Dark at 40 XP. Both maps support morning, afternoon, dusk and night.

Patrick evolves as you fight: choose one of three mutations after every wave or beacon, fuse matching pairs, and grow into Apex Form. Jib the baby jellyfish hatches to fight beside you. Infinite Play adds waves with their own rules, and a captain every fifth wave.

![Choosing a mutation](release/evolution-offer.png)

![Jib the baby jellyfish](release/evolution-jib.png)

Choose from eight original fighters. Unlock new looks on the free Reef Pass, then build Movement, Combat and Survival skills. Saves stay in the browser. No account, payment or seasonal reset. Contains cartoon violence and blood.

![The Dark](release/dark.png)

## Original experiment

The following archived description and evidence cover the original release. For current packaging, controls, testing and screenshots use the links above.

<div align="center">

<img src="research/evidence/screenshots/test-runs/2026-12-05T17-27-53-946Z/smoke_menu.png" alt="Devil Patrick main menu" width="860">

# Devil Patrick

**A small 3D cartoon rampage sandbox for the browser, built autonomously by a team of AI agents as an academic experiment.**

[![Play Online](https://img.shields.io/badge/Play_Online-Devil_Patrick-e0538c?style=for-the-badge)](https://hussainhht.github.io/Devil-Patrick/)

[![License: MIT](https://img.shields.io/badge/license-MIT%20(project%20code%20only)-blue.svg)](#license)
[![Three.js](https://img.shields.io/badge/Three.js-r187-black?logo=threedotjs)](https://threejs.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)](#technology-stack)
[![Academic research](https://img.shields.io/badge/academic%20research-ENGL219-8A2BE2)](#academic-research)

</div>

---

## Overview

You play a masked sea-star wrestler loose in **Coral Row**, an underwater cartoon neighbourhood. You punch, spin and belly-slam the fish citizens, who flee, fight back or fall over with cartoon blood splats. Violence raises your **Heat** level and police fish come after you. Filling the **Devil Meter** turns you into **Devil Patrick** for a while: double damage and a fire aura. The game contains cartoon violence.

Devil Patrick is the case-study artifact of a university research project, *The Impact of Generative AI on Indie Game Development*. It was **not written by hand**. One human prompt asked an AI lead agent (Claude Opus 5.5) to plan, build, test and document the game and to orchestrate other AI models while doing so. The code, tests and research records in this repository are the output of that run, and the repository preserves the complete development history as research evidence.

**Original concept and design change.** The original brief asked for a well-known copyrighted cartoon character and that show's houses. The lead agent replaced them with original designs: a masked sea-star wrestler and three original houses (an urchin dome, a striped buoy-lighthouse and a conch shell). The game is not affiliated with any existing franchise. The change was made by the agent without asking the human, and it is recorded as a deviation in [`REQUIREMENT_CHANGES.csv`](research/REQUIREMENT_CHANGES.csv) (RC-001 to RC-003).

## Game Features

Every item below is implemented in `src/` and covered by the project's test records.

- **Combat:** three-hit punch combo (jab, jab, haymaker), belly slam, Star Spin that hits everything around you, and a timed Devil Mode with double damage.
- **Rules:** score with a combo multiplier, a five-level Heat system, police fish whose number grows with Heat, HP that regenerates slowly, and a game-over screen with run stats.
- **Challenges:** seven Rampage Challenges on the HUD that award bonus points.
- **NPCs:** fish citizens that witness violence and flee, tougher fish and police that fight back, with several body types and colour variants.
- **3D world:** Coral Row, an original underwater town with roads, three landmark houses, props, seaweed, coral, water caustics and a procedural sky. All models and textures are generated at runtime from code.
- **Visuals and effects:** toon materials with outlines, a third-person orbit camera with wall collision pull-in, blood particles and decals, and comic-style hit text.
- **Animation:** procedural character animation, including walk, attack and defeat poses.
- **Audio:** two music tracks, 27 sound cues (sampled and synthesised) and a Web Audio engine.
- **UI:** main menu, controls screen, settings (volume, mouse sensitivity, invert Y, graphics quality, saved in the browser), credits, pause screen, HUD, and keyboard menu navigation.

## Screenshots

All images are saved evidence from the accepted build's test runs.

| Main menu | Gameplay |
|:---:|:---:|
| <img src="research/evidence/screenshots/test-runs/2026-12-05T17-27-53-946Z/smoke_menu.png" alt="Main menu" width="420"> | <img src="research/evidence/screenshots/final/final_street.png" alt="Street scene with HUD and challenge panel" width="420"> |
| **Combat** | **Devil Mode** |
| <img src="research/evidence/screenshots/test-runs/2026-12-05T17-27-53-946Z/ui-screens_realtime_fight.png" alt="Fight with combo and Heat level 3" width="420"> | <img src="research/evidence/screenshots/test-runs/2026-12-05T17-27-53-946Z/gameplay_devil.png" alt="Devil Patrick aura with score popups" width="420"> |
| **Environment** | **Character design (fish citizens)** |
| <img src="research/evidence/screenshots/test-runs/2026-12-05T17-27-53-946Z/gameplay_defeat_blood.png" alt="Coral Row landmarks and blood effect" width="420"> | <img src="research/evidence/screenshots/dev/E02_lineup.png" alt="Fish citizen, tough fish and police models" width="420"> |

More: [`research/evidence/screenshots/`](research/evidence/screenshots/) and [`research/evidence/recordings/`](research/evidence/recordings/).

## Getting Started

Play directly in your browser at **[hussainhht.github.io/Devil-Patrick/](https://hussainhht.github.io/Devil-Patrick/)**. No installation is required. The game supports keyboard and mouse on desktops and laptops, and touch on Android phones and tablets, iPhones, iPads, and hybrid touchscreen laptops. Landscape gives touch players more room for the camera and controls. Portrait remains playable.

Use a current WebGL 2 browser with hardware acceleration enabled, such as Chrome, Edge, Firefox, or Safari. Desktop mouse look uses Pointer Lock. Fullscreen appears in Settings when the browser supports it. Tap **Play** to allow audio. Older browsers without Ogg Vorbis playback may omit the music and use synthesized sound effects. Choose **Low** graphics in Settings if the game runs slowly.

**Prerequisites**

- Node.js **20.19+ or 22.12+** (the range required by Vite 8; developed with Node 22.19.0) and npm.
- A browser with **WebGL 2**.

**Install and run**

```bash
git clone https://github.com/hussainhht/Devil-Patrick.git
cd Devil-Patrick
npm ci
npm run dev          # development server: http://localhost:5173
```

**Production build**

```bash
npm run build        # writes the static site to dist/
npm run preview      # serves dist/ at http://localhost:4173/Devil-Patrick/
```

Serve `dist/` at `/Devil-Patrick/` with a static HTTP server. Browsers block modules and audio when opening `index.html` from disk (`file://`).

**GitHub Pages**

1. Open [repository Settings → Pages](https://github.com/hussainhht/Devil-Patrick/settings/pages).
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open [Actions → Deploy Devil Patrick to GitHub Pages](https://github.com/hussainhht/Devil-Patrick/actions/workflows/pages.yml). Choose **Run workflow**, select **main**, then choose **Run workflow** again.
4. Once the deployment succeeds, open [the public game](https://hussainhht.github.io/Devil-Patrick/). Pushes to `main` trigger future deployments automatically.

The workflow uses Node.js 22, installs from `package-lock.json`, and publishes only Vite's `dist/` output.

**Tests** (optional; the browser suites need Google Chrome installed)

```bash
npm run test:unit    # node:test unit tests
npm run test:e2e     # unit tests + production build + browser suites
```

## Game Controls

### Desktop

| Input | Action |
|---|---|
| `W` `A` `S` `D` or arrow keys | Move (camera-relative) |
| `Shift` | Run |
| `Space` | Jump |
| Left click | Punch combo: jab, jab, haymaker |
| Left click in the air, or `F` | Belly slam |
| Right click, or `E` | Star Spin (hits everything around you) |
| `Q` | Devil Mode (when the Devil Meter is full) |
| `C` / `R` | Dash / Dodge. Dodge just before a hit lands to slow time and counter for 2.5x |
| `1` `2` `3` | Choose a mutation (or walk into its shell) |
| Mouse | Look around (click the game view to capture the mouse) |
| Mouse wheel | Zoom |
| `Esc` / `P` | Pause |
| `M` | Mute |
| `F3` | Performance overlay |

Menus also work with the keyboard: `Tab` / `Shift+Tab` to move, `Enter` or `Space` to activate.

### Touch

| Input | Action |
|---|---|
| Lower-left joystick | Move relative to the camera |
| Drag the scene | Rotate the camera |
| Sprint | Toggle running |
| Attack | Punch combo or belly slam while airborne |
| Jump / Slam / Spin | Jump, belly slam or Star Spin |
| Devil | Activate Devil Mode when the meter is full |
| Pause icon | Pause, resume, restart or open Settings |
| Challenges | Open or close the list of objectives |

You can move, aim and attack with separate fingers. **Input mode → Auto** uses the active input on hybrid devices. You can also choose **Touch** or **Keyboard & mouse** in Settings. **Graphics quality → Auto** starts at Low on touch-first devices and High on desktop-class devices.

## Technology Stack

| Area | Technology |
|---|---|
| Rendering | [three.js](https://threejs.org) r187 (WebGL), toon materials, procedural geometry and canvas textures |
| Language | Plain JavaScript (ES modules), no UI framework |
| Build and dev server | [Vite](https://vite.dev) 8 |
| Audio | Web Audio API: Ogg samples plus procedural synthesis |
| Fonts | Luckiest Guy and Fredoka via `@fontsource` |
| Testing | `node:test` for unit tests; [Playwright](https://playwright.dev) with Google Chrome for browser tests, soaks and benchmarks |

**Why this stack.** The lead agent compared raw WebGL, Three.js with Vite, and Godot 4 in a weighted matrix (105 vs 64 vs 87 out of 120, subjective lead estimates). Three.js won mainly because the real game can run in headless Chrome, so the agents could read game state, inject input, take screenshots and measure frame times without a human. It also needs no system-wide installs, and models know it well. See [`TECHNOLOGY_SELECTION.md`](research/TECHNOLOGY_SELECTION.md) and [`TECHNICAL_DECISIONS.md`](research/TECHNICAL_DECISIONS.md).

## AI Development Team

One human wrote the stimulus prompt. Everything else was done by AI agents orchestrated inside T3 Code.

| Role | Model | Responsibility |
|---|---|---|
| Lead orchestrator and core developer | Claude Opus 5.5 | Planning, game code, integration, fixes, research records |
| Independent research auditor | Codex `gpt-6.2-sol` | Froze the quality rubric before the build, then audited the first playable and the final candidate |
| Audio engineer | Codex `gpt-6.2-astra` | Audio engine, 27 cues, audio fixes |
| Researcher and asset scout | Gemini `gemini-4-neon` | Technology and asset research |
| Procedural modeller | Gemini `gemini-4-neon` | Fish and police character models |
| Test engineer | Claude Sonnet 5.5 | 74 unit tests, review of the lead's tests |
| Code reviewer | Gemini `gemini-4-carbon` | Code review (18 findings) |
| Code reviewer (attempted) | DeepSeek v4-pro | Failed on an account-balance error; replaced by the Gemini reviewer |

```mermaid
flowchart TD
    H([Human: single prompt<br/>and close-out decision]) --> L[Lead orchestrator<br/>Claude Opus 5.5]
    L -->|rubric + audits| A[Independent auditor<br/>Codex gpt-6.2-sol]
    L -->|research| R[Researcher<br/>Gemini gemini-4-neon]
    L -->|audio| AU[Audio engineer<br/>Codex gpt-6.2-astra]
    L -->|fish models| M[Modeller<br/>Gemini gemini-4-neon]
    L -->|unit tests| T[Test engineer<br/>Claude Sonnet 5.5]
    L -->|code review| C[Reviewer<br/>Gemini gemini-4-carbon]
    L -. failed: billing .-> D[Reviewer<br/>DeepSeek v4-pro]
    A -->|audit findings, conditions| L
    R -->|findings| L
    AU -->|code| L
    M -->|code| L
    T -->|test results, bugs| L
    C -->|review findings| L
    L --> F[Fixes, regression tests,<br/>soaks, benchmarks]
    F --> A
    F --> G([Accepted build and<br/>research record])
    G --> H
```

## Academic Research

See [Post-Experiment Mobile Compatibility and Deployment Updates](POST_EXPERIMENT_UPDATES.md) for work completed after the experiment closed.

**Project:** *The Impact of Generative AI on Indie Game Development*
**Course:** ENGL219
**Institution:** University of Bahrain

**Objective.** To observe what a coordinated team of generative AI agents can build, test and document on its own, and where it fails, when asked to produce a complete indie-style 3D game.

**Method.** An exploratory single-case study (N = 1). One detailed human prompt (2026-12-05, 13:22 UTC) defined the game, the multi-agent rules and the research logging requirements. The lead ran in full-access mode with no approval prompts, on one Windows 11 laptop (AMD Ryzen 7 5700U, integrated Radeon graphics). An independent AI auditor froze a 16-category scoring rubric before the build started and audited checkpoints. Work was anchored to Git commits and tags, raw test outputs, screenshots and videos.

**Permitted resources.** The prompt allowed the agents to choose their own tools, install additional skills and development tools, delegate to other AI models, and find, download, modify or create assets, provided that paywalls, authentication and licence restrictions were not bypassed and downloaded content was treated as untrusted. In practice the team used project-local tools (Node.js, Three.js, Vite, Playwright, Chrome) and freely licensed audio. No purchases were made.

**Human involvement.** The human wrote the stimulus prompt and, after the game was accepted, ended the experiment because of time and resource consumption. No tool approvals were given and no code was written by hand. Two further events are recorded as possible human actions of unverified origin. See [`HUMAN_INTERVENTIONS.md`](research/HUMAN_INTERVENTIONS.md).

## Experimental Results

Figures come from the saved research records. They describe one run on one machine and are not evidence that the approach works in general. There was no control condition.

| Metric | Result | Note |
|---|---|---|
| Time to first playable | 55 min | Commit `fac8a38`, from the prompt |
| Time to game-code freeze | 149 min (about 2.5 h) | Commit `ce6a8da`. Active span to the end of the final 900 s soak: 280 min |
| Participating models | Lead plus 5 delegate models on 3 providers | A fourth provider (DeepSeek) was attempted and failed |
| Delegated tasks | 9 started, 8 succeeded (final report); 13 registered in the later analysis | The one failure was DeepSeek (billing) |
| Requirements | 66 listed (64 canonical). 46 of 64 (71.9 %) audited as verified at the final audit; 5 are deliberate policy deviations | Not re-audited after the later fixes |
| Bugs | 43 recorded: 41 marked fixed (32 auditor-verified), 1 mitigated, 1 root cause unconfirmed | Earlier snapshot: 35 bugs, 26 of them first reported by an agent other than the author |
| Tests (accepted build) | Final suite 9/9 stages: 74 unit, 18 gameplay, 9 UI, 14 regression checks, audio and leak checks | Saved run at commit `01bebb7` |
| Performance (production build) | Median 59.97 fps (ordinary scene) and 59.85 fps (busiest scene); 900 s soak 60.0 fps, p95 17.0 ms, 0 errors | Intermittent long frames occurred; one benchmark run hit 100 ms |
| Tokens | 95.4 million processed, 98.3 % of them cached input, up to 16:16 UTC | Partial. Later turns and Gemini usage are unavailable |
| Estimated API-equivalent cost | Unavailable | Price tables for these models were not in the records. No estimate is made |
| Actual financial cost | 0 USD in new purchases | Existing subscriptions were used. Their prices were not recorded |
| Human interventions | 2 confirmed messages (stimulus, stop decision), 0 approvals, 2 events of unverified origin | |

Details: [Final report](research/FINAL_EXPERIMENT_REPORT.md), [executive summary](research_analysis/EXECUTIVE_SUMMARY.md), [cost analysis](research_analysis/COST_ANALYSIS.md), [charts](research_analysis/CHARTS/CHART_CATALOG.md).
Note that `research/EXPERIMENT_METRICS.csv` was last updated early in the run and is older than the figures above. The reconciled numbers are in `research_analysis/`.

## Repository Structure

```
Devil-Patrick/
├── index.html              Entry page
├── src/                    Game source (JavaScript ES modules)
│   ├── core/               Game loop, state machine, input, events, seeded RNG
│   ├── camera/             Third-person orbit camera with collision pull-in
│   ├── characters/         Procedural player and fish models
│   ├── entities/           Player controller, NPC behaviour and manager
│   ├── combat/             Attack definitions and damage maths
│   ├── game/               Score, combo, Heat, Devil Mode, challenges
│   ├── world/              Terrain, roads, houses, props, sky, colliders
│   ├── render/             Toon materials, outlines, caustics, textures
│   ├── fx/                 Particles, blood, decals, hit text
│   ├── audio/              Web Audio engine
│   └── ui/                 Menus, HUD, styles
├── public/                 Music, sound effects, shipped licence texts
├── tests/                  Unit tests and Playwright browser suites
├── tools/                  Benchmark, screenshot, recording and viewer helpers
├── vendor-assets/          Original downloaded sound packs with their licences
├── research/               Experiment records: logs, CSV datasets, evidence
│   └── audit/              Independent auditor's reports and datasets
└── research_analysis/      Post-experiment analysis, charts, datasets, dashboard
```

`research_analysis.zip` is a zipped copy of the analysis folder.

## Research Documentation

| Topic | File |
|---|---|
| Final experiment report | [`research/FINAL_EXPERIMENT_REPORT.md`](research/FINAL_EXPERIMENT_REPORT.md) |
| Independent audit | [`research/audit/FINAL_INDEPENDENT_AUDIT.md`](research/audit/FINAL_INDEPENDENT_AUDIT.md), [quality scores](research/audit/FINAL_QUALITY_ASSESSMENT.md), [requirement verification](research/audit/REQUIREMENT_VERIFICATION.csv) |
| Methodology | [`research/EXPERIMENT_PROTOCOL.md`](research/EXPERIMENT_PROTOCOL.md), [`research/audit/AUDIT_PROTOCOL.md`](research/audit/AUDIT_PROTOCOL.md), [`research_analysis/METHODOLOGY.md`](research_analysis/METHODOLOGY.md) |
| Bugs | [`research/BUG_REPORT.csv`](research/BUG_REPORT.csv), [fix attempts](research/BUG_FIX_ATTEMPTS.csv) |
| Testing | [`research/TEST_PLAN.md`](research/TEST_PLAN.md), [`research/TEST_RESULTS.csv`](research/TEST_RESULTS.csv) |
| Performance | [`research/PERFORMANCE_REPORT.md`](research/PERFORMANCE_REPORT.md) |
| Cost and tokens | [`research_analysis/COST_ANALYSIS.md`](research_analysis/COST_ANALYSIS.md) |
| Experimental metrics | [`research/EXPERIMENT_METRICS.csv`](research/EXPERIMENT_METRICS.csv), [`research_analysis/KEY_FINDINGS.md`](research_analysis/KEY_FINDINGS.md) |
| Charts and datasets | [`research_analysis/CHARTS/`](research_analysis/CHARTS/), [`research_analysis/GRAPH_DATA/`](research_analysis/GRAPH_DATA/), [`RESEARCH_ANALYSIS.xlsx`](research_analysis/RESEARCH_ANALYSIS.xlsx), [dashboard](research_analysis/RESEARCH_DASHBOARD.html) |
| Technology and design | [`research/TECHNOLOGY_SELECTION.md`](research/TECHNOLOGY_SELECTION.md), [`research/GAME_DESIGN.md`](research/GAME_DESIGN.md) |
| Agents and human involvement | [`research/AGENT_PERFORMANCE.md`](research/AGENT_PERFORMANCE.md), [`research/HUMAN_INTERVENTIONS.md`](research/HUMAN_INTERVENTIONS.md) |
| Development history | [`research/DEVELOPMENT_LOG.md`](research/DEVELOPMENT_LOG.md), [`research/PROJECT_TIMELINE.csv`](research/PROJECT_TIMELINE.csv) |

## Limitations

The full lists are in [`research/LIMITATIONS.md`](research/LIMITATIONS.md) and [`research/audit/EXPERIMENT_LIMITATIONS.md`](research/audit/EXPERIMENT_LIMITATIONS.md).

**Experiment**
- Single run, single machine, no control group. The results say nothing about whether AI agents are faster or better than a single agent or human developers.
- The lead agent wrote the main report about its own work, and the auditor is also an AI model. Quality scores are AI judgements. No humans playtested the game or rated its visuals, and nobody listened to the audio.
- The lead's records contained errors that were found and corrected later, including nine recorded mistakes (five of them wrong timestamps). Several figures were revised after the fact, and the logs disclose this.
- Token counts are partial, Gemini usage is unavailable, and the API-equivalent cost was not computed.
- The experiment was closed by the human because of time and resource use. The last revision (`01bebb7`) was not independently re-audited.
- One delegated task (DeepSeek code review) failed because of an account-balance error.

**Game**
- Five requirements were deliberately not met: the copyrighted character and houses were replaced with original designs.
- The original experiment tested Google Chrome on one integrated-GPU laptop and had no touch or gamepad support. The [post-experiment update](POST_EXPERIMENT_UPDATES.md) records separate browser-emulation coverage for touch controls. Gamepads remain unsupported.
- Intermittent long frames occurred in the final benchmarks, and heap growth of 26 to 37 MB was measured in the production soaks. Behaviour beyond 900 s is unverified.
- The challenge panel cannot be hidden.
- BUG-005 (a NaN bounding-sphere error at first boot of an earlier build) was never reproduced again and its cause is unconfirmed. BUG-006 (a dev-server reload during concurrent agent edits) was mitigated by a process change, not fixed.

## Credits and Acknowledgments

- **AI models:** Claude Opus 5.5 and Claude Sonnet 5.5 (Anthropic), Codex `gpt-6.2-sol` and `gpt-6.2-astra` (OpenAI), Gemini `gemini-4-neon` and `gemini-4-carbon` (Google). They are tools used in the experiment, not copyright holders.
- **Tools:** T3 Code, the Claude Code harness, Playwright, Google Chrome, Git.
- **Music:** "Carefree" and "Daily Beetle" by Kevin MacLeod ([incompetech.com](https://incompetech.com)), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted from MP3 to Ogg Vorbis.
- **Sound effects:** Impact Sounds, Interface Sounds and RPG Audio by [Kenney](https://kenney.nl), CC0 1.0. The remaining cues are synthesised in code.
- **Fonts:** Luckiest Guy (Apache-2.0) and Fredoka (SIL OFL 1.1).
- **Libraries:** three.js (MIT), Vite (MIT), Playwright (Apache-2.0, tests only).

Full details and licence texts: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) and [`public/licenses/`](public/licenses/).

## License

The project's original source code and original documentation are released under the [MIT License](LICENSE), Copyright (c) 2026 hussainhht.

The MIT License applies only to material that the copyright holder has the right to license. It does **not** cover:

- The music (CC BY 4.0), sound effects (CC0 1.0), fonts (Apache-2.0 and OFL-1.1) and code libraries (MIT, Apache-2.0), which keep their own licences. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- Any rights in AI-generated output that the holder does not own. Copyright in AI-generated material is treated differently across jurisdictions and is unsettled. The MIT License is offered only to the extent that rights exist and belong to the holder.
- Names and trademarks of AI providers and tools.

`package.json` still carries `"license": "UNLICENSED"` from the experiment. It has not been changed and does not override the LICENSE file.
