# WorldForge remote browser tasks

A task file in this directory is executed by the GitHub Actions browser operator inside the actual blue Modeler page (`worldforge-reference.html`). The operator uses the same `window.__WORLDFORGE_WORKSPACE__` control surface as the interactive page, not a separate geometry simulator.

## Request format

Each task is one JSON file named `<id>.json`:

```json
{
  "schema": "solo.worldforge.remote-task/v1",
  "id": "inspect-current-model",
  "mode": "commands",
  "sessionMode": "continue",
  "commands": [
    { "op": "inspect" },
    { "op": "set_camera", "args": { "fit": true } }
  ],
  "export": { "glb": true, "screenshot": true, "state": true }
}
```

For the Modeler's built-in production agent, use:

```json
{
  "schema": "solo.worldforge.remote-task/v1",
  "id": "review-existing-asset",
  "mode": "production-agent",
  "prompt": "Inspect and validate the currently authored model",
  "referenceCount": 0
}
```

Supported commands are the existing workspace API operations. Commands run in order and stop on the first failure. A successful browser session uploads `result.json`, a viewport screenshot, fourteen inspection-angle screenshots, and a GLB export (when an active model exists) as a workflow artifact. The result includes the modeler's real scene inspection, semantic metadata, execution steps, and browser errors.

## Safety and scope

- The task contract allows only JSON data; it does not evaluate arbitrary JavaScript or shell commands.
- The runner checks out the exact MAIN commit that introduced the request and opens the repository's real Modeler page in headless Chromium with WebGL enabled.
- On successful tasks with an active model, the runner commits the GLB and semantic metadata checkpoint to `engine/v2/generated/worldforge-remote/current/` on MAIN. This is the persistent remote session used by later tasks in `continue` mode. Failed tasks do not replace the checkpoint.
- Use one task file per commit. Keep task IDs unique. Set `sessionMode` to `new` to start a fresh model instead of restoring the previous remote session.
- The task runner is asynchronous: the pushed request commit is the correlation ID for locating its GitHub Actions run and artifacts.
