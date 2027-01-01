# Mandatory browser-game and asset optimization standard (Meshy reference)

**Status: MANDATORY for every AI agent and every task in this repository.**  
**Scope:** all game code, rendering, 3D assets, animation, scene construction, performance, loading, packaging, testing and release work. For unrelated tasks, read the standard and explicitly record that the asset/rendering guidance was reviewed but not applicable.

## Required reading — both references, every task

1. [How I made a 3D browser game with Three.js + Meshy](https://www.meshy.ai/ru/tutorials/make-a-3d-browser-game-with-threejs)
2. [Game asset optimization workflow](https://www.meshy.ai/ru/tutorials/game-asset-optimization)

Do not skip either link because the task appears small, because the agent has seen it before, or because another agent allegedly read it. Re-read the current pages at task start. Record the review in the PR checklist. If either page is unavailable, stop asset/render/performance implementation, record the access failure, and continue only with work that does not depend on the missing guidance.

## Engine compatibility — critical

These tutorials show Three.js examples. This repository's active SOLO:WG runtime is **Babylon.js**. The principles are mandatory; Three.js classes and snippets are not to be pasted into Babylon code. Translate each technique to the Babylon API already used in this repository, and verify against the installed Babylon version and current runtime architecture. Do not migrate engines.

## Required principles to apply

### A. Asset and scene budgets before adding content
- Inventory repeated and unique assets; measure triangle/vertex counts, materials/submeshes, texture dimensions and formats, file size, instance count, draw calls, visible triangles and GPU memory where available.
- Assign budgets by screen-space importance and target device, not one universal polycount. Meshy's suggested planning references for mobile browser content include roughly 3k–8k triangles for a principal character, 300–1.5k for a small prop, 512–1K textures, and under 100 scene draw calls. These are starting heuristics, **not automatic caps** for this existing accepted map.
- Record baseline and actual values. Never reduce geometry or texture resolution just to satisfy a generic number without a visual A/B and device evidence.

### B. Reuse repeated resources
- Reuse shared geometry and materials; avoid accidental per-instance material duplication.
- Prefer Babylon thin instances / instances for repeated trees, rocks, props and other identical geometry where compatible.
- Batch by material and spatial region. One giant global batch can defeat useful frustum culling; partition repeated objects into spatial cells with correct local bounds. Balance culling granularity against extra draw calls and CPU overhead.
- Reuse loaded models, textures, animation data and temporary objects. Avoid repeatedly cloning expensive resources or rebuilding matrices/data that can be computed once.

### C. Geometry, topology and compression
- Use fit-for-purpose topology and poly budgets when creating new assets. Spend detail where the camera sees it; small/distant props need less geometry than hero assets.
- Inspect generated geometry for invalid normals, NaNs, inconsistent orientation, transforms/pivots, bad silhouettes and rigging defects before integration.
- For imported GLB/glTF assets, evaluate lossless cleanup and supported geometry/texture compression (e.g. Meshopt/Draco and WebP/KTX2 where supported by the current Babylon loader/runtime).
- Distinguish transfer size from decoded GPU memory: smaller GLB files improve download/storage, but do not by themselves reduce decoded texture memory or per-frame rendering work.
- Never introduce a compression format/decoder without verifying loader support, fallback behavior, visual quality and actual target-device compatibility.

### D. Texture and material memory
- Audit actual GPU texture dimensions, mipmaps, formats, material count and duplicate maps. Remember that compressed files may expand after decoding.
- Use texture compression/transcoding only when supported by the device; provide safe fallback.
- Share materials/maps when visually equivalent. Do not merge materials if doing so changes the accepted art direction, wetness, autumn palette, reflections or material response.
- Do not disable PBR, normal/roughness response, reflections or other visual features merely because a generic tutorial says a simple art style may not need them. Decide from this game's actual look and measured bottleneck.

### E. Animation and runtime work
- Share reusable animation clips/skeleton data where compatible, but keep independent per-character animation state.
- Avoid expensive AI/gameplay computation on the render thread when it can be safely moved to a worker; preserve deterministic state ownership and message boundaries.
- Reuse entities/objects rather than repeatedly allocating/destroying them in hot loops. Ensure interrupted animations/actions cannot mutate a newer round/state.
- Test the actual mobile browser early, not only desktop.

### F. Measurement and acceptance
- Measure frame interval/FPS percentiles, CPU update, CPU render-submit, actual GPU frame time when timer queries are supported, draw calls, triangles, memory and long-frame/stall counts.
- Never label CPU render-submit time as GPU time. If GPU timing is unsupported, report unavailable.
- Compare the same camera, scene, device, browser, resolution/DPR, warm-up and duration before/after each focused change. Capture a visual baseline as well as metrics.
- CI, desktop, emulator and SwiftShader results are not Redmi 12 measurements. Report device evidence separately.
- A performance claim requires repeatable A/B evidence; code structure alone is only an optimization hypothesis or implementation.
- Use targeted tests after focused changes; run broader runtime/browser/release checks when shared rendering, scene construction, loaders, or deployment paths are affected.

## Non-negotiable quality protection for SOLO:WG / Poison River

The accepted Stage 1 art direction is a product requirement. Do **not** improve FPS by silently removing objects, lowering polygon counts of accepted assets, reducing texture resolution, reducing render distance/DPR, disabling shadows/reflections/water/foliage/lighting, simplifying terrain, or switching to placeholder primitives. First optimize reuse, batching, spatial culling, allocation, data preparation, loading and avoidable CPU/GPU work. A quality reduction requires measured evidence, a side-by-side visual comparison and explicit user approval.

Do not change approved map geometry, routes, spawns, A/B sites, bridge, four central cubes, mountain, waterfall, tunnel or river layout as a performance shortcut. Keep Poison River Stage 1 as the only active map unless the user changes that instruction.

## Mandatory task-start / PR protocol

At the start of every task, every AI agent must:
1. Read `AGENTS.md` and this document.
2. Open and read both Meshy reference pages above (not just this summary).
3. Identify which principles apply to the assigned task and the Babylon-native equivalent.
4. Inspect existing implementations and prior evidence before adding a new mechanism.
5. Record a short "Meshy reference gate" in the PR body: reviewed both links; applied principles; or state why none apply.
6. Include the checkbox `[x] Meshy manuals reviewed` in the PR body. The required GitHub Actions check rejects a PR without this attestation.
7. Keep all other project gates, testing, publication and evidence requirements in force.

A task is not exempt because it is a bug fix, documentation change, quick patch, or handed off from another AI. If the task is truly unrelated, review is still required but no irrelevant optimization changes should be made.

## Source and attribution

This repository uses the two Meshy tutorials as engineering references, not as authority over the user's product requirements. Preserve these source links in future derived handoffs:
- https://www.meshy.ai/ru/tutorials/make-a-3d-browser-game-with-threejs
- https://www.meshy.ai/ru/tutorials/game-asset-optimization

Last reviewed: 2027-01-01.
