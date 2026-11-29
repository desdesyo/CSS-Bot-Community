# WG2 — Redmi 12 field performance diagnosis

Date: 2026-11-29
Device: Redmi 12, Android 14, Yandex Browser / Chromium 152
Viewport: 895x393, DPR 2.75, landscape
Capture: `logs/logs/2026-11-29T12-37-10-428Z-v2-mx1tqboc-game-diagnostics.json`
Build reported by bug markers: `2026-11-29-wg2-camera-city-perf-r3`
Diagnostics duration: 39.796 s; 428 events; 26 gameplay records; 532 frame samples.
Important: diagnostics JSON labels its build `2026-11-28-mapoverview11`, while the four bug markers identify `2026-11-29-wg2-camera-city-perf-r3`. Resolve this build-ID inconsistency before comparing against a deployment.

## Executive finding

The capture shows a reproducible, view/scene-dependent render bottleneck, not a general CPU gameplay/update bottleneck. At the user's stationary high-FPS position, typical samples were 18–21 FPS (with occasional HUD snapshot of 34 and brief 25 FPS samples), and rendering usually took about 23–32 ms. When the player moved and turned toward a denser view, render time rose to 116–155 ms, visible active meshes rose to 330–468, and FPS fell to 5–7. The game update time remained mostly below 1 ms in the worst sustained section. This strongly points to scene rendering cost: too many visible mesh batches/GLB submeshes, excessive geometry/material/texture work and likely overdraw in the dense view.

The 34 FPS shown by the high-FPS bug marker is a single instantaneous HUD reading, not a sustained 30 FPS result. During the recorded stationary rotation/firing phase, recorded samples were mostly 18–21 FPS, with two 25 FPS samples. The user observation of near-30 FPS during the live test is still valuable, but the saved trace does not prove a stable 30 FPS plateau.

## Time series from the 26 saved gameplay records

| Elapsed | Player X,Z | FPS | Active meshes | Render ms | Update ms |
|---:|---:|---:|---:|---:|---:|
| 0.0 s | -12.601, 1.169 | 21 | 0* | 18.4 | 2.0 |
| 1.6 s | -12.601, 1.169 | 21 | 370 | 126.7 | 11.0 |
| 3.2 s | -12.601, 1.169 | 18 | 203 | 22.8 | 7.3 |
| 4.7 s | -12.601, 1.169 | 20 | 187 | 24.0 | 2.2 |
| 6.2 s | -12.601, 1.169 | 21 | 190 | 32.3 | 5.6 |
| 7.7 s | -12.601, 1.169 | 21 | 199 | 26.9 | 4.4 |
| 9.2 s | -12.601, 1.169 | 21 | 198 | 25.9 | 4.1 |
| 10.7 s | -12.601, 1.169 | 19 | 189 | 24.6 | 0.9 |
| 12.3 s | -12.601, 1.169 | 25 | 234 | 170.1* | 8.5 |
| 13.8 s | -12.601, 1.169 | 25 | 0* | 28.8 | 4.9 |
| 15.3 s | -12.601, 1.169 | 17 | 189 | 23.1 | 1.5 |
| 16.8 s | -13.232, 0.845 | 25 | 187 | 16.8 | 0.2 |
| 18.4 s | -18.491, -3.013 | 23 | 169 | 15.3 | 0.3 |
| 20.1 s | -17.800, -3.416 | 23 | 0* | 207.9* | 6.1 |
| 21.6 s | -16.695, -3.844 | 14 | 0* | 140.2 | 19.5 |
| 23.1 s | -15.103, -4.692 | 5 | 468 | 154.8 | 0.7 |
| 24.8 s | -13.486, -6.315 | 6 | 458 | 132.1 | 0.3 |
| 26.4 s | -11.214, -6.586 | 6 | 330 | 116.6 | 0.3 |
| 28.0 s | -9.353, -5.999 | 6 | 395 | 127.3 | 6.0 |
| 29.6 s | -7.694, -4.900 | 5 | 401 | 136.2 | 6.7 |
| 31.2 s | -6.817, -2.777 | 6 | 384 | 134.3 | 6.3 |
| 32.8 s | -6.243, -0.553 | 6 | 0* | 139.3 | 9.8 |
| 34.3 s | -5.946, 1.491 | 6 | 0* | 139.2 | 3.4 |
| 36.0 s | -3.989, 2.063 | 6 | 296 | 118.8 | 0.6 |
| 37.6 s | -2.142, 0.523 | 6 | 307 | 122.1 | 0.2 |
| 39.2 s | -0.341, -1.568 | 7 | 288 | 123.5 | 0.4 |

`*` Active mesh count of 0 and occasional very large render values are inconsistent one-frame samples (the audit samples scene active meshes adjacent to render, and records can catch an unfinished/transition frame). Do not treat these isolated zero counts as a real empty scene. The sustained bad section is unambiguous: 288–468 active meshes and ~117–155 ms rendering.

Overall trace: 532 frame samples; average frame time 99.81 ms; average render time 72.15 ms; frame P50 68 ms, P90 185.2 ms, P95 198.7 ms, P99 229.9 ms, max 262.9 ms; render P50 27 ms, P90 136.4 ms, P95 142.8 ms, P99 181.7 ms, max 252.8 ms. 244 frames exceeded 50 ms; 132 exceeded 100 ms.

## Why it happens

