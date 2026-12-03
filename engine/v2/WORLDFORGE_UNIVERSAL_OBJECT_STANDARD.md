# WorldForge Universal Object Authoring

All text-authored objects follow one production sequence. Category-specific knowledge changes the component plan and construction strategy, not the production pipeline.

## Required sequence
1. Parse the request into identity, intended use, style, scale, dimensions and constraints.
2. Produce a semantic bill of materials / component graph. Each component has a stable ID, role, parent, geometry strategy, material key, dimensions and confidence.
3. Select construction methods per component: section lofts for varying cross-sections, lathe profiles for rotational forms, sweeps for rods/cables/rails/curves, and extruded profiles for planar parts. Advanced patches and scanned reconstruction can be added without changing the assembly contract.
4. Build component geometry and assemble it using explicit transforms and parent relationships.
5. Assign PBR materials, UVs, texture maps, roughness/metalness and detail layers.
6. Generate LODs only after a high-detail master exists. Never deliver a primitive proxy as the master.
7. Validate silhouette, proportions, component coverage, openings, intersections, topology, materials, UVs, GLB round-trip and runtime rendering.
8. Render front, rear, left, right, top, bottom and oblique review views. Feed measured defects back into the component plan and rebuild affected parts.
9. Export a versioned asset with provenance and a QA report.

## Cross-category invariants
- No category gets a parallel ad-hoc renderer or bypasses validation.
- The object plan must contain semantically named components; a single generic placeholder is rejected.
- Components form a valid assembly graph with stable parent references.
- Geometry budgets are estimated before allocation.
- Coordinates and indices must be finite and valid; degenerate triangles are rejected.
- Hidden details are marked inferred, never described as observed.
- A model is not release-accepted because it builds or exports. Full topology, visual comparison, material/UV, GLB and runtime gates remain mandatory.
- Preserve reference sources and licenses. Text-only requests may use measured public dimensions or explicit engineering priors; unknown measurements remain estimates with confidence labels.

## Implementation boundary
`worldforge-universal-object-pipeline.mjs` provides the shared object brief, component-plan validation, reusable geometry builders, assembly creation and Babylon mesh conversion. It does not pretend to contain a semantic language model: a text-planning provider must supply the component graph. Results are preview-only until all visual, topology, material, export and runtime gates pass.

New object classes add domain vocabulary, dimensions, constraints and construction recipes as planner data. They must not introduce a separate renderer or bypass the common assembly and QA sequence.
