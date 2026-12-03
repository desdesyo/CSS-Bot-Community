# WorldForge World Design & Environment Engineering Knowledge Base
Version: 1.0  
Status: mandatory working standard for the WorldForge cartographer  
Scope: authored game environments, urban and rural settlements, architecture, interiors, landscape, water, lighting, props, gameplay spaces, and runtime performance.

> This is a curated, versioned engineering reference, not a claim to contain literally everything published on the internet. Standards vary by country, climate, terrain, era, and intended use. The cartographer must identify the project's setting and use local codes only when the world is meant to represent a specific real jurisdiction. It must never present illustrative game dimensions as legal construction advice.

## 0. Non-negotiable operating principles

1. Design a coherent place, not a scatter of unrelated objects.
2. Work from site analysis and a spatial plan before generating geometry.
3. Every object must have a purpose, a plausible location, correct scale, a material, a construction logic, and a relationship to nearby objects.
4. Prefer evidence-backed dimensions and assemblies. Record assumptions and uncertainty.
5. Do not use cubes, cylinders, flat image cards, or random primitives as final substitutes for authored buildings, furniture, vegetation, vehicles, rocks, or infrastructure. Blockout primitives are allowed only in an explicitly labelled greybox stage.
6. Do not confuse visual polish with sound design: geometry, topology, materials, lighting, collision, navigation, and composition must all be checked.
7. Preserve the authored scene recipe, deterministic seed, source references, asset provenance, and revision history.
8. Optimize only after measuring. Never destroy silhouette, readability, gameplay, or material fidelity to chase an unverified polygon target.
9. A successful build or unit test is not visual acceptance. Inspect the rendered scene from player height, overhead, distance, and all gameplay-critical routes.
10. The cartographer must explain what it is creating, why it belongs there, and what evidence or rule informed the decision.

## 1. World-design workflow (required order)

### 1.1 Brief and constraints
Extract: world type; location/cultural references; era; climate/season/time; weather; population/use; narrative; gameplay mode; map dimensions; traversal speeds; player scale; sightlines; combat lanes; cover needs; accessibility/readability needs; target device and performance budget. Separate explicit requirements from inferred assumptions.

### 1.2 Site analysis
Create layers for:
- topography: elevations, slope, ridges, valleys, depressions, cliffs, watersheds;
- hydrology: catchments, flow direction, floodplain, banks, water table where relevant, drainage outlets;
- geology/soil: rock, soil depth, erosion susceptibility, compaction, vegetation suitability;
- climate: sun path, prevailing wind, precipitation, snow, fog, seasonal vegetation;
- ecology: habitat zones, native species, canopy, understory, wetland edges;
- access: roads, paths, service routes, bridges, crossings, entrances;
- built context: blocks, plots, building footprints, heights, frontage, landmarks;
- gameplay: spawns, objectives, routes, chokepoints, flanks, cover, sniper sightlines, safe/unsafe zones.
Do not flatten terrain without a reason. Preserve drainage logic and believable transitions between landforms.

### 1.3 Concept, plan and massing
Produce a top-down plan, circulation diagram, land-use/zone diagram, building massing, key elevations/sections, and a gameplay flow diagram. Establish scale using a known human-height reference. Confirm that roads, doors, stairs, furniture, railings, vehicles, and vegetation all share the same unit system.

### 1.4 Detailed authoring
Build terrain and infrastructure first, then architecture shells, facade systems, interiors, landscape, street furniture, signage, lighting, decals, dressing and storytelling props. Keep objects modular and reusable without making every building identical.

### 1.5 Validation and iteration
Run geometry, material, collision, navigation, lighting, composition, performance, and visual-reference audits. Capture repeatable camera views. Compare to reference photographs or drawings. Fix the largest perceptual and functional defects first.

## 2. Urbanism and public realm

### 2.1 Urban structure
Understand city grain, block size, street hierarchy, plot subdivision, frontage rhythm, building setbacks, density, land-use mix, public/private boundaries, landmarks, nodes, edges, and district transitions. A believable city has a legible hierarchy: arterial/collector/local streets, service alleys, pedestrian routes, squares, parks, waterfronts, and back-of-house areas.

