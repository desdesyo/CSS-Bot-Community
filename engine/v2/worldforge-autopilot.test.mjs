import test from "node:test";
import assert from "node:assert/strict";
import {resolveWorldForgeAutopilot,isWorldForgeActionAllowed,WORLDFORGE_AUTOPILOT_STAGES} from "./worldforge-autopilot.mjs";

test("autopilot exposes only the first incomplete stage",()=>{
 const state=resolveWorldForgeAutopilot({passed:{method:true,references:true,blockout:true}});
 assert.equal(state.currentStage,"high-poly");
 assert.equal(state.currentStageLabel,"High Poly Master");
 assert.deepEqual(state.allowedActions,["verify_mfg_high_poly"]);
 assert.equal(isWorldForgeActionAllowed(state,"create_mfg_low_poly"),false);
 assert.equal(isWorldForgeActionAllowed(state,"verify_mfg_high_poly"),true);
});
test("unsupported bake maps keep downstream stages locked",()=>{
 const state=resolveWorldForgeAutopilot({passed:{method:true,references:true,blockout:true,"high-poly":true,"low-poly":true,topology:true,uv:true}});
 assert.equal(state.currentStage,"bake");
 assert.equal(isWorldForgeActionAllowed(state,"inspect_mfg_pbr"),false);
 assert.equal(isWorldForgeActionAllowed(state,"publish_current_model"),false);
});
test("all stages must pass before completion",()=>{
 const passed=Object.fromEntries(WORLDFORGE_AUTOPILOT_STAGES.map(stage=>[stage.id,true]));
 const state=resolveWorldForgeAutopilot({passed});
 assert.equal(state.complete,true);
 assert.equal(state.currentStage,"complete");
 assert.equal(state.completed,state.total);
});
test("a failed earlier stage rolls the workflow back",()=>{
 const state=resolveWorldForgeAutopilot({passed:{method:true,references:true,blockout:true,"high-poly":true,"low-poly":true,topology:true,uv:false,bake:true,pbr:true}});
 assert.equal(state.currentStage,"uv");
 assert.deepEqual(state.allowedActions,["validate_mfg_uv"]);
});
