import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePoisonRiverExposure, poisonRiverActorFootY } from './poison-river-worldforge.mjs';
import * as L from './poison-river-layout.mjs';

test('toxic water applies the authored increasing one-second damage cycle',()=>{
 let elapsed=0;
 const expected=[12,16,20,24,28];
 for(let i=0;i<expected.length;i++){
  const result=advancePoisonRiverExposure(elapsed,1);
  elapsed=result.elapsedSeconds;
  assert.equal(result.ticks,1);
  assert.equal(result.damage,expected[i]);
  assert.equal(result.dead,i===4);
 }
});

test('toxic water does not lose damage ticks when a frame crosses multiple seconds',()=>{
 const first=advancePoisonRiverExposure(0,2.4);
 assert.equal(first.ticks,2);
 assert.equal(first.damage,28);
 const second=advancePoisonRiverExposure(first.elapsedSeconds,2.6);
 assert.equal(second.ticks,3);
 assert.equal(second.damage,72);
 assert.equal(second.dead,true);
});

test('leaving toxic water and re-entering starts a fresh exposure cycle',()=>{
 const first=advancePoisonRiverExposure(0,2.2);
 assert.equal(first.damage,28);
 const afterExit=advancePoisonRiverExposure(0,1);
 assert.equal(afterExit.damage,12);
 assert.equal(afterExit.elapsedSeconds,1);
});

test('the fifth second is lethal and exposure does not add further damage afterward',()=>{
 const lethal=advancePoisonRiverExposure(4,1);
 assert.equal(lethal.damage,28);
 assert.equal(lethal.dead,true);
 const afterDeath=advancePoisonRiverExposure(5,1);
 assert.equal(afterDeath.damage,0);
 assert.equal(afterDeath.dead,true);
});

test('bot water checks use actual feet height, including jump offset',()=>{
 const ground=poisonRiverActorFootY(2.4,.4);
 const airborne=poisonRiverActorFootY(5.4,.4);
 assert.equal(ground,2);
 assert.equal(airborne,5);
});

test('a bot jumping above the river surface is not treated as immersed',()=>{
 const x=0,z=L.riverCentreZ(0),floor=L.walkHeight(x,z),offset=.4;
 const groundedFeet=poisonRiverActorFootY(floor+offset,offset);
 const airborneFeet=poisonRiverActorFootY(floor+offset+3,offset);
 assert.equal(L.isToxicWater(x,z,groundedFeet),true);
 assert.equal(L.isToxicWater(x,z,airborneFeet),false);
});
