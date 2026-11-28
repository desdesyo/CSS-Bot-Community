# WG 2.0 — authoritative map baseline and agent workflow

**Status:** binding project specification for every WG 2.0 map generation, rendering, review and implementation task.

## 1. Two equally authoritative visual references

Every map decision must satisfy both sources together:

1. The primary visual reference image already established for WG 2.0.
2. The user's latest map report uploaded on GitHub (13 screenshots, 2026-11-28), including its written description and annotated visual evidence.

Neither source overrides the other. Do not silently substitute a generic city aesthetic, a new layout, or an assistant-invented interpretation. Preserve the layout and overall composition the user said they liked; use the report to correct and materially improve the individual assets and construction.

## 2. Latest report — binding requirements

The user's core direction in the report:

> “Изменить полностью модели… Перенести красивое небо… убрать ощущение майнкрафта… ближе к оригинальной CS… карта мне понравилась…”

Required outcomes:

- Keep the liked overall map layout, tactical readability and Counter-Strike-like scale.
- Fully remodel, not merely recolor or retouch, the cars, trees, doors, windows, lamps, benches and curbs.
- Restore the previously approved beautiful sunset sky and atmospheric lighting. A black/empty sky is a regression.
- Use convincing painted plaster, concrete, brick, stone and masonry facades with material variation, believable depth, trim and weathering.
- Remove the repetitive Minecraft/blockout appearance: avoid crude box-only silhouettes, flat slabs, repeated identical windows and visibly primitive props.
- Reconsider placement, scale, spacing and orientation of street props so they look intentionally placed and do not obstruct combat routes.
- Preserve wet asphalt, puddles/reflections and dusk lighting. Wetness must read as a surface/material effect, not a few flat oval decals.
- Keep openings, alleys, doors and approach lanes navigable and consistent with collision/navigation geometry.

## 3. Defects explicitly evidenced by the report

The 13 screenshots highlighted these regressions to prevent:

- Black sky instead of the approved sunset atmosphere.
- Flat, slab-like doors and windows.
- Overly bright and excessively thick curbs.
- Broken road/sidewalk transitions and inconsistent surface geometry.
- Flat oval puddles that do not convincingly integrate with wet asphalt.
- Awkward spacing and placement of street props.
- Performance observation at the time of the report: approximately 33–54 FPS and P95 frame time around 32–58 ms. Treat this as a recorded diagnostic baseline, not as a claim about current performance or a desired ceiling.

## 4. Visual quality and gameplay constraints

- The target is a believable, grounded urban Counter-Strike environment, not a fantasy/sci-fi city and not a Minecraft-like blockout.
- Geometry must have real depth and coherent silhouettes. Use bevels, arches, lintels, reveals, roof profiles, window recesses, frames, door panels, wheel arches and detailed lamp construction where appropriate.
- Distinguish road, curb, sidewalk and plaza materials and elevations. Maintain continuous walkable surfaces.
- Decorative meshes must not accidentally change player/bot collision. Collision and navigation must be deliberate, tested and kept aligned with real openings.
- Preserve tactical visibility, clear combat lanes, sensible cover and team approaches.
- Do not call a feature complete because code or a static mockup exists. It must be present in the actual playable build and pass checks.

## 5. Bot behavior — two separate modes

### Gameplay mode (default)

- The published game opens in playable mode by default.
- Keep the current 6v6 simulation, bot navigation, combat, rounds, ally takeover/spectator camera and gameplay logic.
- Existing bot-visual suppression is a separate presentation/performance choice; it must not be confused with disabling bot simulation.

### Map-edit mode (explicit opt-in)

- Enter with the URL query `?mode=edit`.
- Do not download, load, decode or retain bot model/animation assets.
- Do not instantiate bot entities, rigs, weapons or hitboxes.
- Do not build a bot roster or run bot movement, navigation, combat, perception or AI ticks.
- Do not spend CPU, RAM, VRAM, draw calls or network bandwidth on bots.
- Keep the map, environment geometry, collision audit and map-report tools available.
- The editor must visibly identify that bots and their resources are not loaded.
- This mode is a true zero-bot mode, not merely invisible bots or bots frozen in place.

## 6. Deferred optimization — not authorized yet

The user discussed a future optimization in which the environment around the player is loaded/rendered in blocks rather than loading the entire map at once. This is **deferred**.

Until the user explicitly reopens that task:

- Do not implement block/chunk streaming.
- Do not alter map loading, scene ownership, collision/navigation residency or bot simulation to prepare speculative streaming.
- Do not claim that block-based loading exists.
- Do not mix this future optimization with the current map-edit bot-disable requirement.

## 7. Required GitHub workflow

For every map task:

1. Inspect the latest relevant report/reference and current repository implementation before editing.
2. Apply the primary reference and latest report together.
3. Make actual source changes in the repository; do not stop at a proposal or mockup.
4. Add/update regression tests for changed geometry, mode behavior, collision and navigation as applicable.
5. Run the repository's validation and deployment workflows; inspect the actual result and failure logs.
6. Publish the playable build from the verified main branch. Do not give the user a preview/old deployment link as if it contained the latest changes.
7. Report exact commit, test/deploy status and the current playable URL. If deployment is pending or failed, say so plainly and do not claim the user can test the update yet.

## 8. Non-negotiable interaction rule

Do not ask the user to repeat a report, screenshot, branch, path or project decision that can be recovered from the repository or existing conversation context. Continue from the last confirmed state, make only grounded changes, and distinguish clearly between implemented, tested, deployed and still pending work.
