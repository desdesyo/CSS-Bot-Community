# Poison River — coordinate reconciliation audit

**Status: BLOCKED — source hierarchy and coordinate calibration conflict.**
**Scope:** documentary and numerical audit only. No map coordinates, crossings, terrain, routes, spawns, or runtime files were changed.
**Branch:** `claude/poison-river-build`

## Executive result

Stage 3 must not lock routes, spawns, or tactical zones yet. The available project documents disagree about which drawing is authoritative, and the 06.12 digitization uses a different scale interpretation from the Stage 0 layout. The 05.12 primary drawing has not yet been independently measured against the current layout in this audit, so choosing either set of coordinates would be guesswork.

## Evidence and conflict

| Source | Explicit statement | Consequence |
|---|---|---|
| `docs/POISON_RIVER_10_ITERATION_PLAN.md` | Iteration 1 names `logs/IMG_20261205_193101.jpg` and latest direct user clarifications as the primary source. | 05.12 is the operative source in the production plan. |
| `docs/POISON_RIVER_SPEC.md` | Lines 3 and 43 defer to the latest drawing and identify `IMG_20261205_193101.jpg` plus direct clarifications as the current author source. | Reinforces 05.12 for the current production iteration. |
| `docs/WORLDFORGE_SKETCH_20261206_DIGITIZATION.md` | Calls 06.12 the “new primary plan”; says 05.12 remains a separate auxiliary source. | Direct conflict with the production plan/spec. |
| `docs/poison-river-knowledge/08_STAGE0_REGISTER.md` | Says positions were taken from 06.12 “provisional”, topology cross-checked with 05.12, with about ±20 plan-unit uncertainty. | Current Stage 0 geometry is explicitly provisional, not a verified 05.12 trace. |
| `engine/v2/poison-river-layout.mjs` | Header attributes tracing to `IMG_20261206_133022.jpg`; its plan uses 1000×2000 abstract units and 0.15 m/unit. | Current coordinates are derived from 06.12 and use a 150×300 m world footprint. |

## Scale mismatch

The 06.12 digitization document describes X=0–1000 **metres**, Y=0–2000 **metres**, a 35×70 grid, and 28.571 m per cell.

The Stage 0 register and current layout instead describe 1000×2000 **plan units**, multiplied by 0.15 m/unit, yielding 150×300 m.

These are not equivalent calibrations. A 6.67× scale difference exists on both axes. The project must not silently mix metre coordinates from the digitization note with abstract plan units from the runtime layout.

## Numerical cross-check: 06.12 candidates vs current layout

The 06.12 digitization lists approximate landmark centres in metres. The current layout stores centres in its 1000×2000 plan-unit frame. A raw numeric comparison is therefore only a diagnostic, not a valid coordinate conversion; nevertheless, the differences expose that the two records are not a single reconciled trace.

| Landmark | 06.12 digitization (X,Y m) | Current layout centre (u,v) |
|---|---:|---:|
| B | (186, 1886) | (272.5, 1757) |
| CT | (943, 1914) | (920, 1919) |
| T | (43, 29) | (87.5, 87.5) |
| A | (471, 200) | (755, 277.5) |

The MID crossing centres also disagree numerically:
- 06.12 candidate: west bridge X≈86 m, central passage X≈314 m, east collector X≈571 m.
- Current layout: bridge u=180, cubes u=522, tunnel u=851.

Do not infer that either list is correct from this table. It demonstrates missing calibration/provenance and the need for direct image-to-image reconciliation.

## Confidence register

| Item | Confidence | Reason |
|---|---|---|
| 05.12 is the source named by the current production iteration and spec | High | Explicit source statements in both documents. |
| 06.12 was used to derive current Stage 0 positions | High | Explicit Stage 0 register and layout header. |
| Current layout is an approved exact trace of 05.12 | Low / unsupported | No coordinate-by-coordinate 05.12 trace or measured overlay is recorded. |
| 06.12 grid is calibrated to 1000×2000 m | Low | Its own document leaves grid calibration `confirmed:false` and confidence 0.85. |
| Current 150×300 m footprint is the intended final map scale | Unresolved | It is documented as a technical choice, not a confirmed user requirement. |
| Routes/spawns/zones can safely be finalized from current coordinates | No | Source and scale conflicts remain open. |

## Safe decision

1. Preserve the existing Stage 2 crossing preview and current layout unchanged.
2. Do not start Stage 3 route/spawn/zone locking.
3. Reconcile the original 05.12 and 06.12 images side by side, applying EXIF orientation before pixel measurement.
4. Record the authoritative drawing, map dimensions/units, grid calibration, and landmark/crossing centres in one provenance-backed table.
5. Only after that, update the layout and its tests in a dedicated commit; retain old values and explain every changed coordinate.

## What this audit does not claim

- It does not claim that 05.12 has been visually measured or that the image proves any specific replacement coordinate.
- It does not claim the 06.12 candidates are accurate or approved.
- It does not pass Stage 0 or Stage 3 production gates.
- It does not change `main`, publish Pages, merge branches, or alter the game runtime.

## Source links

- [05.12 primary drawing file](../../logs/IMG_20261205_193101.jpg)
- [06.12 drawing file](../../logs/IMG_20261206_133022.jpg)
- [06.12 digitization notes](../WORLDFORGE_SKETCH_20261206_DIGITIZATION.md)
- [Production iteration plan](../POISON_RIVER_10_ITERATION_PLAN.md)
- [Stage 0 register](08_STAGE0_REGISTER.md)
- [Current layout source](../../engine/v2/poison-river-layout.mjs)
