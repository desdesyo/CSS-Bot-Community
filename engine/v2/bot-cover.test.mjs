import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBotCoverPosition } from './bot-cover.mjs';
test('selects reachable cover that blocks line of sight',()=>{
 const result=chooseBotCoverPosition({position:{x:0,z:0},target:{x:0,z:12},candidates:[{id:'exposed-near',x:1,z:3},{id:'covered-far',x:2,z:5},{id:'covered-near',x:-2,z:5}],hasLineOfSight:p=>p.id==='exposed-near',isReachable:p=>p.id!=='covered-far'});
 assert.equal(result.id,'covered-near');assert.equal(result.targetDistance,Math.hypot(2,7));
});
test('rejects exposed, unreachable, too-close and distant candidates',()=>{
 const result=chooseBotCoverPosition({position:{x:0,z:0},target:{x:0,z:10},candidates:[{id:'exposed',x:0,z:4},{id:'blocked-path',x:2,z:4},{id:'too-close',x:0,z:8},{id:'too-far',x:0,z:-15}],hasLineOfSight:p=>p.id==='exposed',isReachable:p=>p.id!=='blocked-path'});
 assert.equal(result,null);
});
test('uses stable id ordering for equal tactical scores',()=>{
 const input={position:{x:0,z:0},target:{x:0,z:10},candidates:[{id:'b',x:-2,z:4},{id:'a',x:2,z:4}],hasLineOfSight:()=>false};
 assert.equal(chooseBotCoverPosition(input).id,'a');assert.equal(chooseBotCoverPosition(input).id,'a');
});
test('validates input shapes',()=>{
 assert.throws(()=>chooseBotCoverPosition({position:{},target:{x:0,z:1},candidates:[]}),/finite/);
 assert.throws(()=>chooseBotCoverPosition({position:{x:0,z:0},target:{x:0,z:1},candidates:null}),/array/);
});
