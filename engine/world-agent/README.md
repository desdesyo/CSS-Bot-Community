# WORLD ARCHITECT AI — v0.1

Standalone browser workbench for procedural world layout and lightweight prop editing in SOLO Engine.

## Open
Serve this directory with any static HTTP server. For example, from the repository root:

```sh
python -m http.server 8000
```

Open `/engine/world-agent/`. Three.js and OrbitControls are loaded from jsDelivr, so the browser needs internet access.

## Implemented in this increment
- 3D viewport with orbit / zoom and mobile-friendly responsive controls.
- Procedural starter generation from Russian descriptions: urban blocks, houses, roads, forest, wet ground/water, lamps, barrels and a low-poly old boot.
- Shared lightweight materials and simple procedural geometry.
- Terrain material presets and sculpt / flatten brush.
- Object selection, move mode, delete mode.
- Static bounding-box collider records for generated solid props and buildings; terrain and roads are non-blocking editor surfaces.
- Scene JSON export/import.
- Live FPS, draw-call and triangle counters.
- Google Maps search link for opening a real-world location and switching to Street View manually.

## Honest limitations
This is a working first editor slice, not yet a full autonomous LLM agent or a production map pipeline. Prompt interpretation is currently deterministic keyword-based. The scene uses simple procedural geometry; model baking, UV unwrap, texture painting, navmesh, physics-engine collision, material library, asset search and direct Street View image ingestion are not implemented yet. Collision boxes are editor metadata and are not yet connected to the game runtime physics. FPS is measured in the editor viewport, not on the user's Redmi 12.

Google Maps / Street View imagery is a reference source, not a texture download source. Do not copy Google's imagery into game assets without appropriate rights. The intended workflow is reference observation followed by original geometry and textures.

## Performance rules
- WebGL renderer uses capped device pixel ratio and disables real-time shadows in this first mobile-first increment.
- Reuse shared materials; use low-poly procedural props; avoid one unique high-resolution texture per prop.
- Profile draw calls, triangles and FPS continuously.
- Do not call a scene mobile-optimized until measured on the target device and representative map size.
