import test from "node:test";
import assert from "node:assert/strict";
import { TacticalOrdnance } from "./world-intelligence-ordnance.mjs";

const agent=(id,team,x,z,ordnance={he:1,smoke:1,flash:1,incendiary:1})=>({id,team,alive:true,position:{x,z},health:100,suppression:0,ordnance,flashRemaining:0,route:[]});

test("HE grenade uses inventory, fuse and deterministic radial damage",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5),enemy=agent("CT1","CT",10,5);
 const result=ord.throw(thrower,"he",{x:10,z:5},0,[thrower,enemy]);
 assert.equal(result.success,true);assert.equal(thrower.ordnance.he,0);
 assert.equal(ord.tick(2.4,2.4,[thrower,enemy]).length,1);
 assert.ok(enemy.health<100);assert.ok(enemy.suppression>0);
 assert.equal(ord.snapshot().active.length,0);
});

test("HE throw is rejected when an ally occupies the blast radius",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5),ally=agent("T2","T",10,5),enemy=agent("CT1","CT",12,5);
 const result=ord.throw(thrower,"he",{x:10, z:5},0,[thrower,ally,enemy]);
 assert.deepEqual(result,{success:false,reason:"friendly-risk"});
 assert.equal(thrower.ordnance.he,1);
});

test("smoke creates temporary sight occlusion and flash blinds affected observers",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",5,5),enemy=agent("CT1","CT",10,5);
 assert.equal(ord.throw(thrower,"smoke",{x:10,z:5},0,[thrower,enemy]).success,true);
 let effects=ord.tick(1.6,1.6,[thrower,enemy]);assert.equal(effects[0].type,"smoke");
 assert.equal(ord.snapshot().effects.length,1);
 const flash=new TacticalOrdnance();
 assert.equal(flash.throw(thrower,"flash",{x:10,z:5},0,[thrower,enemy]).success,true);
 effects=flash.tick(1.4,1.4,[thrower,enemy]);assert.equal(effects[0].type,"flash");
 assert.ok(enemy.flashRemaining>0);
});

test("ordnance validates range, type and inventory",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,1);
 assert.equal(ord.throw(thrower,"unknown",{x:2,z:2},0,[thrower]).reason,"unsupported-ordnance");
 assert.equal(ord.throw(thrower,"he",{x:40,z:40},0,[thrower]).reason,"target-out-of-range");
 thrower.ordnance.he=0;
 assert.equal(ord.throw(thrower,"he",{x:2,z:2},0,[thrower]).reason,"ordnance-depleted");
});


test("grenade travels along a timed arc before landing and fuse resolution",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5);
 const result=ord.throw(thrower,"he",{x:10,z:5},0,[thrower]);
 assert.equal(result.success,true);
 let snap=ord.snapshot(),grenade=snap.active[0];
 assert.equal(grenade.landed,false);assert.ok(grenade.flightDuration>0);
 ord.tick(.25,.25,[thrower]);grenade=ord.snapshot().active[0];
 assert.ok(grenade.position.x>1&&grenade.position.x<10);
 assert.ok(grenade.height>0);
 ord.tick(2.15,2.4,[thrower]);
 assert.equal(ord.snapshot().active.length,0);
});

test("grenade trajectory is rejected when a solid wall blocks the throw",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5);
 const result=ord.throw(thrower,"smoke",{x:10,z:5},0,[thrower],[{id:"wall",active:true,blocksSight:true,x:5,z:0,width:1,depth:10}]);
 assert.equal(result.success,false);
 assert.equal(result.reason,"throw-trajectory-blocked");
});


test("incendiary grenade creates a persistent hazard with repeated enemy damage",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5),enemy=agent("CT1","CT",10,5),ally=agent("T2","T",14,5);
 const result=ord.throw(thrower,"incendiary",{x:10,z:5},0,[thrower,enemy,ally]);
 assert.equal(result.success,true);assert.equal(thrower.ordnance.incendiary,0);
 ord.tick(1.8,1.8,[thrower,enemy,ally]);
 const effect=ord.snapshot().effects[0];
 assert.equal(effect.type,"incendiary");assert.equal(effect.damageTicks,1);
 assert.equal(enemy.health,92);assert.equal(ally.health,100);
 ord.tick(.5,2.3,[thrower,enemy,ally]);
 assert.equal(enemy.health,84);assert.equal(ord.snapshot().effects[0].damageTicks,2);
 ord.tick(7,9.3,[thrower,enemy,ally]);
 assert.equal(ord.snapshot().effects.length,0);
});

test("incendiary throw is rejected when an ally is inside the fire radius",()=>{
 const ord=new TacticalOrdnance(),thrower=agent("T1","T",1,5),ally=agent("T2","T",10,5);
 assert.deepEqual(ord.throw(thrower,"incendiary",{x:10,z:5},0,[thrower,ally]),{success:false,reason:"friendly-risk"});
 assert.equal(thrower.ordnance.incendiary,1);
});
