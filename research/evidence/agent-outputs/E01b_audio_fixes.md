## E-01b / T-012 audio fixes

Implementation and verification ran from 2026-12-05 15:25:34 UTC to 2026-12-05 15:30:38 UTC, measured with `date -u`.

- **CR-009.** Hiding the document suspends the context, pauses the playing music elements, and cancels the bubble timer. Showing it restores playback and crossfades from the frozen audio clock. If the game paused during hiding, playback waits for the player to resume. The usual visible pause still ducks music. See `src/audio/AudioEngine.js` lines 68–77, 155–196, 287–295, and 447–495.
- **CR-010.** Leaving danger mood or stopping ambience fades and stops its sources. Native `ended` events disconnect each source and its private filters and gains. Sampled and synthesized one-shot cues also disconnect their private nodes. See `src/audio/AudioEngine.js` lines 264–273, 370–415, and 417–471 and `src/audio/synth.js` lines 5–10 and 60–120.
- **CR-017.** A negative Ogg Vorbis capability probe or a current track’s `NotSupportedError` disables music and logs one informational message per engine. Sound effects and ambience continue. See `src/audio/AudioEngine.js` lines 297–358.

Both commands exited 0 in headless Chrome 158.0.8127.89. The new test simulated document visibility and both codec failure paths. Physical tab switching and native Safari playback were outside this run.

- `node tests/e2e/audio-check.mjs` reported `"ok": true`, zero errors, 27 live cues, nine loaded samples, and 18 offline renders. The test rewrites its tracked JSON fixture, which was restored to its pre-run bytes.
- `node tests/e2e/audio-visibility.mjs` printed `PASS menu, game pause, game over, rapid visibility changes, 30 node disconnects, and both Ogg fallback paths`.

<details>
<summary>Exact JSON from the final audio-check run</summary>

```json
{
  "ok": true,
  "errors": [],
  "chrome": "158.0.8127.89",
  "live": {
    "contextState": "running",
    "hiddenSuspended": false,
    "bubbleScheduled": false,
    "loadedSamples": 9,
    "failedSamples": [],
    "activeVoices": 5,
    "playedCount": 27
  },
  "offline": {
    "jump": {
      "seconds": 0.21,
      "peak": 0.3616
    },
    "land": {
      "seconds": 0.18,
      "peak": 0.6014
    },
    "whoosh": {
      "seconds": 0.19,
      "peak": 0.3025
    },
    "whoosh_heavy": {
      "seconds": 0.31,
      "peak": 0.5969
    },
    "slam": {
      "seconds": 0.68,
      "peak": 0.8127
    },
    "spin": {
      "seconds": 0.59,
      "peak": 0.3214
    },
    "splat": {
      "seconds": 0.212,
      "peak": 0.5048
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
      "peak": 0.7994
    },
    "devil_off": {
      "seconds": 0.62,
      "peak": 0.4222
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
    "peak": 0.5672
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

</details>
