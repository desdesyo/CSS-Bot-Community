# Offline-first autonomy

## Current implementation: deterministic geometry kernel

`agent-runtime/src/offline-geometry.mjs` is a dependency-free JavaScript geometry and GLB core. It runs without Gemini, Cloudflare Workers AI, OpenRouter, OpenAI, Meshy, a network connection, or an API key.

Supported deterministic geometry operations:

- Ellipsoid surfaces for organic mass construction.
- Lathe surfaces from a radial/height profile for bottles, vessels, bases, lids and turned details.
- Swept tubes along 3D paths for curved handles, tails, cables and similar forms.
- Indexed triangle meshes with generated vertex normals.
- Validation of finite coordinates, index bounds, degenerate triangles and triangle budgets.
- Binary glTF 2.0 (GLB) export with embedded binary geometry and PBR materials.
- A scene-level triangle budget (default 40,000) and a maximum of 64 mesh parts.

The API is intentionally declarative: a scene is a JSON specification of supported geometry operations. The output is reproducible for the same input. No prompt or remote model is needed to construct or export that scene.

## Honest boundary

This is a geometry kernel, not yet a complete autonomous artist. It does not currently understand arbitrary natural-language descriptions, perform sculpting/retopology/UV unwrapping, repair every class of self-intersection, generate textures, or connect itself to the modeler UI/artifact catalog. It does not claim visual realism merely because a GLB was exported.

The existing cloud agent remains an optional planner and coordinator. Deterministic operations should execute locally or in the runtime without requiring a generative provider. Provider failure must never be treated as proof that a build/export happened.

## Target architecture

1. **Intent/planning (optional AI):** convert a user request into a versioned, validated scene specification. Keep the scene spec as the durable source of truth.
2. **Deterministic geometry (offline):** build meshes from supported parametric and swept-surface operations. This stage must not call an AI or asset-generation API.
3. **Validation (offline):** enforce geometry budgets, finite coordinates, index validity, non-degenerate faces, bounds, pivot and material constraints. More advanced manifold/self-intersection checks remain a separate required stage.
4. **Export (offline):** create GLB deterministically and hash it. Keep source scene JSON alongside the binary.
5. **Preview (local):** load the GLB in the existing Babylon.js modeler, provide 360-degree inspection and capture front/side/back/top views.
6. **Repair loop:** use deterministic repair rules first; optionally ask an AI planner to propose a new scene specification. Re-run the same validators after every change.
7. **Persistence/recovery:** checkpoint the scene specification, build parameters, validation report and artifact hash so a restart does not lose work.
8. **Optional provider adapters:** generative providers may improve planning, but must remain replaceable adapters, never mandatory dependencies for geometry, validation or export.

## Verification

The regression suite in `tester.mjs` checks mesh creation, normals, triangle-budget rejection and the GLB v2 header/chunk structure. These are code-level checks only. The generated GLB still needs to be loaded by the real modeler importer and visually inspected before it can be called a finished asset.

## Next integration work

- Register a bounded `offline_geometry_build` agent operation with a strict schema and replay-safe input hash.
- Persist source scene JSON and GLB bytes through the existing private artifact store, without putting binary data in Git text files.
- Add modeler UI integration and verify the existing Babylon.js importer, 360-degree controls and screenshot workflow.
- Add a second validation layer for connected components, manifold edges, self-intersections, normals orientation, scale and pivot.
- Add a local compute-worker task type for geometry regression and GLB validation, with exact commit pinning and resumable journals.
- Keep external model/asset APIs optional. Missing API keys must not block deterministic geometry tasks.
