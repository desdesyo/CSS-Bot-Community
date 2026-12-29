# Stage 1.1A — Replace rejected extreme terrain with the approved local-relief profile

**Status:** CHATGPT_APPROVED_EXECUTION_TASK  
**Parent:** Production Stage 1 — Poison River  
**Executor:** Claude  
**Branch:** `claude/tactical-smart-bots-overhaul-blueprint`  
**Predecessor:** [Stage 1.0 baseline report](reports/2026-12-29-STAGE-1-0-BASELINE.md)  
**Authoritative design:** [Poison River master contract](../../docs/POISON_RIVER_MASTER_SPEC.md)  
**This task is authorization to implement the exact bounded change below. Do not spend a session writing another proposal or repeating the Stage 1.0 audit.**

## Objective

Correct the existing shared terrain source so the map is a predominantly level forest industrial site, not the rejected mountain/gorge map. Preserve the accepted XY layout and all existing trail/crossing positions. This is a terrain-profile correction only; do not build structures, change map selection, redesign routes or begin visual polish.

## Fixed design decisions for this task

- Keep `PLAN`, `METRES_PER_UNIT`, `planToWorld`, `worldToPlan`, `ZONES`, `TRAILS`, `CROSSINGS` and `CUBES` XY coordinates unchanged.
- Keep the 1000 × 2000 authoring plan and 0.15 m/unit scale (150 × 300 m).
- Main terrain and MID baseline: 0 m, with only restrained natural surface variation.
- T, CT and B playable base/objective pads: 0 m. Do not retain the old ±10 m zone elevations.
- A laboratory pad: +2.5 m relative to the main baseline, within the master contract's approximately 2–3 m rise. Blend the approach so ordinary walking routes remain traversable.
- Tunnel: retain a dry, walkable tunnel at the existing accepted XY location. The earth cover is a small local mound, maximum +1.5 m above baseline; it must not become a mountain or block the tunnel opening/interior.
- Remove the generated mountain crest, broad ridge/mountain mass and deep gorge profile. The toxic river remains a river channel with banks, not a deep ravine. Preserve toxic-water semantics and all three existing crossing locations.
- The T-base rockfall is a localized story/prop feature for a later structures/dressing task; do not use it to justify a large terrain slope in this task.
- Do not move any zone, trail, crossing, spawn or objective. Do not reinterpret the drawing or recalculate XY.

## Exact scope

Expected source/test files:
- `engine/v2/poison-river-layout.mjs`
- `engine/v2/poison-river-layout.test.mjs`

Touch `engine/v2/poison-river-stage1.mjs` or `engine/v2/poison-river-stage1-runtime.mjs` only if a direct dependency on removed terrain helpers makes it necessary. If so, explain the dependency in the report and keep the diff minimal. Do not edit `engine.js`, map selector, structures, assets or unrelated modules in this task.

## Execution sequence — one bounded work session

1. Run `git status --short --branch` and record branch + HEAD. Inspect staged/unstaged diffs, untracked files, worktrees and stashes. Preserve all local work. If the branch is not the specified branch, HEAD is not the report checkpoint or there is unexplained local work, do not overwrite or reset anything: save a short blocker/handoff report and stop.
2. If the state is safe, read only the two source/test files above and the master contract section on terrain/river. Do not repeat the Stage 1.0 repository audit or reread the historical archive.
3. Implement the fixed terrain profile. Keep public exports used by runtime consumers, or update only directly dependent callers if removal is unavoidable. Do not leave dead mountain/gorge behaviour reachable from the game runtime.
4. Update focused tests: preserve coordinate round-trip, quadrant, route network, crossings, toxic-water and tunnel-floor tests; replace assertions that require the rejected mountain/gorge/±10 m profile with explicit tests for flat baseline, A at +2.5 m, T/CT/B at 0 m, small tunnel mound capped at +1.5 m, and walkable approaches.
5. Run exactly:
   - `node --test engine/v2/poison-river-layout.test.mjs`
   - If a runtime adapter/caller was changed: `node --test engine/v2/engine.test.mjs`
   Do not run broad repository suites or browser capture unless a focused test demonstrates a reason.
6. Inspect the complete diff. Confirm XY constants are byte-for-byte unchanged and only approved files changed. Commit one coherent checkpoint.
7. Publish the report specified below, then stop. Do not start 1.1B, 1.2, structures, map selector cleanup or any later stage.

## Acceptance criteria

- Accepted XY constants and all trail/crossing coordinates are unchanged.
- No broad mountain, ridge or deep gorge profile remains in active terrain sampling/rendering.
- T, CT, B and MID are level at 0 m; A is +2.5 m.
- Tunnel mound is local and no higher than +1.5 m; tunnel floor/cut remains dry and walkable.
- River still has a visible channel and toxic-water sampling; the three crossings remain at their existing positions.
- All focused tests pass. No claim is made about full player traversal or visual acceptance at this substage.
- Full diff and commit are recorded.

## Required checkpoint report

Create `docs/tsbo/reports/2026-12-29-STAGE-1-1A-TERRAIN.md` containing:
- starting branch/HEAD and local status findings (including whether any work was preserved);
- exact files changed and why;
- fixed terrain profile implemented and how the mound/A rise are represented;
- confirmation that XY constants were not changed;
- exact test commands and actual pass/fail output;
- commit SHA and parent SHA;
- known limitations and the next task ID only.

If a local-state blocker prevents implementation, create a clearly named blocker report instead; do not pretend the task ran.

## Resource rule

This is one source module plus one focused test module. Do not spend allowance on another design document, a second plan review, broad discovery, unrelated cleanup, screenshots that cannot prove this terrain contract, or repeated tests. If an unexpected dependency makes the task larger than this boundary, record the exact dependency and stop for ChatGPT rather than expanding scope.
