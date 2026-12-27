import test from "node:test";
import assert from "node:assert/strict";
import {validateWorldForgeCommand,getWorldForgeCommandTemplate,WORLDFORGE_COMMAND_CAPABILITIES} from "./worldforge-command-database.mjs";

test("shared-topology commands are discoverable and routed to the native topology backend",()=>{
 for(const op of ["GEOMETRY.TOPOLOGY.EXTRUDE","GEOMETRY.TOPOLOGY.INSET","GEOMETRY.TOPOLOGY.RESTORE","GEOMETRY.TOPOLOGY.SPLIT_COMPONENTS","GEOMETRY.TOPOLOGY.JOIN","GEOMETRY.TOPOLOGY.RESTORE_COMPONENTS"]){
  assert.ok(WORLDFORGE_COMMAND_CAPABILITIES[op]?.backend);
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
 assert.match(html,/worldforge-topology-components-babylon\.mjs\?v=1/);
 assert.match(html,/applyTopologyComponentsCommand\(B,scene,targets,command\)/);
 assert.match(html,/GEOMETRY\.TOPOLOGY\.SPLIT_COMPONENTS/);
 assert.match(html,/GEOMETRY\.TOPOLOGY\.JOIN/);
 assert.match(html,/GEOMETRY\.TOPOLOGY\.RESTORE_COMPONENTS/);
});

test("Split, Join and Restore Components commands validate target selection",()=>{
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.SPLIT_COMPONENTS",target:"receiver"}).ok,true);
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.JOIN",targets:["receiver","barrel"]}).ok,true);
 assert.equal(validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.RESTORE_COMPONENTS",target:"receiver"}).ok,true);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.JOIN",targets:["receiver"]}),/at least two/);
 assert.throws(()=>validateWorldForgeCommand({op:"GEOMETRY.TOPOLOGY.JOIN",targets:["receiver","receiver"]}),/unique/);
});
