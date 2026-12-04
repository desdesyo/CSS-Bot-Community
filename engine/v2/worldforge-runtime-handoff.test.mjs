import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptWorldForgeNavigationForRuntime } from './worldforge-runtime-handoff.mjs';

function manifest(overrides={}) {
 const width=4,height=4;
 return {kind:'cartography-plan',schemaVersion:1,name:'Poison River',createdAt:1,brief:{mapId:'poison-river',name:'Poison River'},blueprint:{source:'user-drawing',priority:'highest',approvedByUser:true,references:[{id:'fixture-layout-drawing',name:'Fixture top-down layout',mediaType:'image/png',role:'overall-layout'}]},qa:{passed:true},navigation:{minX:-2,maxX:2,minZ:-2,maxZ:2,width,height,cellSize:1,walkable:[1,1,0,0,1,1,0,0,1,1,1,1,0,0,1,1],jumpLinks:[]},...overrides};
}

test('QA-passed WorldForge grid is converted to the SOLO runtime A* contract',()=>{
 const result=adaptWorldForgeNavigationForRuntime(manifest(),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1});
 assert.equal(result.applied,true);
 assert.equal(result.grid.kind,'solo-nav-grid-v1');
 assert.equal(result.grid.walkable.length,result.grid.width*result.grid.height);
 assert.deepEqual(Array.from(result.grid.walkable),[1,1,0,0,1,1,0,0,1,1,1,1,0,0,1,1]);
});

test('runtime adapter resamples only within identical map bounds',()=>{
 const result=adaptWorldForgeNavigationForRuntime(manifest(),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:.5});
 assert.equal(result.applied,true);
 assert.equal(result.grid.width,8);
 assert.equal(result.grid.height,8);
 assert.equal(result.grid.walkable.length,64);
});

test('runtime adapter refuses stale geometry bounds and failed QA manifests',()=>{
 const mismatch=adaptWorldForgeNavigationForRuntime(manifest(),{minX:-3,maxX:3,minZ:-2,maxZ:2,cellSize:1});
 assert.equal(mismatch.applied,false);
 assert.equal(mismatch.reason,'map-bounds-mismatch');
 const failed=adaptWorldForgeNavigationForRuntime(manifest({qa:{passed:false}}),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1});
 assert.equal(failed.applied,false);
});

test('WorldForge navigation is intersected with real game collision walkability',()=>{
 const base={kind:'solo-nav-grid-v1',minX:-2,maxX:2,minZ:-2,maxZ:2,width:4,height:4,cellSize:1,walkable:new Uint8Array(16).fill(1),jumpLinks:[]};
 base.walkable[0]=0;
 const result=adaptWorldForgeNavigationForRuntime(manifest(),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1,runtimeGrid:base});
 assert.equal(result.applied,true);
 assert.equal(result.source.runtimeIntersection,true);
 assert.equal(result.grid.walkable[0],0);
 assert.equal(result.grid.walkable[1],1);
 const incompatible={...base,width:3};
 const rejected=adaptWorldForgeNavigationForRuntime(manifest(),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1,runtimeGrid:incompatible});
 assert.equal(rejected.applied,false);
 assert.equal(rejected.reason,'runtime-grid-incompatible');
});


test('Poison River refuses cartography plans without the user drawing as highest-priority source',()=>{
 const {blueprint,...withoutBlueprint}=manifest();
 const missing=adaptWorldForgeNavigationForRuntime(withoutBlueprint,{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1});
 assert.deepEqual(missing,{applied:false,reason:'user-blueprint-required'});
 const wrongPriority=adaptWorldForgeNavigationForRuntime(manifest({blueprint:{...blueprint,priority:'secondary'}}),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1});
 assert.deepEqual(wrongPriority,{applied:false,reason:'user-blueprint-required'});
 const noLayout=adaptWorldForgeNavigationForRuntime(manifest({blueprint:{...blueprint,references:[{id:'ref',name:'detail',mediaType:'image/png',role:'detail'}]}}),{minX:-2,maxX:2,minZ:-2,maxZ:2,cellSize:1});
 assert.deepEqual(noLayout,{applied:false,reason:'user-layout-drawing-required'});
});
