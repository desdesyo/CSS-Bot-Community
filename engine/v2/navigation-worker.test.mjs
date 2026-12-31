import test from 'node:test';
import assert from 'node:assert/strict';
import { findGridPath } from './navigation-worker-core.mjs';
import { createNavigationWorkerBridge } from './navigation-worker-bridge.mjs';

test('grid A* finds a shortest clear cardinal path',()=>{
  const walkable=new Uint8Array(25).fill(1);
  const path=findGridPath({walkable,width:5,height:5,start:{x:0,z:0},goal:{x:4,z:0},diagonal:false});
  assert.equal(path.length,5);assert.deepEqual(path[0],{x:0,z:0});assert.deepEqual(path.at(-1),{x:4,z:0});
});
test('grid A* routes around walls and prevents diagonal corner cutting',()=>{
  const walkable=new Uint8Array(25).fill(1);walkable[1]=0;walkable[5]=0;
  assert.deepEqual(findGridPath({walkable,width:5,height:5,start:{x:0,z:0},goal:{x:2,z:2}}),[]);
  walkable[1]=1;
  const path=findGridPath({walkable,width:5,height:5,start:{x:0,z:0},goal:{x:2,z:2}});
  assert.ok(path.length>0);assert.deepEqual(path.at(-1),{x:2,z:2});
});
test('grid A* rejects blocked, malformed and out-of-bounds endpoints',()=>{
  const walkable=new Uint8Array(9).fill(1);walkable[8]=0;
  assert.deepEqual(findGridPath({walkable,width:3,height:3,start:{x:0,z:0},goal:{x:2,z:2}}),[]);
  assert.deepEqual(findGridPath({walkable,width:3,height:3,start:{x:-1,z:0},goal:{x:2,z:2}}),[]);
  assert.deepEqual(findGridPath({walkable:new Uint8Array(2),width:3,height:3,start:{x:0,z:0},goal:{x:2,z:2}}),[]);
});
test('grid A* returns a single node for identical endpoints',()=>{
  const walkable=new Uint8Array(4).fill(1);
  assert.deepEqual(findGridPath({walkable,width:2,height:2,start:{x:1,z:1},goal:{x:1,z:1}}),[{x:1,z:1}]);
});
test('worker bridge degrades to synchronous fallback when Worker is unavailable',async()=>{
  const bridge=createNavigationWorkerBridge({WorkerClass:null});
  const result=await bridge.findPath({x:0,z:0},{x:1,z:1},{fallback:()=>[{x:0,z:0},{x:1,z:1}]});
  assert.equal(result.length,2);assert.equal(bridge.available,false);bridge.dispose();
});
