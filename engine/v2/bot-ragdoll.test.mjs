import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRagdollSim, mapRagdollBones,getRagdollBoneAudit, STANDING_POSE, RAGDOLL_PARTICLES } from './bot-ragdoll.mjs';

const pose=(ground=0)=>Object.fromEntries(RAGDOLL_PARTICLES.map(name=>{const [x,y,z]=STANDING_POSE[name];return[name,{x,y:y+ground,z}];}));
const run=(sim,seconds=6)=>{for(let i=0;i<seconds*60;i++)sim.step(1/60);return sim.particles;};
const length=(p,a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y,p[a].z-p[b].z);

test('a shot body falls away from the shooter, lies on the ground and then stops simulating',()=>{
  const sim=createRagdollSim(pose(),{direction:{x:1,z:0}}),p=run(sim);
  assert.equal(sim.asleep,true);
  assert.equal(sim.step(1/60),false);
  for(const name of RAGDOLL_PARTICLES){assert.ok(p[name].y>=-1e-6,name+' sank');assert.ok(p[name].y<.6,name+' stayed up at '+p[name].y);}
  assert.ok(p.chest.x>.25,'chest x='+p.chest.x);
});
test('limbs keep their length',()=>{
  const start=pose(),p=run(createRagdollSim(start,{direction:{x:0,z:-1},headshot:true}));
  for(const [a,b] of [['pelvis','chest'],['shoulderL','elbowL'],['elbowR','handR'],['hipL','kneeL'],['kneeR','footR']])
    assert.ok(Math.abs(length(p,a,b)-length(start,a,b))<.04,a+'-'+b);
});
test('the body comes to rest on raised and sloped terrain instead of dropping to zero',()=>{
  const ground=(x,z)=>4+x*.1,p=run(createRagdollSim(pose(4),{groundHeight:ground,direction:{x:0,z:1}}));
  for(const name of RAGDOLL_PARTICLES)assert.ok(p[name].y>=ground(p[name].x,p[name].z)-1e-6,name);
  assert.ok(p.chest.y<4.6);
});
test('walls stop the fall',()=>{
  const p=run(createRagdollSim(pose(),{direction:{x:1,z:0},blocked:x=>x>.5}));
  for(const name of RAGDOLL_PARTICLES)assert.ok(p[name].x<=.56,name+' went through the wall: '+p[name].x);
});
test('death without a shooter still collapses',()=>{
  const p=run(createRagdollSim(pose(),{}));
  assert.ok(p.head.y<.6);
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

test('ragdoll resolves Babylon transform-node names when imported bone names are generic',()=>{
 const names=['Hips','Neck','LeftArm','RightArm','LeftUpLeg','RightUpLeg'];
 const skeleton={bones:names.map((name,index)=>({name:'Bone_'+index,getTransformNode:()=>({name})}))};
 const audit=getRagdollBoneAudit(skeleton);
 assert.deepEqual(audit.missing,[]);
 assert.equal(audit.transformCount,6);
 assert.equal(audit.mappedNames.pelvis,'Hips');
 assert.equal(audit.mappedNames.shoulderL,'LeftArm');
 assert.equal(audit.mappedNames.shoulderR,'RightArm');
 assert.equal(audit.mappedNames.hipL,'LeftUpLeg');
 assert.equal(audit.mappedNames.hipR,'RightUpLeg');
});
