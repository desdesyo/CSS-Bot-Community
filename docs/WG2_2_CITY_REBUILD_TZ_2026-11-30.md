# WG 2.2 — City rebuild / immutable 30-view acceptance plan

Status: active design specification. The working renderer commit remains the safe baseline; all redesign work is developed behind an explicit map-version switch until visual and Redmi 12 acceptance.

## Player-approved visual identity

- Quiet Detroit-inspired mixed industrial/residential quarter at blue hour after rain.
- Cool blue/grey architecture, dark wet asphalt and stone, restrained warm practical lights, visible orange/copper sunset at the horizon.
- The district must feel embedded in a larger city, never a floating arena, empty diorama, perimeter wall or sky-only horizon.
- Preserve the qualities the player repeatedly requested: believable urban depth, coherent connected streets, dimensional facades/openings, natural trees, grounded street furniture/vehicles, readable puddles, atmospheric skyline, and uncluttered first-person composition.
- No Norse/Viking architecture, generic fantasy props, Minecraft-like repeated boxes, decorative filler or arbitrary geometry.

## New city plan — build from the street network outward

1. **Urban structure first:** connected street hierarchy, short walkable blocks, intersections, alleys, a civic node, service access and a small green/pocket park. Streets continue visually beyond the playable footprint.
2. **District identity:** mixed-use main street, brick residential frontage, industrial/service yard, and a small civic/public-space node. Each zone gets a distinct but compatible building rhythm and material palette.
3. **Building massing:** varied 2–5 storey heights, stepped rooflines, corner buildings, setbacks, parapets, roof plant and occasional taller distant landmarks. Avoid identical box footprints.
4. **Facade grammar:** plinth/base, ground-floor entrances and shopfronts, repeated-but-varied upper-floor bays, recessed glazing, sills/lintels, cornices, downpipes, service equipment and roof edges. Every facade is designed as a street-facing elevation, not a texture pasted on a cube.
5. **Street section:** carriageway, kerb, continuous sidewalk, threshold/stoop, tree/furniture zone, drains and crossings. Preserve clear player traversal and readable cover.
6. **Landscape:** trees with varied canopy silhouettes and trunk branching; planted beds and small green spaces follow street geometry and do not block important combat sightlines.
7. **Lighting/weather:** blue-hour ambient fill, warm practical lamps, visible copper horizon, localized puddle reflections stronger than broad asphalt glare, no overblown mirror-like road.
8. **Gameplay legibility:** protect approach lanes, sightlines, cover spacing, spawn separation and route choice. Visual richness must not create unfair occlusion or confusing navigation.

## 30 immutable camera acceptance views

The exact 30 approved positions and directions are preserved in `engine/v2/wg2-photo-cameras.mjs`. These are inspection cameras, not minimap markers. They must not be moved, auto-corrected, re-spaced, or used for runtime raycast-based auto-decoration. Every map iteration is reviewed from all 30 poses; report each view's visible changes and regressions.

## Rendering / performance guardrails

- Redmi 12 remains the reference device.
- Keep native render scale 1× and engine MSAA off; do not use dynamic resolution reduction to hide a heavy map.
- FXAA may be enabled as a single lightweight post-process and must be measured against the working no-AA build.
- Prefer material reuse, instances and static batching; avoid per-frame picking, large numbers of unique materials, per-camera raycast grids, reflection render targets and expensive full-screen effects on mobile.
- Target 40 FPS across the map; 70 FPS is aspirational. Report average, P50/P95/P99 frame time, 1% low, active meshes, draw calls, render CPU time and browser stalls. No target is declared achieved without a fresh on-device log.

## Reference-study method

Use real streetscape references to classify: enclosure ratio, building-to-street proportion, frontage continuity, entrance frequency, ground-floor transparency, block/intersection pattern, street-tree placement, public-space edges, materials, lighting and skyline layering. Use Google Street View / Maps as a visual study tool where accessible, but do not claim an inspection of a panorama that was not actually opened. Translate reference observations into measured modular geometry and gameplay checks, not direct copyrighted asset copying.

## Non-negotiable release gates

- Keep the current fast build and a separate rollback branch.
- New map is opt-in until it passes automated source checks, collision/spawn tests, all 30 camera reviews, and a Redmi 12 performance comparison.
- Do not delete the working map source or replace the default route until the new map is accepted.
- Menu and loading screen must be visible at startup; the menu must remain accessible on pause. No minimap enemy/team dots or decorative map markers are to be reintroduced.
- Any source-level pass must be labelled as such; visual acceptance and device FPS require fresh user-device evidence.


## Reference study notes (2026-11-30)

### Real Detroit streetscape references

- **Corktown, Detroit:** the city-hosted Corktown public presentation includes a Google Street View streetscape with 2–3 storey brick commercial frontages, active ground floors, trees, streetlights, overhead utilities, mixed low-rise uses and a visible downtown skyline terminating the street view. Translate this into a layered street corridor with a distant skyline landmark, not a solid boundary wall.
- **Eastern Market, Detroit:** the city-hosted Neighborhood Framework identifies four distinct street types—residential, commercial, service and industrial—and includes Google-sourced street photographs. The new map must express those types through street width, frontage activity, loading/service access, tree cover and pedestrian priority rather than repeating one generic road.
- **Riopelle Street, Eastern Market:** the city planning presentation documents a pedestrian-oriented commercial street with brick/industrial frontages, murals, outdoor seating and people occupying the public realm. Use the street's spatial organization and material contrast as reference; do not copy logos, murals or proprietary assets.

