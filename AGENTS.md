# SOLO:WG AI execution rules

This file is the short entry point. Do not read the whole repository or every linked document at task start.

## Start every task
1. Read this file and the exact active task pointer supplied by the user or task launcher.
2. Inspect only the current branch/commit and files directly relevant to that task. Search for an existing implementation before creating another.
3. Read a specialist document only when the task touches its domain. For Poison River map work, use `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md` and `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md`. For rendering/performance work, use `docs/OPTIMIZATION_RULES.md`. For WorldForge, character/animation, or other specialist work, open only its referenced standard and relevant code.
4. Reuse the current implementation and existing tests. Do not run broad audits, dump large registries, reread tutorials, or inspect unrelated projects unless the task specifically requires it.
5. Start implementation promptly. Do not spend the task quota producing a plan/report when the user asked for a fix or implementation.

## Rendering and browser-game optimization
- `docs/OPTIMIZATION_RULES.md` is the compact, authoritative rendering/performance reference.
- It applies when a task changes browser-game rendering, scene construction, assets, animation, loading, or performance. It does not apply to unrelated tasks.
- Read it once per working session/workstream. Reopen only the relevant section if needed. Meshy tutorials are reference material for applicable techniques, not a mandatory per-task ritual.
- Preserve the accepted Poison River Stage 1 visual quality. Never silently trade away geometry, textures, draw distance, DPR, shadows, water, reflections, foliage, or lighting to improve FPS. Use evidence and ask before a visible quality reduction.
- Prefer Babylon.js-native reuse, instancing, spatial culling, caching, batching, and hot-loop allocation reduction. The tutorials use Three.js; do not paste Three.js APIs or migrate engines.

## Scope and evidence
- Follow the user's exact project and task scope. Tactical Sandbox, WorldForge, and the playable game are separate workstreams; do not mix them.
- Make the smallest coherent change. Run only the focused test(s) and directly affected regression checks. Broader checks are justified only when shared infrastructure or release paths change.
- Never repeat an unchanged failing or passing workflow without a concrete reason. Do not add a new CI gate, benchmark gate, or PR attestation unless the user explicitly asks for it.
- Performance measurements are evidence, not a publication prerequisite by themselves. If Redmi 12/GPU measurements are unavailable, state that clearly; do not fabricate results or block an otherwise valid publication on an optional measurement.
- Keep visual quality and performance as separate acceptance dimensions. Do not claim a measured FPS improvement without comparable device evidence.

## Delivery
- Batch related edits. Avoid tiny commits that repeatedly trigger Actions.
- Publish when the user asks for publication or the active task requires it. Verify the actual deployment and exact commit when feasible.
- A failed optional diagnostic must not block publication. A real build/deployment failure or a directly relevant functional regression must be fixed before claiming success.
- Report briefly: what changed, focused checks actually run, publication status/link, and what remains unverified.

## Specialist references (open only when relevant)
- Poison River: `docs/POISON_RIVER_CLAUDE_TASK_CURRENT.md`, `docs/POISON_RIVER_MASTER_CURRENT_2026-12-31.md`.
- Error Intelligence: `docs/SOLO_ERROR_REGISTER.md` and `tools/error-intelligence/` only for a matching/repeated failure or when editing that system.
- General game architecture: `docs/SOLO_WG_DEVELOPMENT_STANDARD.md` only for substantial architecture changes.
- WorldForge: its modeling standard, learning system, and active modeling job only for modeler tasks.
- Character/viewmodel/animation: `docs/CHARACTER_VIEWMODEL_ANIMATION_SPEC.md` only for those systems.
