# Poison River — visual remaster and performance plan

## Scope lock
This work changes only the playable Poison River visual/rendering path. Preserve the accepted map layout, terrain silhouette, mountain placement, river course, crossings, buildings, spawn/objective positions, navigation, collisions, gameplay, bot AI and world scale. Do not touch City V3, Stable WG2, Tactical Sandbox, WorldForge Modeler or Cartographer. The Stage 1 runtime is the active Poison River builder for both current Poison River map selectors; edits must follow that live path.

## Intended result
A natural mountain forest immediately after rainfall: readable mountain/forest silhouettes, a short and deliberate high-detail view range, soft blue sky with sparse slowly drifting white clouds, subtle wet sheen on non-ground/non-trail surfaces, a natural slightly turbid blue-green river with moving surface detail, reflection and light refraction, crisp oblique ground textures, and restrained contact shading. Preserve 30+ FPS as the target on Redmi 12; visual features must degrade gracefully rather than stall the frame.

## Phase 0 — baseline and protection
1. Read the actual live map selector and runtime builder before editing.
2. Keep the approved geometry and gameplay contracts unchanged.
3. Record current render settings and device capability limits.
4. Keep visual features isolated behind a Poison River-only profile; no global renderer changes for other maps.

## Phase 1 — visibility and draw workload
1. Set the player camera's Poison River far plane to approximately one quarter of the playable map's long dimension (about 84 world units in the current Stage 1 coordinate space).
2. Keep the near plane small and preserve the sky as infinite-distance content.
3. Use exponential-squared atmospheric fade so the cut-off is not a hard wall; distant detail should dissolve into the mountain atmosphere.
4. Ensure the sky/backdrop remains visible and the map's gameplay/collision meshes are not deleted or moved.
5. Apply anisotropic filtering to every loaded texture using the GPU-reported maximum, capped at 16x desktop and 8x mobile. Do not allocate larger textures just to enable AF.

## Phase 2 — sky and atmosphere
1. Replace the flat grey overcast look with a natural blue upper sky and a softly lit horizon.
2. Generate sparse, soft-edged white cloud forms once into a compact 256×128 texture; sample it in the sky shader and scroll slowly with a time uniform.
3. Avoid volumetric clouds, extra particles, external assets and additional full-screen passes.
4. Retain the current infinite sky-follow behavior and fog-safe horizon.

## Phase 3 — wet-surface response
1. Keep forest floor and authored trails excluded from the wet-surface treatment.
2. Give rock, timber, foliage, concrete and building surfaces a restrained wet response through PBR roughness/reflectivity, not mirror-like global gloss.
3. Reuse existing materials/textures and environment data. Avoid per-frame material creation and avoid full-resolution planar reflection passes.
4. Use a single low-resolution, one-time environment capture for the river only where supported; water must still render correctly if the capture cannot be created.

## Phase 4 — river
1. Preserve the exact existing river mesh, course, width, bed and crossings.
2. Remove the yellow/olive colour treatment and replace it with natural blue-green, slightly turbid water.
3. Add lightweight animated wave normals/ripples in a shader, not CPU-side vertex rewrites.
4. Add Fresnel-weighted environment reflection and subtle refraction/distortion; no expensive per-frame planar reflection.
5. Keep the river legible over the terrain and avoid opaque flat colour or excessive transparency.
6. Apply the same natural water family to the mountain source stream and waterfall without changing their geometry.

## Phase 5 — anisotropic filtering and ambient occlusion
1. Set anisotropic filtering on all scene textures, using actual GPU capability and mobile/desktop caps.
2. Add a conservative SSAO2 pass only when Babylon and the device support it; use reduced resolution and sample count on mobile. Disable SSAO on software renderers and use a 64px one-shot reflection capture there to avoid software-rasterizer stalls.
3. Treat AO as a contact-depth cue, not a dark global filter. Keep radius and strength restrained.
4. If frame time becomes unhealthy, disable AO before reducing render resolution or changing map geometry. AF remains enabled.

## Phase 6 — wet lighting and material audit
1. Reuse the existing directional and hemispheric lights.
2. Add restrained environment response to non-ground/non-trail PBR materials.
3. Preserve readable dark areas, natural foliage colours and objective visibility.
4. Do not add a second shadow system or expensive screen-space reflection pass.

## Phase 7 — verification
1. Unit-test the visual profile's distance, AF caps, AO quality tiers and graceful feature fallback.
2. Run focused Poison River source tests and the existing engine test suite relevant to map geometry, crossings, terrain, forest and rendering.
3. Check module syntax and inspect the diff for scope leakage.
4. Verify the map root, collision/navigation data, river dimensions and objective/spawn contracts are unchanged.
5. Inspect runtime diagnostics for actual camera far plane, active AO state, anisotropy levels, river material and sky mode.
6. Do not claim measured Redmi 12 FPS without a real-device run. Desktop/CI FPS is not a substitute. Keep the runtime quality governor able to shed AO/shadows if the GPU is overloaded.

## Acceptance
- No geometry/gameplay regressions and no edits outside Poison River visual runtime, focused tests and this plan.
- Camera detail range is bounded and atmospheric, with distant landscape still providing a coherent silhouette.
- AF is actually applied to loaded textures and capped by hardware support.
- River is visibly natural blue-green, animated, reflective and subtly refractive; no yellow/urine tint.
- Sparse clouds move slowly against a blue sky.
- Wet response is visible on non-ground/non-trail surfaces without mirror-like over-gloss.
- AO is restrained and has a mobile-safe quality tier/fallback.
- No new network dependency, paid service, large asset or continuous high-cost reflection pass.
- Report source-level/automated validation separately from actual device visual/FPS acceptance.
