# Codex Task: Integrate Poison River Stage 1 into SOLO:WG as a reversible playable map

Status: READY FOR IMPLEMENTATION  
Target repository: `desdesyo/CSS-Bot-Community`  
Base branch: `main`  
Work branch: `codex/poison-river-stage1-game-integration`  
Source prototype branch (read-only): `claude/poison-river-build`  
Task owner: Codex

## Goal

Integrate the Claude Poison River Stage 1 prototype into the actual SOLO:WG Babylon.js game runtime as a separately selectable, fully playable map. This is not a request to publish or link the standalone viewer. The result must run through the existing game entry point, HUD, team selection, player controller, combat, rounds, bots, navigation and minimap.

## Repository facts verified before handoff

- Production game entry point is `engine/v2/index.html`, which loads `engine/v2/engine.js`.
- The current game runtime already has a WorldForge Poison River map under map id `poison-river`, built by `engine/v2/poison-river-worldforge.mjs`.
- The existing game map selector currently includes `city-v3`, `stable-wg2`, and `poison-river`.
- Existing Poison River runtime behavior is coupled to `POISON_RIVER_MODE`, its WorldForge geometry, collision boxes, walk-height/water helpers, jump pads, exposure, objectives, and navigation grid. Do not silently route Stage 1 through those old helpers.
- Claude's prototype source lives on `claude/poison-river-build`; its Stage 1 layout uses a 1000×2000 plan and a 0.15 m/unit transform (150×300 m world). It is not the same geometry or height profile as the existing WorldForge Poison River map.
- Prototype source files include `poison-river-stage1.mjs`, `poison-river-layout.mjs`, `poison-river-crossings.mjs`, `poison-river-tactics.mjs`, and `poison-river-tactics-view.mjs`. Inspect the full source and tests before implementation.

## Non-negotiable isolation and rollback rules

1. Keep the existing map id `poison-river` and its WorldForge implementation intact. It must remain selectable and behave exactly as before.
2. Add Stage 1 under a new map id, preferably `poison-river-stage1`.
3. Do not merge, push to, or edit `claude/poison-river-build`. Treat it as read-only source material.
4. Do not replace the current WorldForge GLB/assets/map with prototype files or use an iframe/standalone viewer as a substitute for in-game integration.
5. Keep all implementation commits on this work branch. Do not modify `main`.
6. Do not enable or modify production GitHub Pages deployment workflows. Do not deploy Pages.
7. Make rollback immediate: selecting `poison-river` must restore the prior implementation. A feature flag such as `solo_poison_river_stage1_enabled_v1` may additionally gate the new map, but the separate map id is mandatory.
8. Do not rewrite unrelated game systems or change City V3 behavior.

## Required implementation

### A. Babylon.js map integration

- Reuse the Stage 1 geometry/layout as editable source modules in the game runtime, not the standalone viewer HTML.
- Add a map builder that returns map metadata and creates Babylon meshes/materials in the existing scene.
- Preserve the authored Stage 1 scale, coordinate transform, elevation profile, forest/river/gorge, objectives, routes, bridge, four chemical cubes, and tunnel.
- Build the four cubes and crossings as actual game-world geometry with explicit collision policy.
- Avoid duplicate Babylon engines, canvases, scenes, or independent render loops.

### B. Runtime adapter

Create an isolated adapter for `poison-river-stage1`. It must provide or map:
- team spawn anchors for T and CT;
- objective anchors A and B, bomb-site interaction and round logic;
- world bounds and coordinate conversion;
- ground/walk height and walkability;
- water/channel exposure behavior, if part of the authored design;
- jump pads/links and valid landing surfaces;
- collision geometry and navigation grid;
- bot navigation/route metadata;
- minimap bounds, player marker and objective markers.

Do not reuse `samplePoisonRiverWalkHeight`, `isPoisonRiverWalkableAt`, `POISON_RIVER_JUMP_LINKS`, or other WorldForge-only map helpers for Stage 1 unless the adapter explicitly translates their coordinate and semantic contracts. Prefer Stage 1-specific named helpers.

### C. Full game loop

Stage 1 must use the existing SOLO:WG game systems:
- match start and T/CT selection;
- first-person camera and desktop WASD/mouse/Shift controls;
- mobile joystick/look/fire controls;
- firing, hit detection, reload, ammo and health;
- death/respawn/spectator and round transitions;
- bot spawning, pathfinding and tactical routes;
- minimap and HUD.

No standalone viewer-only controls or camera rigs.

### D. Gameplay and collision validation

Verify in the actual game runtime:
- T and CT spawn at the intended anchors and face sensible directions;
- A and B are reachable and correctly assigned;
- bridge deck and both approaches are walkable, with no falling through or invisible wall;
- all four mid containers have correct collision and jumpable top surfaces;
- every required jump is physically reachable and has a safe landing;
- tunnel is traversable end-to-end and does not trap the player;
- T↔CT routes work through the intended crossings;
- bots can path to both objectives and do not route through toxic water/solid geometry incorrectly;
- water exposure and death/damage rules behave consistently with the intended design;
- map bounds prevent leaving the playable space.

If a traversal cannot be validated, do not claim it works. Record the exact blocker and evidence.

### E. Tests and QA

- Run all existing Stage 1 layout/tactics tests from the source branch after porting them or an equivalent test suite.
- Add adapter tests for coordinate conversion, bounds, spawn/objective anchors, walk height, walkability, crossing collision metadata, jump links, and minimap mapping.
- Add regression checks proving the original `poison-river` and `city-v3` modes still select and initialize through their existing paths.
- Run the repository's relevant Node tests and CI checks.
- Browser smoke test the actual game entry with `?map=poison-river-stage1&qa=1`; also test `?map=poison-river&qa=1` and City V3.
- Capture screenshots/logs for map loaded, T spawn, CT spawn, bridge, mid cubes, tunnel, A/B and minimap.
- Audit console errors, missing imports/assets, global diagnostics, collision/nav metadata, and frame-time/FPS on desktop and a mobile/coarse-pointer profile.

## Acceptance criteria

The task is complete only when:
1. `poison-river-stage1` is a distinct option in the actual SOLO:WG map selection and loads inside the normal game runtime.
2. The old `poison-river` option remains unchanged and is a working rollback path.
3. The full game loop works on Stage 1, including team selection, player controls, weapons, rounds, bots and minimap.
4. Bridge, cubes, tunnel, water, jumps, spawns and objectives pass the validation above.
5. Relevant tests and browser smoke checks pass; any unsupported claim is marked as a blocker rather than hidden.
6. Evidence is committed to this branch and linked in the completion report.
7. A Draft PR is opened against `main`; it is not merged and nothing is deployed.

## Required Codex completion report

Publish a concise report in the PR and a committed `docs/reports/poison-river-stage1-game-integration.md` containing:
- implementation summary and exact commit SHA(s);
- files changed and architecture/adapter contracts;
- tests run with pass/fail counts and commands;
- browser/device QA results;
- screenshots and logs;
- FPS/performance observations;
- known limitations and remaining blockers;
- exact rollback procedure.

Do not mark this task complete based only on code review or the standalone Stage 1 viewer. The evidence must come from the actual game runtime.