1. `engine/v2/engine.js` measures update and render separately. In the low-FPS segment, update time is usually 0.2–6.7 ms while render time is 116–155 ms. This largely rules out player movement, collision, bot AI and weapon logic as the primary cause. Bots are disabled and zero bots are recorded.
2. The same fixed position `(-12.601, 1.169)` has typical active-mesh counts around 187–203 and render time around 23–32 ms while rotating/firing. Moving/turning toward the denser view around `(-15.103, -4.692)` produces 468 active meshes and 154.8 ms render time. The bottleneck is strongly view-dependent.
3. `engine/v2/wg2-map.mjs` merges static geometry by material and 36 m spatial cells. A 36 m cell is coarse for street-level scenes: camera movement can bring a large set of merged batches into the frustum at once. Large merged bounds can also weaken effective frustum rejection.
4. `engine/v2/wg2-model-library.mjs` applies distance-based LOD only to imported roots. It does not provide distinct low-poly/impostor variants for dense views; imported GLB submeshes still add draw calls. Distance thresholds are 38–150 m depending on asset.
5. The capture reports 1,329–1,344 total scene meshes, 149 textures / 114 GPU textures, estimated GPU texture memory ~194 MB. That memory estimate is large for this device and texture/material switching plus transparent/alpha-tested geometry can amplify the render bottleneck.
6. Render target is 1118x491 at hardware scaling 0.8 for a 895x393 viewport; render scale remains 1.0. The saved trace does not show a resolution drop. Do not lower resolution as the first fix.

## What is not the primary cause

- Bots/AI: zero active bots, disabled.
- Collision: 306 world collision boxes are reported, but gameplay update time remains very low during the sustained 5–7 FPS interval.
- Shooting: projectiles fluctuate, but FPS remains low after firing stops; render time stays high.
- CPU gameplay update: does not correlate with the sustained drop.

## New player bug markers reviewed

- `12:32:13 issue-mx1tjyrx`: screenshot shows a close-up facade with visibly protruding/awkward window pieces; marker FPS 8; camera near (14.856, 42).
- `12:33:12 issue-mx1tl874`: screenshot shows adjacent building volumes/facade elements visually intersecting/overlapping; marker description explicitly says buildings are generated inside each other; marker FPS 34; camera near (27.875, 21.888).
- `12:34:07 issue-mx1tmejh`: screenshot shows broad bright specular road glare rather than convincing localized wetness; marker FPS 8; camera near (13.448, 6.385).
- `12:35:52 issue-mx1ton81`: marker identifies the high-FPS point at (-12.601, 1.169), instantaneous FPS 34. The screenshot shows an alley/road view; it is not proof of a sustained 30 FPS.

A park-specific bug report is not present among the four files currently visible under `logs/bugs/` on main. The current WG2 map source has benches at (-9.1,-19) and (9.1,18), eight perimeter trees, and no explicitly authored park zone/park geometry block. Therefore the claimed park bug cannot yet be matched to a specific uploaded JSON/screenshot; do not invent its cause.

## Can ~30 FPS be achieved across the whole map?

Plausible as an engineering target, but not established by this trace. The high-FPS location demonstrates that the device can approach the target under a lighter view. The dense-view trace requires reducing render cost from ~120–155 ms to at most ~33 ms for 30 FPS (roughly 3.6–4.7x faster in the worst sustained view), without lowering the 1118x491 render target or degrading close-range visual quality. This is a substantial optimization, not a small tweak.

Recommended sequence:
1. Add per-frame GPU/CPU timing and visible mesh/draw-call/material/triangle counters with camera position + yaw/pitch; record active-mesh counts after render, not before, to avoid misleading zero samples.
2. Profile the worst reproducible views (including the park after its report is recovered) and identify top contributors by draw calls, triangles, alpha-tested foliage, material changes, and overdraw.
3. Replace 36 m coarse static batching with tested smaller spatial chunks or per-block/sector batches. Keep meshes within tight bounds; avoid one mesh spanning unrelated streets. Compare draw calls and frustum rejection, since too-small chunks can increase draw-call overhead.
4. Add actual LOD tiers for imported buildings/trees/vehicles/props and impostors for far city blocks. Keep full geometry only near the player; reduce submesh/material count on distant models.
5. Merge repeated static GLB parts/materials where possible; atlas compatible textures and eliminate duplicate texture allocations. Audit the ~194 MB estimate and texture upload/memory pressure.
6. Reduce alpha-tested foliage and transparent overdraw on mobile; batch foliage by spatial cell and use simpler distant canopy silhouettes.
7. Keep mobile shadows and planar reflections disabled as currently configured. Do not reduce output resolution or render scale as a shortcut.
8. Run a route benchmark across every district sector with fixed camera path and repeatable yaw sweep; report FPS P50/P95, frame time P95, render P95, draw calls, active meshes, render dimensions and visual screenshots.
9. Acceptance target: sustained >=30 FPS across the full route on Redmi 12 at current render target and comparable visual quality, not just a best-point screenshot. If a few dense views remain below 30, record them individually rather than claiming whole-map acceptance.

## Next evidence required

- Re-upload or identify the park-specific bug JSON and PNG; it is absent from the current `logs/bugs/` set.
- Confirm the exact deployed build ID for the 12:37 diagnostics session (its JSON build ID conflicts with bug-marker build ID).
- Run a repeatable route benchmark at fixed render resolution after profiling and optimization.
