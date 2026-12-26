import test from "node:test";
import assert from "node:assert/strict";
import {planWorldForgeTask,executeWorldForgePlan} from "./worldforge-semantic-task-planner.mjs";

test("planner recognizes inspection and topology audit without inventing targets",()=>{
 assert.equal(planWorldForgeTask("осмотри модель").command.op,"MODEL.INSPECT");
 assert.equal(planWorldForgeTask("проверь топологию").command.op,"AUDIT.TOPOLOGY");
});
test("planner resolves only a unique exact known target or explicit active target",()=>{
 assert.equal(planWorldForgeTask("сделай фаску 2 мм на корпусе",{knownTargets:["корпус"]}).command.target,"корпус");
 assert.equal(planWorldForgeTask("сделай фаску на 2 мм",{activeTarget:"Mesh_4"}).command.target,"Mesh_4");
 assert.equal(planWorldForgeTask("сделай фаску 2 мм",{knownTargets:["корпус","корпус верхний"]}).status,"needs-clarification");
});
test("planner converts metric units and creates only validated bevel commands",()=>{
 const plan=planWorldForgeTask("скругли на 2 мм корпус",{knownTargets:["корпус"]});
 assert.equal(plan.status,"ready");
 assert.equal(plan.command.width,.002);
 assert.equal(plan.mutates,true);
 assert.equal(plan.requiresConfirmation,true);
});
test("planner requests missing targets and dimensions instead of guessing",()=>{
 assert.equal(planWorldForgeTask("сделай фаску 2 мм").status,"needs-clarification");
 assert.equal(planWorldForgeTask("сделай фаску на корпусе",{knownTargets:["корпус"]}).status,"needs-clarification");
 assert.equal(planWorldForgeTask("сделай что-нибудь красивое").status,"unsupported");
});
test("extrude and inset require explicit selected topology",()=>{
 assert.equal(planWorldForgeTask("экструдируй на 3 см корпус",{knownTargets:["корпус"]}).status,"needs-clarification");
 assert.equal(planWorldForgeTask("экструдируй на 3 см корпус",{knownTargets:["корпус"],selectedFaces:[2,3]}).command.distance,.03);
 assert.equal(planWorldForgeTask("сделай inset на 2 мм корпус",{knownTargets:["корпус"],selectedFace:4}).command.face,4);
 assert.equal(planWorldForgeTask("сделай inset на 2 мм корпус",{knownTargets:["корпус"]}).status,"needs-clarification");
});
test("restore and selection plans are typed and do not mutate during planning",()=>{
 const restore=planWorldForgeTask("восстанови геометрию корпуса",{knownTargets:["корпус"]});
 assert.equal(restore.command.op,"GEOMETRY.TOPOLOGY.RESTORE");
 const select=planWorldForgeTask("выдели корпус",{knownTargets:["корпус"]});
 assert.equal(select.command.op,"PART.SELECT");
});
test("executor is a separate explicit boundary and refuses incomplete plans",()=>{
 const plan=planWorldForgeTask("осмотри модель");
 let received=null;
 const value=executeWorldForgePlan(plan,(command,validation)=>{received=command;return validation.ok;});
 assert.equal(value,true);
 assert.equal(received.op,"MODEL.INSPECT");
 assert.throws(()=>executeWorldForgePlan(planWorldForgeTask("сделай что-нибудь"),()=>true),/ready/);
});
