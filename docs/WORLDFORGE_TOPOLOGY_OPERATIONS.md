# WorldForge shared-topology operations

## Delivered slice

The blue Modeler command bridge now has three native polygon-topology commands:

- `GEOMETRY.TOPOLOGY.EXTRUDE`: extrudes a selected face region. One new top vertex is created per source vertex, shared by every selected face that uses it. Side walls are emitted only along the boundary of the selected region, so internal selected-to-selected edges do not become walls.
- `GEOMETRY.TOPOLOGY.INSET`: creates a constant-distance inset on a single convex planar polygon by intersecting offset edge lines.
- `GEOMETRY.TOPOLOGY.RESTORE`: restores the pre-first-operation source snapshot retained on the active mesh.

The operations are dependency-free and tested independently from Babylon.js. The adapter welds duplicate render vertices by position (1e-8 quantization), imports indexed Babylon triangles as shared editable topology, commits results back to the same mesh, and returns a topology audit.

## Safety and explicit limits

- Inset currently accepts strictly convex planar polygons only. Concave, non-planar, collapsed, and inverted offsets fail closed without mutating the source.
- The Babylon adapter refuses multi-material meshes, skinned meshes, and morph-target meshes rather than silently destroying material regions or deformation data.
- The adapter regenerates UVs with a dominant-axis planar projection. This is a safe basic mapping, not a production UV unwrap; texture fidelity on edited geometry is not guaranteed.
- The Babylon importer starts from triangles. It reconstructs shared vertices, but it cannot recover original n-gon boundaries that were already triangulated by the source renderer.
- The source snapshot is retained in mesh metadata. Restore returns to the snapshot before the first topology operation in the current edit chain.

## Regression

Run:

```sh
node --check engine/v2/worldforge-topology-operations.mjs
node --check engine/v2/worldforge-topology-babylon-adapter.mjs
node --test engine/v2/worldforge-topology-operations.test.mjs engine/v2/worldforge-topology-babylon-adapter.test.mjs engine/v2/worldforge-topology-command.test.mjs
```
