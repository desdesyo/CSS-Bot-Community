# WG 2.0 — authoritative map baseline and map-creation playbook

**Status:** binding specification for every WG 2.0 map generation, rendering, review, implementation and release task.

## 0. Newest upload supersedes earlier visual-report ordering

The newest user upload is commit `4e45afea5792a0c7066c3725a9516e5bd1684dda`, containing exactly five screenshots from 08:41–08:42 on 2026-11-29. Its written instructions cover realistic cars, animated first-person weapon, a convincing city backdrop, readable water/puddles with restrained road glare, a distant orange sunset, team comparison on the road, a separate map-edit mode and complete bot shutdown. Review it in [WG2_LATEST_UPLOAD_REVIEW_2026-11-29.md](WG2_LATEST_UPLOAD_REVIEW_2026-11-29.md).

This batch is newer than the previously reviewed 13- and 10-image batches below. Do not treat those earlier findings as a substitute for the five newest frames, and do not repeat old fixes without checking the latest source and screenshots first.

The runtime must remain bot-free while the map is being reviewed: no bot asset downloads, entities, AI ticks, combat, spectator takeover or minimap bot markers. The menu must not advertise 6×6 while this hard-off state is active. A dedicated map-edit entry must be available without relying on manually typing a URL. The editor must place wall, door, lamp, bench and puddle props on the visible ground, save placements locally, support undo and export a JSON placement manifest. Browser module URLs must be cache-busted whenever the runtime or map module changes.

## 1. Authority and preservation of the working build

Map changes must preserve the user's approved overall layout, tactical readability and Counter-Strike scale. The following sources are jointly authoritative:

1. The established primary WG 2.0 visual reference.
2. The previous 13-screenshot report (2026-11-28), which records the approved street composition and prior defects.
3. The latest GitHub report (2026-11-29): ten screenshots under `logs/Screenshot_2026-11-29-01-*` and its written task description in commit `08f79d9358abfea0505bd45b382b6a9384e30b17`.

The latest written direction explicitly says the build is working and must be preserved before further changes. A known-good snapshot is preserved in branch `wg2/working-build-2026-11-29` (based on the last verified successful deployment commit `c57217364910ec2916372b0079bf9ba9092d260`). Do not rewrite or delete that recovery point.

Do not silently substitute a generic city aesthetic, invent a new layout, or treat a procedural approximation as a real imported asset. Keep the liked map layout and improve the actual in-game scene.

## 2. Latest report — required work

The 2026-11-29 report asks to:

- Preserve the working playable build as a recoverable baseline.
- Make parked cars materially and geometrically more convincing.
- Replace the huge visible perimeter wall with a city-background panorama that visually continues the environment beyond the playable district.
- Build believable puddles with real water appearance and surface texture, not flat dark ovals.
- Replace flat-looking doors and windows with dimensional, properly modeled architectural assets.
- Repair the defective street lamp model and lighting.
- Prevent the player from leaving the playable district at the corners or passing beyond the sky-dome boundary.
- Replace box-like Minecraft buildings with believable, varied building models and silhouettes.
- Improve the first-person weapon until it reads as a grounded, realistic rifle rather than a toy-like prop.
- Provide a dedicated map-edit mode; bots must not continue playing in the background during map work.
- Replace primitive tree clusters with convincing tree silhouettes and foliage.
- Raise and strengthen the sunset glow so the orange sunset is unmistakable.

These are implementation requirements, not permission to change the approved street plan or combat routes.

## 3. Visual target

The target is a believable, grounded urban Counter-Strike environment at rainy dusk / blue hour:

