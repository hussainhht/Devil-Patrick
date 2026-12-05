# Visual Quality Report

**Status: AI self-assessment by the lead (Claude Opus 5.5).** It was formed by looking at real screenshots of the running game, not by reading code.
No human has rated the visuals. The auditor scores them independently on the frozen rubric:
`audit/INITIAL_QUALITY_ASSESSMENT.md` (AC-02) and `audit/FINAL_QUALITY_ASSESSMENT.md` (final gate).

## Evidence

| Stage | Screenshots |
|---|---|
| Pre-pivot prototype (13:46–14:03Z; design later replaced) | `evidence/screenshots/dev/first_*`, `patrick_v1_*`, `patrick_v2_*`. These show the replaced character design and stay only as local evidence (`dev/smoke_*` were overwritten by later runs) |
| Original-design pivot iterations | `evidence/screenshots/dev/ip_pivot/` (pivot, pivot2, pivot3; player_v3) |
| Fish model iterations (Gemini, T-007) | `evidence/screenshots/dev/E02_v1_*`, `E02_v2_*`, `E02_*` |
| First playable test run (cp-03 era) | `evidence/screenshots/test-runs/2026-12-05T14-22-02-960Z/` |
| Final candidate test run | `evidence/screenshots/test-runs/2026-12-05T15-49-54-798Z/` (incl. UI screens) |
| Final fixed viewpoints (production build) | `evidence/screenshots/final/final_{street,homes,dunes,crowd}.png` |
| Sand / lighting tuning before–after | `evidence/screenshots/dev/visual-tuning/{before,after}_*.png` |
| Camera fix before–after | `evidence/screenshots/dev/regressions/{prefix,regressions}_camera_against_buoy.png` |
| Soak crowd samples | `evidence/test-outputs/soak_final/soak_crowded_{1,2,3}.png`, `soak_end.png` |
| Gameplay video (48 s, WebM) + extracted frames | `evidence/recordings/gameplay_2026-12-05T16-02-03-805Z.webm`, `recordings/frames/` |

## Phase 6 review (final build)

| Area | Assessment | Changes made after looking at screenshots |
|---|---|---|
| Character appearance | The player reads clearly at gameplay distance: orange sea-star body, red wrestling mask, boxing gloves, trunks, boots, toon outline. From behind, the mask top reads as a pointed red hood, so the star silhouette is less obvious from the default camera | Pivot to the original design (LOG-014). Smile and brows fixed (BUG-002). Devil mode adds horns, a tail and a darker mask |
| Fish citizens | 6 citizen body types plus tough and police variants, with clothing, accessories and expressions. Strong variety in crowds (soak_crowded, final_crowd). Expressions change on notice, scare and anger | Guard against one accessory combination (IP). Expressions now update on alarm and de-aggro (CR-014) |
| Environment | Coherent cartoon town: 3 hero houses (urchin dome, striped lighthouse/buoy house, conch shell) plus generic buildings, road with markings, fences, mailboxes, benches, bus stop, coral trees, kelp, grass, rocks, shells. The edge ridge hides the map boundary | Two-sided fitted signs (BUG-109). Coral/rock collider heights now match visuals on dunes (CR-004) |
| Lighting | Hemisphere + one shadowed sun, animated caustics, god rays, fog. Without tone mapping, bright surfaces clipped. The sand was close to white | Lights toned down at the pivot. Final pass: warmer sand multiply and 25 % weaker terrain caustics (before/after shots) |
| Materials / textures | Toon gradients (3–5 bands), canvas textures (sand, road, shell, trunks, caustic sky). Consistent flat-cartoon style | – |
| Animation | Procedural: idle boxer stance, walk/run cycles, jump/land squash, 3-hit punch combo, spin, belly slam, hurt, death fall with bounce and settle; fish walk, flee, notice, strike and fall | No keyframe assets. Transitions are code-blended and occasionally stiff (no IK, no foot planting) |
| Camera | Smooth follow, collision pull-in, shake, FOV kick on run and devil. The final fix stops it from entering walls (BUG-106). Up against a wall the view becomes a close top-down look at the ground, with the player hidden: usable but not pretty | BUG-106 fix + player hiding at < 1.9 m |
| Visual consistency | One style throughout: outlines, toon bands, saturated palette. The DOM UI matches (Luckiest Guy / Fredoka, ink outlines) | – |
| User interface | Title, menu, controls/settings/credits panels, HUD (HP, Devil Meter, Heat tridents, score, combo, KO count, timer, challenges), toasts, game-over stats. Keyboard focus ring added. The challenge panel is large and covers part of the left view | Toast de-duplication and placement. Controls panel fits 1280×720 (BUG-108) |
| Effects | Blood bursts (stretched droplets) and ground splats, impact flashes, comic words (POW!, K.O.!), dust, bubbles, devil fire aura, screen shake, hit-stop | Fire emission is now frame-rate independent (CR-006) |

## Remaining visual weaknesses (not fixed)

1. The camera view when pressed against a wall is functional but unattractive (close top-down ground view).
2. The player's back silhouette (pointed red hood) hides the star shape from the default camera angle.
3. Animations are procedural and lack weight transfer and foot planting. Attack wind-ups are short.
4. The challenge list covers about 17 % of the screen width on the left. It cannot be collapsed.
5. With no tone mapping, highlights can still clip in very bright spots (caustic peaks on light materials).
6. Crowds of 50+ NPCs drop below 60 fps (see PERFORMANCE_REPORT), which affects smoothness more than looks.