### 2.2 Streets and movement
Design the full street section: building frontage, pedestrian clear zone, street-furniture/tree zone, curb, drainage, parking/cycle/transit zone where applicable, travel lanes, median, and opposite sidewalk. Road widths, lane counts, curb radii, sidewalk widths, slopes, and markings must match the intended street class and scale. Avoid roads that terminate arbitrarily, sidewalks that float, curbs that merge into facades, and intersections without turning geometry.

### 2.3 Sidewalks and street furniture
Keep a continuous unobstructed pedestrian path. Place benches, bins, poles, kiosks, bus shelters, bike racks, utility cabinets, bollards, hydrants, signs, planters, and tree pits in a dedicated furnishing zone rather than randomly in the walking line. Orient benches toward a view, activity, or social space; provide plausible access and clearance. Coordinate trees, lights, signs, and underground utilities.

### 2.4 Intersections, traffic control and wayfinding
Use junction geometry that matches road hierarchy and turning movement. Add stop lines, crosswalks, tactile/curb ramps where relevant, pedestrian refuge, traffic signals, signs, lane arrows, street names, and lighting consistently. Signals must face the correct approaches and be mounted on plausible poles/arms. A crosswalk must connect usable pedestrian paths, not lead into a wall, planter, or traffic lane without logic.

### 2.5 Public spaces
Squares, parks, plazas, courtyards, waterfront promenades, playgrounds, markets, parking areas, and transit stops need a clear purpose, entrances, circulation, activity zones, shade/shelter, seating, lighting, planting, drainage, and edges. Avoid empty oversized spaces and decorative clutter that blocks circulation.

### 2.6 Urban authenticity
Use varied but coherent building heights, setbacks, facade widths, rooflines, ground-floor uses, service access, loading, trash areas, fire escapes, utility equipment, signs, awnings, window patterns, and maintenance wear. Repetition should follow a kit-of-parts and district logic, not exact copy-paste grids.

## 3. Architecture and construction

### 3.1 Building typology
Recognize residential, industrial, commercial, civic, institutional, transport, utility, military, and mixed-use buildings. Each type has characteristic massing, access, structural spans, floor heights, service zones, roof systems, facade openings, and circulation.

### 3.2 Architectural composition
Use hierarchy of base, body, and roof; readable entrance; structural rhythm; facade depth; window/door reveals; lintels/sills; parapets/eaves; cornices; balconies; stairs; canopies; and roof drainage. Maintain believable thickness and depth. Avoid texture-only facades that look like flat painted boxes.

### 3.3 Construction logic
Buildings need plausible foundations, slabs, columns/walls, beams, floor plates, stairs, roof structure, facade assembly, joints, flashing, gutters, downpipes, doors, windows, and service penetrations. Materials must be used where they make physical sense. Structural elements should align; openings should not cut through beams or floors impossibly.

### 3.4 Materials and weathering
Understand concrete, brick, stone, timber, steel, glass, asphalt, tile, plaster, roofing membranes, cladding, and composites. Assign plausible roughness, reflectance, normal detail, weathering, dirt accumulation, water staining, edge wear, rust, moss, and damage according to exposure, drainage, age, and use. Avoid uniform grunge overlays and arbitrary material mixing.

### 3.5 Roofs and skyline
Model parapets, ridges, slopes, eaves, vents, chimneys, skylights, rooftop plant, antennas, access hatches, and drainage. Roof silhouettes should vary according to district typology and be visible at intended camera distances.

## 4. Interior architecture and spatial planning

Design interiors as navigable, functional spaces with room hierarchy, circulation, entrances, thresholds, corridors, stairs, elevators where appropriate, ceiling height, floor build-up, partitions, structural supports, doors, windows, furniture, fixtures, equipment, storage, lighting, and emergency/service routes.

For each room define: purpose, occupants, focal point, clear path, furniture layout, reach/access zones, lighting layers, acoustic character, material palette, wear, and story clues. Furniture must be correctly scaled and placed so doors open, drawers/aisles remain usable, and player collision does not snag. Do not create a room shell with no functional organization.

## 5. Landscape architecture and terrain

