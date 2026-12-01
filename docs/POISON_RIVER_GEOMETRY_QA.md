# POISON RIVER — geometry acceptance preview

**State: GEOMETRY QA PASSED — visual prototype review pending.** This is an isolated Babylon.js authoring scene. It is not imported into `engine/v2/engine.js`, is not selectable in the game menu, and must not be merged into the playable runtime until visual and gameplay acceptance is complete.

## Defects found in the first visual pass

- Several unrelated flat ground planes replaced the required continuous terrain.
- The west/east objective elevations were not represented by a continuous slope.
- Bridge, tunnel, jump and sniper positions had missing or disconnected approach geometry.
- T and CT base aprons were placed in the central river channel instead of on dry bank terrain.
- Spawn markers shared one Y coordinate rather than sampling the terrain at each marker.
- Forests used hundreds of separate sphere/cylinder meshes and did not follow terrain height.
- Several buildings and props used fixed world Y values and could float or intersect the ground.
- The workbench had no sky dome and its strong directional lighting flattened the scene.

## Implemented geometry corrections

- One 176 × 132 Babylon.js heightfield with a north-south river valley, west highland (+5.2 m), east lowland (-1.35 m), and river bed (-2.35 m).
- Maximum sampled terrain grade is constrained to 0.48.
- Laboratory and server building footprints are levelled and checked over their full dimensions.
- T spawn anchor (-22, -59) and CT spawn anchor (+22, +59) are on dry terrain, each with five individually terrain-aligned markers.
- Bridge and both approaches connect to the sampled terrain; the underwater tunnel has portal ramps, side walls, a sealed roof and a continuous floor; the container jump has bank approaches. Retaining walls have verified openings at all three crossings.
- Two accessible sniper perches retain different elevations and receive access ramps.
- 192 perimeter conifers use shared thin-instanced trunk geometry, 576 shared tapered-canopy instances and 192 terrain-following trunk collision proxies; raised ridges and shallow depressions add relief beneath the forest.
- Buildings have collision-ready floor slabs; tanks, truck, barrels, pipe racks, cable supports and QA markers are aligned to sampled terrain or explicit levelled pads.
- Two terrain-following gravel roads connect both spawn areas to their objectives. The workbench adds opaque dark toxic water, a raised bridge with exposed piers, overcast lighting, conifer-focused forest views, open-front laboratory/server/tunnel cutaways, camera presets and live geometry/performance instrumentation.

## Automated acceptance gates

1. `node --test engine/v2/poison-river-map.test.mjs`
2. Continuous heightfield exists and contains only finite samples.
3. Maximum sampled grade ≤ 0.48.
4. Laboratory and server building pads have ≤ 0.03 m height spread across their complete footprints.
5. All ten T/CT spawn markers are on dry ground, at least 0.2 m above the water surface.
6. Exactly 128 tree instances, 384 canopy instances and 128 terrain-following trunk colliders are present.
7. Bridge, tunnel and sniper access ramps are present.
8. Playwright captures top-down, perspective, laboratory, server room, bridge, tunnel, forest and mobile views.\n9. Each view records FPS, draw calls, triangles, collider count and frame-time p50/p95.

## Release boundary

The CI screenshot renderer uses headless software WebGL; its frame-time figures are smoke-test measurements, not a real-device performance benchmark. Passing source tests and screenshot generation does not by itself mean the map is approved. The screenshots and metrics must be visually reviewed. Only after that review should the scene be considered for a separate runtime-integration change. Water damage, bot risk decisions, navigation and combat collision tuning remain out of scope for this geometry stage.


## Gameplay acceptance is a separate gate

The geometry preview does not prove gameplay integration. A same-match evidence validator now lives in [POISON_RIVER_GAMEPLAY_ACCEPTANCE.md](./POISON_RIVER_GAMEPLAY_ACCEPTANCE.md) and `tools/validate-poison-river-gameplay.mjs`. It requires the map ID, all 11 individual bot navigation records, all three crossings, both objective routes, logs, screenshots and performance measurements to share one real match ID. Historical bot and navigation runs cannot pass it. Runtime integration and a real Poison River match are still outstanding.
