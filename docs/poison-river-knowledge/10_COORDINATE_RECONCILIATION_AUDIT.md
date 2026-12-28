# Poison River — coordinate source decision (supersedes initial audit)

**Decision: use Claude's existing Stage 0 digitization and coordinate model as the working source.**
**Owner direction:** the user explicitly confirmed that Claude determined the source/data correctly and instructed us to use Claude's data.
**Scope:** source decision and documentation correction. No coordinate values or map geometry were changed in this commit.

## Accepted working data

1. The 06.12 drawing `logs/IMG_20261206_133022.jpg` is the primary digitized XY plan.
2. The 05.12 drawing remains a supporting/auxiliary reference; it does not override Claude's 06.12 digitization.
3. Use the existing 35×70 candidate grid and Claude's preserved grid-derived landmark candidates and traced contours. Keep their source provenance and confidence; do not pretend approximate centres are exact building boundaries.
4. Use the Stage 0 plan frame of 1000×2000 plan units and `METRES_PER_UNIT = 0.15`, yielding a 150×300 m world footprint. This is Claude's deliberate game-scale mapping choice, not a claim that the drawing's author coordinate labels are metres in the Babylon world.
5. Keep axes as already implemented: plan X is map width, plan Y is map length; Babylon world X is width, world Z is length, world Y is elevation. MID is plan Y=1000 and crossing surfaces are at world height 0.
6. Keep current `ZONES`, `TRAILS`, `CROSSINGS`, `LANDMARKS`, `RIVER` and `HEIGHTS` from `engine/v2/poison-river-layout.mjs` as Claude's current working dataset.

## Correction to the previous audit

The earlier audit incorrectly treated the 06.12 drawing's author coordinate labels (0–1000 m / 0–2000 m) and the engine's normalized game-world scale (1000×2000 plan units × 0.15 m/unit) as competing calibrations. They are separate layers: source-plan coordinates/provenance versus a chosen playable world scale. The raw comparison of 06.12 landmark centres against the current layout's zone centres was not a valid contradiction test: it compared approximate point candidates with separately traced zone extents/centres in a normalized plan frame.

The previous audit's recommendation to block further work solely because of that numeric mismatch is withdrawn. Do not revert or rescale the current layout based on that comparison.

## Remaining honest limitations

- The 35×70 grid calibration in the digitization record remains marked `confirmed:false`, confidence 0.85. Preserve that metadata; do not silently relabel it as independently measured.
- Landmark centres retain their stated confidence (roughly 0.55–0.75); they are not zone boundaries.
- Unclassified corridors remain unclassified unless the drawing or direct user clarification supplies semantics.
- The accepted working dataset is suitable to continue implementation as Claude authored it. Final production acceptance still requires the separate visual/runtime/gameplay gates in the iteration plan.

## Next implementation sequence

Continue the existing project plan using Claude's data without re-deriving or rescaling it:
- Complete the three crossing structures in the actual game runtime and prove collision/player traversal (not preview-only).
- Then proceed to the route/spawn/tactical-zone stage using the accepted `TRAILS` and `ZONES` data, with a coordinate table and connectivity checks.
- Do not merge to `main` or publish Pages without explicit user permission and the required release gates.

## Sources

- [Claude's 06.12 digitization](../WORLDFORGE_SKETCH_20261206_DIGITIZATION.md)
- [Stage 0 register and coordinate model](08_STAGE0_REGISTER.md)
- [Current coordinate/layout source](../../engine/v2/poison-river-layout.mjs)
- [Master spec](../POISON_RIVER_MASTER_SPEC.md)
- [10-stage production plan](../POISON_RIVER_10_ITERATION_PLAN.md)
