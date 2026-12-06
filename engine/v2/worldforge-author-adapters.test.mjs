import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAutonomousCartographyPlan } from './worldforge-autonomous-cartographer.mjs';
import { cartographyPlanToBlueprint } from './worldforge-blueprint-adapters.mjs';
import { cartographyPlanToArtifacts, modelRecordToArtifact } from './worldforge-author-adapters.mjs';

const plan=()=>buildAutonomousCartographyPlan('Bridge and collector with river and laboratory', {width:120,depth:160,cellSize:4});
const blueprint=()=>cartographyPlanToBlueprint(plan()).blueprint;

test('cartography author output becomes terrain and authored structure artifacts with generator provenance',()=>{
 const p=plan(),b=cartographyPlanToBlueprint(p).blueprint,result=cartographyPlanToArtifacts(p,b);
 assert.ok(result.artifacts.some(a=>a.kind==='terrain'));
 assert.ok(result.artifacts.every(a=>a.sourceIds.includes('generated-cartography-plan')));
 assert.ok(result.artifacts.every(a=>a.coordinateSystem==='author-xyz'));
 assert.ok(result.blueprint.entities.some(e=>e.artifactId==='cartography-bridge')||!p.bridge?.start);
});
test('modeler output binds to an explicit Blueprint entity and retains user asset metadata',()=>{
 const b=blueprint(),entity=b.entities[0];
 const model=modelRecordToArtifact({id:'glb-1',name:'Armored van',url:'local://glb-1',author:'User',license:'User-authored'},{entityId:entity.id,blueprint:b,bounds:{min:{x:-1,y:-2,z:0},max:{x:1,y:2,z:3}}});
 assert.equal(model.payload.assetId,'glb-1');
 assert.ok(model.dependencies.includes(entity.id));
});
test('modeler adapter rejects arbitrary placement and missing bounds',()=>{
 const b=blueprint();
 assert.throws(()=>modelRecordToArtifact({id:'a',name:'Asset'},{entityId:'missing',blueprint:b,bounds:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}}}),/existing Blueprint entity/);
 assert.throws(()=>modelRecordToArtifact({id:'a',name:'Asset'},{entityId:b.entities[0].id,blueprint:b}),/finite ordered XYZ/);
});
