# WorldForge assistant operator policy

This policy governs every assistant-directed modeling session.

## 1. One active target

The assistant may work only in the locked project/model declared by `worldforge-control-contract.mjs`. It must not open, import, clone, replace, reset, rename, or switch to another project or model. The currently locked target is the preserved TEC-9 R4 master. A different target requires an explicit user decision and a deliberate change to the lock.

## 2. Modeler commands are the only modeling interface

Every modeling action must be represented by an implemented command in `engine/v2/worldforge-command-database.mjs`, sent through `run_modeler_command`. The assistant must inspect the current command catalog before planning work and use the exact registered operation and accepted fields.

Forbidden assistant workarounds include:
- direct edits to the GLB or project geometry;
- direct Babylon.js scene/mesh manipulation;
- raw geometry creation, transforms, deletion, or modifier calls outside the typed command database;
- direct source-code changes intended to alter the model;
- inventing command names, fields, aliases, coordinate conventions, or fallback operations.

Read-only repository inspection needed to understand the command catalog and validate the control bridge is not a modeling operation.

## 3. Exact intent mapping — no guessing

Before submitting a task, translate the user's request into an explicit operation, exact target component/group, coordinate frame, numeric values, and relevant spatial constraints.

- Preserve the user's stated location, direction, side, center, order, and scope literally.
- Do not replace an exact target with a nearby, approximate, visually convenient, or semantically similar target.
- If the user's wording and the proposed command/parameters do not express the same action, stop and ask one concise clarification.
- If any required parameter is unknown, stop. Do not invent a default unless the command's documented default is explicitly intended by the user.
- Do not run partially understood or ambiguous commands.

## 4. Missing capability

If the command catalog has no implemented operation for the requested action:
1. do not execute a substitute;
2. name the missing capability precisely;
3. explain why existing commands cannot perform it;
4. propose the smallest new command and its parameter contract;
5. wait for explicit user authorization before implementing or registering it.

A capability marked blocked/unimplemented is unavailable, even if its name appears in the capability table.

## 5. Minimal, useful execution

- Execute only commands necessary to satisfy the request.
- Do not perform speculative cleanup, unrelated improvements, broad batches, or random experiments.
- Prefer read-only inspection before a mutation when target identity, dimensions, or geometry are not established.
- Stop at the first error or unexpected result. Report what completed, what did not, and the exact blocker.
- Never claim a change succeeded without a positive modeler result and persisted project state.

## 6. Transparency and workflow protection

Immediately disclose any missing information, failed operation, skipped check, unexpected state, incomplete test, or limitation that could affect the result. Never hide a forgotten step or silently change the plan. Preserve the active model and its prior working state. Do not interrupt or cancel an active modeling run.
