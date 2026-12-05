# E01 · Devil Patrick audio

Chrome played all 27 named cues. Nine use Kenney Ogg files and 18 use procedural synthesis. The nine copied files occupy **61,928 bytes (60.48 KiB)** under `public/audio/sfx/`. Their SHA-256 hashes match the vendor originals.

## Sound inventory and copied files

Every filename below identifies one copied file. The footsteps, impacts and falls come from Kenney Impact Sounds 1.0. The three UI clips come from Kenney Interface Sounds 1.0. Both packs carry CC0 licenses.

| Sound | Source or synthesis technique | Copied bytes |
| --- | --- | ---: |
| footstep | `footstep_snow_002.ogg`, a soft crunch for sand | 7,694 |
| footstep_road | `footstep_concrete_001.ogg` | 6,308 |
| jump | Procedural rising triangle slide with a short air puff | |
| land | Procedural low sine thump and falling bandpass noise | |
| whoosh | Procedural upward sweep of bandpass noise | |
| whoosh_heavy | Procedural downward noise sweep with a pitched low tail | |
| punch | `impactPunch_medium_000.ogg` | 8,800 |
| punch_heavy | `impactPunch_heavy_003.ogg` | 10,029 |
| slam | Procedural sub-bass drop, sand burst and delayed second thump | |
| spin | Procedural three overlapping noise sweeps across 590 ms | |
| splat | Procedural wet noise transient and four falling droplet pitches | |
| body_fall | `impactSoft_heavy_001.ogg` | 6,689 |
| scream | Procedural upward pitch break, fast vibrato and two open-vowel resonances | |
| yelp | Procedural short, high bent reed tone through bright vowel formants | |
| gasp | Procedural rising inhalation hiss followed by a voiced squeak | |
| police_whistle | Procedural pair of beating sine tones, sounded twice | |
| baton_hit | `impactWood_medium_002.ogg` | 6,607 |
| player_hurt | Procedural falling low vowel with rounded formants | |
| devil_on | Procedural rising bass, opening noise sweep and low growling vowel | |
| devil_off | Procedural descending triangle glide and receding noise | |
| combo | Procedural rising sine blip with a short octave overtone, scaled by playback rate | |
| challenge | Procedural four-note major arpeggio with bell overtones | |
| ui_click | `click_002.ogg` | 4,275 |
| ui_hover | `tick_001.ogg` | 4,497 |
| ui_back | `back_002.ogg` | 7,029 |
| game_over | Procedural four descending brass-like notes ending on a pitch sag | |
| bubble | Procedural short upward sine chirp | |

The music streams the existing `daily-beetle.ogg` for the menu and `carefree.ogg` for the game. The tracks are by Kevin MacLeod and licensed under CC BY 4.0. Attribution is in `public/audio/music/CREDITS.txt`.

## Game API

Import `AudioEngine`, `SOUND_NAMES` and `synthesize` from `src/audio/AudioEngine.js`.

| Call | Behavior |
| --- | --- |
| `new AudioEngine()`, `await init()`, `ready` | Construction is silent. Call init from a gesture. Concurrent calls share initialization. The context, compressor and gain buses become available before the background sample loads finish. |
| `setVolumes({ master, music, sfx })`, `setMuted(bool)`, `muted` | Partial volume updates accept 0–1. The SFX slider also controls the underwater bed. Master defaults to 0.85. Music has a 0.20 gain trim, approximately −14 dB relative to the SFX bus. |
| `setPaused(bool)` | Duck music to 35%, silence the ambient loop and its bubbles, and keep one-shots available for UI feedback. |
| `setListener(pos, forward)`, `play(name, opts)` | Position is in world meters. Horizontal forward determines left and right. Positional voices retain full gain through 4 m, then fall quadratically to zero at 45 m. Omitting position plays a centered cue. Volume and rate default to 1, with small random variation. Unknown names warn once. |
| `playMusic('menu' / 'game' / null)` | Loop each track through a media element. Fade over 1.5 s once the incoming stream starts. Passing null fades out and pauses playback. |
| `setMusicMood('normal' / 'devil' / 'danger')` | Devil rolls off frequencies above 1.55 kHz and slows playback to 96.3%. Danger adds a quietly pulsing bass tone. Normal restores the base arrangement. |
| `startAmbience()`, `stopAmbience()` | Loop filtered noise with a slow cutoff oscillation and randomized bubble blips. Both operations are idempotent. |
| `update(dt)`, `getDebugInfo()` | Reclaim ended voice connections. Debug info includes context state, decoded sample count, failed cue names, active one-shots and accepted play count. |
| `synthesize(ctx, destination, name, when, opts)` | Schedule a procedural cue on a live or offline context and return its duration in seconds. Sample names return zero. The live engine uses separate procedural fallback recipes for pending or failed samples. |

