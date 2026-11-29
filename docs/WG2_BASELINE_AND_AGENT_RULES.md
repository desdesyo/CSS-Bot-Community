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

## 11. Non-negotiable interaction rule

Do not ask the user to repeat a report, screenshot, branch, path or project decision that can be recovered from the repository or existing conversation context. Continue from the last confirmed state, make only grounded changes, and distinguish clearly between implemented, tested, deployed and still pending work.


## 12. Latest screenshot review — 2026-11-29, 11:15 (+07:00)

Source upload: [commit d75baf3](https://github.com/desdesyo/CSS-Bot-Community/commit/d75baf3b3d23614aa25c636c7219621c11b8c1c6). The upload contains three JPGs at 11:14:28, 11:14:44 and 11:15:47; all three were decoded and inspected individually. The 11:15:47 frame is the only capture strictly later than 11:15.

- 11:14:28: 5 FPS, P95 206 ms. The camera faces a layered facade where a large plain wall slab obscures the detailed frontage; a pink/magenta horizon seam remains. The imported utility pole and wires dominate the near field.
- 11:14:44: 4 FPS, P95 250 ms. A large repeated brick/window panel appears detached above the street and visibly intersects the surrounding roofline. This is consistent with the unanchored imported facade overlays being placed at a fixed world transform over the blockout shell.
- 11:15:47: 4 FPS, P95 250 ms. The district still reads as a small playable island: distant skyline pieces appear disconnected from a continuous ground plane; road/puddle contrast is too dark and the puddle reads as a flat oval. The orange/copper skyline is weak in this camera direction.

These HUD readings are individual screenshot samples, not a controlled benchmark. They establish a severe observed performance regression, but not its single cause.

### Changes implemented from this batch

1. Removed the two unvalidated imported facade overlays and imported roller-shutter overlays. The detailed authored wall/opening system remains the sole frontage source until model bounds, orientation and attachment anchors are verified. Their GLBs are no longer preloaded as unused assets.
2. Extended the continuous city ground apron from 112×94 to 250×250 world units, added four perimeter connector streets, and moved the imported skyline hero buildings to x/z ±90 so they no longer collide with the first procedural skyline row. Landmark towers now sit at ±112 on the same ground apron.
3. Disabled the second planar reflection render pass on mobile. Desktop retains planar reflections; mobile keeps the animated water albedo/normal response.
4. Batched static tube geometry on mobile as well as desktop and reduced mobile tube tessellation from 8 to 6.
5. Reduced mobile rain particles from 100 to 36, disabled mobile MSAA, and capped mobile render pixel ratio at 1.0.
6. Brightened the water albedo so puddles separate from asphalt without relying on the expensive mobile mirror pass.
7. Changed the horizon fog from saturated mauve to a warmer neutral dusk haze and lowered mobile fog density to reduce the conspicuous pink band.

### Acceptance criteria for the next Redmi 12 capture

- No detached/repeated facade panels or roller-shutter slabs; no visible facade/roof intersections in a full street turn.
- No pink/magenta horizontal seam around the district; city ground and skyline must meet continuously at all four sides.
- At least four city-background directions show buildings grounded on the extended apron, not floating against the sky.
- Puddles remain visibly blue-grey and lighter than wet asphalt, with moving fine ripples; no detached rings or black oval patches.
- Compare identical camera position and view direction before/after. Capture FPS and P95 for 30 seconds after a 60-second warm-up; report median FPS and P95, not one instantaneous HUD sample.
- Keep bot count zero and confirm no bot models or AI are loaded.
- Visual quality must not be accepted solely from source tests: inspect a fresh 30-zone report and the four street-level views after deployment.

Status: source changes and regression checks added on this branch; deployment and Redmi 12 visual/performance acceptance remain pending.


## 13. Mandatory Redmi 12 performance and quality acceptance — 2026-11-29

This section is binding for every future map, renderer, asset, lighting, weather, UI and gameplay change. Performance is a release requirement, not a deferred optimization.

### Device and target
- Reference device: Redmi 12, Android 14, landscape, Yandex Browser/Chromium.
- Required target: **stable 40 FPS across the complete playable map**, including park, dense building facades, intersections, alleys, skyline-facing views and full camera turns.
- Runtime frame budget: 25 ms. Acceptance requires a 60-second warm-up and a repeatable full-map route with at least 30 seconds of capture per route segment.
- A single HUD reading or best-position screenshot is never acceptance evidence. Report median FPS, P95/P99 frame time, P95 render time, worst sustained segment and hitch counts.
- Do not claim 40 FPS is achieved until the published build is tested on the reference phone. Any failing segment remains an open performance defect.

### Non-negotiable visual quality
- Performance changes must preserve the approved 30-view architecture, street-level readability, building silhouettes, doors/windows depth, park canopy, road/water material separation, lighting and tactical routes.
- Do not hide, delete or flatten photographed structures merely to raise FPS. Use tested LOD variants, spatial visibility, mesh/material consolidation and distant impostors while preserving close-range geometry.
- Do not use resolution reduction as the only optimization. Dynamic scale is a safety mechanism; record actual render dimensions and scale for every benchmark.
- Any reduction in foliage, reflections, texture resolution, draw distance or shadow quality must be distance-aware and visually reviewed against the same camera anchors.

### Required renderer engineering
- Measure CPU frame/update time separately from scene render time; capture GPU frame time when the browser exposes timer-query support, and explicitly mark GPU timing unavailable otherwise.
- Record draw calls, active meshes after render, total vertices/triangles, material/texture counts and estimated GPU texture memory, camera position/yaw/pitch, viewport, device pixel ratio, hardware scaling and dynamic scale.
- Keep static batches spatially bounded. Choose cell size by measured draw-call and culling results; smaller cells are not automatically faster.
- Add real LOD tiers for imported buildings, trees, vehicles and props. Distant geometry must reduce polygon and submesh/material/draw-call cost; merely hiding a whole model at a distance is insufficient.
- Audit alpha-tested foliage and transparent overdraw. Keep near-player foliage detailed; use fewer cards/materials and simpler silhouettes at distance.
- Preserve mobile planar-reflection disablement and lightweight rain; do not add second scene renders to the mobile profile.
- Keep runtime scaling adaptive to a 40 FPS mobile budget, but do not treat adaptive scaling as a substitute for optimizing scene geometry and draw calls.

### Field atlas and repeatable evidence
- Gameplay-log recording must map the human player's camera position to visited cells and route points; it must not depend on bots being enabled.
- Persist the player's route and coverage data when recording stops. A field atlas showing zero visits after a manually recorded route is a release-blocking diagnostics defect.
- Every performance run must identify the exact deployed source commit/build fingerprint. A static label without a source SHA is insufficient.
- A build is testable only after engine unit tests, map-report tests, model-library tests, visual-contract tests, release-integrity tests and mobile launch smoke tests pass.

### Release gate
- Target: median FPS >=40 in every route segment; P95 frame time <=30 ms; no sustained segment below 35 FPS; no repeated >100 ms hitches during normal traversal.
- Review all 30 current camera images after deployment and compare against the immediately preceding accepted report.
- If the target is not met, publish exact failing locations and counters; do not label the build stable or complete.


## 14. Mandatory visual-resolution and dense-view performance correction — 2026-11-29

The user's latest Redmi 12 feedback rejects the current result: image quality is visibly blurred/upscaled ("bad Skype") while whole-map FPS did not materially improve. This is a confirmed release-blocking regression, not an acceptable trade-off.

Evidence: gameplay log `logs/logs/2026-11-29T14-29-34-489Z-v2-mx1xqvfd-game-diagnostics.json`, commit `c1d750bdc69e3e0d028c3f95605d1631b6fcce7a`, build `2026-11-29-wg2-30-view-remediation-r9`.
- Viewport 895×393 CSS px, DPR 2.75; renderer reached scale 0.48, hardware scaling 2.0833, canvas 429×188. This is an obvious low-resolution render followed by upscaling and must not ship as normal gameplay quality.
- 1,236 frame samples: mean frame time 38.41 ms (~26 FPS by reciprocal mean), P50 28.9 ms, P95 133.6 ms, P99 182.7 ms, max 246.1 ms; 547 frames >50 ms and 538 >100 ms. Mean render time 30.27 ms; P95 render time 123 ms.
- Per-record samples show roughly 7–8 FPS and 110–167 ms render time in dense views with ~380–626 active meshes, while lighter views with ~134–224 active meshes can reach ~31–43 FPS. This strongly points to view-dependent scene/render cost, not a resolution-only problem.
- Player field atlas captured 86 visited cells and 232 route points; the report is a valid manually walked route, not a stationary best-position sample.

Binding rules:
1. Do not use aggressive dynamic-resolution collapse as the primary FPS fix. Never silently upscale a 429×188-class image to the full phone viewport.
2. Preserve at least the full CSS viewport render dimensions (895×393 for this capture) for normal play; if a deliberate lower-resolution emergency mode is ever proposed, it must be opt-in, visibly labelled, and rejected by normal visual acceptance.
3. Prioritize measured scene-cost reductions at the exact dense camera views: spatially bounded batches, real mesh/submesh LOD, material/draw-call consolidation, alpha/transparent overdraw reduction and texture memory audit. Do not flatten/remove close-range buildings, windows, trees or other approved detail.
4. Correlate each sample with camera X/Z/yaw/pitch, active meshes, draw calls, triangles, material switches, texture memory, CPU update time and render/GPU time. Active mesh count alone is a clue, not a complete diagnosis.
5. Benchmark the same route and camera turns before/after at the same render target and visual settings. Report per-segment P50/P95/P99, sustained worst segment and hitches. A good point cannot mask failing districts.
6. Visual sharpness and performance are co-equal acceptance gates. Reject any build that materially blurs the image even if its peak FPS improves.
