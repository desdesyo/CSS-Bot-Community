# Kimi task launcher — authoritative

**Trigger:** the user sends `/kimi`.

On `/kimi`, do not resume a previous task from chat memory, a prior `/go` command, a bookmarked file, or an old branch. Follow this routing protocol every time:

1. Fetch the latest `main` version of `docs/KIMI_ACTIVE_TASK.md` from `desdesyo/CSS-Bot-Community`.
2. Read its current status and exact task pointer (repository, branch/ref, file path, task ID, updated-at timestamp).
3. Open that exact task file at the exact ref. Read all instructions and mandatory references it names.
4. Confirm it is still marked **ACTIVE** and that its task ID/ref match the active pointer. If the pointer is missing, invalid, stale, or the task is not ACTIVE, do not execute anything; report only that no valid active task is registered.
5. The active pointer is the sole authority. It supersedes every older Kimi task, old `/go` assignment, previous branch, and conversational handoff. Never choose a task by guessing from commit dates or searching old task files.
6. If the user sends `/kimi` while another task is running, stop starting new work on the old task, preserve its current changes/checkpoint, and switch to the task currently pointed to by `docs/KIMI_ACTIVE_TASK.md`. Do not discard or overwrite unfinished work.
7. First reply exactly `понял`, then execute the active task.
8. Obey task-specific ownership, branch, merge and publication instructions. Global requirements: strict quota economy, preserve at least 10% quota reserve, avoid unrelated work, and do not claim publication without verifying the live result.
9. When a task is completed, blocked, or superseded, report its status in the task's designated handoff/status location. Do not silently leave it marked ACTIVE.
10. If the user gives a new task through ChatGPT, ChatGPT will update `docs/KIMI_ACTIVE_TASK.md` to point to the new task. Until that pointer changes, continue to treat the registered ACTIVE task as current.

**Never interpret `/go` as the Kimi launcher. Only `/kimi` invokes this dispatcher.**


## Mandatory Meshy reference gate — every Kimi task
Before any work, read `AGENTS.md` and `docs/MESHY_BROWSER_GAME_AND_ASSET_OPTIMIZATION_STANDARD.md`, then open and read both Meshy tutorial links in that standard. This applies to every task, including small fixes and handoffs. Translate applicable principles to Babylon.js; never paste Three.js snippets into the game. Preserve approved visual quality. Every PR must include `[x] Meshy manuals reviewed` and a brief gate note; the required Actions check enforces the attestation. Do not skip or weaken this gate.
