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

## Explicitly not complete yet

This is a real foundational kernel, not yet parity with a complete 3D DCC. It does not claim robust arbitrary Boolean, edge-loop editing, sculpting, UV authoring, texture painting, rigging, animation or a complete modifier stack. Each subsystem must be implemented and pass executable geometry tests before it is advertised.

## Integration contract

The kernel is the source of truth for editable geometry. Viewport adapters convert kernel geometry output to renderer buffers. Mutating commands must commit returned mesh revisions transactionally, preserve prior snapshots and return topology audits. No silent fallback to a preset object generator is permitted.

## Acceptance

Run: node --test engine/v2/worldforge-geometry-kernel.test.mjs
