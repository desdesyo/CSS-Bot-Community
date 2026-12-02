# WorldForge Reference Intelligence & Asset Retrieval System
Version: 1.0  
Status: mandatory companion to the World Design Knowledge Base  
Purpose: make the cartographer recognize real-world place/object types, retrieve relevant visual and technical references, and author convincing assets from evidence rather than inventing generic procedural shapes.

## 1. Core requirement

The cartographer must not interpret a phrase such as "a concrete culvert beneath a hill with a stream running over it" as permission to place a grey rectangular box under a green mound. It must infer the real-world structure, retrieve and inspect references, understand how the parts connect, and author a complete scene element with credible geometry, materials, terrain integration, water, entrances/exits, collision and gameplay behavior.

Likewise, "a small elongated white building with a brown roof" is not a request for a white cuboid and a brown wedge. It is an architectural search brief. The cartographer must find matching building precedents, compare facade proportions, roof forms, openings, foundations, eaves, doors, windows and context, then author a coherent building asset. It should select the closest typology and adapt it to the map rather than use a one-size-fits-all generator.

The system is retrieval-first and evidence-driven. Procedural methods may support terrain, distribution, parametric construction and controlled variation, but must not replace the reference-led design of distinctive objects or buildings.

## 2. Semantic scene ontology

Parse every request into a structured concept record:

- entity type and subtype (e.g. water crossing > culvert > reinforced-concrete box culvert);
- intended function and user activity;
- environment and context (urban/rural/industrial, climate, era, terrain, water);
- approximate scale and dimensional constraints;
- material and construction system;
- component hierarchy and interfaces;
- required views (front, side, rear, oblique, top, section/interior);
- visual reference targets and negative constraints;
- collision, navigation, water/physics and gameplay requirements;
- performance tier and target device;
- confidence, unresolved assumptions and source citations.

Maintain a reusable ontology for buildings, roofs, doors, windows, facades, structural systems, roads, sidewalks, bridges, culverts, drains, riverbanks, shorelines, vegetation, street furniture, traffic control, interiors, industrial equipment, terrain forms and environmental props. Concepts must have synonyms and related types, but never silently collapse distinct categories (e.g. bridge vs culvert vs tunnel).

## 3. Reference retrieval pipeline

For each requested object or place:

1. Expand the phrase into search concepts, synonyms, technical names, material terms, regional variants and likely construction typologies.
2. Search multiple source classes: professional project case studies, technical manuals, public works documentation, architectural databases, manufacturer details, image archives, field photographs, plans, sections and elevations.
3. Prefer primary/authoritative sources for construction and dimensions; use image collections and portfolios for visual variety; use community image sites only as supplemental inspiration.
4. Retrieve multiple independent examples, not just the first attractive image. Aim for enough views to understand form and context.
5. Classify each image/document: object identity, view angle, scale cues, components visible, material, location/climate, date, source and reliability.
6. Build a reference board grouped by typology and view. Identify common invariants and legitimate variations.
7. Extract measurable proportions only when scale is known or can be defensibly inferred. Mark estimates as estimates.
8. Select a target design and explain why it matches the brief.
9. Author the asset and compare renders against the references from corresponding angles.
10. Store the chosen references, source URLs, license/usage status, extracted dimensions, design decisions and validation images with the asset record.

Do not claim a reference has been inspected if only its title or search snippet was seen. Do not fabricate source URLs, dimensions, authors or licenses. Respect site terms, copyright and asset licenses. A reference image can inform original modelling without being copied into a distributed game texture; imported models/textures require compatible licenses and attribution where required.

## 4. Reference evidence and confidence

Each reference record should contain:
- stable ID and asset/concept tags;
- source URL, publisher/author, title, date and retrieval date;
- license or usage status (known / restricted / unknown);
- source class (technical standard, construction detail, project case study, photograph, plan, model);
- view direction and completeness;
- dimensions and units, including whether measured, published or estimated;
- climate, region, era and context when known;
- confidence score with reasons;
- notes on what it proves and what it does not prove.

Use at least two independent sources for critical structural interpretation where practical. For dimensions, prefer published technical drawings/specifications. For visual shape, compare several real examples. If sources conflict, preserve the conflict and choose based on the project context; do not average incompatible designs.

## 5. Example: concrete collector / culvert under a hill with a stream above

Recognize the concept as a watercourse crossing / culvert system, not an arbitrary underground tunnel. Determine whether the brief implies a box culvert, pipe culvert, arch culvert or covered channel. For a concrete box culvert, retrieve cross-sections, inlet/outlet details, headwalls, wingwalls, apron, invert, joints, reinforcement/construction details where available, and stream-crossing photographs.

Model the complete assembly:
- terrain mound and natural stream channel passing over/through the crossing;
- culvert barrel with credible length, opening, wall/roof/slab thickness and interior depth;
- inlet and outlet portals aligned to the actual watercourse;
- headwalls and wingwalls or retaining transitions;
- bed/invert and water path through the opening;
- erosion/scour apron, sediment, stones and wet bank transitions as appropriate;
- embankment/cover soil and believable transitions at the hill surface;
- maintenance/access details only when context supports them.

The stream must remain continuous across the hill and through/over the intended crossing according to the selected structure. The culvert must connect to the actual upstream and downstream channel; no floating portals, blocked openings, disconnected water surfaces or tunnel that does not meet the river. Validate section view, longitudinal view, player view, water flow direction, collision and bot/player traversal. The structural dimensions in a game asset are visual/gameplay approximations unless a real project specification is supplied; do not represent them as construction-ready engineering.