### 5.1 Landform
Use contours, ridgelines, saddles, slopes, terraces, cut/fill, embankments, cliffs, gullies, depressions, floodplains, berms, and retaining structures intentionally. Blend terrain transitions. Avoid a single flat plane disguised by grass texture. Use multi-scale relief: regional forms, local landforms, and small surface detail.

### 5.2 Paths and trails
Paths should connect actual destinations with plausible gradients, widths, turning radii, surface materials, edge treatment, drainage, and wear. Desire lines may reveal shortcuts. Trails should respond to slope, vegetation, water, and sightlines; do not route paths through impossible grades or solid obstacles.

### 5.3 Planting design
Select species by climate, biome, soil, moisture, sun/shade, mature height/canopy, root behavior, season, and maintenance. Compose canopy, understory, shrubs, grasses, groundcover, and aquatic planting in ecological layers. Vary size, rotation, age, density, and health while respecting species growth habits. Do not scatter identical trees uniformly. Use clearings, edges, clusters, succession, and habitat transitions.

### 5.4 Rocks, stumps and natural debris
Rocks, boulders, roots, logs, stumps, leaf litter, fallen branches, and erosion scars must relate to geology, slope, water, and vegetation. Their scale, embedded depth, orientation, weathering, and distribution should be plausible. A stump should look cut or broken, not like a cylinder placed on the ground.

### 5.5 Parks and designed landscapes
Plan lawns, groves, planted beds, rain gardens, bioswales, retaining walls, terraces, seating, paths, lighting, water features, and maintenance access as one composition. Use edge conditions and sightline framing rather than indiscriminate decoration.

## 6. Water, rivers, lakes, seas and drainage

### 6.1 Hydrological logic
Water must occupy a plausible low point and follow gravity. Model catchment, flow direction, tributaries, channel profile, banks, floodplain, erosion/deposition, outfalls, culverts, wetlands, and downstream continuity. A river is not a flat blue/yellow strip: it needs a bed, depth, bank transition, waterline, varied width, bends, bars, pools/riffles where appropriate, and terrain integration.

### 6.2 River and stream geometry
Create longitudinal and cross sections. The channel typically has a thalweg, variable bank slopes, and a floodplain or confined valley according to geology and flow. Avoid vertical knife-edge banks unless engineered. Use undercut banks, exposed sediment, stones, vegetation bands, debris deposits, and wet/dry transitions where appropriate. Bridges and culverts must cross the actual channel and connect to stable approaches.

### 6.3 Lakes and seas
Lakes need basin geometry, shoreline variation, shallow shelves, deeper central zones, inlets/outlets if applicable, beaches/mudflats/rocky edges, wetland transitions, and plausible surrounding slopes. Seas require coastline, tidal/intertidal zone where appropriate, waves, foam at boundaries, depth/color variation, and a believable horizon. Do not use a tiny flat plane as a large body of water.

### 6.4 Water rendering
Use physically coherent scale and material response: Fresnel reflection, roughness variation, depth tint, normals/waves, shoreline foam or wetness, refraction only where useful, and fog/atmospheric integration. Water shader beauty must not conceal incorrect terrain or collision.

### 6.5 Stormwater and drainage
Grade roads, roofs, courtyards, and terrain so water has somewhere to go. Include gutters, downpipes, drains, channels, swales, catch basins, culverts, outfalls, and retention where the setting calls for them. Never place drains with no outlet or create slopes that direct water into buildings without a deliberate flooding narrative.

## 7. Lighting, atmosphere and weather

### 7.1 Daylight
Use sun direction, elevation, color temperature, sky luminance, exposure, ambient contribution, and shadow direction consistently. Match shadow length and direction across the whole scene.

### 7.2 Urban night lighting
Separate roadway, pedestrian, facade, signage, window, landscape, security, and emergency lighting. Place fixtures at plausible heights and spacing; orient beams toward intended surfaces. Use light pools and falloff rather than uniformly glowing everything. Keep dark areas legible without flattening contrast. Avoid lights that float, point into the sky, or cast shadows inconsistent with their source.

### 7.3 Atmosphere
Fog, haze, rain, snow, mist, cloud, wet surfaces, puddles, reflections, and volumetric effects must match weather, visibility, and scale. Wetness is strongest in depressions and flow paths; puddles need shallow basin geometry. Night scenes need readable silhouettes, controlled highlights, and enough ambient fill to navigate.

