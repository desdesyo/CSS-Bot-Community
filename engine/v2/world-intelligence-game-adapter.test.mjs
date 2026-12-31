import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { WorldIntelligenceGameAdapter } from "./world-intelligence-game-adapter.mjs";
import { selectSquadSuppressionTarget } from "./bot-suppression.mjs";

const bot=(id,team,x,z,role="entry")=>({id,team,role,alive:true,root:{position:{x,z}},lastThreatPosition:null,lastThreatAt:0,lastThreatId:null});

test("live adapter registers game bots and lets the shared brain choose among visible targets",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:42});
  const bots=[bot(1,"ally",0,0),bot(2,"enemy",5,0),bot(3,"enemy",12,0)];
  adapter.beginFrame(bots,0);
  const visible=bots.slice(1).map(target=>({kind:"bot",bot:target,position:target.root.position}));
  const decision=adapter.selectVisibleTarget(bots[0],visible,bots,0);
  assert.equal(decision.target.bot.id,2);
  assert.equal(decision.intent.goalId,"bot-2");
  assert.equal(adapter.runtime.getAgent("bot-1").lastDecision.action,"engage");
});

test("visible reports reach same-team game bots after deterministic latency",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:7,reportLatency:.18,reportTtl:2});
  const ally=bot(1,"ally",0,0),recipient=bot(2,"ally",0,8),enemy=bot(3,"enemy",6,0),enemyAlly=bot(4,"enemy",8,8);
  const bots=[ally,recipient,enemy,enemyAlly];
  adapter.beginFrame(bots,0);
  adapter.selectVisibleTarget(ally,[{kind:"bot",bot:enemy,position:enemy.root.position}],bots,0);
  assert.equal(adapter.beginFrame(bots,.1).delivered,0);
  assert.equal(adapter.beginFrame(bots,.2).delivered,1);
  assert.deepEqual(recipient.lastThreatPosition,{x:6,y:0,z:0});
  assert.equal(recipient.lastThreatId,"bot-3");
  assert.equal(enemyAlly.lastThreatPosition,null);
  assert.deepEqual(adapter.runtime.getAgent("bot-2").belief("bot-3","ally-reported-enemy").position,{x:6,z:0});
});

test("game adapter never gives an agent hidden contacts it did not observe or receive",()=>{
  const adapter=new WorldIntelligenceGameAdapter();
  const ally=bot(1,"ally",0,0),visible=bot(2,"enemy",5,0),hidden=bot(3,"enemy",80,80),bots=[ally,visible,hidden];
  adapter.beginFrame(bots,0);
  adapter.selectVisibleTarget(ally,[{kind:"bot",bot:visible,position:visible.root.position}],bots,0);
  const brain=adapter.runtime.getAgent("bot-1");
  assert.ok(brain.belief("bot-2","enemy-visible"));
  assert.equal(brain.belief("bot-3","enemy-visible"),null);
});

test("target selection is deterministic for the same seed and visible world",()=>{
  const run=()=>{
    const adapter=new WorldIntelligenceGameAdapter({seed:99});
    const bots=[bot(1,"ally",0,0),bot(2,"enemy",7,1),bot(3,"enemy",7,-1)];
    adapter.beginFrame(bots,0);
    return adapter.selectVisibleTarget(bots[0],bots.slice(1).map(target=>({kind:"bot",bot:target,position:target.root.position})),bots,0).intent.goalId;
  };
  assert.equal(run(),run());
});

test("game adapter rejects backward simulation time and resets its brain roster",()=>{
  const adapter=new WorldIntelligenceGameAdapter();
  adapter.beginFrame([bot(1,"ally",0,0)],1);
  assert.throws(()=>adapter.beginFrame([],0),/monotonic/);
  adapter.reset();
  assert.equal(adapter.runtime.getAgent("bot-1"),null);
});


