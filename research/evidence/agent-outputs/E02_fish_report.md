# E02 — Procedural Fish-Citizen NPC Models Report

## 1. Files Created
- [`src/characters/FishModel.js`](../../src/characters/FishModel.js) — Main factory `createFish({ seed, archetype })`, archetypes, palettes, rig hierarchy, expressions, flash, idle animation, and disposal.
- [`src/characters/fishParts.js`](../../src/characters/fishParts.js) — Smooth Catmull-Rom sculpted lathe generator with welded seam/pole normals, multi-color triangle bucketing, puffy 3D cartoon fins (dorsal, caudal, cheek, fin-hands), single-piece beveled cartoon shoes, hats/glasses/police cap parts, expression face parts, and template caching.

## 2. Design Choices
- **Bikini Bottom Incidental Silhouette:** Upright bipedal fish people with tapered necks flaring into rounded forward-snouted fish heads, plump two-lobe cartoon lips, big close-set white eyes with dark socket rims and specular glints, side cheek/gill fins, swept/scalloped/shark dorsal fins, sculpted webbed 3-lobe fin-hands, chunky flat-soled cartoon shoes grounded at `y = 0`, and forked/fan caudal tails behind the hips. All designs are original generic fish people (no named show characters).
- **Multi-Color Seamless Sculpting:** Instead of overlapping extra shells for tank tops, shirt stripes, belts, sleeves, shorts, lighter bellies, or shoe soles, each sculpted lathe computes smooth welded normals across the entire continuous mesh and partitions triangles into named color slots. This eliminates z-fighting/clipping, keeps inverted-hull outlines seamless across clothing seams, and saves ~1,500 hidden triangles per fish.
- **9-Mesh / 8-Pivot Architecture:** One merged vertex-colored mesh per pivot (`hips`, `torso`, `head`, `armL`, `armR`, `legL`, `legR`, `tail`) plus 1 dedicated `face` mesh on `head` that lazily swaps pre-built expression geometries (`normal`, `blink`, `scared`, `angry`, `hurt`, `dead`). Rounded shoulder/hip domes tucked into the torso/hips prevent joint detachment in `walk`, `attack`, `scared`, and `dead` poses.
- **Materials & Shading:** One unique per-fish `toonMat(0xffffff, { vertexColors: true, unique: true })` enables independent `setFlash(amount)` white emissive hit-flashes without mutating other fish. Inverted-hull outlines use discrete constant widths (`0.016–0.027`) so `toon.js` shares only 5 cached outline materials across all fish.
- **Template Caching:** Each structural mesh combination is compiled once into flat `Float32Array` position/normal templates with slot vertex ranges (`getMeshTemplate`), then instantiated per fish via fast typed-array copy + per-fish vertex-color stamping (`instantiateTemplate`), keeping per-fish `BufferGeometry` objects completely isolated for safe `dispose()`.

## 3. Archetype List
Six citizen body archetypes (cycled deterministically across consecutive seeds so lineups immediately show full variety) plus `tough` and `police`:

| Archetype / Body | Height (m) | Radius (m) | Visual Signature |
| --- | --- | --- | --- |
| `citizen` — `classic` | ~1.91–2.05 | ~0.46–0.48 | Balanced commuter silhouette, swept dorsal, forked tail, tee / shirt+tie / dress / tank |
| `citizen` — `tall_slim` | ~2.19–2.34 | ~0.42–0.44 | Elongated slender torso & tall head, tall swept dorsal, forked tail |
| `citizen` — `round_puffer` | ~1.89 | ~0.61 | Wide round belly & wide-cheeked head, scalloped dorsal, fan tail |
| `citizen` — `pear_chubby` | ~1.90 | ~0.57 | Heavy hips & belly tapering to narrow shoulders, swept dorsal, fan tail |
| `citizen` — `kid` | ~1.36 | ~0.41 | Small child proportions, oversized head & big eyes, shorts, cap/sailor hat |
| `citizen` — `elderly` | ~1.71 | ~0.44 | Gentle forward upper-back hunch, droopy relaxed eyelids, round spectacles, silver/white hair or bun |
| `tough` | ~2.34–2.46 | ~0.65–0.69 | Massive muscular V-taper bouncer, tank top, darker saturated skin palettes, shark dorsal fin, fierce angled brow, optional dark shades |
| `police` | ~2.06–2.13 | ~0.51–0.53 | Crisp blue uniform shirt, navy collar/tie/pockets/epaulettes, gold chest star badge, black belt + gold buckle, peaked police cap with gold badge |

