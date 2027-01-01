# SOLO:WG mobile performance A/B profile

This diagnostic mode is opt-in. The normal game URL and rendering quality are unchanged.

## Compare the AK-74 against the previous rifle viewmodel

Use the same phone, browser, map, graphics settings, player position and round state.

- Current AK-74: `?map=poison-river-stage1&perf=1`
- Legacy rifle baseline: `?map=poison-river-stage1&perf=1&ak74=off`

The second URL skips creation/loading of the AK-74 viewmodel and uses the existing legacy rifle viewmodel. It does not disable bots, map geometry, lighting, water, shadows or textures.

For each run, allow the scene to settle, then compare for at least 30 seconds:
- FPS and frame time / P95
- CPU render submission time and game update time
- draw calls and active/total meshes
- materials and textures
- render resolution, canvas resolution, DPR and hardware scaling

The HUD labels render time as CPU submission time; it is not GPU execution time. For a GPU-level capture, use Spector.js on desktop remote debugging or Babylon.js Inspector/PerformanceViewer. Do not change resolution, view distance, materials, shadows, water or vegetation as a performance workaround.

## Interpretation

- If FPS rises materially with `ak74=off`, inspect AK-74 geometry, material count and viewmodel draw calls.
- If FPS stays low, the bottleneck is elsewhere (map, scene submission, fill rate, or game update). Use the HUD's CPU timings and a WebGL frame capture before changing rendering.
- Keep a visual screenshot baseline. Any optimization must preserve the same camera, resolution and scene appearance.