test("live game learning transfers across map-specific bot IDs and survives adapter reset",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:177});
  adapter.beginFrame([bot(1,"CT",0,0,"anchor")],0);
  const first=adapter.runtime.getAgent("bot-1");
  first.learnFromFeedback("engage",1,"verified-live-game-outcome",1,{role:"anchor",task:"autonomous-combat"});
  const expected=first.learningBias("engage",{role:"anchor",task:"another-map"});
  assert.ok(expected>0,"the first bot should acquire a measurable role policy preference");
  adapter.reset();
  const saved=adapter.exportLearningState();
  const reloaded=new WorldIntelligenceGameAdapter({seed:177,learningState:saved});
  reloaded.beginFrame([bot(99,"CT",50,50,"anchor")],2);
  const transferred=reloaded.runtime.getAgent("bot-99");
  assert.equal(transferred.learningBias("engage",{role:"anchor",task:"another-map"}),expected);
  assert.equal(reloaded.learningSummary().agents,1,"the live adapter should persist one shared role profile, not map-specific bot profiles");
});

test("Babylon game loop delegates visible target choice to the shared brain adapter",async()=>{
  const engine=await readFile(new URL("./engine.js",import.meta.url),"utf8");
  assert.match(engine,/WorldIntelligenceGameAdapter/);
  assert.match(engine,/worldIntelligenceGameAdapter\.beginFrame\(state\.bots,now\/1000\)/);
  assert.match(engine,/worldIntelligenceGameAdapter\.selectVisibleTarget\(bot,visibleCandidates,state\.bots,now\/1000\)/);
  assert.match(engine,/bot-world-intelligence-target/);
  assert.match(engine,/bot-world-intelligence-team-shadow/);
  assert.match(engine,/bot-world-intelligence-shadow-sample/);
  assert.match(engine,/distanceToAssignedTarget/);
  assert.match(engine,/legacyNavAlignment/);
  assert.match(engine,/testWorldIntelligenceShadow/);
  assert.match(engine,/worldIntelligenceGameAdapter\.reset\(\)/);
});


test("live AgentBrain chooses engagement, cover and suppression from current evidence",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:11});
  const ally=bot(1,"ally",0,0),enemy=bot(2,"enemy",15,0),bots=[ally,enemy];
  adapter.beginFrame(bots,0);
  const contact={kind:"bot",bot:enemy,position:enemy.root.position};
  adapter.selectVisibleTarget(ally,[contact],bots,0);
  const approach=adapter.selectTacticalAction(ally,{chosen:contact,chosenDistance:15,combatPlan:{mode:"approach",goal:{x:10,z:0}},bots,now:0});
  assert.equal(approach.action,"engage");
  assert.ok(approach.reasonCodes.includes("direct-evidence-engagement"));
  const cover=adapter.selectTacticalAction(ally,{chosen:contact,chosenDistance:15,combatPlan:{mode:"engage"},coverPlan:{id:"sandbag",x:2,z:0},bots,now:0});
  assert.equal(cover.action,"take-cover");
  const suppress=adapter.selectTacticalAction(ally,{chosen:{kind:"suppression",threatId:"bot-2",position:{x:15,z:0}},chosenDistance:15,combatPlan:null,bots,now:0});
  assert.equal(suppress.action,"engage","direct visual evidence should override a stale suppression suggestion");
});


test("live visual contact becomes a short-lived last-known target for squad suppression",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:17});
  const ally=bot(1,"ally",0,0),enemy=bot(2,"enemy",6,0),bots=[ally,enemy];
  adapter.beginFrame(bots,0);
  adapter.selectVisibleTarget(ally,[{kind:"bot",bot:enemy,position:enemy.root.position}],bots,0);
  const report=selectSquadSuppressionTarget({bot:{id:1,team:"ally",position:{x:0,z:0}},teammates:[ally],now:100,maxAge:2400,maxDistance:24});
  assert.equal(report.threatId,"bot-2");
  assert.deepEqual(report.position,{x:6,y:0,z:0});
  assert.equal(selectSquadSuppressionTarget({bot:{id:1,team:"ally",position:{x:0,z:0}},teammates:[ally],now:3000,maxAge:2400,maxDistance:24}),null);
});


