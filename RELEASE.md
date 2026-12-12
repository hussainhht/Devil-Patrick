# Devil Patrick

## Release notes

Restore three district beacons in the expanded Coral Row or explore The Dark under luminous towers. Choose morning, afternoon, dusk or night. Defeat the Tide Regent, break the shield by clearing the guards, then finish the fight and replay. Infinite Play cycles through raids with recovery breaks and records by map and difficulty.

Hard adds faster patrol bubbles and stronger opposition. Watch the marked lane, move clear or jump. Tanks telegraph ground attacks, flankers circle and rush, and elites rally other enemies. Dash with C and dodge with R, or use the touch buttons. Both moves are available to new players.

## Local progression

The Dark opens at 40 XP in either mode. The Reef Pass keeps the original automatic unlocks at 100 and 300 XP. Preview and claim Rose Knight at 75, Baron Brine at 200, Kelp Scout at 350 and Orbit Acorn at 550. Each skill costs one point. Nine points are available from 50 through 900 XP across Movement, Combat and Survival. No payments, account or expiry.

Existing browser saves retain XP, skins and purchased perks on the same origin. When storage is blocked, progress lasts for the session. A save on GitHub Pages does not transfer to itch.io.

## Verification

Run from the repository root after `npm ci` with Chrome available. Keep development evidence outside the original research directory.

```powershell
npm.cmd run test:unit
npm.cmd run build -- --outDir=dist/pages
foreach ($suite in 'smoke','gameplay','regressions','ui-screens') {
  node "tests/e2e/$suite.mjs" dist/checks
}
node tests/e2e/audio-check.mjs
node tests/e2e/audio-visibility.mjs
powershell.exe -NoProfile -File tools/itch.ps1
node tests/e2e/itch.mjs
```

The ZIP test serves the archive at a nested path and refreshes the page screenshots. Automated browser checks cover both Mission victories, replay, four Infinite waves, both difficulties, lighting, unlocks, saves, movement, mobile layouts and an embedded frame with storage blocked. Touch was emulated in Chrome on Windows. Physical mobile performance and the itch.io host still need verification.

## itch.io handoff

Use only `artifacts/devil-patrick.zip` as HTML5. It has 36 entries, root index.html and relative assets. Enable fullscreen and a 16:9 frame at 1280×720 or 960×540. Requires WebGL 2.

Use the [page description, controls, credits and disclosures](release/itch.md) and [cover](release/cover.png). Suggested gallery order is [Coral Row](release/road.png), [The Dark](release/dark.png), [Regent](release/regent.png), [Reef Pass](release/pass.png) and [Skill Tree](release/tree.png). See the [asset and name review](release/audit.md) for provenance and title risk.
