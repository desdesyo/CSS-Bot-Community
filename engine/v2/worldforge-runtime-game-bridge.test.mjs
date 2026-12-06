import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPublishedWorldForgeRuntimeOverlay } from './worldforge-runtime-game-bridge.mjs';

test('SOLO runtime bridge loads a published map-matched package and registers its shadows',async()=>{
 const mesh={name:'runtime mesh'},calls=[];
 const record={blob:new Blob(['{"format":"test"}'],{type:'application/json'}),metadata:{category:'runtime-package',kind:'worldforge-runtime-package',format:'solo-worldforge-runtime-package',version:1,mapId:'poison-river'}};
 const result=await loadPublishedWorldForgeRuntimeOverlay({BABYLON:{},scene:{},mapId:'poison-river',packageId:'pkg-1',getGeneratedAssetById:async id=>{calls.push(id);return record;},instantiateWorldForgeRuntimePackage:async(_B,_scene,pkg,options)=>{assert.equal(pkg.format,'test');assert.equal(options.strict,true);return {meshes:[mesh],qa:{complete:true,artifactsLoaded:2}};},shadowGenerator:{addShadowCaster:(value,includeChildren)=>calls.push([value,includeChildren])}});
 assert.equal(result.loaded,true);
 assert.equal(result.packageId,'pkg-1');
 assert.deepEqual(result.qa,{complete:true,artifactsLoaded:2});
 assert.deepEqual(calls,['pkg-1',[mesh,true]]);
});

test('SOLO runtime bridge refuses packages for a different map or category',async()=>{
 const blob=new Blob(['{}'],{type:'application/json'});
 const instantiate=async()=>({meshes:[],qa:{complete:true}});
 await assert.rejects(()=>loadPublishedWorldForgeRuntimeOverlay({mapId:'poison-river',packageId:'pkg',getGeneratedAssetById:async()=>({blob,metadata:{category:'runtime-package',kind:'worldforge-runtime-package',format:'solo-worldforge-runtime-package',version:1,mapId:'city-v3'}}),instantiateWorldForgeRuntimePackage:instantiate}),/does not match/);
 await assert.rejects(()=>loadPublishedWorldForgeRuntimeOverlay({mapId:'poison-river',packageId:'pkg',getGeneratedAssetById:async()=>({blob,metadata:{category:'model',mapId:'poison-river'}}),instantiateWorldForgeRuntimePackage:instantiate}),/does not match/);
});

test('SOLO runtime bridge is inert when no package ID is published',async()=>{
 let called=false;
 const result=await loadPublishedWorldForgeRuntimeOverlay({mapId:'poison-river',packageId:null,getGeneratedAssetById:async()=>{called=true;},instantiateWorldForgeRuntimePackage:async()=>{called=true;}});
 assert.deepEqual(result,{loaded:false,reason:'no-package-id'});
 assert.equal(called,false);
});
