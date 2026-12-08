# WorldForge direct control bridge

This bridge lets a trusted caller submit a bounded command batch to the actual Babylon.js modeler page.

## Flow

1. A task JSON is committed under `worldforge-control/inbox/<unique-id>.json`.
2. The `WorldForge Direct Control Bridge` workflow opens the published modeler page in Chromium.
3. The runner calls the page's allowlisted `window.__WORLDFORGE_WORKSPACE__.execute()` API. No eval, shell, or arbitrary source code is accepted.
4. The runner captures a screenshot, exports the current scene to GLB, and writes a JSON result.
5. The workflow commits the result and latest editable GLB state back to MAIN.
6. A later task restores that GLB before applying its commands. Set `resetState: true` to start from an empty page.

## Task schema

```json
{
  "schema": "solo.worldforge.control/v1",
  "id": "unique-task-id",
  "resetState": false,
  "export": true,
  "commands": [
    { "op": "inspect" },
    { "op": "open_model", "args": { "modelId": "tec9" } },
    { "op": "create_primitive", "args": { "type": "box", "params": { "name": "Test part", "width": 1, "height": 2, "depth": 1 } } },
    { "op": "inspect" }
  ]
}
```

Allowed operations: `inspect`, `run_modeler_command` (the versioned typed command database described in `engine/v2/worldforge-command-database.md`), `open_model`, `create_primitive`, `create_mesh_geometry`, `set_transform`, `remove_mesh`, `select_mesh`, `add_modifier`, `update_modifier`, `apply_modifier_stack`, `discard_modifier_stack`, `set_camera`, `save_project`, `export_glb`, `run_production_agent`.

The runner stops at the first failed command. It never reports a batch as completed when an operation throws or explicitly returns `ok: false`. GLB state is persisted at `engine/v2/generated/worldforge-control/latest.glb`; results and previews are stored under `worldforge-control/results/`.

This is a browser-driven control bridge, not a continuously running server or neural-weight training system. Each batch starts a fresh Chromium session and restores the previous GLB before continuing.

## Typed modeler command database

The direct bridge accepts typed modeling commands through the `run_modeler_command` operation. Example task command:

```json
{
  "op": "run_modeler_command",
  "args": {
    "command": {
      "op": "GEOMETRY.DEFORM",
      "target": "receiver",
      "deformMode": "translate",
      "region": {
        "shape": "box",
        "min": { "x": -0.2, "y": 0.0, "z": -0.1 },
        "max": { "x": 0.2, "y": 0.4, "z": 0.1 }
      },
      "vector": { "x": 0, "y": 0.02, "z": 0 },
      "falloff": 0.03
    }
  }
}
```

The same command database is exposed inside the page as `window.worldForgeCommandCenter`. Per-model semantic part bindings, groups and the last 200 commands are included in remote state metadata and restored with the persisted GLB on the next task. The direct bridge still validates every outer operation and every typed inner command before execution.
