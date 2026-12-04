import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePoisonRiverBlueprint, validateStoredPoisonRiverBlueprint } from './poison-river-blueprint-contract.mjs';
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

test('Poison River blueprint references must resolve to real stored image blobs',()=>{
 const image=new Blob([new Uint8Array(256)],{type:'image/png'});
 const stored=[{id:'fixture-drawing',kind:'user-blueprint',source:'user-drawing',priority:'highest',approvedByUser:true,name:'Fixture top-down layout',format:'image/png',role:'overall-layout',blob:image}];
 assert.equal(validateStoredPoisonRiverBlueprint(valid,stored).valid,true);
 assert.equal(validateStoredPoisonRiverBlueprint(valid,[]).reason,'user-blueprint-reference-not-found');
 assert.equal(validateStoredPoisonRiverBlueprint(valid,[{...stored[0],blob:{size:256}}]).reason,'user-blueprint-reference-not-found');
});
