> **Единый продуктовый план:** см. [WORLDFORGE_PRODUCT_ROADMAP.md](WORLDFORGE_PRODUCT_ROADMAP.md). Он задаёт цель и обязательный порядок этапов. Этот файл ниже — технический инвентарь подсистем, не самостоятельный план приоритетов.

# WorldForge Modeler — canonical implementation roadmap

**Updated:** 2026-12-10  
**Repository:** `desdesyo/CSS-Bot-Community`  
**Source of truth:** `main` only. This ledger is an implementation inventory, not a claim that every listed feature is accepted.

## Rules for counting progress

- `DONE` means the real operation exists in the current source and has a corresponding test or production evidence.
- `PARTIAL` means a limited implementation exists, but one or more acceptance requirements remain.
- `MISSING` means no production implementation was found in the current-main audit.
- `BLOCKED` means the command is explicitly rejected until a real backend is connected.
- A button, command schema, plan entry, mock, or generated placeholder does not count as a working operation.
- Do not recreate an existing module. Extend the existing shared module and keep the blue modeler and cartographer on the same implementation.
- Do not modify or replace the accepted TEC-9 R4 reference project while implementing generic tools.

## Audit baseline

Audited current `main` during 2026-12-10 implementation; commit baseline advanced during the SDF Remesh work, including the unified workshop specification, AI Operating Bible, command database, modeler command executor, shared editing/material modules, geometry tools, UV baker, cartography modules, and tests.

Existing architecture to preserve:
- Shared geometry/sculpting: `engine/v2/worldforge-unified-editing.mjs`.
- Shared material authoring and material library: `engine/v2/worldforge-material-authoring.mjs`.
- Geometry modifier operations: `engine/v2/worldforge-mfg-geometry-tools.mjs` and `worldforge-mfg-live-modifiers.mjs`.
- MFG production/UV/topology workflow: `engine/v2/worldforge-mfg-workflow.mjs`.
- UV atlas bake and reversible replacement: `engine/v2/worldforge-uv-baker.mjs`.
- Terrain, water, sky, navigation and authored biome scatter: `engine/v2/worldforge-cartography.mjs`.
- Project/version persistence, learning rules, QA, asset bridge, runtime adapter and scene assembler already exist. Extend these; do not fork parallel systems.

## P0 — geometry and topology

| Capability | Status | Existing implementation / remaining work |
|---|---|---|
| Surface sculpting (raise/lower/inflate/deflate/flatten/smooth) | PARTIAL | Shared brush exists with snapshots and topology rejection. Add true volume add/remove and topology-aware adaptive sculpting. |
| Terrain height brush | DONE | Shared vertical terrain brush exists; blue-modeler exposure is still tracked separately in PR #282. |
| Solidify / controlled thickness | DONE | `worldforge-unified-editing.mjs` has surface collection, topology audit and solidify operations. |
| Bevel | DONE | Real geometry operation; requires closed two-manifold input and triangle budget. |
| Mirror | DONE | Real reversible geometry variant; UV0 is carried. |
| Loop Subdivision | DONE | Real Loop subdivision with non-manifold and triangle-budget checks. |
| Array | DONE | Separate cloned mesh variants with deterministic offsets. |
| Region deformation | DONE | Box/sphere region deformation in the live modifier system. |
| Decimate / QEM | DONE (MFG workflow) | Separate Low Poly generation uses Babylon quadratic simplification; missing simplifier/failure/no reduction is a hard failure. Not a general destructive one-click decimate command yet. |
| Voxel Remesh | IMPLEMENTED — ACCEPTANCE PENDING | Added a CPU voxelizer with triangle-box rasterization, exterior flood fill, closed grid-surface extraction, cell and triangle budgets, and reversible typed modeler command `GEOMETRY.REMESH method=voxel`; source mesh is preserved. Unit/command/bridge CI passes; real interactive browser acceptance remains pending. |
| SDF Remesh | IMPLEMENTED — ACCEPTANCE PENDING | Added a separate CPU signed-chamfer-distance field backend with triangle-surface rasterization, exterior flood-fill sign classification, bounded grid, marching-tetrahedra isosurface extraction, source preservation and typed `GEOMETRY.REMESH method=sdf`; unit/command CI and real interactive browser acceptance pending. |
| Quad Remesh / retopology | IMPLEMENTED — ACCEPTANCE PENDING | Added a separate uniform dual-contouring backend: triangle-surface voxelization, signed chamfer field, one dual vertex per active cell and explicit quad faces emitted around sign-changing grid edges. The Babylon mesh receives triangulated display indices while original quad face groups are retained in geometry metadata. Typed command `GEOMETRY.REMESH method=quad`, source preservation, cell/quad budgets and automated tests are connected; browser acceptance and topology/visual quality review remain pending. |
| Boolean union/difference/intersection | IMPLEMENTED — ACCEPTANCE PENDING | Added a CPU polygon-BSP CSG backend (plane splitting; not voxel overlap) for union/difference/intersection. Typed command `GEOMETRY.BOOLEAN` resolves separate target and operand meshes, converts both into world space, validates closed consistently oriented two-manifold inputs, enforces a triangle budget, emits a separate result, preserves both originals hidden for reversible clear/restore, and retains target material. Automated overlapping-cube tests cover expected solid volumes, watertight edge incidence, invalid/open/inward inputs and budgets. Browser acceptance on actual authored models and difficult coplanar/self-intersecting cases remain pending. |
| General Remesh | PARTIAL | Voxel and SDF backends are connected as separate typed methods; adaptive production-quality remesh, robust handling of difficult/open meshes and final browser acceptance remain incomplete. |
| Mesh repair | PARTIAL | Topology/geometry diagnostics and limited repairs exist; full automatic hole fill, self-intersection repair and robust non-manifold repair remain open. |
| Extrude / Inset / Bridge Edge Loops / Weld / Fill Holes | PARTIAL / MISSING | Some authored mesh construction and solidify paths exist; no complete general-purpose editable edge-loop toolset was found. Each must be implemented as a real operation before being marked done. |