test("live adapter exposes team-separated shadow contact tasks without crossing teams",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:31});
  const a1=bot(1,"ally",0,0,"entry"),a2=bot(2,"ally",0,8,"support"),a3=bot(3,"ally",0,16,"anchor");
  const e1=bot(4,"enemy",8,0),e2=bot(5,"enemy",12,0),bots=[a1,a2,a3,e1,e2];
  adapter.beginFrame(bots,0);
  const c1=adapter.selectVisibleTarget(a1,[{kind:"bot",bot:e1,position:e1.root.position}],bots,0);
  const c2=adapter.selectVisibleTarget(a2,[{kind:"bot",bot:e1,position:e1.root.position}],bots,0);
  const c3=adapter.selectVisibleTarget(a3,[{kind:"bot",bot:e1,position:e1.root.position}],bots,0);
  const enemyPlan=adapter.selectVisibleTarget(e1,[{kind:"bot",bot:a1,position:a1.root.position}],bots,0);
  assert.equal(adapter.teamCoordinators.get("ally").getLeader("ally"),"bot-2");
  assert.equal(adapter.teamCoordinators.get("enemy").getLeader("enemy"),"bot-4");
  assert.equal(c1.teamAssignment.task,"contact-lead");
  assert.equal(c2.teamAssignment.task,"support-cover");
  assert.equal(c3.teamAssignment.task,"flank");
  assert.equal(enemyPlan.teamAssignment.task,"contact-lead");
  assert.equal(c1.teamAssignment.siteId,"bot-4");
  assert.equal(enemyPlan.teamAssignment.siteId,"bot-1");
  assert.ok(new Set([c1.teamAssignment,c2.teamAssignment,c3.teamAssignment].map(a=>a.target.x+":"+a.target.z)).size===3);
});


test("live game contact assignments do not pull remote teammates across the map",()=>{
  const adapter=new WorldIntelligenceGameAdapter({seed:32});
  const observer=bot(1,"CT",-61,-133,"entry"),local=bot(2,"CT",-53,-133,"support"),remote=bot(3,"CT",82,58,"anchor"),enemy=bot(4,"T",-51,-133);
  const bots=[observer,local,remote,enemy];adapter.beginFrame(bots,0);
  const result=adapter.selectVisibleTarget(observer,[{kind:"bot",bot:enemy,position:enemy.root.position}],bots,0);
  const coordinator=adapter.teamCoordinators.get("CT");
  assert.equal(result.teamAssignment.task,"contact-lead");
  assert.ok(result.teamAssignment.target.x<0&&result.teamAssignment.target.z<0,"live game assignments must preserve signed world coordinates");
  assert.ok(coordinator.get("bot-2"),"nearby teammates should coordinate around the visible contact");
  assert.equal(coordinator.get("bot-3"),null,"remote teammates must retain their current position instead of chasing a contact across the map");
  adapter.beginFrame(bots,.25);
  assert.ok(adapter.runtime.getAgent("bot-3").belief("bot-4","ally-reported-enemy"),"radio knowledge may still reach remote teammates without forcing movement");
});

test("live shadow commander succession is refreshed on the next game frame",()=>{
 const adapter=new WorldIntelligenceGameAdapter({seed:37});
 const a1=bot(1,"ally",0,0,"entry"),a2=bot(2,"ally",0,8,"support"),a3=bot(3,"ally",0,16,"anchor");
 const enemy=bot(4,"enemy",8,0),bots=[a1,a2,a3,enemy];
 adapter.beginFrame(bots,0);
 adapter.selectVisibleTarget(a1,[{kind:"bot",bot:enemy,position:enemy.root.position}],bots,0);
 assert.equal(adapter.teamCoordinators.get("ally").getLeader("ally"),"bot-2");
 a2.alive=false;adapter.beginFrame(bots,1);
 assert.equal(adapter.teamCoordinators.get("ally").getLeader("ally"),"bot-3");
});

