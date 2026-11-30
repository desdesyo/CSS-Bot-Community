# WG 2.0 — consolidated master requirements and implementation record

Date: 2026-11-29  
Project: SOLO: Wet Ground / WG 2.0  
Repository: `desdesyo/CSS-Bot-Community`

This document consolidates the user's recurring corrections and acceptance requirements. It replaces treating each repeated correction as an isolated task.

## Non-negotiable visual target

WG 2.0 must read as a playable fragment of a much larger, believable city — not a floating arena, a decorative diorama, or a street that visibly ends at the map boundary.

The target mood is a quiet blue-hour district immediately after rain: deep blue/grey architecture, wet stone and asphalt, restrained warm street lamps, a clearly visible orange/copper sunset at the horizon, and atmospheric depth. Keep the orange sunset; do not flatten it into a generic night sky. Do not use Viking/Norse-style houses or unrelated decorative filler.

## Consolidated requirements

1. **Continuous city context**
   - A layered skyline beyond the playable block, with varied roof heights and distant residential, commercial and industrial silhouettes.
   - The city must continue behind and beyond the local street façades; no obvious empty edge or sky-only horizon.
   - Distant buildings should have real 3D depth and subtle occupied windows, with atmospheric separation.
2. **Street and architecture**
   - A readable network of intersecting streets, sidewalks, kerbs, drains, alleys and connected routes.
   - Buildings need believable depth: recessed entrances, dimensional doors, glazing, window reveals, sills, cornices, rooflines, pipes, cables and lived-in details.
   - The street-level area around player deployment should feel like a coherent 20–30 m photographed street fragment.
   - Bridges, arches and tunnels must have clear, passable approaches and exits; no black wall/dead-end presentation.
3. **Rain and lighting**
   - Wet road, visibly distinct standing-water puddles and reflections.
   - Puddle highlights/reflections must read more clearly than broad asphalt glare.
   - Keep the orange atmospheric sun/horizon, cloud haze, cool shadows and warm practical lamps.
4. **Street props**
   - Parked cars should have coherent proportions, integrated wheels, glass, lamps, grille and surface detail.
   - Benches should have convincing rounded timber/metal construction, not primitive flat slabs.
   - Lamps, signs, drainage, vegetation and street furniture should support the lived-in city impression.
5. **First-person weapon**
   - A convincing weapon/viewmodel with visible hands/arms and separate moving parts.
   - Recoil, firing, switching, reload and magazine/arm movement must be checked as animations, not inferred from a still screenshot.
6. **Bots**
   - Bots remain fully disabled for this current map-preview/editor acceptance pass.
   - No bot models, entities, AI, hidden roster, background 6v6 simulation or spectator takeover.
7. **Map editor**
   - Separate editor entry, clearly labelled as bot-free.
   - Place walls, doors, lamps, benches and puddles on visible ground; prevent placement through buildings.
   - Undo, local save and JSON export must work; editor mode must freeze combat/round controls.
8. **Verification and reporting**
   - Keep the binary JPG recovery/decoder workflow stable and inspect the newest upload only when the user supplies a new report.
   - Capture a city-facing panorama, wet-road/puddle close-up, car, door/window, bench, editor state, and a same-road CT/T comparison.
   - Include runtime diagnostics for `activeBotCount: 0`, `botModelsLoaded: false`, `botAIEnabled: false`, FPS and p95 frame time.
   - Never call a source change visually verified until a fresh browser capture from the deployed build confirms it.

## Implemented in source as of this record

- Existing WG2 map source already contains a connected multi-street quarter, detailed façades/openings, wet road/cobblestone materials, puddle meshes and water normal texture, rain impacts, orange sunset panorama, street trees, parked vehicles and refined bench geometry.
- Existing engine source hard-disables the bot system and provides a dedicated map-editor mode with placement, collision checks, undo, local persistence and JSON export.
- Existing weapon-viewmodel module provides a first-person weapon/arms rig and firing/reload/switch animation paths; those still require a live animation capture to accept.
- **New in this update:** added a 3D city continuation beyond the playable quarter: 28 distant residential/commercial tower blocks plus 12 industrial/warehouse masses, with varied heights, parapets, rooftop plant, exhaust stacks and subtle occupied windows. They are non-colliding background geometry and are merged with static material batches.
- **New in this update:** exposed `cityBackdrop3D` and `cityBackdropBuildingCount` in the WG2 runtime audit metadata.
- **New in this update:** enlarged the sky panorama dome to keep the new distant geometry correctly layered in front of the sky.
- **New in this update:** refreshed both the HTML bootstrap and engine module cache keys so clients request the new map module instead of a stale cached copy.