## P1 — materials, texture authoring and surface painting

| Capability | Status | Existing implementation / remaining work |
|---|---|---|
| Shared PBR materials and presets | DONE | Shared material authoring is used by both editors. |
| Procedural material generation | DONE | Existing procedural material, normal and ORM texture generators. |
| UV surface painting | DONE (core) | Texture painting by picked UV exists. |
| Layer stack, opacity, visibility, masks and stroke undo | DONE (core) | Existing compositing/layer stack and mask painting; expand acceptance across all channel types. |
| Persistent material library | DONE (core) | IndexedDB-backed shared material save/list/load. |
| Base Color / ORM atlas bake | DONE | Existing reversible static-mesh atlas baker. |
| Tangent-space Normal and ray-cast AO bake | IMPLEMENTED — ACCEPTANCE REQUIRED | Current baker contains dedicated normal/AO atlas generation and assigns the maps. Verify actual output quality, image readback and round-trip; never infer completion from map labels alone. |
| PBR channel painting (AO/Roughness/Metallic) | PARTIAL | Channel painting exists; verify per-channel persistence, blend behavior and UI coverage. |
| Height / Opacity / Emissive channel painting | MISSING / UNVERIFIED | Do not claim full PBR channel coverage until real paint, save/reopen and export tests exist. |
| Seamless/tileable authoring and seam QA | PARTIAL | Procedural textures exist; complete repeat-preview and quantitative seam acceptance. |
| Multi-material vertex/surface painting and height/slope masks | PARTIAL | Material masks/layers exist; complete direct multi-material painting and terrain mask controls. |
| Texture stamps, procedural brushes, blend modes and masks | PARTIAL | Layer/mask primitives exist; complete production brush UX and per-feature tests. |

## P2 — environment, library, workflow and export

