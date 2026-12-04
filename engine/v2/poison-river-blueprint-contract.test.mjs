import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePoisonRiverBlueprint } from './poison-river-blueprint-contract.mjs';
const valid={source:'user-drawing',priority:'highest',approvedByUser:true,references:[{id:'fixture-drawing',name:'Fixture top-down layout',mediaType:'image/png',role:'overall-layout'}]};
test('Poison River requires a user-approved top-down drawing at highest priority',()=>{
 assert.deepEqual(validatePoisonRiverBlueprint({mapId:'poison-river',name:'Poison River'},valid),{required:true,valid:true,reason:null,referenceCount:1,layoutReferenceCount:1});
});
test('Poison River rejects missing or lower-priority drawings',()=>{
 assert.equal(validatePoisonRiverBlueprint({name:'Poison River'},null).reason,'user-blueprint-required');
 assert.equal(validatePoisonRiverBlueprint({name:'Poison River'},{...valid,priority:'secondary'}).reason,'user-blueprint-required');
 assert.equal(validatePoisonRiverBlueprint({name:'Poison River'},{...valid,references:[{id:'detail',name:'detail',mediaType:'image/png',role:'detail'}]}).reason,'user-layout-drawing-required');
});
test('non-Poison River maps are not blocked by the Poison River drawing policy',()=>{
 assert.deepEqual(validatePoisonRiverBlueprint({name:'City V3'},null),{required:false,valid:true,reason:null});
});