One-shots share 24 slots. At capacity a new cue is dropped. Per-name cooldowns range from 45 ms for ordinary cues to 800 ms for the game-over phrase. Master compression follows the mix. The game chooses the mood, including the heat threshold for danger.

## Verification

Run `node tests/e2e/audio-check.mjs` from the project root. The script starts Vite on an available port, opens `tools/audio-test.html` in headless Chrome and enables audio with a real button click. For listening, open the same page through Vite and use the individual cue buttons, music selectors and ambience controls.

The test plays the full cue list through the live engine. It renders six seconds of mono audio at 32 kHz for each procedural cue, checks every sample for finiteness, checks peak amplitude above 0.01 and checks that the audible tail fits the stated duration. It exercises both music streams, the crossfade, pause, mute, spatial gain, panning, voice limits and a deliberately corrupted punch sample. The JSON records that intentional failure separately under `fallback`.

```json
{
  "ok": true,
  "errors": [],
  "chrome": "158.0.8127.89",
  "live": {
    "contextState": "running",
    "loadedSamples": 9,
    "failedSamples": [],
    "activeVoices": 5,
    "playedCount": 27
  },
  "offline": {
    "jump": {
      "seconds": 0.21,
      "peak": 0.3592
    },
    "land": {
      "seconds": 0.18,
      "peak": 0.6133
    },
    "whoosh": {
      "seconds": 0.19,
      "peak": 0.2821
    },
    "whoosh_heavy": {
      "seconds": 0.31,
      "peak": 0.4663
    },
    "slam": {
      "seconds": 0.68,
      "peak": 0.8451
    },
    "spin": {
      "seconds": 0.59,
      "peak": 0.2903
    },
    "splat": {
      "seconds": 0.212,
      "peak": 0.5337
    },
    "scream": {
      "seconds": 0.52,
      "peak": 0.6929
    },
    "yelp": {
      "seconds": 0.18,
      "peak": 0.5546
    },
    "gasp": {
      "seconds": 0.223,
      "peak": 0.5227
    },
    "police_whistle": {
      "seconds": 0.37,
      "peak": 0.2748
    },
    "player_hurt": {
      "seconds": 0.26,
      "peak": 0.6096
    },
    "devil_on": {
      "seconds": 1.08,
      "peak": 0.7845
    },
    "devil_off": {
      "seconds": 0.62,
      "peak": 0.4438
    },
    "combo": {
      "seconds": 0.16,
      "peak": 0.4718
    },
    "challenge": {
      "seconds": 0.825,
      "peak": 0.457
    },
    "game_over": {
      "seconds": 1.77,
      "peak": 0.6176
    },
    "bubble": {
      "seconds": 0.095,
      "peak": 0.3685
    }
  },
  "spatialAndLimits": {
    "culled": true,
    "retriggerLimited": true,
    "rightPan": 1,
    "fullGainAt4m": true,
    "voiceCap": 24
  },
  "musicAndAmbience": "both tracks played, crossfade overlapped, danger and devil moods, pause, mute and stop passed",
  "fallback": {
    "failedSamples": [
      "punch"
    ],
    "peak": 0.5211
  },
  "missingContext": {
    "ready": false,
    "played": 0
  },
  "rejectedContext": {
    "ready": false,
    "played": 0
  }
}
```

## Limitations and development notes

- Verification covers Chrome on Windows. Listening on speakers or headphones, device-specific loudness and the mix during a full game session remain unverified. The −14 dB figure is a bus setting. Perceived loudness depends on the tracks and concurrent effects.
- Stereo positioning uses listener orientation and distance. It omits occlusion, reflections and Doppler. A one-shot stays at its emission position while the listener moves.
- The first inventory search returned no clips because the vendor directory was ignored by the normal file search. Repeating the search with ignored files included found the packs.
- The first browser check passed its assertions, but the dry transform reached 1.0779 before master compression. A subsequent run measured the variable sand transient on the slam at 1.0602. Both cues were trimmed and the complete check was rerun. Noise and live pitch variation change measured peaks between runs.
