import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { createWorldForgeArtifact } from './worldforge-artifact-contracts.mjs';
import { assembleWorldForgeScene } from './worldforge-scene-assembler.mjs';
import { createWorldForgeRuntimePackage, validateWorldForgeRuntimePackage } from './worldforge-runtime-adapter.mjs';

const scene=()=>assembleWorldForgeScene({blueprint:createWorldForgeBlueprint({id:'runtime',status:'approved',sources:[{id:'drawing',type:'drawing',name:'Plan'}],entities:[{id:'bridge',kind:'bridge',locked:true,position:{x:10,y:25,z:4},parameterSources:{position:['drawing']},artifactId:'bridge'}]}),artifacts:[createWorldForgeArtifact({id:'bridge',kind:'structure',name:'Bridge',sourceIds:['drawing'],dependencies:['bridge'],bounds:{min:{x:-1,y:-3,z:0},max:{x:1,y:3,z:4}},validation:{passed:true,issues:[]}})]});

test('runtime adapter converts author XYZ to Babylon XYZ only at export boundary',()=>{
 const pkg=createWorldForgeRuntimePackage(scene());
 assert.deepEqual(pkg.entities[0].position,{x:10,y:4,z:25});
 assert.equal(pkg.qa.coordinateRoundTripPassed,true);
 assert.equal(validateWorldForgeRuntimePackage(pkg),pkg);
});
test('runtime adapter blocks non-approved Blueprint before export',()=>{
 const s=scene();s.blueprint.status='draft';
 assert.throws(()=>createWorldForgeRuntimePackage(s),/Runtime export blocked/);
});
test('runtime package validator rejects bad coordinates',()=>{
 const pkg=createWorldForgeRuntimePackage(scene());pkg.entities[0].position.y=Infinity;
 assert.throws(()=>validateWorldForgeRuntimePackage(pkg),/invalid Babylon coordinates/);
});


test('runtime export and package validation reject artifacts without explicit QA pass',()=>{
 const s=scene();
 s.artifacts[0].validation={passed:false,issues:['missing visual QA']};
 assert.throws(()=>createWorldForgeRuntimePackage(s),/artifacts have not passed QA/);
 const good=scene(),pkg=createWorldForgeRuntimePackage(good);
 pkg.artifacts[0].validation={passed:false,issues:['missing visual QA']};
 assert.throws(()=>validateWorldForgeRuntimePackage(pkg),/without passing QA/);
});


test('runtime export refuses model artifacts that reference local IndexedDB bytes without embedding them',()=>{
 const s=scene();
 s.artifacts.push({format:'solo-worldforge-artifact',version:1,id:'model-local',kind:'model',name:'Local-only model',sourceIds:[],units:'m',coordinateSystem:'author-xyz',bounds:{min:{x:0,y:0,z:0},max:{x:1,y:1,z:1}},pivot:{x:0,y:0,z:0},dependencies:[],metrics:{},validation:{passed:true,issues:[]},payload:{assetId:'local-1',url:'local://worldforge-bridge/local-1',binaryBase64:null,byteLength:null}});
 assert.throws(()=>createWorldForgeRuntimePackage(s),/must embed their GLB bytes/);
});
