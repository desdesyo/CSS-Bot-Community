import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateWorldForgeControlTask, validateWorldForgeProjectTaskPolicy, WORLDFORGE_CONTROL_SCHEMA } from "../../engine/v2/worldforge-control-contract.mjs";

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

test("accepts explicit spatial groups and semantic placement relations",()=>{
 assert.equal(validateWorldForgeControlTask(task([
  {op:"create_group",args:{id:"body",name:"Body"}},
  {op:"attach_component",args:{meshId:"Scarf",groupId:"body",constraints:[{type:"below",target:"Head",axis:"y",tolerance:.02}]}},
  {op:"evaluate_spatial"}
 ])).commands.length,3);
});
test("rejects invalid spatial relation types and axes",()=>{
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"attach_component",args:{meshId:"Hat",groupId:"body",constraints:[{type:"somewhere",target:"Head"}]}}])),/invalid spatial relation/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"attach_component",args:{meshId:"Hat",groupId:"body",constraints:[{type:"above",target:"Head",axis:"q"}]}}])),/invalid relation axis/);
});


test("accepts semantic component tagging, lookup, dimension edits and surface labels",()=>{
 assert.equal(validateWorldForgeControlTask(task([
  {op:"tag_component",args:{id:"magazine",meshId:"TEC9_Magazine",label:"Магазин",aliases:["магазин","обойма"],surfaces:["left","right"]}},
  {op:"resolve_component",args:{reference:"обойма"}},
  {op:"set_component_dimensions",args:{component:"магазин",dimensions:{x:.03,y:.24,z:.03}}},
  {op:"place_surface_label",args:{component:"ствол",side:"left",text:"SOLO:WG",color:"#d5c7a1",size:.5}}
 ])).commands.length,4);
});
test("rejects ambiguous surface labels, unsafe dimensions and invalid aliases",()=>{
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"place_surface_label",args:{component:"barrel",side:"camera-left",text:"SOLO"}}])),/surface side/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"set_component_dimensions",args:{component:"magazine",dimensions:{x:1,y:0,z:1}}}])),/positive finite/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"tag_component",args:{id:"x",meshId:"X",label:"X",aliases:"bad"}}])),/aliases/);
});

test("accepts opening an immutable shared project at a selected saved version",()=>{
 assert.equal(validateWorldForgeControlTask(task([{op:"open_shared_project",args:{projectId:"tec9-working",version:2}}])).commands.length,1);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"open_shared_project",args:{projectId:"../unsafe"}}])),/invalid shared projectId/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"open_shared_project",args:{projectId:"project-1",version:0}}])),/positive integer/);
});

test("accepts explicit right-handed model coordinate frames",()=>{
 assert.equal(validateWorldForgeControlTask(task([{op:"set_model_frame",args:{frame:{right:"+Z",up:"+Y",forward:"-X"},units:"metres"}}])).commands.length,1);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"set_model_frame",args:{frame:{right:"left",up:"Y",forward:"Z"}}}])),/signed right\/up\/forward/);
});

test("validates explicit opt-in for temporary project blockout geometry",()=>{
 assert.equal(validateWorldForgeControlTask({...task([{op:"inspect"}]),projectId:"project-1",allowBlockout:true}).allowBlockout,true);
 assert.throws(()=>validateWorldForgeControlTask({...task([{op:"inspect"}]),projectId:"project-1",allowBlockout:"yes"}),/allowBlockout must be boolean/);
});

test("blocks placeholder primitives and autonomous production agents in shared projects",()=>{
 const base={...task([{op:"create_primitive",args:{type:"box"}}]),projectId:"project-1"};
 assert.throws(()=>validateWorldForgeProjectTaskPolicy(base),/placeholder primitives are blocked/);
 assert.equal(validateWorldForgeProjectTaskPolicy({...base,allowBlockout:true}).allowBlockout,true);
 assert.throws(()=>validateWorldForgeProjectTaskPolicy({...task([{op:"run_production_agent",args:{prompt:"create object"}}]),projectId:"project-1"}),/autonomous production-agent execution is disabled/);
});

