# Redmi 12 FPS: evidence and controlled profiling

## Baseline reviewed

- Main baseline before this diagnostic work: `5ec1e5f7e8f8e5040194344ff358bfa702e769c6`.
- Device report uploaded on 2026-12-30 identifies Redmi 12 (23053RN02Y), Android 14, Yandex Browser. It reports roughly 10 FPS in-game, 19 render FPS, and render-call wall time commonly around 30–60 ms.
- The report's `build` value was hard-coded in the issue-report code as `2026-11-29-map-mode-realmodel1`. It therefore did not reliably identify the running source revision. New reports now derive the build identifier from the version-stamped `import.meta.url`.
- The old `renderMs` field measured `performance.now()` immediately before and after synchronous `scene.render()`. This is JavaScript wall time spent inside the call, not a direct measurement of GPU execution time. The HUD previously called it GPU time; that label is corrected to SUBMIT.
- Mobile render pixel ratio is capped at 3, while the initial render scale is 1. At DPR 2.75 this can produce a high-resolution backbuffer; the exact effective resolution depends on the actual CSS viewport at capture time.
- The current mobile fallback passes `minScale: state.scale` to `updateMobileFallback`. Since the same value is supplied as both current scale and floor, the floor condition is always true. The fallback can toggle shadows but cannot lower render resolution. This is a confirmed governor wiring defect, not proof by itself that resolution is the sole FPS bottleneck.

## What is and is not established

Confirmed:
- The old report did not provide a trustworthy build identifier.
- Its `renderMs` was not GPU execution time.
- The mobile fallback was wired so it could not lower render scale.
- The old report's low update time makes a large gameplay-update bottleneck less likely in that capture, but does not identify the render bottleneck.

Not yet established:
- Whether the Redmi 12 is GPU-bound, CPU-bound in Babylon scene preparation/draw submission, fill-rate limited by pixel count, or dominated by shadows/render targets/material cost.
- Whether 616 active meshes are a meaningful bottleneck. Mesh count alone is insufficient.
- Whether the browser exposes a usable `EXT_disjoint_timer_query` GPU timer.

## Controlled in-game diagnostic added

The opt-in `FPS ТЕСТ` action performs three seven-second phases at a fixed camera position, with the first 1.2 seconds of each phase excluded from summary statistics:

1. Baseline: original resolution scale and original shadow state.
2. Resolution A/B: render scale 72%, original shadow state.
3. Shadow A/B: original resolution scale, shadows disabled.

During the test, player and bot simulation updates are paused so the scene/camera state stays comparable. Long frame gaps over 250 ms are counted and excluded from frame percentiles. Resize and visibility changes, plus camera movement, invalidate the comparison. The original resolution and shadow state are restored before report upload.

The profiler collects p50/p95 frame interval, gameplay update time, synchronous render submission time, Babylon scene frame/render/active-mesh/render-target counters, draw calls, active meshes/indices, vertices, actual backbuffer dimensions, and GPU timer samples when the browser supports them. GPU timer data is explicitly marked unavailable when not returned by Babylon's timer-query instrumentation.

The compact JSON report is uploaded through the existing saved GitHub credential flow to the existing reports branch. No map assets, geometry, collision, routes, or visual content are modified by this diagnostic.

## Decision rule

Do not claim a root cause until the same-device A/B report shows a repeatable, meaningful change:
- Strong GPU-time and frame-time reduction at 72% scale points toward fill-rate/resolution pressure.
- High scene preparation/render submission with low GPU timer time points toward CPU-side Babylon/render submission overhead.
- A strong shadow-off improvement at unchanged resolution points toward shadow cost.
- Similar results across phases require a deeper targeted breakdown; do not reduce scene detail by guesswork.

The next device-side step is one in-game `FPS ТЕСТ` run after this revision is published. It requires no browser console, file editing, or token sharing in chat.
