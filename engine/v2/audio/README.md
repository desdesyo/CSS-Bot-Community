# SOLO Engine V2 — Audio Engine

The audio subsystem is isolated from the renderer and simulation loop. It is enabled only after the player presses START, when the browser permits Web Audio playback. Four locally bundled CC0 blast layers now map to the M4, 9 mm pistol, AK-47 and SMG. The first-person arsenal also includes a standard combat knife, karambit and bayonet.

## Runtime contract

- One lazily-created Web Audio `AudioContext`; call `unlock()` only from a user gesture.
- Preload and decode assets before combat; playback never fetches or decodes.
- Event-driven API: call `play`, `startLoop`, `stopLoop`, `setListener` and `setAcousticZone` only when corresponding game events occur. No RAF, interval, polling, or render-loop integration.
- Reusable per-voice Gain / Filter / StereoPanner nodes. A fresh `AudioBufferSourceNode` is created for each one-shot because Web Audio sources are single-use.
- 16 global voices by default, with category quotas: weapon 6, movement 4, environment 2, combat 4.
- Priority-based voice stealing, distance culling, attenuation, left/right panning, short indoor low-pass filtering, and short duplicate-event suppression.
- Automatic weapons use one looping buffer voice. Release calls `stopLoop(id, 0.045)` to fade the loop; single-shot weapons use `play(id)`.
- Decoded cache is LRU-bounded to 24 MiB by default. Assets currently used by active voices are not evicted.
- Diagnostics expose active voices, cache size, load/decode counters, rejected events, and voice stealing.

## Asset manifest

Register only real, licensed sound files. No placeholder or generated sounds are bundled.

```js
import { createAudioEngine } from './audio/audio-engine.mjs';

const audio = createAudioEngine({ config: { enabled: true } });
audio.registerMany([
  {
    id: 'rifle-loop',
    url: './audio/assets/weapons/rifle-loop.ogg',
    category: 'weapon',
    loop: true,
    volume: 0.72,
    priority: 95,
    maxDistance: 42
  },
  {
    id: 'footstep-concrete',
    url: './audio/assets/movement/footstep-concrete.ogg',
    category: 'movement',
    volume: 0.48,
    priority: 45,
    maxDistance: 18,
    dedupeMs: 90
  }
]);

// Call from the Start button / other trusted user gesture:
await audio.unlock();
await audio.preloadMany(['rifle-loop', 'footstep-concrete']);

// Weapon event adapter:
audio.startLoop('rifle-loop', { position: muzzlePosition });
audio.stopLoop('rifle-loop', 0.045);

// Movement event adapter (animation/step event, not per frame):
audio.play('footstep-concrete', { position: playerPosition });

// Camera/zone updates happen only on movement or zone transition:
audio.setListener(cameraPosition, cameraForward);
audio.setAcousticZone('indoor'); // or 'outdoor'

console.table(audio.getDiagnostics());
```

## Important integration boundary

The feature branch imports the module from `engine.js`, unlocks it from the START gesture, preloads all four firearm sounds asynchronously, and triggers the matching one-shot from the existing `fire()` event. A failed asset remains isolated: successfully loaded weapon sounds can still play and failed assets are retried on a later START. The stable rollback branch is unchanged; this work remains isolated in the feature PR. Weapon files are CC0 blast layers; reload mechanics, tails, footsteps, impacts and environment audio are not yet integrated.

## Tests

Run with Node.js:

```sh
node --test engine/v2/audio/audio-engine.test.mjs
```

The tests use a fake Web Audio implementation; they do not require a browser or audio device.