| Capability | Status | Existing implementation / remaining work |
|---|---|---|
| Authored natural asset scatter | DONE (core) | Cartography scatter requires authored instancable source meshes; no primitive placeholder fallback. |
| Biome density/distribution/manual placement | DONE (core) | Existing category, uniform, clustered and edge distributions plus exclusion zones. |
| Shared model/material/reference libraries | PARTIAL | Material/reference/project stores exist; unify brushes, masks, presets and asset dependency/version pinning. |
| LOD / mesh optimization | PARTIAL | Quadratic low-poly generation and static mesh/atlas optimization exist; add tested runtime LOD selection and budgets across exported assets. |
| Spatial chunking / instancing | PARTIAL | Scatter instancing exists; large-world chunking and memory budgets need acceptance. |
| Undo/redo and recovery | PARTIAL | Brush snapshots, reversible variants, project versions and IndexedDB task journal exist; unify transaction history across all edit types. |
| Async heavy operations / progress / cancellation | PARTIAL | Offline task queue and agent execution contracts exist; add cancellation/recovery for each geometry/texture backend. |
| Runtime export adapter / scene package | DONE (core) | Scene assembler, runtime adapter, project assets and round-trip contracts exist; full fidelity for all new channels/collisions still needs acceptance. |
| Mobile performance | MISSING — ACCEPTANCE REQUIRED | Run representative modeler + cartographer workflows on target mobile hardware and record memory/FPS/operation time. |

Implementation verification note (2026-12-10): the first full pipeline run executed 447 tests; 446 passed and one UI source assertion failed because shared remesh metadata now stores the operation variable rather than a duplicated literal. The assertion was corrected in `worldforge-reference-ui.test.mjs`; a fresh full pipeline run is required before acceptance. The SDF unit/command tests passed in that run.

Implementation verification note (2026-12-10): Quad Remesh backend and command wiring passed the WorldForge Pipeline (449/449 tests, run #2678); a follow-up added an explicit closed-quad-shell edge-incidence assertion and passed the targeted Quad Remesh suite (2/2 tests, run #2679). Real interactive browser acceptance and visual-quality review remain pending.\n\nImplementation verification note (2026-12-10): Boolean CSG polygon-BSP backend, typed command and browser bridge passed WorldForge Pipeline run #2694 (106/106 selected regression tests, 0 failures). Cube tests verify union/difference/intersection volumes, watertight edge incidence after BSP edge conformance, and fail-closed validation for open/inward meshes and budgets. The command/database/backend regression set passed run #2694 (106/106); modeler UI/browser-module regression checks passed run #2696 (227/227); the empty-result rendering path passed HTML/UI regressions in run #2698 (227/227); and the expanded CSG solid/empty-result suite passed run #2699 (5/5). Interactive operation acceptance on authored models and difficult coplanar/self-intersecting inputs remains pending.

## Required acceptance projects

1. **Geometry:** closed organic test shape and hard-surface test shape; sculpt add/remove, voxel remesh, SDF remesh, Boolean, QEM decimate and quad retopology must change actual mesh buffers, preserve transforms/materials where promised, and pass topology checks.
2. **Texture:** create a new tileable material from an empty canvas; paint Base Color, Roughness, Metallic, Normal, Height, Opacity and Emissive; save, reopen, apply to a complex mesh, export and compare.
3. **Cartography:** build a hill, cliff, ravine, trail and forest patch with authored scatter and painted blended materials; save/reopen/export.
4. **Shared resources:** create a material/brush/asset in one editor and load the same version from the other; verify provenance and pinned dependency versions.
5. **Reliability:** test undo/redo, interrupted heavy task recovery, invalid geometry rejection, memory/triangle budgets and reproducible export.
6. **Mobile:** visual acceptance and measured performance are separate from CI; CI must not claim real-device acceptance.

## Execution order

1. Close P0 geometry gaps: volume add/remove, Voxel Remesh, SDF Remesh, Boolean CSG, Quad Remesh, then general mesh repair and edge-loop tools.
2. Complete P1 painting: channel coverage, multi-material painting, tileable preview/seam QA, and high-to-low bake acceptance.
3. Complete P2 resource unification, LOD/chunking, transaction history, async recovery and runtime round-trip.
4. Run all acceptance projects and mobile checks. Update this ledger after each verified operation; do not mark a stage complete on the basis of command registration alone.

## Current audit conclusion

The modeler is **not feature-complete**. The shared foundations and several production tools are already present. Voxel, SDF and Quad Remesh plus polygon-BSP Boolean CSG are now implemented and connected to the typed modeler command path; each still has separate browser/geometry acceptance requirements. P1/P2 have explicit acceptance gaps. The next implementation task must start at the first unfinished item above and extend existing modules without recreating completed tools.
