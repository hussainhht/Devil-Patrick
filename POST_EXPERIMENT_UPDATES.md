# Post-Experiment Mobile Compatibility and Deployment Updates

Codex (`gpt-6.2-sol`) implemented these changes after the academic experiment closed. The experiment's research evidence, statistics, costs, bug reports, conclusions, and Git history are preserved.

| Change | Reason |
|---|---|
| Pointer-based input detection, manual input selection, and independent touch pointers | Touch players can hold the analog joystick, drag to turn the camera, and attack together. Jump, Sprint, Star Spin, Belly Slam, Devil Mode, and Pause reuse the existing gameplay actions. Touch interruption clears movement and pending actions. |
| Responsive menus, HUD, challenge list, and on-screen controls | Controls remain reachable across screen sizes. The game uses dynamic viewport height and notch offsets. Portrait play offers a landscape recommendation. Settings offers fullscreen when supported. |
| Automatic graphics preset | Touch-first devices start with the existing Low preset for fewer particles, a smaller drawing buffer, and disabled shadows. Desktop-class devices start on High. Saved quality selections, NPC detail scaling, and adaptive resolution still apply. |
| Vite production base and GitHub Actions workflow | Local development runs at `/`. Production runs at `/Devil-Patrick/`. The workflow uses Node.js 22 and the existing lockfile, publishes only `dist/`, and includes the project MIT and third-party notices. |

## Distribution review

The shipped characters, models, textures, and scenery are procedural. The nine Kenney samples match the licensed CC0 originals byte for byte. Kevin MacLeod's two tracks retain CC BY 4.0 attribution and re-encoding notices. The build ships the font and library licences. See [Third-Party Notices](THIRD_PARTY_NOTICES.md).

A pattern scan of text blobs reachable from the public `main` branch and text files in `dist/` found no matches for common credential formats. Existing public research evidence includes workstation paths and archived terminal output. The original brief retains franchise references as part of the research record. Only the game files and licence notices are included in the Pages artifact. See the [archived terminal logs](research/evidence/terminal-logs/) and [original prompt](research/evidence/agent-outputs/000_original_human_prompt.md).

## Verification and limitations

- A clean `npm ci`, the Vite production build, all 74 existing unit tests, and all nine checks in the existing desktop UI browser suite passed.
- Desktop Chrome on Windows verified keyboard movement, mouse look and pointer lock, punches, pause, and resume. Chromium mobile emulation verified phone-sized portrait and landscape layouts, tablet-sized menus, three-finger move/look/attack, touch cancellation, every touch action, and switching between touch and desktop input with emulated hybrid capabilities.
- Every production file was served with matching content under `/Devil-Patrick/`. Chrome loaded the bundled fonts and decoded the sound effect samples. Physical phones and tablets, iOS Safari, and Android hardware performance remain unverified.
- WebGL 2 is required. Older browsers without Ogg Vorbis use synthesized effects and may have no music. Fullscreen availability varies across browsers. Vite reported its large-bundle advisory for the game bundle.
- GitHub Pages needs **GitHub Actions** selected as its publishing source. The [README](README.md#getting-started) records the activation and first-run steps.