- Narrow old-city streets, dark blue-grey and slate facades, wet stone paving and asphalt.
- A clear warm orange sunset above a cool blue-grey skyline; never a black or empty sky.
- Natural, restrained warm lanterns and occupied-window light, not blown-out emissive blocks.
- Painted plaster, aged brick, cut stone, timber, dark iron and rain-darkened glazing with visible depth, material variation and weathering.
- Realistic proportions and non-repeating silhouettes. Avoid Minecraft-like box masses, flat slabs, repeated identical props and toy-like materials.
- Wetness must read through material response, micro-roughness, normal detail, reflections and surface transitions — not through a handful of flat decals.
- Keep road, curb, sidewalk and plaza elevations distinct, continuous and walkable. Curbs must be narrow, correctly scaled and not excessively bright.
- Props must be deliberately positioned, correctly oriented and outside essential combat lanes unless they are intentional cover.

## 4. Asset and geometry standards

### Buildings, doors and windows

- Build complete architectural silhouettes: wall depth, corners, recesses, lintels, sills, jambs, roof profiles, cornices, gutters, downpipes, dormers, chimneys and facade variation.
- Doors must have real thickness, inset/raised panels, frame depth, hinges, threshold and handle. A flat rectangle with a texture is not a finished door.
- Windows must have recessed glazing, frame depth, mullions, sill/head details and plausible reflections. Do not place glass as a flat decal over a wall.
- Vary building widths, heights, rooflines, facade materials and window placement while preserving the existing street layout.
- Keep actual openings open in collision/navigation data. Decorative frames and trim must not close a doorway.

### Cars, trees, lamps and weapons

- Cars need a coherent body silhouette, bonnet/boot, cabin and sloped glass, wheel arches, tires, hubs, lights, bumpers, grille, mirrors and panel seams. Avoid capsule-only or toy-like bodies.
- Trees need trunks with taper, visible branching and layered foliage with natural asymmetry; do not use a few identical low-poly spheres as the complete tree.
- Lamps need aligned poles/brackets, housings, glass panes, caps, stable emissive materials and correctly positioned light sources. Verify that they do not float, clip or produce detached geometry.
- The first-person rifle must have plausible proportions, receiver, handguard, barrel, muzzle device, sights/optic, magazine, stock, controls and restrained PBR materials. Check the silhouette and hand placement from the actual first-person camera.
- Imported models are preferred where a suitable asset exists. Before adding one, record its source, license, local repository path, scale, orientation, material dependencies and fallback. Do not hotlink an unpinned third-party asset at runtime.
- Procedural geometry is an acceptable interim fallback, but must be reported honestly as procedural; never describe it as a real imported model or claim the asset replacement is complete when only primitives were rearranged.

### City panorama and playable boundary

- Remove visible perimeter walls from the player's view. The distant city must read as a continuous environment/background, not a row of detached box meshes.
- The panorama is visual only. Keep a separate, continuous, invisible collision boundary around the playable district.
- Boundary collision volumes must overlap at all four corners, cover the full player capsule height and be included in the same collision/navigation audit as building walls.
- Never rely on the sky dome itself to stop movement. A sky dome is a visual background, not a physical barrier.
- The player and bots must not pass through corners, cross the boundary or enter unbuilt voids. Test all four corners and the full perimeter.

### Water, rain and wet materials

- Use a dielectric water material with low roughness, a water albedo texture, normal/bump detail, restrained clear coat and reflection response.
- Puddle boundaries must be irregular and integrated into road geometry. Avoid identical ellipses, coplanar flicker, floating edges and black decal-like patches.
- Wet asphalt, cobblestone and puddles must have distinguishable roughness and reflection response.
- Keep rain particles and ripples light enough for mobile devices. Mobile may reduce reflection refresh rate and texture resolution, but must preserve the visible material quality.

## 5. Gameplay and map-edit modes

### Gameplay mode (default)

- The published game opens in playable mode by default.
- Preserve the current 6v6 simulation, bot navigation, combat, rounds, ally takeover/spectator camera and gameplay logic.
- Hidden bot meshes are a separate rendering/performance choice; do not confuse hidden bots with disabled simulation.

### Map-edit mode (explicit opt-in)