test("live game policy learns from measured damage after the action executes",()=>{
 const adapter=new WorldIntelligenceGameAdapter({seed:141});
 const ally=bot(1,"ally",0,0),enemy=bot(2,"enemy",5,0),bots=[ally,enemy];
 ally.health=100;ally.maxHealth=100;ally.ammo=30;ally.magazine=30;
 enemy.health=100;enemy.maxHealth=100;
 adapter.beginFrame(bots,0);
 const contact={kind:"bot",bot:enemy,position:enemy.root.position};
 const preview=adapter.selectVisibleTarget(ally,[contact],bots,0);
 assert.equal(adapter.runtime.getAgent("bot-1").pendingIntents.size,0,"target preview must not remain as an unresolved action");
 const intent=adapter.selectTacticalAction(ally,{chosen:contact,chosenDistance:5,combatPlan:{mode:"engage"},bots,now:0});
 assert.equal(intent.action,"engage");
 assert.equal(adapter.pendingOutcomes.size,1);
 adapter.selectTacticalAction(ally,{chosen:contact,chosenDistance:5,combatPlan:{mode:"engage"},bots,now:.1});
 assert.equal(adapter.runtime.getAgent("bot-1").pendingIntents.size,1,"superseded frame decisions must not accumulate unresolved intents");
 enemy.health=70;ally.ammo=29;
 adapter.beginFrame(bots,.5);
 assert.equal(adapter.pendingOutcomes.size,0);
 const actions=adapter.runtime.getAgent("bot-1").learningSnapshot().actions;
 assert.ok(Object.entries(actions).some(([key,value])=>key.startsWith("feature::engage::")&&value.value>0),
   "measured target damage should update a transferable state-feature policy");
});

test("live adapter does not award success for an unproductive action before its observation window closes",()=>{
 const adapter=new WorldIntelligenceGameAdapter({seed:142});
 const ally=bot(1,"ally",0,0),enemy=bot(2,"enemy",5,0),bots=[ally,enemy];
 ally.health=100;ally.maxHealth=100;ally.ammo=30;ally.magazine=30;enemy.health=100;enemy.maxHealth=100;
 adapter.beginFrame(bots,0);
 const contact={kind:"bot",bot:enemy,position:enemy.root.position};
 adapter.selectVisibleTarget(ally,[contact],bots,0);
 adapter.selectTacticalAction(ally,{chosen:contact,chosenDistance:5,combatPlan:{mode:"engage"},bots,now:0});
 adapter.beginFrame(bots,.5);
 assert.equal(adapter.pendingOutcomes.size,1);
 assert.equal(adapter.runtime.getAgent("bot-1").learning.samples,0,"no measurable result must not be recorded as an automatic success");
 adapter.beginFrame(bots,1.3);
 assert.equal(adapter.pendingOutcomes.size,0);
 const policy=Object.entries(adapter.runtime.getAgent("bot-1").learningSnapshot().actions);
 assert.ok(policy.some(([key,value])=>key.startsWith("feature::engage::")&&value.value<0),"a stalled engagement should teach a transferable negative lesson");
});

test("live brain suppresses a threat when it exists only as uncertain ally-reported evidence",()=>{
 const adapter=new WorldIntelligenceGameAdapter({seed:143});
 const ally=bot(1,"ally",0,0),enemy=bot(2,"enemy",15,0),bots=[ally,enemy];
 ally.health=100;ally.maxHealth=100;ally.ammo=30;ally.magazine=30;
 adapter.beginFrame(bots,0);
 adapter.runtime.getAgent("bot-1").ingestEvidence({evidenceId:"ally-contact",kind:"ally-contact-report",observerId:"bot-1",sourceId:"bot-2",receivedAt:0,observedAt:0,confidence:.7,subjectId:"enemy",claim:"ally-reported-enemy",position:{x:15,z:0}},0);
 const intent=adapter.selectTacticalAction(ally,{chosen:{kind:"suppression",threatId:"enemy",position:{x:15,z:0}},chosenDistance:15,combatPlan:null,bots,now:0});
 assert.equal(intent.action,"suppress");
 assert.ok(intent.reasonCodes.includes("brain-generated-goal"));
});
