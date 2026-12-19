import test from "node:test";
import assert from "node:assert/strict";
import {validateWorldForgeCommand, getWorldForgeCommandTemplate, WORLDFORGE_COMMAND_CAPABILITIES} from "./worldforge-command-database.mjs";

test("autonomous kernel commands are discoverable and marked implemented", () => {
  for (const op of ["GEOMETRY.KERNEL.EXTRUDE","GEOMETRY.KERNEL.INSET","GEOMETRY.KERNEL.SUBDIVIDE","GEOMETRY.KERNEL.LOOP_CUT","GEOMETRY.KERNEL.RESTORE"]) {
    assert.equal(WORLDFORGE_COMMAND_CAPABILITIES[op]?.backend, "worldforge-autonomous-kernel");
    assert.ok(getWorldForgeCommandTemplate(op));
  }
});

test("kernel extrude validates selected faces and distance", () => {
  assert.equal(validateWorldForgeCommand({op:"GEOMETRY.KERNEL.EXTRUDE",target:"box",faces:[0,2],distance:.2}).ok,true);
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.EXTRUDE",target:"box",faces:[0,0],distance:.2}),/unique/);
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.EXTRUDE",target:"box",faces:[0],distance:0}),/distance/);
});

test("kernel inset and subdivision reject invalid parameters", () => {
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.INSET",target:"box",face:-1,amount:.2}),/Inset/);
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.SUBDIVIDE",target:"box",levels:4}),/levels/);
});

test("kernel loop cut validates edge and interpolation parameter", () => {
  assert.equal(validateWorldForgeCommand({op:"GEOMETRY.KERNEL.LOOP_CUT",target:"box",edge:[0,1],t:.5}).ok,true);
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.LOOP_CUT",target:"box",edge:[1,1],t:.5}),/Loop Cut/);
  assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.KERNEL.LOOP_CUT",target:"box",edge:[0,1],t:1}),/Loop Cut/);
});
