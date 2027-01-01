# Browser-game rendering and asset optimization reference

This document is a task-scoped engineering reference for SOLO:WG browser-game rendering, scene construction, assets, animation, loading, and performance. It is **not mandatory for unrelated tasks**, does not require full review before every task, and is not a CI or publication gate.

For the compact actionable rules, see `docs/OPTIMIZATION_RULES.md`. Consult the Meshy tutorials below only when a relevant technique needs further detail:
- https://www.meshy.ai/ru/tutorials/make-a-3d-browser-game-with-threejs
- https://www.meshy.ai/ru/tutorials/game-asset-optimization

The tutorials use Three.js. Transfer concepts only and implement with the repository's existing Babylon.js runtime. Never paste Three.js APIs or migrate engines because of the tutorials.

## Practical principles

- Reuse shared geometry, materials, textures, models, animation data, and loaded resources.
- Use Babylon instances/thin instances for repeated compatible objects.
- Batch by material and spatial region. Use local bounds and spatial partitioning to retain useful frustum culling; measure the trade-off between fewer draw calls and CPU culling overhead.
- Avoid redundant allocations, matrix preparation, scene traversal, repeated decoding, and expensive work in hot loops.
- Verify compression/transcoding support in the installed loader and target browsers; smaller transfer size does not necessarily mean lower decoded GPU memory.
- Profile before changing rendering quality. Separate CPU update, CPU render-submit, and actual GPU time; report unavailable GPU timing honestly.
- Compare like-for-like device, browser, scene, camera, resolution/DPR, warm-up, and duration for performance claims.
- CI, desktop, emulator, and SwiftShader results are not Redmi 12 measurements.

## SOLO:WG quality protection

Preserve the accepted Poison River Stage 1 art direction and scene content. Do not silently remove objects, reduce accepted geometry or texture quality, lower render distance/DPR, or disable shadows, water, reflections, foliage, lighting, or materials to improve FPS. Any visible quality reduction requires measured evidence, side-by-side visual comparison, and explicit user approval.

Use focused tests after focused changes. Broad audits, full-map smoke, long soak tests, and repeated build/deploy checks are reserved for changes that affect shared runtime/release paths or when the user explicitly requests them. Performance measurements are evidence, not a prerequisite for publication unless the task explicitly makes them a release acceptance criterion.
