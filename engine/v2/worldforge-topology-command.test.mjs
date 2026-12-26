import test from "node:test";
import assert from "node:assert/strict";
import {validateWorldForgeCommand,getWorldForgeCommandTemplate,WORLDFORGE_COMMAND_CAPABILITIES} from "./worldforge-command-database.mjs";

test("shared-topology commands are discoverable and routed to the native topology backend",()=>{
 for(const op of ["GEOMETRY.TOPOLOGY.EXTRUDE","GEOMETRY.TOPOLOGY.INSET","GEOMETRY.TOPOLOGY.RESTORE"]){
  assert.equal(WORLDFORGE_COMMAND_CAPABILITIES[op]?.backend,"worldforge-shared-topology");
  assert.ok(getWorldForgeCommandTemplate(op));
 }
});
test("region extrusion validates face selection and signed distance",()=>{
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.EXTRUDE",target:"receiver",faces:[1,2],distance:.25}).ok,true);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.EXTRUDE",target:"receiver",faces:[1,1],distance:.25}),/unique/);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.EXTRUDE",target:"receiver",faces:[1],distance:0}),/distance/);
});
test("constant-distance inset rejects invalid face or offset",()=>{
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.INSET",target:"receiver",face:0,distance:.02}).ok,true);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.INSET",target:"receiver",face:-1,distance:.02}),/Inset/);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.INSET",target:"receiver",face:0,distance:0}),/Inset/);
});

test("snapshot restore command is exposed without additional parameters",()=>{
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.RESTORE",target:"receiver"}).ok,true);
});

test("blue modeler command bridge routes topology operations to the active Babylon mesh",async()=>{
 const {readFileSync}=await import("node:fs");
 const html=readFileSync(new URL("./worldforge-reference.html",import.meta.url),"utf8");
 assert.match(html,/worldforge-topology-babylon-adapter\.mjs\?v=2-restore/);
 assert.match(html,/GEOMETRY\.TOPOLOGY\.EXTRUDE/);
 assert.match(html,/GEOMETRY\.TOPOLOGY\.INSET/);
 assert.match(html,/restoreTopologySnapshot\(B,targets\[0\]\)/);
});