test("accepts semantic component measure edits without exposing raw XYZ axes",()=>{
 assert.equal(validateWorldForgeControlTask(task([
  {op:"tag_component",args:{id:"magazine",meshId:"Magazine",label:"Магазин",aliases:["магазин"],axisRoles:{length:"y",width:"z",depth:"x"}}},
  {op:"set_component_measure",args:{component:"магазин",measure:"length",value:.24}}
 ])).commands.length,2);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"set_component_measure",args:{component:"магазин",measure:"volume",value:1}}])),/component measure/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"tag_component",args:{id:"x",meshId:"X",label:"X",axisRoles:{length:"x",width:"x"}}}])),/axisRoles/);
});

test("accepts authored mesh geometry with bounded PBR material settings",()=>{
 const valid={op:"create_mesh_geometry",args:{name:"Receiver shell",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],material:{color:"#252c30",metallic:.72,roughness:.48}}};
 assert.equal(validateWorldForgeControlTask(task([valid])).commands.length,1);
 const invalid={op:"create_mesh_geometry",args:{name:"bad material",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],material:{color:"red",metallic:2}}};
 assert.throws(()=>validateWorldForgeControlTask(task([invalid])),/invalid authored PBR material/);
});

test("accepts explicit identity for a newly authored project root",()=>{
 const valid={op:"set_model_identity",args:{modelId:"tec9-new-master",name:"TEC-9 · New Master"}};
 assert.equal(validateWorldForgeControlTask(task([valid])).commands.length,1);
 const invalid={op:"set_model_identity",args:{modelId:"../old",name:"bad"}};
 assert.throws(()=>validateWorldForgeControlTask(task([invalid])),/invalid model identity/);
});

test("accepts geometry-bounds camera framing",()=>{
 const valid={op:"set_camera",args:{fit:true,alpha:1.2,beta:1.1}};
 assert.equal(validateWorldForgeControlTask(task([valid])).commands.length,1);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"set_camera",args:{fit:"yes"}}])),/camera fit/);
});

test("rejects source-project cloning for TEC-9 R4 while allowing self-restoration",()=>{
 const r4={...task([{op:"inspect"}]),projectId:"tec9-r4-independent-master"};
 assert.equal(validateWorldForgeProjectTaskPolicy(r4),r4);
 assert.throws(()=>validateWorldForgeProjectTaskPolicy({...r4,sourceProjectId:"tec9-new-authored-master-r3"}),/TEC-9 R4 projects must not clone source projects/);
 assert.throws(()=>validateWorldForgeProjectTaskPolicy({...r4,sourceProjectId:"tec9-new-master"}),/TEC-9 R4 projects must not clone source projects/);
 assert.equal(validateWorldForgeProjectTaskPolicy({...r4,resetState:false}).projectId,r4.projectId);
});


test("WorldForge direct control never cancels an active modeler run", async () => {
  const workflow = await readFile(new URL("../../.github/workflows/worldforge-control.yml", import.meta.url), "utf8");
  assert.match(workflow, /concurrency:\s*\n\s+group:\s*worldforge-direct-control\s*\n\s+cancel-in-progress:\s*false\b/);
});

test("direct control bridge accepts typed WorldForge command database operations",()=>{
 const valid=task([{op:"run_modeler_command",args:{command:{op:"PART.CATALOG",modelId:"tec9"}}}]);
 assert.equal(validateWorldForgeControlTask(valid).commands.length,1);
 const deform=task([{op:"run_modeler_command",args:{command:{op:"GEOMETRY.DEFORM",target:"receiver",deformMode:"translate",region:{shape:"sphere",center:{x:0,y:0,z:0},radius:.5},vector:{x:0,y:.02,z:0},falloff:.05}}}]);
 assert.equal(validateWorldForgeControlTask(deform).commands.length,1);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"run_modeler_command",args:{command:{op:"GEOMETRY.BEVEL",target:"receiver",width:.02,unknownField:true}}}])),/invalid typed modeler command/);
 assert.throws(()=>validateWorldForgeControlTask(task([{op:"run_modeler_command",args:{command:{op:"GEOMETRY.BOOLEAN",target:"receiver"}}}])),/invalid typed modeler command/);
});
