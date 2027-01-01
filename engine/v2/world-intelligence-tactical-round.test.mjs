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

test("site choice learns from round outcomes and does not ping-pong on tiny differences",()=>{
  const memory={sites:{},lastSiteId:null,rounds:0};
  const c=new TeamTacticalCoordinator({seed:7,strategyMemory:memory});
  const first=c.chooseSite(sites,1);
  c.recordRoundOutcome({siteId:first.id,winner:"CT",now:10,plantSucceeded:false});
  const other=sites.find(s=>s.id!==first.id);
  // An untried site is explored instead of repeating a failed approach forever.
  assert.equal(c.chooseSite(sites,2).id,other.id);
  c.recordRoundOutcome({siteId:other.id,winner:"T",now:20,plantSucceeded:true});
  const selected=c.chooseSite(sites,3);
  assert.ok(["A","B"].includes(selected.id));
  assert.equal(memory.rounds,2);
  assert.equal(memory.sites[first.id].failure,1);
  assert.equal(memory.sites[other.id].success,1);
});

test("team assignments allocate distinct attack lanes and balance defenders across sites",()=>{
  const agents=roster().concat([
    {id:"T-4",team:"T",alive:true,position:{x:18,z:18}},
    {id:"T-5",team:"T",alive:true,position:{x:20,z:20}},
    {id:"CT-4",team:"CT",alive:true,position:{x:88,z:24}},
    {id:"CT-5",team:"CT",alive:true,position:{x:82,z:44}}
  ]);
  const c=new TeamTacticalCoordinator({seed:22,width:100,height:70,spacing:8});
  const plan=c.beginRound(agents,sites,0);
  const attackers=plan.assignments.filter(a=>a.team==="T"&&a.task!=="bomb-carrier");
  assert.ok(new Set(attackers.map(a=>a.target.x.toFixed(2)+":"+a.target.z.toFixed(2))).size>=attackers.length-1);
  const defenders=plan.assignments.filter(a=>a.team==="CT");
  assert.ok(new Set(defenders.map(a=>a.siteId)).size===2);
  assert.ok(new Set(defenders.map(a=>a.target.x.toFixed(2)+":"+a.target.z.toFixed(2))).size>=defenders.length-1);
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

test("carrier succession during planting records an interruption before retry",()=>{
  const bomb=new BombRoundController({bombTimer:20,plantDuration:2,defuseDuration:3});
  bomb.begin({siteId:"A",carrierId:"T-1",now:0});
  const first={id:"T-1",team:"T",alive:true,position:{x:50,z:8}};
  const next={id:"T-2",team:"T",alive:true,position:{x:50,z:8}};
  assert.equal(bomb.startPlant(first,sites[0],0).success,true);
  assert.equal(bomb.transferCarrier("T-2"),false,"voluntary handoff is not allowed once planting has begun");
  assert.equal(bomb.transferCarrier("T-2",{reason:"carrier-eliminated-succession",now:1}),true,"death succession may interrupt planting");
  assert.equal(bomb.snapshot().phase,"attack");
  assert.equal(bomb.snapshot().plantProgress,0);
  assert.ok(bomb.snapshot().history.some(event=>event.type==="plant-cancelled"&&event.data.reason==="carrier-eliminated"));
  assert.equal(bomb.startPlant(next,sites[0],1).success,true);
  assert.equal(bomb.snapshot().history.filter(event=>event.type==="plant-started").length,2);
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


test("post-plant defence assigns exactly one defuser and separates cover lanes",()=>{
  const c=new TeamTacticalCoordinator({seed:11,width:100,height:70});
  c.beginRound(roster(),sites,0);
  const site=sites.find(s=>s.id===c.siteId);
  const post=c.assignPostPlant(roster(),site,5);
  const defenders=post.assignments.filter(a=>a.team==="CT");
  assert.equal(defenders.filter(a=>a.task==="defuser").length,1);
  assert.equal(defenders.filter(a=>a.task==="defuse-cover").length,1);
  assert.ok(new Set(defenders.map(a=>a.target.x+":"+a.target.z)).size>=3);
  assert.ok(defenders.every(a=>a.siteId===site.id));
});


test("bomb explodes when the remaining countdown is shorter than defuse time",()=>{
  const bomb=new BombRoundController({bombTimer:2,plantDuration:1,defuseDuration:3});
  bomb.begin({siteId:"B",carrierId:"T-1",now:0});
  const carrier={id:"T-1",team:"T",alive:true,position:{x:50,z:56}};
  bomb.startPlant(carrier,sites[1],0);bomb.tick(1,1);
  const defuser={id:"CT-1",team:"CT",alive:true,position:{x:50,z:56}};
  assert.equal(bomb.startDefuse(defuser,sites[1].position,1).success,true);
  const result=bomb.tick(2,3);
  assert.equal(result.phase,"exploded");
  assert.equal(result.winner,"T");
  assert.equal(result.remaining,0);
});


test("live contact coordination keeps a stable team target through its hysteresis window",()=>{
  const c=new TeamTacticalCoordinator({seed:21,spacing:4,refreshSeconds:2.5});
  const agents=[{id:"bot-1",team:"ally",alive:true},{id:"bot-2",team:"ally",alive:true}];
  c.assignContact(agents,{id:"enemy-A",team:"ally",position:{x:10,z:10}},0);
  const held=c.assignContact(agents,{id:"enemy-B",team:"ally",position:{x:30,z:30}},1);
  assert.equal(held.contactId,"enemy-A");
  const refreshed=c.assignContact(agents,{id:"enemy-B",team:"ally",position:{x:30,z:30}},3);
  assert.equal(refreshed.contactId,"enemy-B");
});


test("contact assignment preserves signed live-world coordinates but bounds sandbox site sectors",()=>{
  const agents=[{id:"ally-1",team:"ally",alive:true},{id:"ally-2",team:"ally",alive:true}];
  const live=new TeamTacticalCoordinator({seed:31,spacing:4});
  const world=live.assignContact(agents,{id:"enemy-live",team:"ally",position:{x:-61,z:-133}},0);
  assert.ok(world.assignments.every(assignment=>assignment.target.x<0&&assignment.target.z<0),"live Babylon world coordinates must not be clamped to sandbox [0,width]/[0,height]");
  const sandbox=new TeamTacticalCoordinator({seed:31,spacing:4,width:100,height:70});
  const local=sandbox.assignContact(agents,{id:"enemy-sandbox",team:"ally",position:{x:50,z:8},siteId:"A",sitePosition:{x:50,z:8}},0);
  assert.ok(local.assignments.every(assignment=>Math.hypot(assignment.target.x-50,assignment.target.z-8)<=10.01));
  assert.ok(local.assignments.every(assignment=>assignment.target.x>=1&&assignment.target.x<=99&&assignment.target.z>=1&&assignment.target.z<=69));
});

test("defensive contact assignment preserves the attacking team bomb carrier",()=>{
  const c=new TeamTacticalCoordinator({seed:42,width:100,height:70});
  const initial=c.beginRound(roster(),sites,0),carrier=initial.assignments.find(a=>a.task==="bomb-carrier").agentId;
  const contact=c.assignContact(roster(),{id:"T-contact",team:"CT",position:{x:50,z:8}},1,true);
  assert.equal(contact.assignments.filter(a=>a.team==="T"&&a.task==="bomb-carrier").length,1);
  assert.equal(contact.assignments.find(a=>a.task==="bomb-carrier")?.agentId,carrier);
  assert.deepEqual(new Set(contact.assignments.filter(a=>a.team==="CT").map(a=>a.task)),new Set(["contact-lead","support-cover","flank"]));
});

test("team commander is elected by role and automatically succeeds after death",()=>{
 const agents=[
  {id:"T-1",team:"T",role:"entry",alive:true,position:{x:10,z:10}},
  {id:"T-2",team:"T",role:"support",alive:true,position:{x:12,z:12}},
  {id:"T-3",team:"T",role:"anchor",alive:true,position:{x:15,z:14}},
  {id:"CT-1",team:"CT",role:"entry",alive:true,position:{x:90,z:10}},
  {id:"CT-2",team:"CT",role:"support",alive:true,position:{x:90,z:56}}
 ];
 const c=new TeamTacticalCoordinator({seed:91,width:100,height:70});
 c.beginRound(agents,sites,0);
 assert.equal(c.getLeader("T"),"T-2");
 assert.equal(c.getLeader("CT"),"CT-2");
 const survivors=agents.filter(a=>a.id!=="T-2");
 c.onDeath("T-2",survivors,sites,1);
 assert.equal(c.getLeader("T"),"T-3");
 assert.notEqual(c.getLeader("T"),c.getLeader("CT"));
 assert.ok(c.snapshot().history.some(event=>event.type==="commander-elected"&&event.leaderId==="T-3"));
});


test("round ends when a team has no surviving agents and its count key is absent",()=>{
  const bomb=new BombRoundController({attackingTeam:"T",defendingTeam:"CT"});
  bomb.begin({siteId:"A",carrierId:"T-1",now:0});
  const result=bomb.tick(.25,.25,{aliveByTeam:{CT:3}});
  assert.equal(result.phase,"eliminated");
  assert.equal(result.winner,"CT");
  assert.equal(result.reason,"attackers-eliminated");
  const reverse=new BombRoundController({attackingTeam:"T",defendingTeam:"CT"});
  reverse.begin({siteId:"B",carrierId:"T-1",now:0});
  const opposite=reverse.tick(.25,.25,{aliveByTeam:{T:2}});
  assert.equal(opposite.phase,"eliminated");
  assert.equal(opposite.winner,"T");
  assert.equal(opposite.reason,"defenders-eliminated");
});


test("CT cannot plant even if incorrectly supplied as the round carrier",()=>{
  const bomb=new BombRoundController({plantDuration:1});
  bomb.begin({siteId:"A",carrierId:"CT-1"});
  const defender={id:"CT-1",team:"CT",alive:true,position:{x:50,z:8}};
  assert.deepEqual(bomb.startPlant(defender,sites[0],0),{success:false,reason:"plant-not-authorized"});
  assert.equal(bomb.snapshot().phase,"attack");
  assert.equal(bomb.snapshot().history.some(event=>event.type==="plant-started"),false);
});


test("demolition controller rejects reversed canonical CT/T attacking sides",()=>{
  assert.throws(()=>new BombRoundController({attackingTeam:"CT",defendingTeam:"T"}),/CT must defend and T must attack/);
});


test("successive rounds vary carrier, squad roles and defender site coverage without losing seeded reproducibility",()=>{
 const agents=roster();
 const coordinator=new TeamTacticalCoordinator({seed:731,width:100,height:70,spacing:6});
 const signatures=[];
 for(let round=0;round<8;round++){
  const plan=coordinator.beginRound(agents,sites,round*10);
  signatures.push(plan.assignments.map(a=>[a.agentId,a.task,a.siteId,Math.round(a.target.x*10),Math.round(a.target.z*10)].join(":")).sort().join("|"));
 }
 assert.ok(new Set(signatures).size>=6,"round planning should not replay one fixed assignment template");
 const replay=new TeamTacticalCoordinator({seed:731,width:100,height:70,spacing:6});
 const replaySignatures=[];
 for(let round=0;round<8;round++)replaySignatures.push(replay.beginRound(agents,sites,round*10).assignments.map(a=>[a.agentId,a.task,a.siteId,Math.round(a.target.x*10),Math.round(a.target.z*10)].join(":")).sort().join("|"));
 assert.deepEqual(replaySignatures,signatures,"the same seed must remain reproducible");
});


test("bomb carrier handoff is optional, one-time, and only allowed in attack phase",()=>{
 const bomb=new BombRoundController({plantDuration:2});
 bomb.begin({siteId:"A",carrierId:"T-1",now:0});
 assert.equal(bomb.transferCarrier("T-2",{now:1,reason:"carrier-under-fire-safer-teammate"}),true);
 assert.equal(bomb.snapshot().carrierId,"T-2");
 assert.equal(bomb.snapshot().carrierTransferCount,1);
 assert.equal(bomb.transferCarrier("T-3",{now:2,reason:"second-handoff"}),false,"a second voluntary handoff in the same round must be rejected");
 assert.equal(bomb.transferCarrier("T-3",{now:3,reason:"carrier-eliminated-succession"}),true,"carrier death succession remains available after voluntary handoff");
 assert.equal(bomb.snapshot().carrierTransferCount,2);
 assert.equal(bomb.snapshot().voluntaryCarrierTransferCount,1);
 assert.equal(bomb.snapshot().history.filter(event=>event.type==="bomb-carrier-transferred").length,2);
});
