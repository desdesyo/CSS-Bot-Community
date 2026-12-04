# SOLO autonomy architecture

## Objective

Make the system independent of any single AI provider or paid 3D service. The architecture uses deterministic local tools as the execution foundation, local inference as an optional reasoning fallback, and cloud providers only as accelerators.

This does **not** mean unlimited compute or bypassing browser/device limits, account permissions, provider terms, or safety controls.

## Execution tiers

1. **Deterministic local tools** — geometry construction, topology checks, asset inspection, scene transforms, GLB preparation and other operations that do not need semantic reasoning. These continue to work without an AI provider.
2. **Browser-local inference** — SOLO.Chat can use its cached WebLLM model on supported WebGPU devices for text-only fallback. The first model download requires a connection; later use depends on browser cache and available device memory/GPU.
3. **Provider pool** — Gemini, Cloudflare Workers AI and other configured compatible providers are rotated with bounded retries and transient circuit breakers. A provider-reported abort is treated as provider failure, not as a user cancellation.
4. **Optional remote/compute integrations** — web research, GitHub writes and distributed compute remain online capabilities and require their respective permissions. They are never represented as offline capabilities.

## WorldForge local execution

`engine/v2/worldforge-offline-agent.mjs` provides a strict allowlist of geometry tasks:
- Catmull–Rom sweep construction;
- closed polygon extrusion;
- parametric cat sculpture generation;
- single and batch mesh topology audits.

Tasks are stored in IndexedDB with queued/running/completed/failed states. Atomic read/write claims and expiring leases prevent two tabs from executing the same task; expired running tasks are recovered after a crash or reload. Failed tasks require explicit retry. Task payloads are data only: no eval, arbitrary scripts, shell commands, or network requests are accepted.

`engine/v2/worldforge-cat-figurine.mjs` is a reference implementation of a provider-free authored asset. It builds editable mesh components locally and enforces a 40,000-triangle budget plus finite-coordinate, index, degenerate-face and closed-edge checks before a task is accepted.

## Honest capability boundaries

| Situation | What still works | What does not |
|---|---|---|
| No Gemini / Cloudflare | Local geometry tasks and local QA; browser-local text fallback where supported | Cloud model reasoning and cloud tool execution |
| No Meshy key | Native WorldForge geometry and GLB authoring | Meshy-specific generation |
| No internet after assets are cached | IndexedDB task queue and local geometry/QA | Web search, new remote model downloads, GitHub sync |
| Browser lacks WebGPU | Deterministic geometry and QA | Current WebLLM local inference |
| Device runs out of memory or GPU capacity | Smaller bounded tasks and persisted queue | Unlimited mesh/model size or guaranteed FPS |
| No GitHub write permission | Local files, previews and reports | Repository commits or uploads |

## Security and reliability rules

- Never disable safety, authorization, quota, or repository branch protections to force progress.
- Keep each task allowlisted, bounded and reproducible.
- Preserve failed task details; do not silently mark a task complete.
- Do not retry an operation automatically after it has performed non-idempotent external side effects.
- Keep external provider credentials optional unless the user explicitly chooses a provider-specific workflow.
- Visual resemblance and craftsmanship require actual multi-view inspection; passing topology tests is not visual acceptance.

## Next engineering stages

- Add a structured local task-spec interface so local inference can propose allowlisted geometry operations without executing arbitrary code.
- Expand the local operation registry with profile lofts, surface patches, material recipes, LOD generation and scene placement.
- Add an authenticated sync layer that uploads queued artifacts only after connectivity and repository permissions are available.
- Add browser/device capability detection and adaptive mesh budgets rather than assuming WebGPU or desktop-class memory.