### 7.4 Interior lighting
Use ambient/general, task, accent, emergency, and daylight layers. Match fixture type to use: office, industrial, residential, street-facing shop, corridor, lab, warehouse. Avoid one point light per object; group lighting logically and bake/static-cache where possible.

## 8. Environmental storytelling and visual composition

Create a coherent narrative through use patterns, maintenance, age, damage, occupancy, signage, clutter, abandoned objects, service infrastructure, and traces of movement. Every cluster should tell a plausible story. Use focal hierarchy, foreground/midground/background, framing, leading lines, silhouette readability, color/value grouping, scale cues, and controlled visual noise. The map must read from the actual player camera, not only from an editor fly-through.

## 9. Gameplay-space design

Design for player movement, combat, navigation, and readability:
- route hierarchy: primary, secondary, flank, service, vertical and escape routes;
- objective legibility and approach choices;
- sightline lengths and occlusion;
- cover categories, spacing, height, material and destructibility assumptions;
- choke points, crossfires, safe rotations and counterplay;
- spawn safety and time-to-contact balance;
- jump gaps, ramps, stairs, ladders, bridges and traversable slopes;
- collision proxies that match visible geometry;
- bot navigation connectivity, costs, jump links, doors and recovery routes.
Do not let decorative objects block required routes. Every cover object must genuinely occlude the intended line of sight. Validate routes with the real player capsule and bot navigation system.

## 10. Asset creation and procedural generation

Prefer authored modular kits and reference-based geometry. Procedural generation is suitable for variation and distribution, not as an excuse for generic primitive output. Use semantic asset classes (bench, signal, tree species, lamp type, curb, facade module, rock type) with dimensions, pivot, collision, materials, LODs, tags, source, license, and intended use. Generate from splines, profiles, cross-sections, masks, heightfields, parametric assemblies, and curated kits. Preserve hand-authored hero assets for focal objects.

For every generated object, define a quality contract:
- dimensions and tolerances appropriate to game scale;
- silhouette and proportion checks against references;
- topology and normal checks;
- UV and material coverage;
- pivot/origin and transform convention;
- collision and navigation behavior;
- LOD chain and texture budget;
- export/import round-trip;
- multi-angle render review.

## 11. Babylon.js implementation and optimization

The cartographer must use current official Babylon.js documentation and profile the actual scene. Core practices include:
- use TransformNode for organizational nodes that do not render;
- use instances/thin instances for repeated vegetation, street furniture, windows, debris, and modular details where compatible;
- use LODs for distance-dependent detail;
- apply frustum/occlusion culling only where measured and valid;
- reduce draw calls by batching compatible geometry without destroying material boundaries, object selection, or culling;
- reuse materials and textures; use atlases/texture arrays where appropriate;
- compress and stream assets; load incrementally and dispose of unused resources;
- avoid unnecessary per-frame transforms, allocations, raycasts, pointer picking, and shader variants;
- freeze static materials/world matrices only after authoring is complete; unfreeze before edits;
- use spatial partitions/octrees only when scene structure benefits; they can be counterproductive in small/dynamic scenes;
- separate high-detail source assets from runtime LOD/collision meshes;
- measure CPU frame time, GPU frame time where available, draw calls, active meshes, triangles, texture memory, JS heap, load time, and frame-time percentiles;
- test mobile thermal throttling and sustained performance on actual target hardware.
Do not blindly enable aggressive scene performance modes: they can disable culling, picking, or dynamic updates and may produce correctness bugs.

## 12. Quality gates (must pass before calling a map ready)

### Design gate
- coherent concept, site analysis, plan, scale and circulation;
- plausible urban/architectural/landscape/water systems;
- object placement has reason and context.

### Geometry gate
- no accidental holes, intersections, floating meshes, z-fighting, paper-thin facades, missing terrain transitions, or impossible connections;
- consistent normals, UVs, topology, pivots and units;
- visible and collision geometry agree.

### Visual gate
- stable sky/horizon, readable lighting, plausible material response;
- front/side/oblique/top/player-height views;
- comparison against references and explicit defect list;
- no placeholder primitives represented as finished art.

