import test from "node:test";
import assert from "node:assert/strict";
import { TeamTacticalCoordinator, BombRoundController } from "./world-intelligence-tactical-round.mjs";

const sites=[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}];
const roster=()=>[
  {id:"T-1",team:"T",alive:true,position:{x:10,z:10}},
  {id:"T-2",team:"T",alive:true,position:{x:12,z:12}},
  {id:"T-3",team:"T",alive:true,position:{x:15,z:14}},
  {id:"CT-1",team:"CT",alive:true,position:{x:90,z:10}},
  {id:"CT-2",team:"CT",alive:true,position:{x:90,z:56}},
  {id:"CT-3",team:"CT",alive:true,position:{x:80,z:30}}
];

test("site selection is reproducible and distributed close to 50/50",()=>{
  let a=0,b=0;
  for(let seed=0;seed<1000;seed++){const c=new TeamTacticalCoordinator({seed});const site=c.chooseSite(sites,1);if(site.id==="A")a++;else b++;assert.ok(["A","B"].includes(site.id));}
  assert.ok(a>400&&a<600);assert.ok(b>400&&b<600);
  assert.equal(new TeamTacticalCoordinator({seed:77}).chooseSite(sites,3).id,new TeamTacticalCoordinator({seed:77}).chooseSite(sites,3).id);
});

test("one attack objective, persistent carrier and separated squad approach tasks",()=>{
  const c=new TeamTacticalCoordinator({seed:42,width:100,height:70});
  const first=c.beginRound(roster(),sites,0),site=first.siteId;
  const attackers=first.assignments.filter(a=>a.team==="T");
  assert.equal(new Set(attackers.map(a=>a.siteId)).size,1);
  assert.ok(attackers.some(a=>a.task==="bomb-carrier"));
  assert.ok(new Set(attackers.map(a=>a.task)).size>=3);
  const carrier=attackers.find(a=>a.task==="bomb-carrier").agentId;
  const next=c.assign(roster(),sites,3,true);
  assert.equal(next.assignments.find(a=>a.task==="bomb-carrier").agentId,carrier);
  assert.equal(next.siteId,site);
  assert.ok(new Set(attackers.map(a=>a.target.x+":"+a.target.z)).size>1);
});

test("carrier death causes task succession without creating a second bomb carrier",()=>{
  const c=new TeamTacticalCoordinator({seed:2,width:100,height:70});
  const initial=c.beginRound(roster(),sites,0),old=initial.assignments.find(a=>a.task==="bomb-carrier").agentId;
  const agents=roster().filter(a=>a.id!==old);
  const next=c.onDeath(old,agents,sites,1);
  assert.equal(next.assignments.filter(a=>a.task==="bomb-carrier").length,1);
  assert.notEqual(next.assignments.find(a=>a.task==="bomb-carrier").agentId,old);
});

test("plant requires the selected site and carrier proximity, then starts one countdown",()=>{
  const bomb=new BombRoundController({bombTimer:8,plantDuration:2,defuseDuration:3});
  bomb.begin({siteId:"B",carrierId:"T-1",now:0});
  const carrier={id:"T-1",team:"T",alive:true,position:{x:50,z:56}};
  assert.deepEqual(bomb.startPlant(carrier,sites[0],0),{success:false,reason:"plant-not-authorized"});
  assert.deepEqual(bomb.startPlant(carrier,sites[1],0),{success:true});
  assert.equal(bomb.startPlant(carrier,sites[1],0).success,false);
  assert.equal(bomb.tick(1,1).phase,"planting");
  const planted=bomb.tick(1,2);
  assert.equal(planted.phase,"planted");assert.equal(planted.remaining,8);
  assert.equal(planted.device.siteId,"B");
  assert.equal(bomb.tick(8,10).phase,"exploded");
  assert.equal(bomb.snapshot().winner,"T");
});

test("plant can be interrupted and CT can complete a defuse",()=>{
  const bomb=new BombRoundController({bombTimer:20,plantDuration:1,defuseDuration:2});
  bomb.begin({siteId:"A",carrierId:"T-1",now:0});
  const carrier={id:"T-1",team:"T",alive:true,position:{x:50,z:8}};
  assert.equal(bomb.startPlant(carrier,sites[0],0).success,true);
  assert.equal(bomb.cancelPlant("damage"),true);
  assert.equal(bomb.snapshot().phase,"attack");
  assert.equal(bomb.startPlant(carrier,sites[0],0).success,true);
  bomb.tick(1,1);
  const defuser={id:"CT-1",team:"CT",alive:true,position:{x:50,z:8}};
  assert.equal(bomb.startDefuse(defuser,sites[0].position,1).success,true);
  assert.equal(bomb.tick(1,2).phase,"defusing");
  assert.equal(bomb.tick(1,3).phase,"defused");
  assert.equal(bomb.snapshot().winner,"CT");
});

test("defuse is restricted to living CT agents inside device radius",()=>{
  const bomb=new BombRoundController({plantDuration:1});
  bomb.begin({siteId:"A",carrierId:"T-1"});
  const carrier={id:"T-1",team:"T",alive:true,position:{x:50,z:8}};
  bomb.startPlant(carrier,sites[0]);bomb.tick(1,1);
  assert.equal(bomb.startDefuse({id:"T-2",team:"T",alive:true,position:{x:50,z:8}},sites[0].position).success,false);
  assert.equal(bomb.startDefuse({id:"CT-1",team:"CT",alive:false,position:{x:50,z:8}},sites[0].position).success,false);
  assert.equal(bomb.startDefuse({id:"CT-2",team:"CT",alive:true,position:{x:90,z:60}},sites[0].position).success,false);
});


test("custom attacking and defending teams control defuse authorization and round winner",()=>{
  const bomb=new BombRoundController({attackingTeam:"red",defendingTeam:"blue",bombTimer:5,plantDuration:.1,defuseDuration:.5});
  bomb.begin({siteId:"A",carrierId:"R-1",now:0});
  const carrier={id:"R-1",team:"red",alive:true,position:{x:50,z:8}};
  assert.equal(bomb.startPlant(carrier,sites[0],0).success,true);
  bomb.tick(.1,.1);
  assert.equal(bomb.startDefuse({id:"B-1",team:"CT",alive:true,position:{x:50,z:8}},sites[0].position,.1).success,false);
  assert.equal(bomb.startDefuse({id:"B-1",team:"blue",alive:true,position:{x:50,z:8}},sites[0].position,.1).success,true);
  const result=bomb.tick(.5,.6);
  assert.equal(result.phase,"defused");
  assert.equal(result.winner,"blue");
});

test("bomb countdown continues during defuse and can expire before the defuser finishes",()=>{
  const bomb=new BombRoundController({attackingTeam:"red",defendingTeam:"blue",bombTimer:.5,plantDuration:.1,defuseDuration:1});
  bomb.begin({siteId:"B",carrierId:"R-1",now:0});
  const carrier={id:"R-1",team:"red",alive:true,position:{x:50,z:56}};
  bomb.startPlant(carrier,sites[1],0);bomb.tick(.1,.1);
  const defuser={id:"B-1",team:"blue",alive:true,position:{x:50,z:56}};
  bomb.startDefuse(defuser,sites[1].position,.1);
  assert.equal(bomb.tick(.4,.5).phase,"defusing");
  assert.ok(Math.abs(bomb.snapshot().remaining-.1)<1e-9);
  const result=bomb.tick(.2,.7);
  assert.equal(result.phase,"exploded");
  assert.equal(result.winner,"red");
  assert.equal(result.reason,"bomb-exploded");
});
