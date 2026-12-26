import test from "node:test";
import assert from "node:assert/strict";
import {understandWorldForgeRequest} from "./worldforge-request-understanding.mjs";

test("understands the user's Days Gone shotgun request as a realistic game asset",()=>{
 const brief=understandWorldForgeRequest("реалистичный дробовик как из кино или игры day's gone");
 assert.equal(brief.schema,"solo.worldforge.asset-brief/v1");
 assert.equal(brief.intent,"create-3d-asset");
 assert.equal(brief.subject.id,"shotgun");
 assert.equal(brief.subject.category,"fictional-weapon-prop");
 assert.equal(brief.target.kind,"game-ready-asset");
 assert.equal(brief.target.realism,"high");
 assert.equal(brief.visualReference.id,"days-gone");
 assert.equal(brief.visualReference.exactModelIdentified,false);
 assert.equal(brief.referenceMode,"inspired-original");
 assert.equal(brief.modelingScope.representation,"non-functional visual 3D prop");
 assert.ok(brief.productionPlan.some(step=>step.stage==="reference-research"));
 assert.ok(brief.acceptanceCriteria.length>=4);
});
test("distinguishes style inspiration from an exact replica request",()=>{
 const inspired=understandWorldForgeRequest("реалистичный дробовик как в Days Gone");
 assert.equal(inspired.readiness,"reference-research-required");
 const exact=understandWorldForgeRequest("сделай точную копию дробовика");
 assert.equal(exact.referenceMode,"exact-replica");
 assert.equal(exact.readiness,"needs-reference");
 assert.ok(exact.questions.length>0);
});
test("does not hallucinate unsupported object classes or details",()=>{
 assert.equal(understandWorldForgeRequest("сделай красиво"),null);
 const brief=understandWorldForgeRequest("создай реалистичный дробовик");
 assert.equal(brief.visualReference,null);
 assert.ok(brief.interpretation.inferred.length>0);
 assert.ok(brief.modelingScope.exclusions.some(item=>item.includes("точные размеры")));
});