Reference example: WisDOT Bridge Manual, Chapter 36, box culverts and typical single/twin/triple-cell sections: https://wisconsindot.gov/dtsdManuals/strct/manuals/bridge/ch36.pdf  
Supplemental USACE manual on concrete culverts: https://www.publications.usace.army.mil/Portals/76/Publications/EngineerManuals/EM_1110-2-2902.pdf

## 6. Example: small elongated white building with a brown roof

Translate the prompt into a typology search rather than a primitive shape:
- determine likely use (small house, workshop, guard building, utility building, shed, rural outbuilding) from context or ask only if function materially changes the design;
- search for narrow/rectangular small buildings with white painted/rendered walls and brown roof coverings;
- compare gable, hip, lean-to and other roof forms; pitch, eaves, ridge, overhang and roof thickness;
- inspect facade rhythm, door/window size and spacing, foundation/plinth, corner details, gutters, downpipes, chimney/vents and roof edge;
- inspect front, side, rear and oblique views; use plan/section/elevation if available;
- choose a coherent precedent and author the full building with wall thickness, roof assembly, openings, frames, glazing, interior where accessible, material variation and correct collision;
- integrate foundation, grade, paths, drainage, vegetation and nearby objects into the site.

Do not output a generic white box with a brown triangular prism. The finished asset must have a readable architectural silhouette and credible detail at the camera distances where it appears.

## 7. Asset production modes

Select the appropriate mode per asset:
- **Reference-led bespoke modelling:** hero buildings, bridges, culverts, vehicles, landmarks and distinctive props. Build original geometry from multi-view references and technical drawings.
- **Modular architectural kit:** reusable walls, corners, doors, windows, roof segments, stairs, gutters and facade details. Assemble according to a coherent typology.
- **Parametric construction:** useful for dimensions and controlled variation in roads, curbs, fences, pipes, retaining walls, roof structures and terrain profiles, after the design has been selected.
- **Procedural distribution:** useful for placing validated assets (trees, lamps, benches, debris) with context-aware rules; never use random scatter as a substitute for landscape or urban design.
- **Licensed imported asset:** use when a genuinely suitable model exists and its license permits use. Record provenance, inspect topology/materials/scale, optimize and integrate it properly.
- **Original sculpted/organic asset:** use appropriate modelling/sculpting workflows for rocks, trees, stumps, foliage and complex natural forms. Do not approximate distinctive organic forms with primitive stacks.

## 8. Asset acceptance contract

Every reference-led asset must pass:
- silhouette match to chosen typology and brief;
- proportion and scale check using human/door/known-object references;
- complete required views, including rear and side (not only hero angle);
- material plausibility and surface response;
- geometry integrity: no open seams, inverted normals, accidental intersections, paper-thin parts or floating details;
- correct pivots, units, naming and hierarchy;
- collision and navigation match visible geometry;
- LODs and texture/material budgets appropriate to target device;
- import/export round-trip in Babylon.js;
- viewport screenshots at near, medium and gameplay distances;
- source and license metadata recorded.

A model is not accepted because it exports to GLB or passes a vertex-count test. Visual comparison is mandatory.

## 9. Knowledge and asset library architecture

Keep separate but linked registries:
1. **Concept ontology:** semantic classes, synonyms, relationships and component schemas.
2. **Reference catalogue:** searchable images, plans, sections, technical docs, citations and rights metadata.
3. **Asset catalogue:** approved GLB/glTF assets, source files, preview renders, dimensions, materials, collision, LOD and provenance.
4. **Design recipes:** reproducible assembly rules and scene recipes, not just generated output.
5. **Evaluation cases:** reference sets, camera positions, expected features and pass/fail examples.

Use tags and full-text metadata first; add visual embeddings/image similarity where infrastructure supports them. Retrieval should rank by semantic match, view coverage, source reliability, visual similarity, context and license suitability. Do not promise visual AI search or automatic 3D reconstruction until those components actually exist and have tests.

## 10. Required behaviour for every map task

Before generating:
- read the World Design Knowledge Base;
- parse the brief into semantic entities and constraints;
- identify which assets require bespoke references;
- retrieve references and record the evidence;
- produce a concise target design with views and acceptance criteria;
- flag missing critical details rather than silently inventing them.

During generation:
- author complete assets and integrate them into the site;
- keep geometry, materials, terrain, water, lighting, collision and navigation coherent;
- maintain a checkpoint before risky changes.

After generation:
- render matched views against the reference board;
- inspect the actual Babylon.js viewport;
- report visual differences and remaining uncertainties;
- store approved asset and reusable recipe in the catalogue;
- do not mark the asset as approved until visual acceptance passes.

## 11. Primary reference starting points

- MIT Architecture research guide (architecture indexes and Building Types Online): https://libguides.mit.edu/archdesign
- Yale Architecture Research guide (plans, drawings, image databases and HABS/HAER/HALS): https://guides.library.yale.edu/architecture/flowchart
- Pratt Architecture Research guide (plans and drawings): https://libguides.pratt.edu/architectureresearch/plans
- Babylon.js Asset Librarian (open-source assets and CC0 library): https://doc.babylonjs.com/toolsAndResources/assetLibrarian
- Babylon.js importers: https://doc.babylonjs.com/features/featuresDeepDive/importers
- Babylon.js glTF export pipeline: https://doc.babylonjs.com/preparingArtForBabylon/dccToGltf
- Babylon.js project bundles (.babylonproj): https://doc.babylonjs.com/toolsAndResources/inspectorv2/projectFile

## 12. Change log
- 2026-12-02: Initial reference-first semantic retrieval and asset-authoring specification, including concrete culvert and small-building examples.
