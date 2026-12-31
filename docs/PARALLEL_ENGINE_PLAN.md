# SOLO:WG Parallel Engine — implementation plan

Status: foundation slice in progress; this document does not claim that the live game has been migrated to Workers.

## Goals
- Keep Babylon.js scene objects, DOM, input and rendering on the main thread.
- Move serializable CPU work (navigation search, perception preprocessing, world analysis and later pure AI deliberation) to dedicated Workers.
- Preserve one map-independent World Intelligence policy. Maps provide observations, geometry, physics and legal actions; they do not choose a different brain.
- Keep a deterministic synchronous fallback for browsers without module Workers or cross-origin isolation.
- Never block a rendered frame waiting for a worker response.

## Architecture and migration order
1. Establish repeatable CPU/render telemetry and baseline captures on desktop and Redmi 12.
2. Introduce a versioned message protocol, bounded in-flight requests, timeouts, worker-failure recovery and synchronous fallback.
3. Move static-grid navigation searches to a navigation Worker. Transfer/copy compact typed arrays only when the grid changes; do not serialize Babylon meshes.
4. Move expensive perception preprocessing and world-query batches to Workers, preserving evidence provenance and timestamps.
5. Extract pure AgentBrain deliberation into a serializable input/output boundary. Keep game adapter, authoritative actions, collision resolution and Babylon presentation on the main thread until deterministic equivalence is proven.
6. Move eligible fixed-step world simulation to a simulation Worker only after player/weapon physics and action ordering have replay tests.
7. Optimize GPU separately: instancing, merged static geometry, LOD, frustum/occlusion culling, texture/material consolidation and adaptive resolution/shadow budgets.
8. Add device-tier budgets, bounded catch-up, interpolation and stress tests at 6v6 and higher bot counts.
9. Compare p50/p95/p99 frame time, main-thread update time, render time, worker queue latency, path latency, dropped/late results, memory and gameplay outcomes.
10. Merge and publish only after source/unit tests, browser runtime smoke, real game behavior checks and live Pages verification pass.

## Safety invariants
- Worker results are proposals; the main thread validates freshness/revision and applies authoritative state changes.
- No worker owns Babylon objects, DOM nodes, audio contexts or browser input.
- Worker messages are bounded; stale requests cannot accumulate indefinitely.
- A worker crash or timeout must not freeze a round; use the synchronous fallback.
- Tactical Sandbox remains a separate tool and is not part of the game release gate.
- No map-specific AI policy branches may be introduced by this migration.

## Acceptance
- Unit tests prove path correctness, no diagonal corner cutting, malformed-grid rejection and fallback behavior.
- Browser tests prove module Worker startup, grid initialization, path results, timeout/failure fallback and disposal.
- Game-level tests compare route validity and bot outcomes with the existing synchronous planner.
- Performance claims require before/after measurements on the same hardware, map, resolution and bot load. CI software-renderer FPS is not a physical-device benchmark.

## Current slice
This PR adds a pure typed-array A* kernel, a module Worker endpoint, a resilient request bridge and Node tests. It is an isolated foundation and is intentionally not wired into the live game until browser acceptance and parity tests are added. It does not claim an FPS gain by itself.
