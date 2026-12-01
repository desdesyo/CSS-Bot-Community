# WORLD ARCHITECT AI — v0.1

Standalone browser workbench for procedural world layout and lightweight prop editing in SOLO Engine.

## Poison River test

Use the **Собрать карту по ТЗ** control to clear the previous generated scene and build the POISON RIVER preview from its agreed 176 × 132 layout. The preset creates a sculpted heightfield, flat A/B foundation pads, dry T/CT spawn groups, a 128-tree instanced perimeter forest, toxic river, connected bridge and underwater-tunnel approaches, container jump, accessible sniper perches, intact/ruined structures, cloudy sky and a weak warm sun.

The **Запустить тест копирования** control repeats one low-poly grass tuft at 100 / 500 / 1,000 / 1,600 / 5,000 / 10,000 requested instances. It reuses one geometry and one material, partitioned into 32 m spatial cells. This is the WAA preview/stress test, not yet the Babylon game-runtime map. The generated scene metadata explicitly says `GENERATED_PREVIEW_NOT_RUNTIME_INTEGRATED`.

## Open
Serve this directory with any static HTTP server. For example, from the repository root:

```sh
python -m http.server 8000
```

Open `/engine/world-agent/`. Three.js and OrbitControls are loaded from jsDelivr, so the browser needs internet access.

## Implemented in this increment
- 3D viewport with orbit / zoom and mobile-friendly responsive controls.
- Procedural starter generation from Russian descriptions: urban blocks, houses, roads, forest, wet ground/water, lamps, barrels and a low-poly old boot.
- Forests use GPU instancing and spatial cells (32×32 world units): trees are grouped by cell, so distant/out-of-view parts of a large forest can be culled independently.
- Three distance bands are implemented for forest rendering: high detail nearby (two instanced batches), simplified mid-distance (two low-poly batches), and a single-mesh silhouette at long range. Distance thresholds use hysteresis to avoid rapid LOD flicker.
- Forest instance transforms and per-instance collision bounds are preserved in scene JSON export/import; clicking an instanced tree reports its instance index and coordinates.
- Shared lightweight materials and simple procedural geometry.
- Terrain material presets and sculpt / flatten brush.
- Object selection, move mode, delete mode.
- Compound per-mesh bounding-box collider records for generated solid props/buildings, plus trunk-only tree-instance bounds; terrain and roads are non-blocking editor surfaces.
- Scene JSON export/import.
- Live FPS, draw-call and triangle counters, rolling frame-time p50/p95, and active-cell tree counts.
- Google Maps search link for opening a real-world location and switching to Street View manually.
- POISON RIVER task preset with 176 × 132 sculpted terrain, gameplay blockout, dry T/CT spawn markers, river crossings and overcast lighting.
- Repeated grass-tuft stress test with shared geometry/material and 32 m instanced spatial cells.

## Performance architecture

The editor now demonstrates the core rule: repeated static vegetation is batched with Three.js InstancedMesh. Increasing tree count increases instance data and triangles, but does not create one draw call per tree. Forest batches are now partitioned into 32×32 world-unit cells. Each cell has three distance bands and its own frustum-cullable instanced meshes. The current editor estimates in-frustum instances from each cell's bounding sphere; this is a coarse visibility estimate, not an exact count of GPU-visible instances after per-mesh frustum clipping. Per-instance click inspection is available; direct per-instance move/delete editing is not yet implemented. Collision boxes are still metadata and have not yet been connected to a spatial hash/BVH or runtime physics. Other repeated prop categories have not yet been converted to instancing.

The target architecture requires profiling at 100 / 500 / 1,000 / 5,000 / 10,000 instances, with draw calls, visible instances, triangles, CPU/GPU frame time, p50/p95 frame time and memory measured. A mobile-performance claim requires a real device test.

There is intentionally no chat interface for the user. The supervising assistant translates natural-language requests into the agent's structured instructions.

## Visual and geometry acceptance

The Poison River preset now has flat A/B foundation pads, a numeric heightfield/slope audit, dry five-player spawn groups, terrain-connected bridge and tunnel ramps, actual open building doorways, and compound per-mesh collision metadata. These are preview/editor geometry checks only; collision metadata is not connected to runtime physics. The browser acceptance workflow captures perspective and top-down desktop views plus a mobile viewport and stores renderer diagnostics as a GitHub Actions artifact. A green source test is not visual acceptance; the screenshots still require human inspection.

## Honest limitations
This is a working first editor slice, not yet a full autonomous LLM agent or a production map pipeline. POISON RIVER currently renders in the standalone Three.js WAA preview only; it has not been converted into or integrated with the Babylon.js runtime scene. The first map pass is a measurable blockout, not a final playable level. Prompt interpretation is currently deterministic keyword-based. The scene uses simple procedural geometry; model baking, UV unwrap, texture painting, navmesh, physics-engine collision, material library, asset search and direct Street View image ingestion are not implemented yet. Collision boxes are editor metadata and are not yet connected to the game runtime physics. FPS is measured in the editor viewport, not on the user's Redmi 12.

Google Maps / Street View imagery is a reference source, not a texture download source. Do not copy Google's imagery into game assets without appropriate rights. The intended workflow is reference observation followed by original geometry and textures.

## Performance rules
- WebGL renderer uses capped device pixel ratio and disables real-time shadows in this first mobile-first increment.
- Reuse shared materials; use low-poly procedural props; avoid one unique high-resolution texture per prop.
- Profile draw calls, triangles and FPS continuously.
- Do not call a scene mobile-optimized until measured on the target device and representative map size.
