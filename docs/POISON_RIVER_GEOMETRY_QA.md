# POISON RIVER — geometry and runtime acceptance

**State: playable runtime integration implemented; CI visual and live-game acceptance in progress.** Poison River uses the shared Babylon.js scene builder in `engine/v2/poison-river-map.mjs`. It remains available in the standalone workbench for visual inspection and is also selectable in the game through `?map=poison-river`.

## Geometry corrections

- One 176 × 132 Babylon.js heightfield with a north-south river valley, west highland (+5.2 m), east lowland (-1.35 m), and river bed (-2.35 m).
- Maximum sampled terrain grade is constrained to 0.48.
- Laboratory and server building footprints are levelled and checked over their full dimensions.
- T spawn anchor (-22, -59) and CT spawn anchor (+22, +59) are on dry terrain, each with individually terrain-aligned markers.
- Bridge and both approaches connect to the walk surface. The underwater tunnel has portal ramps, side walls, a sealed roof and a continuous floor. The container-jump crossing remains an authored obstacle, not yet a traversable gameplay mechanic.
- Two accessible sniper perches retain different elevations and receive access ramps.
- 192 perimeter conifers use shared thin-instanced trunk geometry, 576 shared tapered-canopy instances and 192 terrain-following trunk collision proxies.
- Buildings have collision-ready floor slabs; tanks, truck, barrels, pipe racks, cable supports and QA markers are aligned to sampled terrain or levelled pads.
- Gravel roads connect both spawn areas to their objectives. The scene includes dark toxic water, a raised bridge with exposed piers, industrial equipment, intact and ruined structures, forest cover, laboratory and server-room dressing.

## Playable runtime integration

- Menu launch link and direct URL: `engine/v2/index.html?map=poison-river`.
- Uses the existing player controls, weapon system, soldier GLBs, combat loop and round lifecycle.
- Uses map-specific CT/T spawn anchors and eleven AI bot positions across the two teams.
- Navigation grid covers the full 176 × 132 world and evaluates blockers against local walk-surface height.
- Player and bots follow terrain, bridge and tunnel floor heights.
- River cells are excluded from navigation and movement except at the bridge and tunnel. The central container crossing remains blocked until jump physics and bot jump navigation are implemented.
- Minimap, map overview bounds and runtime diagnostics are map-specific.

## Automated acceptance gates

1. `node --test engine/v2/poison-river-map.test.mjs` — heightfield, grade, pads, forest and walk-surface checks.
2. `node --test engine/v2/engine.test.mjs` — engine regressions, expanded navigation grid, terrain hazard mask and runtime wiring.
3. `node --test tools/validate-poison-river-gameplay.test.mjs` — same-run evidence contract.
4. Playwright geometry capture — top-down, perspective, objectives, crossings, forest and mobile views.
5. Playwright runtime smoke — launch the actual game page, require exactly 11 AI bots, audit each bot's objective route, verify bridge/tunnel paths, start the match and confirm bots move.

## Acceptance boundary

A passing geometry preview or source test is not proof of a complete playable map. CI visual captures and runtime smoke are software checks, not a real-device performance benchmark. The full gameplay evidence gate remains pending until one real Poison River match supplies all eleven bot records, individual navigation routes, all three crossing results, objective routes, raw game log, screenshots and measured FPS/frame-time data. The central jump must not be marked passed before its movement and bot navigation are implemented and tested.
