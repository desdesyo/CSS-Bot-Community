import test from 'node:test';
import assert from 'node:assert/strict';
import { selectSquadSuppressionTarget } from './bot-suppression.mjs';
const self={id:1,team:'ally',position:{x:0,z:0}};
test('squad shares a recent enemy firing position for short suppressive response',()=>{
 const result=selectSquadSuppressionTarget({bot:self,now:5000,teammates:[{id:2,team:'ally',alive:true,lastThreatAt:4300,lastThreatPosition:{x:5,y:0,z:8},lastThreatId:9}]});
 assert.equal(result.sourceAllyId,2);assert.equal(result.threatId,9);assert.deepEqual(result.position,{x:5,y:0,z:8});assert.equal(result.age,700);
});
test('ignores expired, future, dead, enemy and out-of-range reports',()=>{
 const teammates=[
  {id:2,team:'ally',alive:true,lastThreatAt:2000,lastThreatPosition:{x:1,z:1}},
  {id:3,team:'ally',alive:true,lastThreatAt:5100,lastThreatPosition:{x:1,z:1}},
  {id:4,team:'ally',alive:false,lastThreatAt:4900,lastThreatPosition:{x:1,z:1}},
  {id:5,team:'enemy',alive:true,lastThreatAt:4900,lastThreatPosition:{x:1,z:1}},
  {id:6,team:'ally',alive:true,lastThreatAt:4900,lastThreatPosition:{x:50,z:50}}
 ];
 assert.equal(selectSquadSuppressionTarget({bot:self,now:5000,teammates}),null);
});
test('prefers freshest and nearer threat reports deterministically',()=>{
 const teammates=[
  {id:4,team:'ally',alive:true,lastThreatAt:4700,lastThreatPosition:{x:2,z:2},lastThreatId:8},
  {id:3,team:'ally',alive:true,lastThreatAt:4900,lastThreatPosition:{x:8,z:0},lastThreatId:7}
 ];
 const result=selectSquadSuppressionTarget({bot:self,now:5000,teammates});
 assert.equal(result.sourceAllyId,3);assert.equal(result.threatId,7);
});
test('validates malformed input',()=>{
 assert.throws(()=>selectSquadSuppressionTarget({bot:{team:'ally'},teammates:[],now:0}),/finite/);
 assert.throws(()=>selectSquadSuppressionTarget({bot:self,teammates:null,now:0}),/array/);
});
