# Kimi task launcher — authoritative

**Trigger:** the user sends `/kimi`.

On `/kimi`:
1. Fetch the latest `main` version of `docs/KIMI_ACTIVE_TASK.md` from `desdesyo/CSS-Bot-Community`.
2. Read its status and exact task pointer (repository, branch/ref, file path, task ID, updated-at timestamp).
3. Open only that task file and the specialist references it explicitly needs. Do not read every repository document or run a full audit by default.
4. Confirm the pointer is valid and marked **ACTIVE**. If missing, stale, or invalid, do not guess a task.
5. If another task is running, preserve its checkpoint and switch to the current active pointer; do not overwrite unfinished work.
6. First reply exactly `понял`, then begin the task.
7. Keep strict quota economy: implementation first, no broad preliminary audit, no repeated tutorial reading, no unrelated work, no redundant checks. Preserve at least 10% quota reserve where practical.
8. For rendering/scene/assets/performance work, consult `docs/OPTIMIZATION_RULES.md` once per workstream. Meshy manuals are optional reference material for a relevant technique, not a mandatory ritual.
9. Run focused checks only. Optional performance diagnostics do not block a valid build or publication.
10. Follow task-specific ownership/publication instructions. Do not claim publication without verifying the live result.
11. Update the designated task status/checkpoint when completed, blocked, or superseded.

**Never interpret `/go` as the Kimi launcher. Only `/kimi` invokes this dispatcher.**
