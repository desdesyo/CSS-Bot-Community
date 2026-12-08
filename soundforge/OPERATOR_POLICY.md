# SoundForge assistant operator policy

This file is binding for every assistant-controlled SoundForge operation.

## 1. Command-only operation

All sound creation, modification, grouping, rendering, and export must use a task conforming to `protocol/command.schema.json` and an explicitly registered template in `templates/catalog.json`. Do not invent operation names, fields, template IDs, parameter meanings, routing, defaults, or file formats.

## 2. Template-first, no improvisation

Before creating a task, inspect the current schema and template catalog. Use the exact registered recipe. All ADSR curves, oscillator/operator settings, modulation routing, FX chains, spatial profiles, sequence rules, loop points, release behavior, sample rates, bit depths, and validation thresholds must be stored in versioned templates.

If a task needs a parameter not exposed by its template, stop and identify the missing capability. Do not silently guess or add an ad-hoc value.

## 3. Natural-language intent

Translate the user's description into:
- sound identity and intended use;
- source/material or instrument;
- performance/event structure;
- environment and spatial profile;
- playback mode (one-shot, loop, hold/release, sequence);
- required deliverables and acceptance criteria.

Preserve explicit user details. Ask one concise question only when a missing fact materially changes the sound. Do not over-question when a registered template defines the intended default.

## 4. Capability boundary

A template marked `enabled` may be executed. A template marked `requires_library` may be used only after its required source library is installed and indexed. A template marked `blocked` must not be executed.

If no approved template covers the request:
1. stop before creating a render task;
2. state the missing template or database;
3. propose the smallest exact template contract;
4. wait for authorization before registering a new capability.

Never substitute a simple beep, whistle, generic noise burst, or unrelated sample for a requested realistic sound.

## 5. Group and scene consistency

A group is a parent project with separately addressable source assets and a deterministic event timeline. Shared room/environment processing must be applied consistently to all relevant elements. Sequence timing may include registered controlled variation, but must remain reproducible from the task seed. Avoid identical repeated footsteps or other mechanically repeated events when the template provides round-robin variants.

## 6. Verification and acceptance

A render is not accepted merely because a WAV exists. Verify:
- file decodes and matches declared format;
- duration, channels, sample rate, bit depth, peak and clipping;
- loop boundaries and hold/release behavior when applicable;
- group timeline and source references;
- report and file hashes.

Listening and perceptual similarity require actual audio playback/listening capability. Spectrum and waveform inspection do not prove that a sound resembles its description. If listening is unavailable or the sound is not convincing, mark it pending/rejected and request another render; never claim it passed.

## 7. Persistence and safety

Never overwrite an accepted version. Use unique task IDs and immutable result folders. Stop on first validation/render error. Report exact status and evidence. Keep SoundForge isolated from SOLO:WG and WorldForge source/runtime files.
