# Coral Row Rumble · RC checklist

Base b5394a4 on t3/devil-patrick-itch-release-candidate. Preserve research history. Integrate through a pull request only.

- [x] Inspect combat, model, town, licences and working title
- [x] Implement local profile and validation tests
- [x] Integrate skins, skills, audio, hazards and pearl route
- [x] Test keyboard, browser saves, rewards, difficulty and ZIP
- [x] Capture screenshots, review credits and draft itch copy
- [x] Commit RC on isolated branch
- [ ] Merge through GitHub after required checks and verify Pages online
- [ ] Dot verifies artifact and publishes separately on itch.io

## Release notes

The public game is now Coral Row Rumble. Two pedestrians and a five-pearl healing route bring the existing street into play from spawn. Map bounds are unchanged. J punches and K/L turn the camera without mouse capture. Audio now ducks music for major cues and limits repeated effects.

The menu offers four live skin previews, including a round Pink Jelly with side gills. Normal retains close combat. Hard adds a locked patrol lane, an incoming bubble, a timed jump prompt and recovery. A KO pays 10 XP on Normal or 15 on Hard. Each challenge pays 20 XP. A full pearl route pays 50 XP. Rewards arrive automatically up to 400 XP. Spend the four points on two branches for sprint speed, jump height, health and regeneration. Saves are local to the current browser origin. The new title has separate save keys from the experiment.

## Rebuild and verify

Use Node 22, npm, Windows PowerShell, tar and installed Chrome. Run from the checkout root.

```powershell
npm.cmd ci
npm.cmd run test:unit
npm.cmd run build -- --outDir=dist/pages
powershell.exe -NoProfile -File tools/itch.ps1
node tests/e2e/itch.mjs
node tests/e2e/gameplay.mjs dist/qa gameplay
node tests/e2e/regressions.mjs dist/qa regressions
node tests/e2e/audio-check.mjs
node tests/e2e/audio-visibility.mjs
```

Use separate output directories so the default Pages build does not clear the local ZIP. The ZIP test extracts into a fresh folder, serves only its entries under a nested URL and refreshes the listing images. The cover uses the in-game camera and title font. The patrol screenshots stage a stationary officer using the existing simulation test API.

## Handoff

Upload only `dist/coral-row-rumble.zip` as HTML5. Use a 16:9 embed (1280×720 or 960×540) with fullscreen available. Use [page copy and disclosures](release/itch.md), [cover](release/cover.png), [street](release/road.png), [preview](release/jelly.png), [warning](release/warning.png), [bubble](release/bubble.png) and [menu](release/menu.png). See the [asset review](release/audit.md). The title review is preliminary. WebGL 2 is required. Testing covered Chrome on Windows, including an embedded frame. Physical mobile devices and the live itch host remain unverified.
