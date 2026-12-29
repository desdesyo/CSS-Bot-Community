# Poison River Stage 1 — SOLO:WG game integration

**Status:** IN PROGRESS — source integration and Node regression checks pass; browser/runtime acceptance remains open.  
**PR:** https://github.com/desdesyo/CSS-Bot-Community/pull/301  
**Branch:** `codex/poison-river-stage1-game-integration`  
**Implementation head:** `62b20c41db77e184ded7ac963bd6120d12b1187c`  
**Source:** `claude/poison-river-build` (read-only)

## Implemented

- Added `poison-river-stage1` as a separate selectable map in the existing Babylon.js game runtime.
- Ported Claude's Stage 1 layout, terrain, river, crossing, tactics/cover modules into the game scene. The runtime adapter creates one scene/world root; it does not launch a second engine, iframe or standalone viewer.
- Added Stage 1 spawn/objective anchors, walk-height and walkability adapters, toxic-water sampling, and Stage 1 bridge/tunnel/cube traversal routes.
- Added collision metadata for bridge rails/posts, tunnel side walls/portal piers, chemical cube components and cover objects. The terrain and river remain heightfield/water surfaces rather than giant AABB blockers.
- Set Stage 1 to a solo match: CT player by default, exactly one hostile T bot, with bot mode toggles locked. The bot uses the bridge route for reliable pursuit; the authored cube jump chain is exposed to traversal QA.
- Connected the authored AK-74 model to the first-person rifle slot, with the muzzle flash aligned to the authored muzzle. Stage 1 uses a 30-round magazine and 180 reserve rounds.
- Added the Stage 1 choice to the map selector and updated the engine cache key.

## Changed files

- `engine/v2/engine.js`
- `engine/v2/index.html`
- `engine/v2/engine.test.mjs`
- `engine/v2/poison-river-stage1-runtime.mjs`
- `engine/v2/poison-river-layout.mjs`
- `engine/v2/poison-river-stage1.mjs`
- `engine/v2/poison-river-crossings.mjs`
- `engine/v2/poison-river-tactics.mjs`
- `engine/v2/poison-river-tactics-view.mjs`

The existing `worldforge-ak74.mjs` asset is reused. Claude's source branch and the production `main` branch were not modified.

## Checks completed

- GitHub Actions **Validate mobile render patch**: SUCCESS on implementation head `2576c4e6f3bd2e8803f822764bb3800930da0d2c`.
  - `node --check engine/v2/engine.js`
  - `node --check engine/v2/engine.test.mjs`
  - Engine regression suite passed.
  - Map-report regression suite passed.
- The engine regression suite now imports the Stage 1 runtime adapter and checks T/CT spawn heights and walkability, route-graph connectivity, four cube platforms, five jump links, jump-pad lookup, toxic-water probe, single-hostile-bot wiring, and AK-74 integration.

Run: https://github.com/desdesyo/CSS-Bot-Community/actions/runs/52456476116

## Remaining acceptance work

Not yet verified in a real browser/game session:
- full visual review of the loaded map;
- player movement and collision around the terrain, bridge, four cubes and tunnel;
- live enemy-bot navigation and combat;
- AK-74 alignment, firing, reload and HUD in first person;
- console/runtime error audit;
- desktop/mobile screenshots and FPS measurements.

Do not mark this integration complete or merge/deploy until these checks have actual runtime evidence.

## Rollback

Select the original `poison-river` map in the map selector. Stage 1 uses its own map ID and adapter; the original WorldForge map remains on its existing path. Since this PR is still unmerged, closing/reverting this branch also leaves production unchanged.