### Architecture / exterior design principles to enforce

- Street enclosure is a measured relationship between street width and the height/continuity of its streetwall; avoid both canyon-like overbearing walls and exposed empty asphalt.
- Facades need a coherent base–middle–top composition, vertical bay rhythm, variation in window proportions, clear entrances, recessed openings, sills/lintels, canopies, cornices and believable ground-to-wall transitions.
- Every building must have a reason to be there: retail frontage on commercial streets, stoops/entries on residential streets, loading doors and service equipment on service streets, and robust massing on industrial streets.
- Public spaces need defined edges, direct entrances, seating, trees and clear circulation. Trees are spatial elements that shape enclosure and soften massing, not decorative spheres.
- Skyline composition uses a few readable landmarks and layered roof heights; no repeated identical tower silhouettes.

### Interior design principles for visible / playable building spaces

- Treat interiors as spatial sequences: street approach → threshold/door → vestibule or shop floor → deeper work/storage area. A door must lead somewhere, not to a solid box.
- Use proportion, hierarchy, circulation, adjacency, sightlines, material transitions and controlled light to communicate use. Retail interiors should read differently from residential lobbies, workshops and service corridors.
- Glazing should reveal a believable shallow interior layer: floor/ceiling depth, warm practical lights, display or shelving silhouettes, mullions and reflections. Avoid bright flat rectangles pasted on a facade.
- For playable spaces, maintain clear navigation and tactical readability: avoid blind, unreasonably narrow routes; preserve exits, cover spacing and sightline counterplay.

### Game-environment design translation

- Design the macro layout before props: districts, paths, nodes/intersections, edges and landmarks.
- Compose a small number of important first-person views: approach to a street, reveal after a corner, crossing, plaza entrance, alley exit and skyline vista.
- Keep a controlled detail hierarchy. Not every square metre needs equal prop density; quiet surfaces create contrast for focal architecture, puddles and light.
- Each of the 30 fixed cameras is a regression view. Compare before/after from the same pose; never move the camera to make a weak building look better.

### Technical references

- Babylon.js FXAA is a post-process option independent of MSAA. The current mobile patch keeps native 1× resolution and MSAA off; FXAA is a single optional edge-smoothing pass and must be measured on device.
- Babylon.js performance guidance favours instances for repeated objects, frozen static transforms/materials and reducing mesh candidates / draw calls. Avoid per-frame picking and per-camera raycast grids.

### Reference links

- Corktown public presentation (City of Detroit): https://detroitmi.gov/sites/detroitmi.localhost/files/2019-04/Smith%20Group%20-%20Corktown%20RFP%20Public%20Presentation.pdf
- Eastern Market Neighborhood Framework (City of Detroit): https://detroitmi.gov/sites/detroitmi.localhost/files/2020-01/Part1_EasternMarketNeighborhoodFrameworkandStormwaterManagementNetworkPlan_FINAL.pdf
- Global Street Design Guide: https://globaldesigningcities.org/publication/global-street-design-guide/designing-streets-for-great-cities/key-design-principles/
- UK National Design Guide: https://www.gov.uk/government/publications/national-design-guide/national-design-guide-accessible-version
- Babylon.js rendering pipeline / FXAA: https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/defaultRenderingPipeline
- Babylon.js scene optimization: https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/

## Prototype status and limitations

The opt-in `?map=city-v3` builder is a new playable blockout and architecture-system prototype, not a finished photorealistic city. It replaces the old geometry only in that route, preserves the existing build as fallback, uses an open skyline rather than a perimeter wall, and exposes the 30 approved cameras. Detailed facade polish, accessible interior spaces, photo-by-photo acceptance, collision traversal and Redmi 12 FPS still require iterative validation before it can become the default map.


## Findings from the restored 30-view photo set

The original contact sheet and representative full-resolution views (zones 12, 13, 14, 19, 24 and 30) were reviewed as a single spatial survey:

- Keep the contrast between 2–4 storey dark brick / charcoal low-rise blocks and a taller distant skyline with scattered warm windows; this scale contrast is part of the existing visual identity.
- Preserve the street-level cues that already work: warm lanterns, parked cars, curb and sidewalk edges, a few mature trees, wet patches and the brick corner / arch sequence.
- Correct recurring weaknesses visible across the set: blank side elevations, repetitive unarticulated building masses, very large empty asphalt fields, abrupt curb segments, weak transitions between low-rise blocks and the skyline, and broad over-bright orange road glare.
- Zone 14 confirms that a localized blue reflection in a puddle reads better than a uniform mirror-like road. Zone 12 shows how an overly broad warm highlight overwhelms the road composition.
- Zone 19 is a key turning / threshold view: the arch should read as a deliberate passage with complete piers and a coherent crown, not as disconnected floating fragments.
- Zone 13 and 24 show that parked vehicles and streetlights help establish scale; keep them sparse and grounded rather than filling every curb.

The first city-v3 footprint draft overlapped seven of the fixed camera positions. Those buildings have been moved, and the builder now rejects any footprint within 1.5 m of an approved camera. Automated layout tests cover all 30 positions and prevent this regression.
