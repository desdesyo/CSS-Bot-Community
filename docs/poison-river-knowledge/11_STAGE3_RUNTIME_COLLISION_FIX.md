# Poison River — Stage 3 runtime collision repair (2026-12-29)

## Scope
A focused repair to the existing WorldForge runtime crossing surfaces. This is not a Stage 3 acceptance report and does not close the stage.

## Root cause found in the authored runtime
The runtime creates bridge deck planks, tunnel floor and north/south approach ramp meshes, but explicitly disables Babylon mesh collisions on those walk surfaces. Visual geometry therefore exists without those meshes participating in the engine's mesh collision system. The central container bodies already use the default collidable box path; decorative ribs remain non-colliding.

## Changes
- Bridge plank meshes now set `checkCollisions=true`; they remain non-pickable to avoid interfering with weapon picking.
- Right tunnel continuous floor now sets `checkCollisions=true`; it remains non-pickable.
- North/south crossing ramp meshes now set `checkCollisions=true` and carry `collisionSurface:true` metadata.
- Under-deck bridge cross bearers remain non-colliding, preserving the existing explicit safeguard against invisible blockers.

## Regression coverage added
`engine/v2/poison-river-map.test.mjs` now asserts the intended runtime collision flags and that the under-deck bearers remain excluded.

## Validation status
- Source changes committed on `claude/poison-river-build`.
- Branch remains 40 commits ahead of `main`, 0 behind; no merge or Pages publication performed.
- GitHub Actions run was not returned for the push during this session. The new regression test and browser/runtime smoke therefore remain **unexecuted/unverified** here.
- No live player traversal, bridge walk, container jump/landing, tunnel traversal, or collision logs were captured. A source-level flag fix is not gameplay proof.

## Gate
**FAIL / OPEN.** Stage 3 remains open until the Poison River map test workflow passes and a real runtime session demonstrates player traversal over the bridge, five jumps/landings across the four MID containers, and passage through the dry tunnel without falling, snagging, invisible walls, or height discontinuities. Do not start Stage 4 on the strength of this repair alone.