- Enter using `?mode=edit`.
- Do not download, load, decode or retain bot model/animation assets.
- Do not instantiate bot entities, rigs, weapons or hitboxes.
- Do not build a bot roster or run bot movement, navigation, combat, perception or AI ticks.
- Do not spend CPU, RAM, VRAM, draw calls or network bandwidth on bots.
- Keep map geometry, environment collision, navigation audit, map report and diagnostics available.
- The UI must clearly identify map-edit mode and state that bot resources and AI are disabled.
- Add a regression test that verifies the mode has zero bot entities, zero bot model loads and zero AI updates.
- Normal gameplay must remain 6v6; do not globally disable bots to solve the editor requirement.

## 6. Collision, navigation and tactical layout

- Decorative geometry must not accidentally change collision.
- Every real wall, closed door, barrier and vehicle collision hull must be intentional and represented in collision metadata.
- Doorways, arches, alleys and approach lanes must remain navigable and aligned with their visual openings.
- Keep cover useful but not route-blocking. Preserve clear combat lanes and sensible CT/T approaches.
- Validate player movement and bot pathfinding separately. Report blocked paths and unreachable route cells; do not treat a render-only screenshot as proof of navigation correctness.

## 7. Performance and deferred optimization

The earlier report recorded approximately 33–54 FPS and P95 frame time around 32–58 ms. This is a historical diagnostic baseline, not a current measurement or a target ceiling.

- Batch static decorative meshes by material where safe.
- Keep mobile reflection updates and texture resolution bounded.
- Avoid unbounded point lights, high-poly foliage and per-frame allocations.
- Record FPS, P95 frame time, mesh/material/texture counts and memory estimates before and after major visual changes.
- The previously discussed block/chunk streaming optimization is deferred. Do not implement block streaming or change scene residency, collision/navigation residency or bot simulation to prepare for it unless the user explicitly reopens that task.

## 8. Required GitHub workflow for every map change

1. Inspect the latest report description, all available screenshots, the primary reference and the current implementation before editing.
2. Confirm the working baseline and create/preserve a recovery point before large changes.
3. Translate every report item into a code change and a regression/acceptance check. Keep a checklist so no item disappears between commits.
4. Change the actual map source and assets; do not stop at a proposal, static mockup or screenshot-only effect.
5. Add/update tests for geometry presence, material setup, collision boundaries, openings, navigation and map-edit zero-bot behavior as applicable.
6. Run syntax checks, all engine tests, map-report pipeline tests and map-specific validation.
7. Inspect failed CI logs and fix the underlying regressions. Do not disable tests merely to force a green build.
8. Deploy from the verified main commit. Confirm the build and deploy jobs both succeeded and verify the deployed commit before sharing a test link.
9. Report exact commit, test/deploy status, playable and map-edit URLs, implemented items and any remaining approximation/asset gaps.

## 9. Screenshot review record (2026-11-29)

The complete visual review of all 28 decoded files in `logs/`, including both new map-report batches (13 screenshots from upload `07edc86` and 10 from upload `08f79d9`), is recorded in [WG2_SCREENSHOT_REVIEW_2026-11-29.md](WG2_SCREENSHOT_REVIEW_2026-11-29.md). The latest 10-frame batch still visibly fails several requested visual requirements: the perimeter wall, box-like buildings, flat doors/windows, primitive trees and weak sunset remain. Cars and the rifle are partial improvements. Boundary containment and map-edit bot shutdown remain unverified by still images. Do not mark those requirements complete until the acceptance checks in the review are performed.

## 10. Reporting standard

Every map review must distinguish:

- **Implemented:** source code/assets changed.
- **Tested:** automated checks passed.
- **Deployed:** GitHub Pages deployment succeeded for the exact commit.
- **Visually verified:** the actual published build was inspected in the requested camera views.
- **Gameplay verified:** movement, collisions, navigation and 6v6 simulation were tested.

