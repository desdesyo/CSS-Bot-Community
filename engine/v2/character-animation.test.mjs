import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacterAnimationState,updateCharacterAnimationState,getCharacterBonePoseOffset,getCharacterAnimationDiagnostics,writeCharacterBonePoseOffset} from './character-animation.mjs';

test('character action layers blend toward crouch, air, fire and reload without frame-rate dependent jumps',()=>{
 const a=createCharacterAnimationState(),b=createCharacterAnimationState();
 for(let i=0;i<30;i++)updateCharacterAnimationState(a,1/30,{moving:true,running:true,crouched:true,airborne:true,reloading:true,fired:i===0});
 for(let i=0;i<60;i++)updateCharacterAnimationState(b,1/60,{moving:true,running:true,crouched:true,airborne:true,reloading:true,fired:i===0});
 for(const key of ['crouch','airborne','reloading','sprinting','moving'])assert.ok(Math.abs(a[key]-b[key])<.025,key);
 assert.ok(a.firing<.01&&b.firing<.01);
});

test('crouch bends hips and knees while keeping the action bounded',()=>{
 const s=createCharacterAnimationState();
 for(let i=0;i<60;i++)updateCharacterAnimationState(s,1/60,{crouched:true});
 const hip=getCharacterBonePoseOffset(s,'mixamorig:Hips');
 const knee=getCharacterBonePoseOffset(s,'mixamorig:LeftLeg');
 assert.ok(hip.x>0&&hip.x<.1);
 assert.ok(knee.x>.5&&knee.x<1);
});

test('jump and landing produce distinct leg and torso responses',()=>{
 const s=createCharacterAnimationState();
 for(let i=0;i<12;i++)updateCharacterAnimationState(s,1/60,{airborne:true});
 assert.ok(s.airborne>.8);
 const air=getCharacterBonePoseOffset(s,'thigh');
 assert.ok(air.x<0);
 updateCharacterAnimationState(s,1/60,{airborne:false});
 assert.ok(s.landing>0);
 assert.ok(getCharacterBonePoseOffset(s,'mixamorig:Spine').x>0);
});

test('firing and reload layers animate upper body and support arm',()=>{
 const s=createCharacterAnimationState();
 updateCharacterAnimationState(s,1/60,{fired:true,reloading:true});
 const spine=getCharacterBonePoseOffset(s,'Spine');
 const leftArm=getCharacterBonePoseOffset(s,'left forearm');
 assert.ok(spine.x<0);
 assert.notEqual(leftArm.x,0);
});

test('diagnostics are finite, clamped and serializable',()=>{
 const s=createCharacterAnimationState();
 updateCharacterAnimationState(s,1,{crouched:true,airborne:true});
 const report=getCharacterAnimationDiagnostics(s);
 for(const value of Object.values(report))assert.ok(Number.isFinite(value));
 assert.ok(report.crouch<=1&&report.airborne<=1);
});


test('pose writer reuses the supplied output object for allocation-free bone sampling',()=>{
 const state=createCharacterAnimationState(),out={x:0,y:0,z:0};
 updateCharacterAnimationState(state,1/60,{crouched:true});
 const returned=writeCharacterBonePoseOffset(state,'thigh',out);
 assert.equal(returned,out);
 assert.ok(returned.x<0);
});