**Accessories (seed-driven for citizens):** `cap`, `sailor`, `bun_bow`, `glasses`, `none` (plus `police_cap` for `police`, `shades`/`none` for `tough`).
**Palettes:** 10 curated saturated tropical citizen skins (mint, coral-orange, sky blue, hot pink, lavender, yellow, olive-lime, periwinkle, salmon-peach, turquoise) with lighter bellies, 5 darker bouncer skins, and 5 contrasting officer skins. Clothing colors are filtered for RGB contrast against each fish's skin.

## 4. Measured Metrics (Final v3)
Measured via Node script against `src/characters/FishModel.js` and in headless Chromium (`tools/model-viewer.html`):

| Archetype | Seed | Height (m) | Radius (m) | eyeHeight (m) | Feet minY | Meshes (non-outline) | Outlines | Triangles |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `citizen` (`classic`) | 1 | 2.05 | 0.48 | 1.73 | 0.000 | 9 | 8 | 2,310 |
| `citizen` (`tall_slim`) | 2 | 2.19 | 0.42 | 1.93 | 0.000 | 9 | 8 | 2,318 |
| `citizen` (`round_puffer`) | 3 | 1.89 | 0.61 | 1.56 | 0.000 | 9 | 8 | 2,316 |
| `citizen` (`pear_chubby`) | 4 | 1.90 | 0.57 | 1.65 | 0.000 | 9 | 8 | 2,278 |
| `citizen` (`kid`) | 5 | 1.36 | 0.41 | 1.11 | 0.000 | 9 | 8 | 2,198 |
| `citizen` (`elderly`) | 6 | 1.71 | 0.44 | 1.45 | 0.000 | 9 | 8 | 2,298 |
| `citizen` (`classic`) | 7 | 1.91 | 0.46 | 1.66 | 0.000 | 9 | 8 | 2,318 |
| `citizen` (`tall_slim`) | 8 | 2.34 | 0.44 | 2.03 | 0.000 | 9 | 8 | 2,418 |
| `tough` | 9 | 2.46 | 0.69 | 2.07 | 0.000 | 9 | 8 | 2,128 |
| `police` | 10 | 2.13 | 0.53 | 1.82 | 0.000 | 9 | 8 | 2,366 |

