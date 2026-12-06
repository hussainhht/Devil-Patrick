# Third-Party Notices

The [MIT License](LICENSE) in this repository covers only the original project materials that the copyright holder has the right to license (see the [License section of the README](README.md#license)). It does **not** apply to the third-party resources below, which stay under their own licences. This file summarises them. The authoritative licence texts are in [`public/licenses/`](public/licenses/), and the shipped build includes the same texts.

Sources and verification details: [`research/ASSET_SOURCES.csv`](research/ASSET_SOURCES.csv).

## Music: Creative Commons Attribution 4.0

| Work | Author | Licence | Changes |
|---|---|---|---|
| "Carefree" | Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Re-encoded from MP3 to Ogg Vorbis (q2); metadata stripped. No other change. |
| "Daily Beetle" | Kevin MacLeod ([incompetech.com](https://incompetech.com)) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Re-encoded from MP3 to Ogg Vorbis (q2); metadata stripped. No other change. |

Files: `public/audio/music/` (see also [`CREDITS.txt`](public/audio/music/CREDITS.txt)). The MIT License does not apply to these tracks. Anyone who redistributes them must keep this attribution and the licence link.

## Sound effects: CC0 1.0

Kenney ([kenney.nl](https://kenney.nl)): "Impact Sounds", "Interface Sounds" and "RPG Audio". CC0 1.0 public domain dedication, credit optional and given here with thanks. The 9 `.ogg` files in `public/audio/sfx/` are unmodified copies. The full original packs are kept in `vendor-assets/kenney/` with their licence files. The remaining sound cues are synthesised in code and are original project work.

Licence texts: [Impact](public/licenses/Kenney-impact-sounds-CC0.txt), [Interface](public/licenses/Kenney-interface-sounds-CC0.txt), [RPG Audio](public/licenses/Kenney-rpg-audio-CC0.txt).

## Fonts

| Font | Licence | Copyright | Text |
|---|---|---|---|
| Fredoka (`@fontsource/fredoka`) | SIL Open Font License 1.1 | Copyright 2016 The Fredoka Project Authors | [Fredoka-OFL-1.1.txt](public/licenses/Fredoka-OFL-1.1.txt) |
| Luckiest Guy (`@fontsource/luckiest-guy`) | Apache License 2.0 | Copyright (c) 2010 by Brian J. Bonislawsky DBA Astigmatic (AOETI) | [LuckiestGuy-Apache-2.0.txt](public/licenses/LuckiestGuy-Apache-2.0.txt) |

## Code libraries

| Library | Licence | Use | Text |
|---|---|---|---|
| [three.js](https://threejs.org) r187 | MIT, Copyright (c) 2010-2026 three.js authors | Runtime (bundled) | [three.js-MIT.txt](public/licenses/three.js-MIT.txt) |
| [Vite](https://vite.dev) | MIT, Copyright (c) 2019-present VoidZero Inc. and Vite contributors | Build tool; a small preload helper is added to the bundle | [vite-MIT.txt](public/licenses/vite-MIT.txt) |
| [Playwright](https://playwright.dev) | Apache License 2.0 | Tests and tools only; not shipped | Installed from npm |

Other development dependencies installed through `npm install` keep the licences in their own packages.

## Agent skill files

`.claude/skills/threejs-*` are instruction-only Markdown files from [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) (commit `0e18186`), MIT, Copyright (c) 2026 CloudAI-X. They are development aids, not part of the game. The licence text is in [`.claude/skills/THREEJS_SKILLS_LICENSE.txt`](.claude/skills/THREEJS_SKILLS_LICENSE.txt).

## Original work

All 3D models, textures, characters, buildings and the sky are generated procedurally by code in `src/`. No third-party model, texture or image files are used. The original brief asked for a well-known copyrighted cartoon character and its setting. Those were deliberately replaced with original designs, so no third-party character or franchise material is included (see [`research/REQUIREMENT_CHANGES.csv`](research/REQUIREMENT_CHANGES.csv)).

## Not covered by the MIT License

- Third-party items listed above.
- The names and trademarks of AI model providers and tools mentioned in the research records.
- Any rights in AI-generated output that the copyright holder does not hold. Whether and how copyright arises in AI-generated material differs between jurisdictions and is unsettled. This repository makes no claim about it. See the README.
