# WG 2.0 — review of the 09:30 upload (2026-11-29)

**Source commit:** [183b35b972e48901a27f263cd0b63cc8403024fa](https://github.com/desdesyo/CSS-Bot-Community/commit/183b35b972e48901a27f263cd0b63cc8403024fa)  
**Images:** 12 JPG files under `logs/`, timestamped 09:30:00–09:33:05 (+07:00).  
**User description (commit body):** the background is too primitive; map boundary is illogical; trees, power poles, cars, benches and doors remain primitive; building generation is crooked; puddles need natural ripples/reflections and are too black to distinguish from asphalt; a spot appears in the sky and follows the aim, recorded across three frames; the viewmodel has not improved.

## Image review

| File | Observed evidence |
|---|---|
| `09-30-00` | View upward toward a row of simple rectangular skyline masses; no believable distant Detroit urban depth. The horizon is purple/pink but there is no convincing natural sunset. |
| `09-30-10` | Camera looks down over a dark, featureless road/ground junction with a hard, visually confusing edge. |
| `09-30-30` | Close view of tree with clustered spherical foliage, simplified utility pole and overhead wire; buildings remain box-like. |
| `09-31-05` | Bench uses simple rounded slats but remains primitive; door/window/facade details are flat. A strong isolated blue-white light patch appears on the ground. |
| `09-31-28` | Close building corner shows slab-like door/window treatment, exaggerated bright interior surface and awkward intersections. |
| `09-31-50` | Long street view: broad bright orange reflection dominates the asphalt; puddle boundaries and water surface are not readable. HUD shows 24 FPS and P95 57 ms. |
| `09-32-01` | Close puddle view: dark oval water patch with one narrow bright specular streak; natural ripple pattern and water depth are not apparent. |
| `09-32-18` | Four raised semicircular ring artifacts are visible on the road; these read as detached geometry rather than natural water ripples. |
| `09-32-39` | Large nearly black circular object/patch appears against the sky above the skyline. |
| `09-32-44` | The dark circular sky artifact remains visible in another camera orientation. |
| `09-32-48` | The dark sky artifact appears smaller and displaced relative to the view; investigate camera/aim relationship rather than masking it with a static sky adjustment. |
| `09-33-05` | The large dark circular sky artifact is visible again above the street skyline; the overall city still reads as procedural blocks. |

## HUD sample (not a controlled benchmark)

- FPS readings: 24–55; mean approximately 35.5 FPS.
- P95 frame-time readings: 28–65 ms; mean approximately 49.3 ms.
- Lowest observed sample: 24 FPS / P95 57 ms.
- Highest observed P95: 65 ms.

These are twelve individual screenshot HUD samples, not a repeatable benchmark. They justify a dedicated mobile performance test, not a claim about sustained average performance.

## Implementation priorities derived from this upload

1. Trace the sky artifact through scene meshes, sky material, camera-attached objects and lighting; remove its actual cause and verify with a three-angle capture.
2. Make water visibly blue-grey and distinct from asphalt; add animated natural micro-ripples and reflections on puddle surfaces without recreating the detached torus/half-ring artifacts.
3. Rework the Detroit city backdrop and map boundary so the district feels connected to a larger city and the playable edge is both visually and physically logical.
4. Replace or materially improve the primitive trees and utility poles/wires, parked cars, benches, doors/windows and malformed building silhouettes.
5. Rework the first-person rifle/hands and capture actual firing and reload animation.
6. Profile mobile frame pacing and keep visual effects within a measured performance budget.

## Changes made after this report was uploaded

Commit `c1119931f3620fd322232d6c7425b454b0fdfb9e` brightens the puddle albedo, strengthens the water normal detail and increases the normal-map scroll speed. A regression test was added. This is a source-level improvement only: it is **not visually accepted** until a fresh deployed screenshot shows the result on the target device.

The current source also contains a comment documenting removal of a second giant solid sphere that caused a false black-ceiling appearance. The 09:30 frames still show the sky artifact in the older captured build; a fresh capture from the new deployed revision is required to confirm the fix.

## Acceptance capture still required

- City panorama with the horizon and distant Detroit skyline.
- Four-corner boundary walk test with collision diagnostics.
- Close-ups of trees, electrical poles/wires, car, doors/windows and benches.
- Puddle close-up showing brighter natural water ripples and reflections than surrounding asphalt.
- Three camera-angle captures proving the dark sky artifact is gone.
- Rifle firing and complete reload video/log.
- Mobile FPS/P95 report on Redmi 12 and a controlled repeatable session.
