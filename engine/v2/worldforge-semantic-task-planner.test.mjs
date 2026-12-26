import test from "node:test";
import assert from "node:assert/strict";
import {planWorldForgeTask,executeWorldForgePlan} from "./worldforge-semantic-task-planner.mjs";

test("planner recognizes inspection and topology audit without inventing targets",()=>{
 assert.equal(planWorldForgeTask("осмотри модель").command.op,"MODEL.INSPECT");
 assert.equal(planWorldForgeTask("проверь топологию").command.op,"AUDIT.TOPOLOGY");
});
test("planner resolves only a unique exact known target or explicit active target",()=>{
 assert.equal(planWorldForgeTask("сделай фаску на 2 мм корпус",{knownTargets:["корпус"]}).command.target,"корпус");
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
 assert.equal(planWorldForgeTask("сделай что-нибудь красивое").status,"understood");
 assert.ok(planWorldForgeTask("сделай что-нибудь красивое").cognition.execution.blockers.includes("unresolved-subject"));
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


test("explicit task sequences compile into a validated ordered batch",()=>{
 const plan=planWorldForgeTask("осмотри модель; проверь топологию; выдели корпус",{knownTargets:["корпус"]});
 assert.equal(plan.status,"ready");
 assert.equal(plan.command.op,"BATCH.RUN");
 assert.deepEqual(plan.command.commands.map(item=>item.op),["MODEL.INSPECT","AUDIT.TOPOLOGY","PART.SELECT"]);
 assert.equal(plan.steps.length,3);
 assert.equal(plan.mutates,false);
 assert.equal(plan.requiresConfirmation,false);
});
test("mutating sequences require one confirmation for the whole batch",()=>{
 const plan=planWorldForgeTask("осмотри модель; сделай фаску на 2 мм корпус",{knownTargets:["корпус"]});
 assert.equal(plan.status,"ready");
 assert.equal(plan.command.op,"BATCH.RUN");
 assert.equal(plan.mutates,true);
 assert.equal(plan.requiresConfirmation,true);
});
test("a missing or unsupported step blocks the entire sequence before execution",()=>{
 const missing=planWorldForgeTask("осмотри модель; экструдируй на 2 см корпус",{knownTargets:["корпус"]});
 assert.equal(missing.status,"needs-clarification");
 assert.equal(missing.stepIndex,2);
 assert.equal(missing.command,undefined);
 const unsupported=planWorldForgeTask("осмотри модель; сделай магию",{});
 assert.equal(unsupported.status,"unsupported");
 assert.equal(unsupported.command,undefined);
});
test("sequence planner limits size and preserves explicit order",()=>{
 const tooLong=planWorldForgeTask(Array(9).fill("осмотри модель").join(";"));
 assert.equal(tooLong.status,"unsupported");
 const plan=planWorldForgeTask("проверь топологию, затем осмотри модель");
 assert.deepEqual(plan.command.commands.map(item=>item.op),["AUDIT.TOPOLOGY","MODEL.INSPECT"]);
});


test("natural-language visual asset request becomes a semantic brief instead of unsupported command",()=>{
 const plan=planWorldForgeTask("реалистичный дробовик как из кино или игры day's gone");
 assert.equal(plan.status,"understood");
 assert.equal(plan.intent,"asset-creation");
 assert.equal(plan.brief.subject.id,"shotgun");
 assert.equal(plan.brief.visualReference.id,"days-gone");
 assert.equal(plan.cognition.subject.id,"shotgun");
 assert.equal(plan.cognition.execution.ready,false);
 assert.equal(plan.command,undefined);
 assert.match(plan.explanation,/internal modeling cognition/);
});