## Current verification state

- Source writes to `main`: **committed**.
- 3D city backdrop: **implemented in source; visual acceptance pending**.
- Existing bot-off and editor systems: **present in source; fresh runtime diagnostic still required**.
- Puddle/road balance, props, doors, car, bench: **source refinements present; fresh screenshots still required**.
- Weapon animations: **source paths present; video/gameplay log required**.
- Redmi/mobile FPS and controls: **not accepted until measured on-device**.
- No claim is made here that the new appearance has already been visually verified on the user's device.

## Acceptance capture order

1. Launch the new Pages build with a hard refresh.
2. Capture a panorama from street level showing nearby façades, the 3D distant city and orange sunset together.
3. Capture road close-up proving puddles are readable and brighter/more reflective than asphalt glare.
4. Capture car, dimensional doorway/window and bench close-ups.
5. Open editor mode and capture the editor controls plus zero-bot runtime audit.
6. Record firing and full reload animation.
7. Capture CT and T comparison on the same road segment.
8. Attach FPS/p95 frame-time and collision/route diagnostics; repeat on Redmi 12.

A source commit or green CI run is not a substitute for these visual and on-device acceptance checks.

## Future gameplay requirement — Blast Reaction

**Status:** approved design requirement; not implemented or runtime-verified. This section describes a future gameplay system and does not change the current bot-free map-preview/editor acceptance scope above.

Blast Reaction applies consistently to the player and AI-controlled bots when an HE grenade or Flashbang detonates nearby and the character has not escaped the effective blast area or reached sufficient cover.

### HE grenade
- Causes the primary explosive damage, with the strongest damage and impulse of the two grenade types.
- Applies a noticeable but controlled backward knockback.
- Can cause a sharp, briefly disorienting camera turn of up to approximately 140° in a severe close-range exposure.
- Adds a short shock/concussion response and temporary loss of precise movement and combat control.
- Damage and reaction strength scale with distance, line of sight, intervening walls/solid cover, blast direction, stance and movement at detonation.

### Flashbang
- Also causes **a small amount of health damage**, substantially lower than HE damage. This represents pain/physical impact from the flashbang's close-range detonation; it is not merely a visual flash effect.
- Must not normally kill a healthy character by itself.
- Applies a lighter knockback than HE, alongside the bright flash, ringing ears and temporary disorientation.
- In a severe close-range exposure, the camera may turn by up to approximately 140°; the actual direction and angle must be derived from the blast position and character orientation, not a fixed identical turn every time.
- Damage, knockback and disorientation are reduced by distance and effective solid cover.

### Shared reaction and recovery
- A character who successfully retreats, turns away or gets behind effective cover before detonation receives reduced effects; evasion must be evaluated from actual position and timing, not a random chance.
- The camera response should feel forceful but remain smooth and recoverable. Avoid permanently or uncontrollably changing the player's view direction.
- Temporary movement impairment and weapon-aim disruption must recover progressively.
- Bots receive the same physical and sensory effects as the player. During severe disorientation they should interrupt accurate fire, lose precision and awareness temporarily, then reorient and resume combat or seek cover.
- Avoid stacking repeated blast reactions into unbounded camera rotation, velocity or control lock. Define sensible recovery and stacking rules.

### Required diagnostics and acceptance tests
Record grenade type, detonation position, affected character, distance, line-of-sight/cover result, health damage, knockback vector/strength, camera-turn angle, impairment duration and recovery time, plus the reason an expected effect was reduced or absent.

Test HE and Flashbang at close, medium and distant ranges; with and without solid cover; while standing, moving, retreating and turning away; for both player and bots. Verify that Flashbang damage is always substantially below HE damage and that a single Flashbang does not normally kill a healthy character.

This remains a specification only. Do not mark Blast Reaction as implemented until the gameplay logic, player and bot behavior, diagnostics and acceptance tests are actually completed.
