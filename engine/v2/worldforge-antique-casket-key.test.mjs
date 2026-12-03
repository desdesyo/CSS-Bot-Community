import test from 'node:test';
import assert from 'node:assert/strict';
import {createAntiqueCasketKeyPlan,ANTIQUE_CASKET_KEY_REQUEST} from './worldforge-antique-casket-key.mjs';
import {buildObjectAssembly} from './worldforge-universal-object-pipeline.mjs';
test('antique casket key is a multi-part authored assembly with no primitive placeholders',()=>{
 const plan=createAntiqueCasketKeyPlan();
 assert.equal(plan.schema,'worldforge.semantic-plan.v1');
 assert.ok(plan.components.length>=10);
 assert.ok(new Set(plan.components.map(c=>c.role)).size>=8);
 assert.ok(plan.components.every(c=>['sweep','lathe','beveled-profile'].includes(c.geometry.type)));
 assert.ok(plan.dimensions.y>plan.dimensions.x*3);
});
test('antique casket key builds finite, independently inspected geometry',()=>{
 const plan=createAntiqueCasketKeyPlan();
 const built=buildObjectAssembly(ANTIQUE_CASKET_KEY_REQUEST,plan);
 assert.equal(built.acceptedForPreview,true);
 assert.equal(built.acceptedForRelease,false);
 assert.equal(built.components.length,plan.components.length);
 assert.ok(built.totals.vertices>500);
 assert.ok(built.components.every(c=>c.positions.every(Number.isFinite)));
 assert.equal(built.qualityReport.criticalBlockers.length,0);
});
