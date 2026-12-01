import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyHitRegion,resolveHitDamage,createDeathMotion,stepDeathMotion} from './character-combat.mjs';

test('hit regions distinguish head, chest, abdomen, pelvis and limbs',()=>{
 assert.equal(classifyHitRegion({x:0,y:1.62,z:0}),'head');
 assert.equal(classifyHitRegion({x:0,y:1.38,z:0}),'chest');
 assert.equal(classifyHitRegion({x:0,y:1.05,z:0}),'abdomen');
 assert.equal(classifyHitRegion({x:0,y:.8,z:0}),'pelvis');
 assert.equal(classifyHitRegion({x:-.4,y:1,z:0}),'left-arm');
 assert.equal(classifyHitRegion({x:.4,y:.5,z:0}),'right-leg');
});

test('penetrating head hit bypasses helmet absorption and remains lethal at configured head damage',()=>{
 const hit=resolveHitDamage({baseDamage:125,region:'head',armor:100,helmet:100,penetration:.82});
 assert.equal(hit.penetrated,true);
 assert.equal(hit.damage,125);
 assert.equal(hit.helmetRemaining,27.5);
});

test('body armor still absorbs rifle damage below its higher penetration threshold',()=>{\n const rifleHit=resolveHitDamage({baseDamage:34,region:'chest',armor:100,helmet:100,penetration:.82});\n assert.equal(rifleHit.penetrated,false);\n assert.ok(rifleHit.damage<34);\n assert.ok(rifleHit.armorRemaining<100);\n});\n\ntest('non-penetrating armor absorbs part of the hit and consumes durability',()=>{
 const hit=resolveHitDamage({baseDamage:34,region:'chest',armor:100,helmet:100,penetration:.2});
 assert.ok(hit.damage>0&&hit.damage<34);
 assert.ok(hit.armorRemaining<100);
 assert.equal(hit.helmetRemaining,100);
});

test('abdomen and rear-head deaths select distinct authored presentation targets',()=>{
 assert.equal(createDeathMotion({region:'abdomen'}).pose,'abdominal-collapse');
 assert.equal(createDeathMotion({region:'head'}).pose,'rear-head-collapse');
});

test('death motion settles, clamps world bounds and never creates an off-map launch',()=>{
 const state=createDeathMotion({region:'head',direction:{x:1,y:1,z:0},position:{x:53.99,y:.035,z:0},impact:1});
 for(let i=0;i<240;i++)stepDeathMotion(state,1/60);
 assert.equal(state.sleeping,true);
 assert.ok(state.position.x<=54&&state.position.x>=-54);
 assert.ok(state.position.z<=44&&state.position.z>=-44);
 assert.equal(state.position.y,.035);
 assert.ok(Math.abs(state.rotation.x)<=1.35);
});
