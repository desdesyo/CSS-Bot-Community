import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFallSim, mapRagdollBones } from './bot-ragdoll.mjs';

const run=(sim,seconds=4)=>{for(let i=0;i<seconds*60;i++)sim.step(1/60);return sim;};

test('a shot bot drops flat within a second, away from the shooter, and stops updating',()=>{
  const sim=createFallSim({yaw:0,from:{x:0,z:5}});
  run(sim,1.2);
  assert.equal(sim.asleep,true);
  assert.equal(sim.step(1/60),false);
  assert.ok(sim.direction.z<-.9);
  assert.ok(Math.abs(sim.angle-Math.PI/2)<1e-6);
});
test('a shot from behind drops the body forward',()=>{
  assert.ok(createFallSim({yaw:0,from:{x:0,z:-5}}).direction.z>.9);
});
test('the body rests along a slope and does not fall into a wall',()=>{
  const up=createFallSim({yaw:0,from:{x:0,z:5},groundHeight:(x,z)=>-z*.2});
  assert.ok(up.maxAngle<Math.PI/2);
  const wall=createFallSim({yaw:0,from:{x:0,z:5},blocked:(x,z)=>z<-.5});
  assert.ok(wall.direction.z>.9);
});
test('maps biped and mixamo bone names, preferring the upper spine',()=>{
  const biped=mapRagdollBones(['Bip01 Pelvis','Bip01 Spine','Bip01 Spine1','Bip01 Spine2','Bip01 Neck','Bip01 Head','Bip01 R UpperArm','Bip01 L UpperArm','Bip01 L Forearm','Bip01 R Hand','Bip01 L Thigh','Bip01 R Calf','Bip01 L Foot']);
  assert.equal(biped.chest,'Bip01 Spine2');assert.equal(biped.shoulderL,'Bip01 L UpperArm');assert.equal(biped.elbowL,'Bip01 L Forearm');assert.equal(biped.kneeR,'Bip01 R Calf');
  const mixamo=mapRagdollBones(['mixamorig:Hips','mixamorig:LeftArm','mixamorig:LeftForeArm','mixamorig:RightUpLeg','mixamorig:RightLeg']);
  assert.deepEqual(mixamo,{pelvis:'mixamorig:Hips',shoulderL:'mixamorig:LeftArm',elbowL:'mixamorig:LeftForeArm',hipR:'mixamorig:RightUpLeg',kneeR:'mixamorig:RightLeg'});
});
test('the game starts the ragdoll on death, keeps it moving after the round ends and resets it',async()=>{
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(engine,/stopHumanBot\(bot\.rig\);startBotDeath\(bot,credit,impact\)/);
  assert.match(engine,/if\(!state\.paused\)updateBotRagdolls\(dt\)/);
  assert.match(engine,/resetBotDeath\(bot\);bot\.root\.setEnabled\(true\)/);
});


test('bot HP stays finite and ragdoll death is triggered by exactly 100 cumulative damage', async()=>{
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(engine,/const previousHp=Number\.isFinite\(rawHp\)\?Math\.min\(100,Math\.max\(0,rawHp\)\):100/);
  assert.match(engine,/const appliedDamage=Math\.min\(previousHp,requestedDamage\)/);
  assert.match(engine,/if\(bot\.health<=0\)killBot\(bot,credit/);
  assert.match(engine,/damageBot\(bot,60,true\);const hpAfterFirstHit=bot\.health[\s\S]*?damageBot\(bot,40,true\)/);
  assert.doesNotMatch(engine,/damageBot\(bot,1000,true\)/);
});
