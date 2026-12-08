# WorldForge direct control bridge — strict command-only mode

The assistant-controlled bridge is restricted to the versioned typed command database exposed by the WorldForge modeler. No raw workspace operation is accepted.

## Locked work target

- Project: `tec9-r4-authored-independent-v2`
- Model: `tec9-r4-authored-independent-v2`
- Project name: `TEC-9 · R4 Independent Authored Master v2`

This lock is enforced by the task validator and checked again by the browser runner before the saved GLB is imported. A task for another project/model, a source-project clone, an empty-scene reset, or a non-persisting edit is rejected before the browser session starts.

## The only allowed outer operation

Every item in `commands[]` must have exactly this form:

```json
{
  "op": "run_modeler_command",
  "args": {
    "command": {
      "op": "MODEL.INSPECT"
    }
  }
}
```

The inner `command.op` and every parameter are validated against `engine/v2/worldforge-command-database.mjs`. Unknown commands, blocked capabilities, unsupported fields, malformed values, and commands not registered as implemented are rejected. There is no fallback to direct mesh APIs, Babylon.js scene access, arbitrary source code, or a “similar” operation.

## Autopilot commands

The typed modeler command database also exposes:
- `AUTOPILOT.INSPECT` — read the current stage and confirmed checks.
- `AUTOPILOT.RUN_CURRENT_STAGE` — execute only the action already allowed by the active stage and require its evidence to pass.

Neither command accepts a caller-supplied stage or action. The runner must use the exact locked R4 project and the normal `run_modeler_command` envelope.

## Missing capability protocol

If the requested operation has no implemented modeler command, execution stops before any mutation. The assistant must report:
1. the exact missing command/capability;
2. why the current command set cannot perform the requested operation;
3. the proposed command name and parameter contract;
4. that implementation requires the user's explicit authorization.

No new command is added and no substitute operation is attempted without authorization.

## Execution and persistence

1. A task JSON is committed under `worldforge-control/inbox/<unique-id>.json`.
2. The workflow opens the published modeler page in Chromium.
3. The runner restores only the locked R4 project and verifies its project/model identity.
4. The runner submits only `run_modeler_command` operations to `window.__WORLDFORGE_WORKSPACE__.execute()`.
5. The runner captures a preview and persists the resulting GLB and metadata back to the same locked project.
6. Results are committed under `worldforge-control/results/`.

The runner stops at the first failed command. A command is never reported as successful unless the modeler returns a positive result. The workflow serializes tasks and never cancels an active run.

This is a browser-driven control bridge, not a continuously running server. The strict command contract is the only assistant-authorized route for modifying the model.


## Assistant intent and execution policy

The assistant must follow [`OPERATOR_POLICY.md`](./OPERATOR_POLICY.md): exact intent mapping, no guessing, no substitute commands, minimal execution, immediate disclosure of blockers, and explicit user authorization before adding a missing capability.
