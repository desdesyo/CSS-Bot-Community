import test from "node:test";
import assert from "node:assert/strict";
import {
  validateWorldForgeControlTask,
  validateWorldForgeProjectTaskPolicy,
  validateWorldForgeControlCommand,
  WORLDFORGE_CONTROL_SCHEMA,
  WORLDFORGE_LOCKED_PROJECT_ID,
  WORLDFORGE_LOCKED_MODEL_ID
} from "../../engine/v2/worldforge-control-contract.mjs";

const task = commands => ({
  schema: WORLDFORGE_CONTROL_SCHEMA,
  id: "control-test-01",
  projectId: WORLDFORGE_LOCKED_PROJECT_ID,
  commands
});
const typed = command => ({ op: "run_modeler_command", args: { command } });

test("accepts only validated modeler-database commands for the locked R4 project", () => {
  const value = task([
    typed({ op: "MODEL.INSPECT" }),
    typed({ op: "PART.CATALOG", modelId: "tec9" }),
    typed({ op: "GEOMETRY.BEVEL", target: "receiver", width: 0.02 })
  ]);
  assert.equal(validateWorldForgeControlTask(value).commands.length, 3);
  assert.equal(WORLDFORGE_LOCKED_MODEL_ID, "tec9-r4-authored-independent-v2");
});

test("rejects every direct workspace operation, including model switching and raw geometry", () => {
  for (const op of [
    "inspect", "open_model", "open_shared_project", "create_primitive",
    "create_mesh_geometry", "set_transform", "remove_mesh", "select_mesh",
    "add_modifier", "update_modifier", "set_camera", "save_project",
    "run_production_agent", "export_glb", "unwrap_uv0", "set_model_identity"
  ]) {
    assert.throws(() => validateWorldForgeControlTask(task([{ op, args: {} }])), /only run_modeler_command is allowed/);
  }
});

test("rejects unknown, unavailable and malformed modeler commands", () => {
  assert.throws(() => validateWorldForgeControlTask(task([typed({ op: "DELETE.EVERYTHING" })])), /modeler command database/);
  assert.throws(() => validateWorldForgeControlTask(task([typed({ op: "GEOMETRY.BOOLEAN", target: "receiver" })])), /modeler command database/);
  assert.throws(() => validateWorldForgeControlTask(task([typed({ op: "GEOMETRY.BEVEL", target: "receiver", width: 0.02, typo: true })])), /modeler command database/);
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "run_modeler_command", args: { command: { op: "PART.LIST" }, bypass: true } }])), /only args.command/);
});

test("rejects any project or model switch, source clone, reset or non-persisted edit", () => {
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), projectId: "some-other-project" }), /project lock/);
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), sourceProjectId: WORLDFORGE_LOCKED_PROJECT_ID }), /unsupported task field/);
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), resetState: true }), /resetState is forbidden/);
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), export: false }), /export=false is forbidden/);
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), projectName: "Different model" }), /project name is locked/);
});

test("fails closed for unknown task fields and malformed batches", () => {
  assert.throws(() => validateWorldForgeControlTask({ ...task([typed({ op: "MODEL.INSPECT" })]), allowBlockout: true }), /unsupported task field/);
  assert.throws(() => validateWorldForgeControlTask(task([])), /1..24/);
  assert.throws(() => validateWorldForgeControlTask(task(Array.from({ length: 25 }, () => typed({ op: "MODEL.INSPECT" })))), /1..24/);
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "run_modeler_command", args: { command: "PART.LIST" } }])), /only args.command/);
});

test("the project policy is the same strict validator, not a bypass", () => {
  const value = task([typed({ op: "AUDIT.GEOMETRY", target: "all" })]);
  assert.equal(validateWorldForgeProjectTaskPolicy(value), value);
  assert.throws(() => validateWorldForgeControlCommand({ op: "open_model", args: { modelId: "tec9" } }), /only run_modeler_command/);
});

test("direct control workflow serializes runs and never cancels an active modeler run", async () => {
  const { readFile } = await import("node:fs/promises");
  const workflow = await readFile(new URL("../../.github/workflows/worldforge-control.yml", import.meta.url), "utf8");
  assert.match(workflow, /concurrency:\s*\n\s+group:\s*worldforge-direct-control\s*\n\s+cancel-in-progress:\s*false\b/);
});
