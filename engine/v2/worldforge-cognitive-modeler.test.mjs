import test from "node:test";
import assert from "node:assert/strict";
import {understandWorldForgeModelingIntent,getWorldForgeModelingSkills,WORLDFORGE_COGNITION_SCHEMA} from "./worldforge-cognitive-modeler.mjs";

test("understands the Days Gone shotgun request as a visual game prop and selects hard-surface methods",()=>{
 const intent=understandWorldForgeModelingIntent("реалистичный дробовик как из кино или игры day's gone",{knownSpecialists:[]});
 assert.equal(intent.schema,WORLDFORGE_COGNITION_SCHEMA);
 assert.equal(intent.subject.id,"shotgun");
 assert.equal(intent.domain,"hard-surface-prop");
 assert.equal(intent.target,"game-ready-asset");
 assert.equal(intent.fidelity,"photorealistic");
 assert.equal(intent.visualReferences[0].id,"days-gone");
 assert.equal(intent.safety.representation,"non-functional-visual-prop");
 assert.ok(intent.methodGraph.some(item=>item.id==="boolean-and-extrusion"));
 assert.ok(intent.methodGraph.some(item=>item.id==="bevel-and-support-loops"));
 assert.ok(intent.productionStages.some(item=>item.id==="retopology"));
 assert.ok(intent.requiredEvidence.includes("export-roundtrip"));
 assert.equal(intent.execution.ready,false);
 assert.ok(intent.execution.blockers.includes("no-dedicated-authoring-specialist"));
});

test("chooses different modeling knowledge for organic, architectural, character and environment assets",()=>{
 const organic=understandWorldForgeModelingIntent("Сделай реалистичное старое дерево с корнями");
 const building=understandWorldForgeModelingIntent("Создай заброшенный дом из камня");
 const character=understandWorldForgeModelingIntent("Смоделируй фантастического персонажа");
 const terrain=understandWorldForgeModelingIntent("Создай игровой ландшафт с холмами");
 assert.equal(organic.domain,"organic-asset");
 assert.ok(organic.methodGraph.some(item=>item.id==="sculpting"));
 assert.ok(organic.methodGraph.some(item=>item.id==="voxel-remesh"));
 assert.equal(building.domain,"architecture");
 assert.ok(building.methodGraph.some(item=>item.id==="modular-blockout"));
 assert.equal(character.domain,"character");
 assert.ok(character.methodGraph.some(item=>item.id==="anatomical-blockout"));
 assert.ok(character.methodGraph.some(item=>item.id==="retopology"));
 assert.equal(terrain.domain,"environment");
 assert.ok(terrain.methodGraph.some(item=>item.id==="terrain-authoring"));
});

test("extracts visual condition, materials and geometric features without inventing dimensions",()=>{
 const intent=understandWorldForgeModelingIntent("Сделай старую изношенную металлическую и стеклянную бутылку с полостью");
 assert.equal(intent.subject.id,"container");
 assert.ok(intent.features.includes("worn"));
 assert.ok(intent.features.includes("hollow"));
 assert.ok(intent.materials.includes("metal"));
 assert.ok(intent.materials.includes("glass"));
 assert.equal(intent.dimensions,undefined);
 assert.ok(intent.interpretation.inferred.some(item=>item.includes("Полости")));
});

test("skill availability is explicit and missing methods block false readiness",()=>{
 const intent=understandWorldForgeModelingIntent("Создай игровой автомобиль",{availableSkills:["reference-analysis","proportion-blockout"]});
 assert.equal(intent.execution.ready,false);
 assert.ok(intent.execution.missingSkills.includes("hard-surface-panels"));
 assert.ok(intent.execution.blockers.includes("no-dedicated-authoring-specialist"));
});

test("known specialist is required before a creation plan is considered executable",()=>{
 const intent=understandWorldForgeModelingIntent("Создай реалистичную модель P90",{knownSpecialists:["p90"]});
 assert.equal(intent.execution.specialistAvailable,true);
 assert.equal(intent.execution.ready,true);
 const shotgun=understandWorldForgeModelingIntent("Создай дробовик",{knownSpecialists:["shotgun"]});
 assert.equal(shotgun.execution.specialistAvailable,true);
 assert.equal(shotgun.execution.ready,true);
});

test("ambiguous multiple subjects are preserved as ambiguity instead of selecting the first match",()=>{
 const intent=understandWorldForgeModelingIntent("Создай автомобиль и дом");
 assert.equal(intent.subject,null);
 assert.equal(intent.subjectCandidates.length,2);
 assert.ok(intent.execution.blockers.includes("ambiguous-subject"));
});

test("the skill library exposes a structured modeling method catalog",()=>{
 const skills=getWorldForgeModelingSkills();
 assert.ok(skills.length>=18);
 assert.ok(skills.some(skill=>skill.id==="uv-atlas"&&skill.domain==="uv"));
 assert.ok(skills.some(skill=>skill.id==="quality-review"&&skill.domain==="quality"));
});