Never mark a task complete based only on a source-code string check or a successful deployment.

## 12. Mandatory visible verification window and acceptance workflow

This is a user-facing requirement, not merely an internal agent checklist. After any code, map, UI, control, report-pipeline or release change, the user must be able to see the verification process and its outcome in a dedicated **Checks / Приёмка** window in the game UI (or, before the game UI is available, in a clearly visible live progress panel in the current working interface). Do not silently run checks and only summarize them in chat.

### Window behavior

- Open the Checks window automatically when a verification run starts. Keep it visible while checks are running; allow collapse only if progress remains visible and the window can be reopened.
- Show each check as its own row with a human-readable name, current state, start/end time and concise result. Required states: **Ожидает**, **Выполняется**, **Успешно**, **Ошибка**, **Заблокировано**, **Не запускалось**.
- Show overall progress (completed / total), current step, elapsed time, target branch and exact commit SHA. Never show a green overall success state while any required check is failed, blocked or not run.
- On failure, show the failing test/check name, actual error or assertion, relevant log excerpt and a direct route to the full log. Do not hide failures behind a generic "build failed".
- Keep the final report visible after completion until the user closes it. Preserve the latest run so it can be reopened; starting a new run must not erase the previous result.
- Distinguish automated CI from checks that require an actual browser/device/user session. Never label a manual or device check as passed without performing it.
- A GitHub Actions page or a chat message alone does not satisfy the in-game visible-window requirement.

### Required verification groups

1. **Source and build:** syntax/module checks, lint/type checks if configured, all relevant unit/regression tests, build result.
2. **Map and spawn:** selected map loaded; spawn point coordinates and ground height; player capsule grounded; no spawn in sky/inside geometry/void/water hazard; collision and walkable approach checks. For Poison River, test both CT and T spawn positions independently.
3. **Geometry and navigation:** required landmarks/objects present; collision boundaries, openings, bridges, tunnel, river banks and route connectivity; player movement and navigation audit. Do not infer collision correctness from screenshots.
4. **Visual acceptance:** required camera audit **30/30** where applicable; show each frame as an individual JPG with pass/fail/not-reviewed status; include first-person, overhead, panoramas and focused close-ups. Record resolution, texture/material issues and missing/incorrect geometry.
5. **Gameplay/UI:** menu, mode/map selection, controls, fullscreen persistence, landscape report form, screenshots/log upload and relevant game interactions.
6. **Performance:** FPS, P95 frame time, load time, draw/mesh counts and available memory metrics; identify device/browser and test conditions. Do not invent measurements.
7. **Publication:** deployment result for the exact verified commit; verify the published URL actually serves that commit; perform a fresh live smoke test. A successful build alone is not publication or acceptance.

### Acceptance and communication rules

- Report every item as **Implemented**, **Automated-tested**, **Live-tested**, **Deployed**, **Visually accepted**, or **Pending**. These statuses are not interchangeable.
- The run is accepted only when all required checks for the task are successful and any explicitly required on-device/visual acceptance is completed. Otherwise show **НЕ ПРИНЯТО** with the outstanding items.
- Do not claim that checks are running unless a real run has been started and its current status can be retrieved. Do not fabricate a progress bar or simulated statuses.
- Before editing, show the user the planned acceptance criteria in the Checks window; after editing, execute them and populate actual results. Keep the user informed of failures and corrective reruns.
- For map/camera review, retain the established three equal reporting directions: (1) visual control, (2) gameplay/collision/navigation diagnostics, and (3) performance.
- The user should not need to ask "where are the checks?" or request the test window again. It is a default part of every implementation and release workflow.

## 11. Non-negotiable interaction rule

Do not ask the user to repeat a report, screenshot, branch, path or project decision that can be recovered from the repository or existing conversation context. Continue from the last confirmed state, make only grounded changes, and distinguish clearly between implemented, tested, deployed and still pending work.
