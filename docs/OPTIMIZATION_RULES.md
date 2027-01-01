# Browser-game rendering and asset optimization rules

**Scope:** SOLO:WG browser-game scene construction, Babylon.js rendering, 3D assets, animation, loading, and performance. This is a practical reference, not a task-start ceremony or CI gate.

## Use efficiently
- Consult this file only when the assigned work touches the scope above.
- Read it once per active optimization workstream/session; do not reread it for every small follow-up or unrelated task.
- Open the Meshy source tutorials only when a specific technique needs clarification. Do not stop implementation because a tutorial is unavailable.
- Do not perform a full-project audit before a focused task. Inspect the affected subsystem and its dependencies, then start work.

References:
- [Meshy: 3D browser game with Three.js](https://www.meshy.ai/ru/tutorials/make-a-3d-browser-game-with-threejs)
- [Meshy: game asset optimization](https://www.meshy.ai/ru/tutorials/game-asset-optimization)

## Babylon.js compatibility
The tutorials use Three.js. Transfer concepts only; use the Babylon.js APIs and versions already installed in this repository. Do not paste Three.js code or migrate engines.

## Preferred optimization order
1. Reuse existing geometry, materials, textures, models, animation data, and loaded resources.
2. Use Babylon instances/thin instances for repeated compatible objects.
3. Partition repeated scene content spatially so frustum culling has useful local bounds; measure the draw-call/CPU trade-off.
4. Remove redundant per-frame calculations, allocations, matrix preparation, and avoidable scene traversal.
5. Cache expensive derived data and avoid duplicate loading/decoding.
6. Consider compression or texture formats only after verifying loader support, fallback behavior, visual quality, and decoded GPU-memory impact.
7. Profile the actual bottleneck before changing rendering quality or architecture.

## Preserve the accepted image
- Poison River Stage 1 visual quality is intentional and must be preserved.
- Do not silently remove scenery, reduce accepted mesh detail or texture resolution, lower render distance/DPR, or disable shadows, water, reflections, foliage, lighting, or materials to gain FPS.
- A visible quality reduction requires measured evidence, a side-by-side comparison, and explicit user approval.
- Generic mobile polycount/draw-call numbers are planning heuristics, not hard caps for the existing map.

## Measure honestly, only as needed
- For a performance task, capture a focused before/after comparison using the same scene, camera, device, browser, resolution/DPR, warm-up, and duration where possible.
- Separate CPU update, CPU render-submit, and GPU timing. Never label CPU render-submit as GPU time.
- Desktop, emulator, CI, and SwiftShader results are not Redmi 12 measurements.
- If physical-device or GPU timing is unavailable, state the limitation and continue with the best available targeted evidence. Do not invent numbers.
- Do not require a full 30-minute soak, full-map smoke, repeated build, or full performance audit for every local change. Use focused tests and expand only when shared rendering/runtime behavior is affected.

## Completion
State the exact subsystem changed, optimization mechanism, checks performed, and whether FPS improvement was measured on Redmi 12 or remains unverified. No mandatory PR checkbox, attestation, or Meshy Actions gate applies.
