# R01 Research & Discovery Report — Devil Patrick

- **Role:** Research and Discovery Agent
- **Project:** *Devil Patrick* — private, non-commercial academic 3D third-person cartoon sandbox action game in the browser (Three.js + Vite, Windows 11, Node 22)
- **Date:** 2026-12-05
- **Research Duration:** ~6 minutes (46 targeted web searches across 8 batches + report/CSV compilation; zero files downloaded, zero commands executed)
- **Companion Asset Manifest:** [`R01_assets.csv`](./R01_assets.csv)

---

## 1. Agent Skills & MCP Servers Discovery

Preference was given to **instruction-only `SKILL.md` packs** from reputable authors and **first-party open-source MCP servers** (Apache-2.0 / MIT). Unvetted aggregators and tools executing arbitrary third-party code or requiring paid API keys are rejected.

| Name / Repo | Domain | URL | Author | Licence | Contents | Security Concerns | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CloudAI-X / threejs-skills** | Three.js / WebGL game dev | https://github.com/CloudAI-X/threejs-skills | CloudAI-X | MIT | **Instruction-only** (`SKILL.md` modules: `threejs-fundamentals`, `threejs-materials`, targeting modern Three.js r186+ APIs) | Low: markdown only; still skim `SKILL.md` for prompt-injection before enabling | **Install** — cleanly prevents deprecated Three.js API hallucinations without executing scripts |
| **majidmanzarpour / threejs-game-skills** | Three.js game dev / QA | https://github.com/majidmanzarpour/threejs-game-skills | majidmanzarpour | MIT | `SKILL.md` packs (`threejs-game-director`, `threejs-gameplay-systems`, `threejs-3d-generator`, Playwright QA) **+ executable helper scripts & `install.sh`** | Moderate: includes shell installer (`install.sh`) and optional AI asset-generation scripts that may execute code or call external endpoints | **Cherry-pick instructions only / Reject full install** — copy audited gameplay/game-feel `SKILL.md` files only; do not run `install.sh` |
| **microsoft / playwright-mcp** | Browser testing & screenshots | https://github.com/microsoft/playwright-mcp | Microsoft | Apache-2.0 | **Executable Node.js MCP server** (`@playwright/mcp`) providing Playwright automation, accessibility snapshots, screenshots, console logs | Moderate: launches Chromium; safe when restricted strictly to `localhost` Vite dev server, risky on untrusted web pages | **Install** (if T3 built-in preview tools do not cover automated headless screenshot/smoke tests) |
| **microsoft / playwright-cli** | Browser testing & screenshots | https://github.com/microsoft/playwright-cli | Microsoft | Apache-2.0 | **Executable CLI + `SKILL.md`** (`playwright-cli install --skills`) for Playwright tests, traces, videos, screenshots | Low–Moderate: official Microsoft tool; executes local browser runs | **Install (optional alternative)** to Playwright MCP if preferring CLI-driven tests |
| **ChromeDevTools / chrome-devtools-mcp** | Performance profiling | https://github.com/ChromeDevTools/chrome-devtools-mcp | Google Chrome team | Apache-2.0 | **Executable MCP server** exposing Chrome DevTools Protocol (CDP) via Puppeteer for FPS traces, frame timing, memory & network inspection | Moderate: CDP gives deep browser control; restrict strictly to local dev URLs | **Install** — best official tool for profiling WebGL frame budgets on the target AMD Ryzen 7 5700U iGPU |
| **anthropics / skills** (`frontend-design`, `webapp-testing`) | UI design & Playwright testing | https://github.com/anthropics/skills | Anthropic | Mixed (per-folder `LICENSE.txt`: some Apache-2.0, core doc skills proprietary Anthropic ToS — verify subfolder) | `frontend-design`: **instruction-only** (`SKILL.md`); `webapp-testing`: `SKILL.md` **+ executable `scripts/with_server.py`** | Low (first-party repo), but `with_server.py` spawns shell processes — inspect before running | **Conditional install** — `frontend-design` useful for cartoon HUD/menus if subfolder licence is Apache-2.0; skip `webapp-testing` if using Playwright MCP |
| **ahujasid / blender-mcp** (`mcp-for-blender`) | Procedural 3D modelling | https://github.com/ahujasid/blender-mcp | ahujasid | GPL-3.0-or-later | **Executable Python MCP server + Blender add-on** executing arbitrary Python (`bpy`) inside Blender | **High:** arbitrary local Python execution over socket; requires Blender installation and adds heavy tooling overhead | **Reject** — Three.js procedural geometry + CC0 `.glb` packs are faster, safer, and zero-dependency |
| **ComposioHQ / awesome-claude-skills** & **gamedev-skills / awesome-gamedev-agent-skills** | Curated indices | https://github.com/ComposioHQ/awesome-claude-skills ; https://github.com/gamedev-skills/awesome-gamedev-agent-skills | ComposioHQ / gamedev-skills | Apache-2.0 (ComposioHQ repo; individual skills vary) / `unverified` (gamedev-skills) | Aggregated lists and mixed third-party `SKILL.md` packs | High supply-chain variance across third-party entries | **Reject bulk install** — use only as human-reviewed catalogues |
| **Community Game Audio / 3D Perf Skills** (`zeveck/audiogen`, `sickn33/agentic-awesome-skills`, PlayableIntelligence `game-audio`, `Xyloforge/claude-game-skills`, `hezo.ai`) | Game audio & WebGL perf | `unverified` (only surfaced in aggregator summaries) | Various community authors | `unverified` | Mixed (`zeveck/audiogen` invokes external ElevenLabs API; others are `SKILL.md` rules) | Unverified licences/provenance; `zeveck/audiogen` requires paid API key + external network calls | **Reject** — do not install unverified community skills or paid-API wrappers; write our own small Web Audio SFX module |