- **Budget Compliance:** Max meshes = **9** (budget ≤ 9); Triangles across 20 fish = **2,044–2,418** (budget ≤ 2,500). All non-outline meshes cast and receive shadows; `root` has identity transform; feet sit at `y = 0.000`; deterministic for a given `seed`.
- **Creation Timing (20 calls to `createFish`):**
  - Headless Chromium (Vite dev server): **67.5 ms** (first 20-fish batch), **18.5 ms** (subsequent 20 fresh-seed batch; ~0.9 ms/fish).
  - Node.js (fresh-seed batch after template cache): **22.10 ms**; warm batch: **17.30 ms**; completely cold Node process (including V8 JIT warmup of Three.js geometry classes on fish #1): **165.84 ms** (66 ms on fish #1 alone).
  - Shared outline materials across 40 fish: **5** unique cached materials.

## 5. Screenshots Captured
All screenshots saved in `research/evidence/screenshots/dev/`:
- **v1 (initial):** `E02_v1_lineup.png`, `E02_v1_close.png`, `E02_v1_side.png`
- **v2 (bucketing & bug fixes):** `E02_v2_lineup.png`, `E02_v2_close.png`, `E02_v2_side.png`
- **v3 (final & pose verification):** `E02_lineup.png`, `E02_close.png`, `E02_side.png`, `E02_pose_walk.png`, `E02_pose_attack.png`, `E02_pose_scared.png`, `E02_pose_dead.png`

## 6. Visual Iteration Notes
1. **v1 → v2 (major visual & budget overhaul):**
   - *Observed bad in v1:* Fin-hands and right cheek fins rendered black/inverted because `scale: [-1, 1, 1]` flipped triangle winding; tank top cylinders clipped straight through curved puffer/bouncer torsos; protruding throat spheres created ragged pale blobs under chins; tough bouncer eyebrows slanted upward (`/\`) looking worried instead of angry (`\/`); shoe sole rims produced sharp outline spikes; hair bun sat too low; triangle counts were 3,796–4,798 (way over 2,500).
   - *Changed in v2:* Replaced negative scaling with positive-scale symmetric YZ-plane fins and verified signed-area outward winding; built `sculptedLatheBuckets` to color tank tops, shirt stripes, belts, sleeves, shorts, socks, bellies, and beveled shoe soles directly on continuous welded-normal meshes (eliminating all clipping and sole outline spikes); flipped brow Z-rotation sign (`\/` angry, `/\` scared); raised and reshaped hair bun + bow; cut sphere/lip/shoe tessellation to bring counts to 2,104–2,514.
2. **v2 → v3 (polish, pose check, & performance):**
   - *Observed in v2:* `police` was 14 triangles over budget (2,514); tough bouncer shoulders looked slightly squared at 8 radial segments; head cheeks had minor polygonal facets at 12 segments; hat-wearing police dorsal fin poked high against the cap rim; blonde hair crown on puffer had slight forehead edge clipping; continuous `uScale` multiplied into `outW` was defeating `toon.js`'s `outlineMaterial` cache; cold 20x creation was 242 ms.
   - *Changed in v3:* Bumped head to 14 segments with softer snout envelope and arms to 10 segments with extra rounded shoulder bevel; tucked dorsal fin lower/back behind hats; tightened hair crown placement; trimmed police cap & shoe radial counts so max triangles across all archetypes is 2,418; switched to discrete outline widths (5 shared materials total); implemented flat `Float32Array` template caching (`getMeshTemplate`/`instantiateTemplate`) + allocation-free Catmull-Rom profiles, cutting browser 20x creation to 67.5 ms (18.5 ms warm/fresh-seeds).
   - *Pose checks (`E02_pose_walk.png`, `E02_pose_attack.png`, `E02_pose_scared.png`, `E02_pose_dead.png`):* Confirmed contralateral arm/leg stride, forward punch with torso twist, raised panic arms + wide O-mouth, and flat-on-back dead pose with X-eyes and lolling pink tongue — zero detached limbs or joint gaps.

## 7. Failed Attempts & Known Issues
- **Failed attempt 1 — Separate overlay primitives for clothes & bellies:** Overlaying cylinders/spheres for tank tops, sleeves, and throat patches caused visible z-fighting and clipping on rounded archetypes (`round_puffer`, `tough`) and blew the triangle budget (>4,000 tris). Replaced completely by welded-normal triangle bucketing.
- **Failed attempt 2 — Calling `toon.js` `mergeColored` inside cold `getMeshTemplate`:** Initially wrapping `mergeColored` per template still left cold Node 20x timing at ~197 ms due to per-part cloning and discarded vertex-color arrays. Switching template construction to direct `Float32Array` transforms lowered Node fresh-seed 20x to 22.1 ms and Chromium first-batch 20x to 67.5 ms.
- **Known minor issues:**
  - `faceMesh` intentionally omits an inverted-hull outline child (relying on built-in dark eye-socket rims and lip crease geometry) so BackSide hulls never obscure tiny white eye glints or dead X-eyes.
  - Tank-top neckline edges follow the 12-segment torso quad boundaries, producing a slight polygonal step at extreme close-up (`E02_close.png`, `tough#4`), though it reads cleanly at gameplay distances.
  - A completely cold Node.js process still takes ~166 ms for the very first 20 mixed fish (~66 ms on fish #1 due to initial V8 JIT compilation of Three.js geometry primitives), while in-browser first-batch timing is 67.5 ms and all subsequent 20-fish batches are ~18–22 ms.
  - `tools/shot.mjs` logs a benign `404` for `/favicon.ico` on `model-viewer.html` (unrelated to `FishModel.js`; zero JS errors or warnings).