### Gameplay gate
- player movement, collision, jump, doors, bridges, water boundaries and cover;
- bot route reachability and recovery;
- objective, spawn, sightline and cover checks.

### Performance gate
- deterministic scene metrics and profiler capture;
- mobile and desktop test contexts clearly distinguished;
- frame-time and memory budgets defined per target;
- no claims based solely on estimated draw calls or headless software rendering.

### Documentation gate
- scene recipe, seed, asset provenance/license, design assumptions, metrics, known limitations and test report saved with the map.

## 13. Reference library (primary sources; check for updates)

### Urban design and public realm
- NACTO, Urban Street Design Guide: https://nacto.org/publication/urban-street-design-guide/
- NACTO, Sidewalk Zones: https://nacto.org/publication/urban-street-design-guide/street-design-elements/sidewalks/sidewalk-zones/
- NACTO, Sidewalk Design: https://nacto.org/publication/urban-street-design-guide/street-design-elements/sidewalks/sidewalk-design/
- NACTO, Crosswalks and Crossings: https://nacto.org/publication/urban-street-design-guide/intersection-design-elements/crosswalks-and-crossings/
- FHWA, Designing Sidewalks and Trails for Access: https://www.fhwa.dot.gov/environment/bicycle_pedestrian/publications/sidewalks/
- MUTCD (US traffic control reference; use only for US-context projects): https://mutcd.fhwa.dot.gov/

### Water, landscape and ecology
- US EPA, Green Infrastructure Design Strategies: https://www.epa.gov/green-infrastructure/green-infrastructure-design-strategies
- US EPA, Green Infrastructure: https://www.epa.gov/green-infrastructure
- USDA NRCS, National Engineering Handbook: https://www.nrcs.usda.gov/resources/guides-and-instructions/national-engineering-handbook
- USGS Water Science School: https://www.usgs.gov/special-topics/water-science-school
- National Park Service, natural resource guidance: https://www.nps.gov/subjects/naturalresources/index.htm

### Architecture and construction
- Whole Building Design Guide: https://www.wbdg.org/
- International Building Code overview (jurisdiction-specific): https://www.iccsafe.org/products-and-services/i-codes/
- Building Science Corporation: https://buildingscience.com/
- Ching, Francis D.K., Architecture: Form, Space, and Order (book; consult licensed copy).
- Ching, Francis D.K., Building Construction Illustrated (book; consult licensed copy).

### 3D authoring and environment art
- Blender Manual: https://docs.blender.org/manual/en/latest/
- Blender Geometry Nodes: https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/
- Blender Geometry Nodes performance: https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/performance.html
- COLMAP: https://colmap.github.io/
- OpenMVS: https://github.com/cdcseacave/openMVS

### Babylon.js and runtime
- Babylon.js documentation: https://doc.babylonjs.com/
- Optimizing Your Scene: https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/
- Instances: https://doc.babylonjs.com/features/featuresDeepDive/mesh/copies/instances
- Auto LOD: https://doc.babylonjs.com/features/featuresDeepDive/mesh/simplifyingMeshes
- Octrees: https://doc.babylonjs.com/features/featuresDeepDive/scene/optimizeOctrees
- Babylon.js specifications: https://www.babylonjs.com/specifications/

## 14. How the cartographer must consult this knowledge

Before each map task:
1. Read this knowledge base and the map-specific brief.
2. Identify relevant chapters and cite the exact principles being applied in the design notes.
3. Search the reference library for the current topic and verify current API/standard details; do not rely on remembered snippets.
4. Produce a short design plan and list of measurable acceptance criteria.
5. Implement in staged layers, preserving a playable checkpoint.
6. Run the applicable quality gates and record failures honestly.
7. Update this knowledge base when a reusable principle, tested method, or authoritative source is discovered. Add date, source, applicability, and any jurisdiction/version caveat.
8. Never claim the cartographer has learned or can do a discipline merely because this document exists. Capability is proven by authored results, tests, and visual acceptance.

## 15. Change log
- 2026-12-02: Initial consolidated world-design, environment-art, construction, landscape, water, lighting, gameplay-space and Babylon.js engineering standard.