---

## 2. CC0 / Open-Licence 3D Assets (Three.js)

All non-Sketchfab entries below require **no login** and carry explicit **CC0** or **CC-BY** licences. Exact file sizes could not be verified without downloading archives (marked `unverified` in [`R01_assets.csv`](./R01_assets.csv)).

### Key Findings & Recommendations
1. **Fish Citizens & Marine Life — Quaternius *Animated Cute Fish Pack* (CC0, Style Fit 5/5)**
   - Page: https://quaternius.com/packs/animatedcutefish.html
   - Contains 50+ cute, low-poly **animated** fish models plus fishing rods/lures (FBX, OBJ, Blend — batch-convert to `.glb` with `gltf-transform` or Blender if glTF is not bundled). Ideal for ambient fish and stylized fish heads/bodies.
   - Note: Because Bikini Bottom citizens are **bipedal humanoid fish** (fish heads/tails on walking bodies with shirts/shorts), the cleanest route is combining Quaternius fish heads/fins with simple procedural cartoon torsos/limbs (or re-skinning **Kenney Mini Characters 1** / **Blocky Characters** CC0 rigs: https://kenney.nl/assets/mini-characters-1, https://kenney.nl/assets/blocky-characters).
2. **Nautical & Beach Props — Quaternius *Pirate Kit* & Kenney *Pirate Kit* (CC0, Style Fit 4/5)**
   - Quaternius Pirate Kit: https://quaternius.com/packs/piratekit.html (glTF, FBX, OBJ, Blend — chests, barrels, anchors, palm trees, props).
   - Kenney Pirate Kit: https://kenney.nl/assets/pirate-kit (low-poly chests, docks, nautical props).
3. **Rocks, Sand Paths & Stylized Flora — Quaternius *Stylized Nature MegaKit* & Kenney *Nature Kit* (CC0, Style Fit 4/5 & 3/5)**
   - Quaternius Stylized Nature MegaKit: https://quaternius.com/packs/stylizednaturemegakit.html (110+ Ghibli-inspired rocks, flowers, bushes — recolor into vibrant cartoon coral/anemones).
   - Kenney Nature Kit: https://kenney.nl/assets/nature-kit (low-poly rocks, paths, cliffs).
   - Kenney City Kit (Suburban): https://kenney.nl/assets/city-kit-suburban (optional street/fence props; Conch Street's 3 hero houses are far better built procedurally in Three.js for silhouette accuracy).
4. **Targeted Individual Models (glTF/GLB, No Login) — Poly Pizza**
   - Always verify the per-model licence badge on each Poly Pizza page (Quaternius/Kenney uploads are **CC0**; legacy Google Poly uploads are **CC-BY 3.0**).
   - Verified exact model URLs:
     - Fish (Quaternius): https://poly.pizza/m/8410757e-6594-4011-817a-633730fbcaf8
     - Fish (Kenney): https://poly.pizza/m/401cad25-1cb8-4842-8f3a-ad4c3440ed2a
     - Fish (Poly by Google, CC-BY): https://poly.pizza/m/55537d5f-d9f2-45f0-8740-6357ca7784df
     - Fish (jeremy, verify badge): https://poly.pizza/m/2e6df40d-305c-4ebe-b61a-dcb2df03fb03
     - Kelp (Poly by Google, CC-BY): https://poly.pizza/m/8c51572a-1938-4c61-b971-63c3b69f3ea7
     - Rock Medium (Quaternius): https://poly.pizza/m/aaf0aaa7-c244-430a-908b-2ac57567d81c
     - Rock Flat (Kenney): https://poly.pizza/m/3e9d82ac-0749-42b6-8dfd-082393547ed5
   - Additional ocean/beach categories confirmed on Poly Pizza (per-model UUIDs & licences to verify when browsing): Coral (`https://poly.pizza/bundle/Coral`), Starfish (`https://poly.pizza/bundle/Starfish`), Seashell (`https://poly.pizza/bundle/Seashell`), Chest (`https://poly.pizza/bundle/Chest`), plus `Ocean Chest` (Quaternius), `Anemone` (Poly by Google), `Seaweed` (Laney XR Labs), and wooden signs (Quaternius/Kenney).
5. **Sketchfab (Excluded from automated download — Login Required)**
   - Creator `ffishAsia-and-floraZia` publishes CC0 marine life on https://sketchfab.com, and CC0/CC-BY low-poly fish/coral exist via Sketchfab's licence filter, **but Sketchfab requires a user login to download**. Marked `login_required=yes` in CSV and not recommended for automated acquisition.
6. **Note on Kenney Direct ZIP URLs**
   - Kenney uses Kirby CMS, which embeds a rotating hash + timestamp in ZIP paths: `https://kenney.nl/media/pages/assets/<pack>/<hash>-<timestamp>/kenney_<pack>.zip`. No login is required, and the lead can extract the current `.zip` `href` directly from each `https://kenney.nl/assets/<pack>` page at download time.

---

## 3. CC0 / CC-BY Audio Assets

| Sound Need | Recommended Asset(s) | Page / Direct URL | Licence | Login Required | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Punches & Impacts** | Kenney *Impact Sounds*; OGA *37 Hits, Punches* | https://kenney.nl/assets/impact-sounds ; https://opengameart.org/content/37-hitspunches | CC0 1.0 | No | Layered punch thuds + slaps |
| **Whooshes** | OGA *Medieval Weapons Sound Effects – Whoosh* | https://opengameart.org/content/medieval-weapons-sound-effects-whoosh | CC0 1.0 | No | Clean swing/punch air whooshes |
| **Cartoon Splats / Squishes** | OGA *8 Wet Squish & Slurp Impacts*; OGA *40 CC0 Water / Splash / Slime SFX* | https://opengameart.org/content/8-wet-squish-slurp-impacts ; https://opengameart.org/content/40-cc0-water-splash-slime-sfx | CC0 1.0 | No | Wet splat/slime impacts ideal for cartoon blood splats |
| **Footsteps on Sand** | OGA *Fantozzi's Footsteps (Grass/Sand & Stone)*; Kenney *RPG Audio* | https://opengameart.org/content/fantozzis-footsteps-grasssand-stone ; https://kenney.nl/assets/rpg-audio | CC0 1.0 | No | Dedicated sand footstep clips |
| **Screams / Comedic Voice Blips** | OGA *Silly Sound Effects* (EZduzziteh); OGA *80 CC0 Creature SFX* (rubberduck); OGA *100 CC0 SFX* & *#2* | https://opengameart.org/content/silly-sound-effects ; https://opengameart.org/content/80-cc0-creature-sfx ; https://opengameart.org/content/100-cc0-sfx ; https://opengameart.org/content/100-cc0-sfx-2 | CC0 1.0 | No | Pitch-shift goofy blips/yelps in Web Audio API for funny fish reactions |
| **UI Clicks & Stingers** | Kenney *Interface Sounds* (verified Kirby ZIP ref: `https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip` — re-check page if hash rotated); Kenney *Digital Audio*; Kenney *Music Jingles* | https://kenney.nl/assets/interface-sounds ; https://kenney.nl/assets/digital-audio ; https://kenney.nl/assets/music-jingles | CC0 1.0 | No | Crisp UI clicks, pops, menu jingles |
| **Underwater Ambience & Bubbles** | OGA *40 CC0 Water / Splash / Slime SFX* (above); *Underwater or Space Engine Rumble* (gmason, CC0, slug `unverified`) & *Skippy Fish Water Sound Collection* (jcpmcdonald, CC0, slug `unverified`); **or procedural Web Audio synthesis** | https://opengameart.org/content/40-cc0-water-splash-slime-sfx (others: search exact titles on https://opengameart.org) | CC0 1.0 | No | Procedural Web Audio (bandpass-filtered brown noise + pitch-swept sine bubbles) is zero-size and seamless |
| **Cheerful Ukulele / Hawaiian Loop** | Incompetech (Kevin MacLeod): *Carefree*, *Daily Beetle*, *Island Meet and Greet*, *Bassa Island Game Loop* | Direct MP3s: `http://incompetech.com/music/royalty-free/mp3-royaltyfree/Carefree.mp3`, `http://incompetech.com/music/royalty-free/mp3-royaltyfree/Daily%20Beetle.mp3` (others via https://incompetech.com) | **CC-BY 4.0** (attribution required) | No | No CC0 ukulele loop was verified on OGA; Incompetech CC-BY 4.0 tracks are exact stylistic matches — include standard Kevin MacLeod credit |
| **Freesound.org** | General CC0 bubbles/ambience/SFX | https://freesound.org | Mixed (filter CC0) | **Yes (login required)** | Excluded per hard rules; listed only as login required |

---

## 4. Visual Reference Facts (Text Descriptions Only)

### 4.1 Conch Street Layout (Facing the Houses, Left to Right)
1. **Left — 120 Conch Street (Patrick Star's House):** Smallest and lowest of the three; sits to the left of Squidward's with a short dark/sandy path leading forward to Conch Street.
2. **Middle — 122 Conch Street (Squidward Tentacles' House):** Tallest and narrowest silhouette, sandwiched directly between Patrick's rock (left) and SpongeBob's pineapple (right). Front yard has a neat stone-paved walkway to the street.
3. **Right — 124 Conch Street (SpongeBob SquarePants' House):** Large bulbous pineapple on the far right, roughly matching or slightly shorter than Squidward's crown height (including leaves), with a curved stone/cobblestone walkway to Conch Street.
- **Relative Spacing:** Generous sandy yard gaps (~1 to 1.5 house widths) separate the three homes along the straight Conch Street road in front, with open sandy seabed and rolling sand dunes behind and beside them.

### 4.2 House Designs, Shapes & Colours
- **Patrick's Rock (120 Conch Street):**
  - *Shape & Colour:* Smooth, symmetrical, semi-spherical dark reddish-brown / warm-brown boulder resting directly on the sand.
  - *Door & Windows:* **No windows** and no traditional doorframe—the entire rock dome acts as a hinged lid.
  - *Top Detail:* A small tan/bamboo **weathervane** (vertical post + cross/arrow pointer) perched at the apex.
- **Squidward's Moai Head (122 Conch Street):**
  - *Shape & Colour:* Tall, tapered Easter Island (Moai) stone-head silhouette; dark slate-blue / muted blue-grey (sometimes teal-tinted) by day, shifting darker violet-grey in evening lighting.
  - *Facial Architecture:* Heavy overhanging carved brow/eyebrows; **two round porthole-style windows** positioned as the eyes; a **large, long vertical block-shaped protruding nose** down the centre; and a **wooden arched front door** set where the mouth sits (often with a small circular/square window or nautical brass handle). Small carved ear blocks protrude on the left and right sides.
- **SpongeBob's Pineapple (124 Conch Street):**
  - *Shape & Colour:* Plump, slightly tapered two-story golden-orange / warm-yellow pineapple covered in a dark-orange crisscrossed diamond texture pattern.
  - *Crown:* Rosette of tall, spiky **bright-green pineapple leaves** flaring outward from the top.
  - *Door & Windows:* Circular steel/blue-grey **submarine-style hatch door** with a ship's wheel / maritime handle at ground level; **two round blue-framed porthole windows** (typically staggered/offset on the upper-left and mid-right front face).
  - *Chimney:* A curved dark-metal **exhaust pipe / smokestack chimney** protruding from the upper side near the leaves.

### 4.3 Patrick Star's Character Design
- **Silhouette & Proportions:** Stout, pear-/cone-shaped five-pointed starfish with thick, blunt, rounded points: one tall conical head point tapering gently to a rounded tip, two stubby tapered arms, two short stubby legs, and a wide, soft, protruding round belly.
- **Colours:** Bright bubblegum-pink / coral-pink skin with subtle darker-pink freckles/speckles (optional in toon style).
- **Shorts:** Vibrant **lime-chartreuse (yellow-green) surfer shorts** patterned with **purple multi-petaled tropical flowers** (hibiscus/daisy-like 5-petal silhouettes), sitting low under his belly.
- **Face & Details:** Tall oval white cartoon eyes with simple black dot pupils placed close together near the upper-middle of his conical head; thick, expressive **black zig-zag / Z-shaped or thick curved eyebrows** floating above the eyes; wide expressive mouth; a prominent dark-line **cartoon belly button** centered just above the waistband of his shorts.

### 4.4 Bikini Bottom Environment, Sky Flowers & Fish Citizens
- **"Sky Flowers" Motif:** Instead of normal clouds, the bright turquoise-cyan underwater sky features flat, 2D-style **stylized multi-petaled flower silhouettes** (5–6 rounded petals with open/ringed centres, inspired by 1950s tiki/aloha wallpaper) rendered in soft translucent pastels (pink, yellow, pale orange, lavender, light green, blue) drifting overhead. In 3D, billboarded or sky-dome painted alpha cards work cleanly and cheaply.
- **Typical Fish Citizens ("Incidentals"):**
  - *Body & Proportions:* Bipedal anthropomorphic fish (roughly human-proportioned or slightly pear-shaped) with expressive cartoon fish heads—bulbous eyes, prominent lips, dorsal fin crest along the head/back, and a tail fin protruding behind their shorts/hips. Hands are simplified 3-4 fingered fin-hands.
  - *Colour Palette:* Saturated tropical colours (olive/mint green, bright orange, sky blue, hot pink, lavender, yellow) with lighter underbellies.
  - *Clothing:* Simple everyday suburban attire—single-colour polo shirts, shorts, belts, simple dresses—making them easy to vary via material palette swaps on 1–2 base rigged meshes.
- **Common Environment Props & Roads:**
  - *Conch Street Road:* Packed dark-grey/muted sandy-asphalt strip running horizontally in front of the three houses, bordered by light sandy curbs/shoulders and bright golden-tan ocean floor sand.
  - *Flora & Props:* Bulbous **coral trees** (branching magenta/pink/teal tubes), brain coral mounds, swaying kelp/seaweed blades, pastel sea anemones, scattered shells, metal/tiki road signs, picket/bamboo yard accents, and rising ambient bubble columns.

---

## 5. Technical Tips (Modern Three.js on Integrated GPU)

### 5.1 Current Stable Three.js Version
- Three.js uses revision-based npm versioning (`0.<rev>.x` = GitHub `r<rev>`).
- **Latest verified npm version (late 2026):** `three@0.187.0` (**r187**; source: utsubo.com & modern r186+ skill docs referencing the replacement of `THREE.Clock` with `THREE.Timer`). Verify exact patch via `npm view three version` when scaffolding.

### 5.2 Toon Shading + Outlines in Modern Three.js
- **Shading:** Use `THREE.MeshToonMaterial` paired with a tiny 3-step or 4-step `DataTexture` / `CanvasTexture` `gradientMap` (e.g. `3×1` or `4×1` pixels) configured with:
  - `gradientMap.minFilter = THREE.NearestFilter`
  - `gradientMap.magFilter = THREE.NearestFilter`
  - `gradientMap.generateMipmaps = false`
  *(Mandatory—without `NearestFilter`, WebGL linearly blurs the gradient into smooth shading.)*
  - Pair with a bright `HemisphereLight` (turquoise sky + warm sand ground) + single shadow-casting `DirectionalLight` (`1024×1024` shadow map) for crisp cel bands.
- **Outlines (Recommendation for Ryzen 7 5700U Radeon Vega 8 iGPU):**
  - **Best choice: Inverted Hull (Back-Face Extrusion) or `THREE.OutlineEffect`** (`three/addons/effects/OutlineEffect.js`).
    - *Custom Inverted Hull* (pushing vertices slightly along smooth normals on a `side: THREE.BackSide` black `MeshBasicMaterial` shell, or via a tiny `onBeforeCompile` / vertex shader) avoids full-screen post-processing render targets, works cleanly on **skinned/animated characters**, and keeps pixel fillrate low on integrated GPUs.
    - *`OutlineEffect`* wraps `WebGLRenderer` (`effect.render(scene, camera)`) and automatically renders an inverted-hull pass per mesh with configurable `defaultThickness` and `defaultColor`—very fast to prototype, though verify compatibility with shadows/custom shaders in r187.
  - **Avoid `OutlinePass` (post-processing):** Requires extra off-screen render targets and full-screen Sobel fragment passes—too fillrate-heavy on a 5700U iGPU at 1080p/HiDPI.
  - **Avoid `EdgesGeometry` for characters:** High CPU cost to build and unusable on animated/skinned meshes (only suitable for static hard-surface props like signs or Squidward's stone blocks).
- **Sources:** Three.js docs (`MeshToonMaterial`, `OutlineEffect`), community WebGL outline benchmarks.

### 5.3 Lightweight Collision Options (Small World on AMD Ryzen 7 5700U iGPU)
1. **Custom Capsule-vs-AABB / Cylinder + Circle-vs-Circle (Recommended First Choice for MVP):**
   - **Zero bundle overhead** (~100–200 lines of pure TypeScript, 0 KB WASM).
   - For a flat sandy neighbourhood with 3 houses, street props, world boundary, Patrick's punch hitboxes, and ~10–25 wandering fish citizens, simple **2D circle/capsule-vs-AABB + sphere punch queries** run in `<0.1 ms/frame` on CPU with deterministic knockback/ragdoll-tip animations (rotating fallen fish on hit + spawning blood splat decals).
2. **`gkjohnson/three-mesh-bvh` (MIT, ~few hundred KB pure JS, no WASM):**
   - Use **only if** terrain becomes uneven/hilly or arbitrary concave `.glb` meshes need exact capsule/raycast collision ($O(\log N)$ BVH traversal vs $O(N)$). Overkill for a mostly flat Conch Street sandbox.
3. **`@dimforge/rapier3d-compat` (Apache-2.0, ~1.4 MB `.wasm` / ~1.9–2.0 MB Base64-inlined JS):**
   - Full rigid-body/ragdoll physics with fast WASM capsule-vs-AABB broadphase.
   - **Use only if** the team specifically wants true multi-body tumbling ragdolls or dynamic stacked props flying around when punched; otherwise adds ~2 MB bundle weight and async WASM init complexity for minimal gameplay gain on a small neighbourhood map.
- **iGPU Performance Guardrails (Ryzen 7 5700U Radeon):** Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))` (or `2` if 60 fps holds), keep draw calls `<100` via `InstancedMesh` for coral/kelp/sky flowers/blood splats, and limit dynamic shadows to `1024×1024`.

---

## 6. Research Log (Queries, Sites & Verification Notes)

- **Sites queried:** `github.com`, `skills.sh` (via web index), `quaternius.com`, `kenney.nl`, `poly.pizza`, `opengameart.org`, `sketchfab.com`, `incompetech.com`, `npmjs.com`, `threejs.org`, SpongeBob wikis (`fandom.com`, `spongepedia.org`).
- **Queries executed (46 total across 8 batches):**
  1. `site:github.com "anthropics/skills" OR "awesome-claude-skills" SKILL.md license`
  2. `"skills.sh" threejs OR playwright OR webgl OR "game" SKILL.md`
  3. `site:github.com "playwright-mcp" OR "chrome-devtools-mcp" license README`
  4. `site:github.com threejs OR three-js "SKILL.md" OR "claude" skill game dev`
  5. `site:quaternius.com fish OR sea OR underwater OR ocean OR pirate pack CC0`
  6. `site:kenney.nl/assets fish OR pirate OR nature OR underwater OR island OR toon`
  7. `"majidmanzarpour/threejs-game-skills" OR "CloudAI-X/threejs-skills" license scripts SKILL.md github`
  8. `site:quaternius.com/packs/ fish OR pirate OR nature OR stylized OR sea OR ocean`
  9. `"kenney.nl/assets/pirate-kit" OR "kenney.nl/assets/nature-kit" OR "kenney.nl/assets/impact-sounds" OR "kenney.nl/assets/interface-sounds" OR "kenney.nl/assets/rpg-audio" zip download`
  10. `site:poly.pizza "CC0" OR "CC-BY" fish OR coral OR starfish OR "treasure chest" OR shell OR kelp OR seaweed`
  11. `site:opengameart.org CC0 ukulele OR hawaiian OR underwater OR bubbles OR punch OR splat OR squish OR footsteps sand`
  12. `"three" npm latest version 2026 OR 2025 "0.1" threejs release`
  13. `site:npmjs.com/package/three OR site:github.com/mrdoob/three.js/releases "r18" OR "0.18" OR "0.17"`
  14. `site:quaternius.com/packs "fish" OR "pirate" OR "nature" OR "monsters" OR "cute" html`
  15. `"kenney.nl/media/pages/assets" OR "kenney.nl/content/3-assets" "impact-sounds" OR "interface-sounds" OR "rpg-audio" OR "pirate-kit" OR "nature-kit"`
  16. `site:poly.pizza/m/ fish OR coral OR starfish OR "treasure chest" OR kelp OR shell OR rock`
  17. `site:opengameart.org/content/ CC0 ukulele OR hawaiian OR tropical OR underwater OR bubbles OR bubble OR whoosh OR scream`
  18. `site:github.com "ahujasid/blender-mcp" OR "anthropics/skills" OR "ComposioHQ/awesome-claude-skills" OR "playwright-cli" license`
  19. `site:opengameart.org/content "ukulele" CC0`
  20. `site:opengameart.org/content "underwater" OR "bubbles" CC0 audio sound`
  21. `site:opengameart.org/content "whoosh" OR "scream" OR "cartoon" CC0 sound`
  22. `site:poly.pizza/m/ coral OR starfish OR "treasure chest" OR shell OR sign`
  23. `site:sketchfab.com/3d-models CC0 OR "CC Attribution" low poly fish OR coral OR underwater`
  24. `"quaternius.com/packs/" exact URLs animated cute fish pirate kit stylized nature`
  25. `"incompetech" OR "opengameart.org/content" "ukulele" OR "hawaiian" "CC-BY" OR "CC0" mp3 ogg loop`
  26. `"opengameart.org/content/" "40-cc0-water-splash-slime-sfx" OR "skippy-fish" OR "underwater" OR "bubbles" exact URL`
  27. `"poly.pizza/bundle" OR "poly.pizza/m/" exact URL "Coral" "Starfish" "Treasure Chest" "Shell" "Sign"`
  28. `"120 Conch Street" "122 Conch Street" "124 Conch Street" order left right spacing colors doors windows`
  29. `"Patrick Star" design colors shorts flowers eyebrows belly button proportions Bikini Bottom "sky flowers" fish citizens`
  30. `Three.js MeshToonMaterial outline inverted hull vs OutlinePass vs EdgesGeometry "three-mesh-bvh" vs Rapier capsule AABB performance`
  31. `site:poly.pizza/m/ "Coral" OR "Starfish" OR "Seashell" OR "Treasure Chest"`
  32. `site:poly.pizza/m/ "Ocean Chest" OR "Signpost" OR "Wooden Sign" OR "Shell" OR "Seaweed"`
  33. `"incompetech.com/music/royalty-free" "Island Meet and Greet" OR "Daily Beetle" OR "Ukulele" OR "Beachfront Celebration" CC-BY`
  34. `site:opengameart.org/content "bubbles" OR "bubble" OR "underwater" OR "tropical" OR "island" audio CC0 OR CC-BY`
  35. `"OutlineEffect" Three.js r170 OR r175 OR r180 OR r185 MeshToonMaterial gradientMap NearestFilter`
  36. `"Conch Street" Bikini Bottom road sidewalk "coral" trees "SpongeBob's house" chimney windows "Squidward's house" nose eyebrows "Patrick's house" weathervane`
  37. `"opengameart.org/content/" "bubbles" OR "underwater" OR "tropical" OR "hawaiian" OR "ukulele" OR "island"`
  38. `"kenney.nl/assets/music-jingles" OR "kenney.nl/assets/digital-audio" OR "kenney.nl/assets/blocky-characters" OR "kenney.nl/assets/city-kit-suburban" OR "kenney.nl/assets/mini-characters-1"`
  39. `"anthropics/skills" "webapp-testing" OR "frontend-design" OR "web-artifacts-builder" github SKILL.md scripts`
  40. `"SpongeBob's house" pineapple "chimney" "windows" "door" "Squidward's house" "color" "nose" "door" "Patrick's house" "weathervane" "path"`
  41. `"gkjohnson/three-mesh-bvh" license "@dimforge/rapier3d-compat" wasm size license`
  42. `"incompetech.com/music/royalty-free/mp3-royaltyfree/" "Island" OR "Carefree" OR "Daily Beetle" OR "Ukulele"`
  43. `"kenney.nl/media/pages/assets/" OR "kenney.nl/assets/" direct zip url download hash kirby`
  44. `"opengameart.org/content/underwater" OR "opengameart.org/content/skippy-fish" OR "opengameart.org/content/bubble" CC0`
  45. `"Incidental" fish "SpongeBob" character designs colors clothing fins "Bikini Bottom" road coral trees`
  46. `site:github.com "SKILL.md" "web audio" OR "game audio" OR "procedural 3d" OR "performance profiling" claude`
- **Note on query count:** 46 total search queries across 8 batches (~4 minutes searching from 16:28 to 16:32, ~6 minutes total including report compilation).
- **What could not be verified without downloading or opening pages directly:**
  - Exact archive file sizes (`approx_size`) for Kenney, Quaternius, Poly Pizza, OpenGameArt, and Incompetech packs.
  - Current rotating Kirby CMS ZIP hashes for most Kenney packs (only `interface-sounds` had a previously indexed direct ZIP URL).
  - Exact `opengameart.org/content/` slugs for *Underwater or Space Engine Rumble* and *Skippy Fish Water Sound Collection*, and any CC0 (non-CC-BY) ukulele music loop on OpenGameArt.
  - Exact Poly Pizza model UUIDs for individual Coral, Starfish, Seashell, and Wooden Sign models (bundle pages verified; per-model licences must be checked on each model page).
  - Exact per-folder `LICENSE.txt` inside `anthropics/skills/frontend-design` and `webapp-testing`.
