# WG2 camera, city geometry and mobile performance — 29 November 2026

## Evidence reviewed

The latest 30-view audit captured at 14:54:45 Krasnoyarsk time reported 6 FPS. The individual frames showed several cameras aimed into nearby brick or metal walls instead of down open streets. User screenshots at 14:52–14:55 showed 6–8 FPS and P95 frame times of 148–233 ms.

## Root causes confirmed in source

- The 30-view camera aimed every position toward the map's geometric centre. Its target was near ground height, so the camera pitched down instead of preserving an eye-level horizon.
- Static map meshes were merged only by material into 25 district-wide batches. Their oversized bounds defeated useful frustum culling, so distant geometry could remain active while the player viewed one street.
- Imported GLB submeshes explicitly set `alwaysSelectAsActiveMesh=true`, forcing off-screen city assets into the active render set.
- The surrounding-city facade layout used building width for X-side facades even though those facades run along depth; fire-escape placement used the same reversed dimension.
- The 250 m city apron used a uniform concrete material without a world-scale aggregate map.

## Changes in this release candidate

- Each of the 30 capture points now evaluates four street-axis sightlines against actual scene geometry, scores lateral clearance, and shifts the camera within its own zone when the current position is cramped.
- Capture cameras remain at 1.72 m eye height, target 1.57 m, use a narrower 0.88 rad field of view, and record forward/side clearance in the manifest.
- Static architecture is merged by material and 36 m spatial cell; each resulting batch is frozen so off-screen city chunks can be culled independently.
- Imported models retain normal frustum culling, disable unused mobile shadow reception, and freeze their static transforms after placement.
- X-side frontage spacing and fire-escape alignment now use depth; city blocks gain projecting corner piers, cornices, stepped rooftop penthouses, and industrial sawtooth roof monitors.
- The distant concrete apron now uses a repeating rain-dark aggregate texture. The game render resolution and native mobile scale are not reduced.

## Acceptance status

Source-level fixes and regression tests are included. The actual mobile FPS improvement and the visual quality of all 30 new frames remain **pending a fresh deployed-device run**; no FPS gain is claimed until that report is available.
