# WorldForge Autonomous Geometry Kernel

## Architecture decision

The blue WorldForge Modeler owns its geometry algorithms. This dependency-free kernel has no external DCC, Blender, cloud worker, or remote geometry service dependency. Babylon.js is a viewport/renderer adapter only; editable topology is represented by the kernel.

## WAGK v1 implemented slice

- Indexed polygon mesh data model with identity, revision, metadata and material slots.
- Polygon face loops, edge/vertex-face adjacency and face normals.
- Structural topology audit: boundary, non-manifold, winding, degenerate and unused-vertex checks.
- Box, plane, cylinder, UV sphere and torus construction.
- Polygon triangulation and render-normal generation.
- Immutable transforms and mesh merge.
- Face extrusion, face inset and Catmull-Clark subdivision.
- Quad-manifold Loop Cut with explicit limitations.

## Blue Modeler integration slice

`worldforge-kernel-babylon-adapter.mjs` converts the active Babylon mesh into the kernel's indexed polygon representation, runs the kernel operation, prepares render buffers, and commits the result back to that same mesh. The original editable kernel snapshot is retained in `mesh.metadata.worldForgeKernel.previous`; the current kernel mesh is retained in `mesh.metadata.worldForgeKernel.mesh`. The command bridge exposes `GEOMETRY.KERNEL.EXTRUDE`, `GEOMETRY.KERNEL.INSET`, `GEOMETRY.KERNEL.SUBDIVIDE`, and `GEOMETRY.KERNEL.LOOP_CUT`, and `GEOMETRY.KERNEL.RESTORE`. The restore command reapplies the retained pre-kernel source snapshot. These are explicit destructive mesh edits with source snapshot retention, not a full modifier stack. Loop Cut only accepts a continuous quad manifold loop; triangulated input or boundary/non-manifold paths are rejected.

## Explicitly not complete yet

This is a real foundational kernel, not yet parity with a complete 3D DCC. It does not claim robust arbitrary Boolean, Edge Slide, Bevel, sculpting, UV authoring, texture painting, rigging, animation or a complete modifier stack. Inset currently uses centroid interpolation rather than a constant-distance polygon offset. Multi-face extrusion of adjacent faces still needs shared-topology welding before it can be treated as production-safe. Each subsystem must be implemented and pass executable geometry tests before it is advertised.

## Integration contract

The kernel is the source of truth for editable geometry. Viewport adapters convert kernel geometry output to renderer buffers. Mutating commands must commit returned mesh revisions transactionally, preserve prior snapshots and return topology audits. No silent fallback to a preset object generator is permitted.

## Acceptance

Run: node --test engine/v2/worldforge-geometry-kernel.test.mjs
