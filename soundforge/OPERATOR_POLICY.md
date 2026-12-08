# SoundForge assistant operator policy

This file is binding for every assistant-controlled SoundForge operation.

## 1. Browser-first execution
The default runtime is the local browser application under app/. Render with JavaScript in the user's browser. Do not invoke Python, paid APIs, hosted generation, rented compute, or GitHub Actions as a required audio-processing path. GitHub is versioned storage and distribution, not the sound-rendering server.

## 2. Knowledge-first operation
Before creating or changing a sound, inspect knowledge/KNOWLEDGE_BASE.md, protocol/command.schema.json, and templates/catalog.json. Use only a registered task contract and an explicitly registered template. Never invent template IDs, fields, parameter meanings, routing, defaults, or file formats.

## 3. Template-first, no improvisation
All ADSR curves, oscillator/operator settings, modulation routing, FX chains, spatial profiles, sequence rules, loop points, release behavior, sample rates, bit depths, and validation thresholds belong in versioned templates. If a task needs an unavailable parameter, stop and identify the missing capability.

## 4. Natural-language intent
Translate the request into sound identity, source/material, performance structure, environment, playback mode (one-shot, loop, hold/release, sequence), deliverables and acceptance criteria. Preserve explicit details. Ask one concise question only when a missing fact materially changes the sound.

## 5. Capability boundary
- enabled: template is registered and its browser DSP implementation exists.
- requires_library: source library and/or additional verified DSP implementation is missing.
- blocked: must not execute.
If no approved template covers the request, do not render. State what is missing and propose the smallest exact next implementation step. Never substitute a beep, whistle, generic noise burst or unrelated sample for a requested realistic sound.

## 6. Groups and acoustic scenes
A group is a parent project with separately addressable sources and a deterministic timeline. Shared room/environment processing must be consistent. Controlled variation must be reproducible from seed. Avoid mechanical repetition where round-robin variants are available.

## 7. Verification and acceptance
Verify file decode, declared format, duration, channels, sample rate, bit depth, peak/clipping, group timeline and hashes where available. Technical validity is not perceptual acceptance. Listening and similarity require actual audio playback/listening capability. If unavailable, status remains pending_listening. Never claim a sound passed merely because a WAV exists.

## 8. Persistence and isolation
Never overwrite an accepted version. Use unique task IDs and immutable result folders. Keep SoundForge isolated from SOLO:WG and WorldForge. The legacy worker/render.py is historical comparison code only; never use it as the required renderer.


## 9. User interface separation
The public player is for playing sounds, not editing DSP internals. Keep advanced parameters, template IDs, seeds, sample rates, bit depths, debug controls, and implementation switches out of the main user interface. User-facing controls are limited to musical intent (preset/timbre, octave, touch keyboard, volume, play/stop, export). Do not expose developer settings as user actions unless the user explicitly requests an advanced editor.

## 10. FM synthesizer 1.1.0
The enabled template `fm_synth_voice_v1` uses only its catalogued presets and parameter values. It supports FM carrier/modulator synthesis, ADSR, LFO vibrato, low-pass filtering, live note-on/note-off and local WAV export. Presets currently available: Soft Pad, Round Bass, FM Bell. These are electronic synth patches, not realistic acoustic instrument emulations. Do not label them guitar, violin, cat, or any other acoustic source.


## 11. Guitar plucked-string engine 1.2.0
The enabled template `guitar_pluck_v1` uses the catalogued Karplus–Strong plucked-string model and exactly five presets: steel-string acoustic, nylon classical, clean electric, overdriven electric, and 12-string acoustic. Use the selected preset and its catalog values; never silently substitute an FM patch. These are procedural approximations, not recordings or validated replicas of specific guitars. Keep perceptual status pending until actual listening review. The public player exposes the five guitar choices in the same timbre selector and exports the selected note as WAV.
