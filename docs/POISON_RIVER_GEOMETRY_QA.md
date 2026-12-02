# POISON RIVER — geometry and runtime acceptance

**State: horizontal map rebuild integrated; release candidate awaits browser geometry acceptance and direct player traversal. Bot navigation is not a map-release blocker.** Poison River uses the shared Babylon.js scene builder in `engine/v2/poison-river-map.mjs`. It remains available in the standalone workbench for visual inspection and is also selectable in the game through `?map=poison-river`.

## Geometry corrections

- One 148 × 176 Babylon.js heightfield with a tiled terrain microtexture and vertex-colour slope variation. The authored map root rotates 90° so the toxic river runs east–west across the playable world; the highland is +5.2 m, the opposite objective lowland is -1.35 m, and the river bed is -2.35 m.
- Maximum sampled terrain grade is constrained to 0.48.
- Laboratory and server building footprints are levelled and checked over their full dimensions.
- T spawn anchor (-68, -22) and CT spawn anchor (+68, +22) are on dry terrain, each with individually terrain-aligned markers.
- The west-bank feature is a broad elliptical natural earth mound with a long, rounded footprint. Its narrow 2.1 m crown stream follows a winding ribbon directly over the channel cut into the continuous heightfield, at least 2.0 m below both raised shoulders. The main river is a variable-width, visibly meandering water ribbon (2.7 m centerline amplitude) with sloped gravel banks and a measured 0.9 m longitudinal fall from raised source reach into the lower outlet basin; it is not a flat floating rectangle or a concrete-lined canal. The mound and channel transitions are sampled against the 0.48 maximum-grade limit. No concrete culvert mouths, headwalls, pipes or outlet jets are permitted.
- The bridge and both approaches connect to terrain. The second crossing is a dry, sealed concrete tunnel with 3.1 m minimum clear height from both sloped approaches through the flat interior. The ceiling is split into a central slab and roof transitions following the approach ramps, with the player ceiling handled by a height-aware runtime clamp rather than broad-phase AABBs; portal lintels meet the true approach elevation. Side walls extend above the portal roof and the passage retains framed portals and interior lighting. The central crossing uses four fixed cargo containers in a zig-zag, with a raised landing pad.
- Two elevated AWP firing nests include access ramps, supports, side/rear walls, firing slits, parapets, partial roofs and firing benches.
- 192 perimeter conifers use shared thin-instanced trunk geometry, 576 shared tapered-canopy instances and 192 terrain-following trunk collision proxies.
- Buildings have collision-ready floor slabs; the server-room apron is a separate solid slab with a defined edge, not a coplanar ground overlay. Tanks, truck, barrels, pipe racks, cable supports and QA markers are aligned to sampled terrain or levelled pads.
- Gravel roads connect both spawn areas to their objectives. The scene includes dark toxic water, a raised bridge with exposed piers, industrial equipment, intact and ruined structures, forest cover, laboratory and server-room dressing. The dusk sky is a visible, fog-independent emissive backdrop.

## Playable runtime integration

- Menu launch link and direct URL: `engine/v2/index.html?map=poison-river`.
- Standalone geometry workbench: `engine/v2/poison-river-workbench.html`; its hill button frames the sculpted mound and cut stream channel.
- Uses the existing player controls, weapon system, soldier GLBs, combat loop and round lifecycle.
- Uses map-specific CT/T spawn anchors and eleven AI bot positions across the two teams.
- Navigation grid covers the full 148 × 176 world and evaluates blockers against local walk-surface height.
- Player and bots follow terrain, bridge and tunnel floor heights.
- River cells are excluded from walking navigation except at the bridge, tunnel and authored jump platforms. Player jump physics and bot jump arcs are implemented; A* uses explicit jump links between the two banks and all four cubes.
- Minimap, map overview bounds and runtime diagnostics are map-specific.

## Automated acceptance gates

1. `node --test engine/v2/poison-river-map.test.mjs` — heightfield, grade, pads, forest and walk-surface checks.
2. `node --test engine/v2/engine.test.mjs` — engine regressions, expanded navigation grid, terrain hazard mask and runtime wiring.
3. `node --test tools/validate-poison-river-gameplay.test.mjs` — same-run evidence contract.
4. Playwright geometry capture — top-down, perspective, objectives, crossings, forest and mobile views.
5. Playwright runtime smoke — launch the actual game page, require exactly 11 AI bots, audit each bot's objective route, verify all three crossings, then drive a live bot across all four cubes and confirm it lands on the east bank.

## Map release acceptance boundary

The map can be handed to the user for an in-game visual and movement test once source tests and browser geometry capture pass. Bot route completion, tactical behaviour and 11-bot match evidence are a separate follow-up and must not block the map test. CI screenshots are not a substitute for direct in-game inspection or a real-device performance benchmark.
