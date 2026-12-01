# WORLD ARCHITECT AI — POISON RIVER validation task

**Task state:** GENERATED PREVIEW ONLY. This is an isolated WAA authoring test. It does not replace or silently overwrite the Babylon.js game-runtime map.

## Source of truth

Follow `docs/POISON_RIVER_SPEC.md` and `engine/v2/poison-river-map.mjs`. Preserve the agreed 176 × 132 map bounds and the north-south river channel.

## Required execution order

1. Remove every previously generated scene object and start from a clean field. Do not leave old props, trees, buildings, water surfaces or repeated instances behind.
2. Build one continuous sculpted terrain heightfield across the complete 176 × 132 bounds. Use a raised western bank around objective A (target +5.2 m), a depressed eastern basin around B (target −1.35 m), and a continuous central river valley with a bed target near −2.35 m. Avoid abrupt cliffs and discontinuous ground.
3. Place the first gameplay blockout objects: laboratory A, server building B, chemical tanks, server racks and the service van. Keep objective footprints and approach corridors readable.
4. Add distinct T and CT spawn groups at opposite map ends. Spawn markers must be on dry, walkable bank terrain, not in the river channel. Current preview anchors: T (-22, -59), CT (+22, +59), with five markers per team.
5. Carve and fill the north-south toxic river, approximately 18 m wide and 2.4 m deep. Keep shoreline transitions continuous.
6. Build the left bridge, right underwater-tunnel crossing and central container-jump route. Keep their approach geometry connected to the banks. These are separate risk routes, not interchangeable decorative props.
7. Add the two differently elevated, accessible sniper perches, intact and ruined structures, industrial barrels and cable/pipe runs from the source specification. Add the 128-tree perimeter forest using shared instanced geometry/materials and place every trunk/collider on the sampled terrain height.
8. Apply overcast cloudy weather with a weak warm sun, cool grey sky, restrained fog and diffuse lighting. Keep contrast sufficient for player silhouettes and navigation.
9. Cover the playable land with a simple grass ground material. Do not generate individual blades. Add a single low-poly grass-tuft asset repeated through spatially chunked GPU instancing as the stress-test object.

## Performance experiment

The editor exposes repeat counts 100, 500, 1,000, 1,600, 5,000 and 10,000. Reuse one geometry and one material. Split instance batches into 32 m spatial cells. Report requested and actually created instances, occupied cells, draw calls, triangles, FPS and rolling frame-time p50/p95. Do not claim mobile performance without a real device test.

## Validation

- The A and B building pads must be level across their complete footprints; check the sampled heightfield, not only the center point.
- The terrain's sampled maximum grade must remain at or below 0.48; no non-finite height samples are allowed.
- Every T/CT spawn marker must sit on dry terrain with at least 0.2 m clearance above the toxic-water surface.
- Bridge deck ramps and both tunnel approach ramps must meet the sampled terrain at their outer portals; tunnel side retaining walls must follow the ramps.
- Building shells must have an actual doorway opening. Static collision metadata must be compound per solid mesh, not one bounding box around an entire building (which would seal the doorway).
- Capture and inspect perspective, top-down and mobile screenshots after each generated scene; include object/collider counts, draw calls, triangles and frame-time metrics. Source tests alone do not pass visual acceptance.

- Verify terrain bounds and all three elevation anchors.
- Verify T and CT spawn groups are outside the river and sit on dry terrain.
- Verify river orientation, width and depth.
- Verify bridge/tunnel/jump positions cross the channel and have connected approaches.
- Verify A/B, both accessible sniper perches, intact/ruined structures, support props and the terrain-following 128-tree perimeter forest exist.
- Verify one shared grass geometry/material is reused across all cells.
- Verify clearing and rebuilding does not duplicate old scene objects or leak per-build cloud/terrain resources.
- Capture top-down, perspective and close-up views; record FPS, p50/p95 frame time, draw calls and triangles.

## Delivery labels

Use only these statuses: PLANNED, GENERATED, INTEGRATED, AUTOMATED-TESTED, PLAYABLE-VERIFIED. Current WAA result is **GENERATED** in a separate Three.js preview. It is not yet INTEGRATED into the Babylon.js game runtime and is not PLAYABLE-VERIFIED.
