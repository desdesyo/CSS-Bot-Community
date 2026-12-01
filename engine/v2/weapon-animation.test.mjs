import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeaponAnimationProfile,createWeaponAnimationState,triggerWeaponAnimation,stepWeaponAnimation} from './weapon-animation.mjs';

test('unknown weapon profiles inherit bounded reusable defaults and accept per-weapon tuning',()=>{
 const p=createWeaponAnimationProfile({recoilPosition:.2,recovery:12,reloadDip:99});
 assert.equal(p.recoilPosition,.2);
 assert.equal(p.recovery,12);
 assert.equal(p.reloadDip,2);
 assert.ok(Object.isFrozen(p));
});

test('fire recoil recovers smoothly without depending on render frame rate',()=>{
 const a=createWeaponAnimationState(),b=createWeaponAnimationState();
 triggerWeaponAnimation(a,'fire');triggerWeaponAnimation(b,'fire');
 let pa,pb;
 for(let i=0;i<30;i++)pa=stepWeaponAnimation(a,1/30,{movement:.4});
 for(let i=0;i<60;i++)pb=stepWeaponAnimation(b,1/60,{movement:.4});
 assert.ok(Math.abs(pa.fireKick-pb.fireKick)<.025);
 assert.ok(pa.fireKick<1&&pa.fireKick>0);
});

test('reload and equip produce normalized animation progress',()=>{
 const state=createWeaponAnimationState({reloadDuration:1.2,equipDuration:.3});
 triggerWeaponAnimation(state,'reload',{duration:1.2});
 triggerWeaponAnimation(state,'equip');
 let sample;
 for(let i=0;i<15;i++)sample=stepWeaponAnimation(state,1/60,{movement:0});
 assert.ok(sample.reloadProgress>0&&sample.reloadProgress<1);
 assert.ok(sample.equipProgress>0&&sample.equipProgress<1);
 assert.ok(sample.position.y<0);
});

test('custom weapon profile changes recoil and all returned transforms remain finite',()=>{
 const state=createWeaponAnimationState({recoilPosition:.25,recoilRotation:.12,walkSway:.02});
 triggerWeaponAnimation(state,'fire');
 const pose=stepWeaponAnimation(state,1/60,{movement:1,sprinting:1});
 assert.ok(pose.position.z<-.1);
 for(const group of [pose.position,pose.rotation])for(const value of Object.values(group))assert.ok(Number.isFinite(value));
});

test('invalid actions are rejected and cancel resets transient state',()=>{
 const state=createWeaponAnimationState();
 assert.equal(triggerWeaponAnimation(state,'unknown'),false);
 triggerWeaponAnimation(state,'fire');
 triggerWeaponAnimation(state,'cancel');
 assert.equal(state.fireKick,0);
});
