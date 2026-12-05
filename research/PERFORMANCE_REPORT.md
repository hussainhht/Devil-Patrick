# Performance Report

**Build measured:** the production build (`vite build`) of the game code frozen at commit `ce6a8da`. The bundle hash `index-01cdXtmz.js` is identical
on every rebuild up to the final HEAD, because later commits changed only tests and documents.
**Machine:** Windows 11 Home, AMD Ryzen 7 5700U with integrated Radeon graphics, 15.3 GB RAM.
**Browser:** Google Chrome 158 run headless by Playwright 1.65.2. WebGL goes through ANGLE/D3D11 on the real GPU, with vsync at 60 Hz.
**Viewport:** 1280×720, pixel ratio 1, quality "high" (shadows on, 2048² shadow map).
**Limitation:** all numbers come from **one** mid-range laptop. Low-end devices, other browsers and high-DPI displays were not measured.

Raw data is in `evidence/performance-data/` and `evidence/test-outputs/`.

## 1. Summary

| Metric | First playable (P01, dev server, cp-03 era) | Final (production build) | Source |
|---|---|---|---|
| Average FPS, normal play (vsync on) | 60.0 | **60.0** | P01 / P02 |
| Frame time p50 / p95 / p99 / max (ms) | – / 16.9 / 17.2 / 17.4 | **16.7 / 17.0 / 17.3 / 18.7** | P01 / P02 (30 s) |
| Uncapped FPS, normal play (vsync off) | not measured | **94.2** (p50 9.4 ms) | P03 |
| Uncapped FPS, 56 NPCs fighting | not measured | **56.4** (p50 16.8 ms) | P03 |
| Draw calls / triangles per frame (incl. shadow pass) | 264 / 513k | 248 / 505k | P01 / P02 |
| JS heap, normal play | 47 MB | 37.5 MB | P01 / P02 |
| Load to playable (page load -> `__READY__`) | 5.3 s (dev server) | **3.4 s** | P01 / P02 |
| World + model build time (JS) | – | 0.98 s | P02 `buildTimeMs` |
| Build size | – | 7.2 MB total: music 6.45 MB, JS 752 kB (204 kB gzip), CSS 27 kB, fonts 0.11 MB, SFX the rest | `performance-data/build_ce6a8da_files.tsv` |

At 60 Hz with vsync the game holds a steady 60 fps in normal play. With vsync off, normal play runs at about 94 fps, so there is about 1.5×
headroom on this machine.

## 2. Five-minute soak (AC-02 condition 4)

`tests/e2e/soak.mjs` ran 300 s on the production build (`evidence/test-outputs/soak_final/soak.json`), from 15:52:11 to 15:57:17Z.
A seeded bot played in real time:
- 119 punch bursts, 44 spins, 24 jump-slams, 75 jumps;
- 10 Devil Mode activations;
- 53 defeats (8 citizens, 2 tough, 43 police) and Heat 5.

Three times during the run (at 60 s, 150 s and 240 s), 20 extra NPCs were spawned around the player.

| Result | Value |
|---|---|
| Frames | 17,643 |
| Average FPS | 58.8 |
| Frame time p50 / p95 / p99 / max | 16.7 / 17.0 / 33.3 / 133.3 ms |
| Frames > 50 ms | 6 (0.03 %) |
| Crowded samples, p95 frame time | 17.0 ms (44 NPCs), 16.9 ms (77 NPCs), 16.9 ms (97 NPCs) |
| Max simultaneous NPCs / particles / blood decals | 97 / 209 / 160 (decal cap) |
| Page errors / console errors | 0 / 0 |
| Final state | playing (the player never died: 0 restarts) |

p99 at 33 ms means 1 % of frames missed one vsync. This happened with 77–97 NPCs, which is far above normal play (16–30 NPCs).
The worst frames (> 50 ms) coincide with bursts of 20 spawns. The JS heap rose from 37 MB to 79–97 MB as the NPC count went from 30 to 97.
The leak probe below shows that this growth is live NPC data, not a leak.

## 3. Memory / leak probe

`tests/e2e/leak.mjs` ran 10 cycles of the following (`evidence/test-outputs/lead-dev/011_leak_probe_dev.json`, Chrome with `--expose-gc`):
- spawn 30 fish;
- defeat them all with a full attack (blood, decals, comic text, sounds);
- simulate 8 s;
- restart the run;
- force GC and measure.

| Sample | JS heap (MB) | GPU geometries | Textures | NPCs |
|---|---|---|---|---|
| baseline (fresh run) | 35.44 | 136 | 15 | 16 |
| after cycle 1 | 50.65 | 137 | 19 | 16 |
| after cycle 2 | 50.86 | 137 | 19 | 16 |
| after cycle 10 | 51.19 | 137 | 19 | 16 |

GPU geometry and texture counts return to the same value after every cycle, so there is no GPU resource leak. Heap growth from cycle 2 to cycle 10 is 0.33 MB.
That is within noise; the pass threshold is 3 MB. The +15 MB from baseline to cycle 1 is a one-time cost of first use: FX pools, decoded audio and comic text textures.
It was not investigated further.

## 4. Where the frame time goes

Triangle breakdown, from `evidence/performance-data/P02_perf_final_dist.json`, normal view:
- props 115.6k + their outlines 84.5k;
- terrain 45k;
- tower houses 23.7k ×2;
- player 16.9k + outline 8.9k;
- each fish 2.2–2.4k.

Outlines (inverted hull) roughly double the triangle count of the objects that have them.

**Bottleneck: draw calls per NPC.** Each fish has about 9 meshes (body parts for animation) plus outlines and shadow-pass draws, about 10 draw calls in all.
With 56 NPCs the frame has 666 draw calls, and the uncapped frame rate falls to 56 fps. Normal play has 16–30 fish and stays at a steady 60 fps.

**NPC spawn cost:**
- Spawning 10 fish costs 8–13 ms on the next frame: geometry upload of about 90 new geometries, measured after the shader warm-up.
- Before the warm-up, the first appearance of a new fish type cost a 41–107 ms frame (shader compilation). The warm-up was added in ce6a8da.
- The warm-up was not A/B-measured on its own. After it, a probe showed 0 new shader programs when fish spawn.

## 5. Optimisations made

| Change | Effect (measured where possible) |
|---|---|
| Merged vertex-coloured static geometry + InstancedMesh props (from the first build) | About 250 draw calls for the whole town |
| FX instance buffers upload only the live range, and nothing when idle (CR-012) | Removes ~90 KB per frame of buffer uploads when no particles are alive; not separately benchmarked |
| Per-frame allocations removed in NPCManager / NPC / camera (CR-012) | Less GC churn; not separately benchmarked |
| Shader warm-up at boot | No shader compiles mid-run (0 new programs after spawns) |
| Corpse cap 24, decal cap 160, particle pool 900 | Bounded memory in long sessions (R12, soak) |
| Pixel ratio capped at 1.5; quality presets low/medium/high | `low` turns shadows off (0.8 pixel ratio); not benchmarked |

## 6. Not optimised (candidates)

- Share fish geometry per archetype, or merge fish body parts into a skinned mesh. This would cut spawn uploads and draw calls in crowds.
- Distance LOD: drop outlines and shadow casting for far NPCs and props.
- Code-split the 752 kB JS bundle (Vite warns about it). Load time is acceptable (3.4 s), so this was not done.
- Not measured: CPU/GPU utilisation percentages, because Chrome headless does not expose them. GPU memory and battery impact were not measured either.
