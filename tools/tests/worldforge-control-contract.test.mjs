import test from "node:test";
import assert from "node:assert/strict";
import { validateWorldForgeControlTask, WORLDFORGE_CONTROL_SCHEMA } from "../../engine/v2/worldforge-control-contract.mjs";

const task = commands => ({ schema: WORLDFORGE_CONTROL_SCHEMA, id: "control-test-01", commands });

test("accepts bounded inspection and geometry commands", () => {
  assert.equal(validateWorldForgeControlTask(task([
    { op: "inspect" },
    { op: "create_primitive", args: { type: "box", params: { width: 2, height: 1, depth: 3 } } },
    { op: "set_transform", args: { id: "Body", transform: { position: { x: 1, y: 0, z: -1 } } } }
  ])).commands.length, 3);
});

test("rejects arbitrary script execution and unknown operations", () => {
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "eval", args: { code: "alert(1)" } }])), /not allowlisted/);
});

test("rejects malformed mesh indices and oversized geometry", () => {
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "create_mesh_geometry", args: { name: "bad", positions: [0,0,0,1,0,0,0,1,0], indices: [0,1,9] } }])), /indices/);
});

test("rejects unsupported model presets and modifier types", () => {
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "open_model", args: { modelId: "unknown" } }])), /unsupported modelId/);
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "add_modifier", args: { operation: "boolean" } }])), /unsupported modifier/);
});

test("rejects empty or excessive command batches", () => {
  assert.throws(() => validateWorldForgeControlTask(task([])), /1..24/);
  assert.throws(() => validateWorldForgeControlTask(task(Array.from({ length: 25 }, () => ({ op: "inspect" })))), /1..24/);
});

test("rejects non-finite transforms", () => {
  assert.throws(() => validateWorldForgeControlTask(task([{ op: "set_transform", args: { id: "Body", transform: { scaling: { x: Infinity } } } }])), /invalid transform/);
});
