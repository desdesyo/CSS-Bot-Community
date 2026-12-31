import test from "node:test";
import assert from "node:assert/strict";
import { TacticalSandbox } from "./world-intelligence-sandbox-core.mjs";
import { createPoisonRiverScenario } from "./world-intelligence-poison-river-scenario.mjs";
import { TeamTacticalCoordinator } from "./world-intelligence-tactical-round.mjs";

const hash=value=>{let h=2166136261;for(const c of String(value))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
const selectedSite=seed=>(hash(String(seed)+":round:1")&1)?"B":"A";

test("Poison River scenario is authored from the accepted map specification",()=>{
  const config=createPoisonRiverScenario(77);
  assert.equal(config.id,"poison-river");
  assert.equal(config.agents.length,10);
  assert.equal(config.agents.filter(a=>a.team==="T").length,5);
  assert.equal(config.agents.filter(a=>a.team==="CT").length,5);
  assert.deepEqual(config.objectives.map(o=>o.id),["A","B"]);
  assert.equal(config.map.source,"POISON_RIVER_SPEC");
  assert.equal(config.map.version,41);
  assert.ok(config.obstacles.some(o=>o.id==="poison-river-water"));
  assert.ok(config.obstacles.some(o=>o.id==="river-bank-barrier-0"));
  assert.deepEqual(Object.keys(config.map.crossings),["bridge","containers","tunnel"]);
  assert.deepEqual(config.roundOptions,{bombTimer:45,plantDuration:3.2,defuseDuration:5,plantRadius:4.5,defuseRadius:3.5,spacing:4.5,refreshSeconds:2.5});
});

test("both attack sites are selected with a reproducible 50/50 distribution",()=>{
  let a=0,b=0;
  for(let seed=0;seed<1000;seed++){
    const expected=selectedSite(seed);
    const config=createPoisonRiverScenario(seed);
    const sim=new TacticalSandbox({...config,autoEvents:false});
    assert.equal(sim.snapshot().round.siteId,expected);
    if(expected==="A")a++;else b++;
  }
  assert.ok(a>400&&a<600);
  assert.ok(b>400&&b<600);
});

test("T-to-B and CT-to-A routes cross only at authored Poison River corridors",()=>{
  const config=createPoisonRiverScenario(1),sim=new TacticalSandbox({...config,autoEvents:false});
  const t=config.map.spawnAnchors.T,ct=config.map.spawnAnchors.CT;
  const siteA=config.map.objectives.A,siteB=config.map.objectives.B;
  const allowed=Object.values(config.map.crossings).map(p=>p.x);
  const assertCrossing=(route,label)=>{
    const crossingPoints=route.filter(p=>p.z>=29.25&&p.z<=34.75);
    assert.ok(crossingPoints.length>0,label+" must cross the river");
    for(const p of crossingPoints)assert.ok(allowed.some(x=>Math.abs(x-p.x)<=4.5),label+" crossed outside a designed corridor at "+JSON.stringify(p));
  };
  assertCrossing(sim.findPath(t,siteB), "T-to-B");
  assertCrossing(sim.findPath(ct,siteA), "CT-to-A");
  assert.ok(sim.findPath(t,siteA).length>0,"T-to-A short route must remain open");
  assert.ok(sim.findPath(ct,siteB).length>0,"CT-to-B short route must remain open");
});

test("complete autonomous Poison River rounds terminate for both A and B",()=>{
  const seeds=[];
  for(let seed=0;seed<100&&seeds.length<4;seed++){
    const site=selectedSite(seed);
    if(!seeds.some(x=>x.site===site))seeds.push({seed,site});
    else if(seeds.filter(x=>x.site===site).length<2)seeds.push({seed,site});
  }
  assert.equal(seeds.length,4);
  for(const entry of seeds){
    const config=createPoisonRiverScenario(entry.seed);
    const sim=new TacticalSandbox({...config,autoEvents:false,autoRestartRounds:false});
    assert.equal(sim.snapshot().round.siteId,entry.site);
    sim.start();
    sim.advance(110,{maxSteps:600,stepSeconds:.25});
    const result=sim.snapshot();
    assert.ok(["defused","exploded","eliminated"].includes(result.round.phase),
      "seed "+entry.seed+" ("+entry.site+") did not terminate: "+JSON.stringify({time:result.time,phase:result.round.phase,alive:result.agents.filter(a=>a.alive).map(a=>({id:a.id,task:a.teamTask,action:a.lastAction,stuck:a.navStuckTime,failures:a.navFailureCount,position:a.position,target:a.navTarget})),events:result.events.slice(-12)}));
    assert.equal(result.running,false);
    assert.ok(result.events.some(e=>["bomb-planted","round-ended"].includes(e.type)));
  }
});

test("round coordinator assigns one carrier and a split CT preparation plan",()=>{
  const config=createPoisonRiverScenario(123),sim=new TacticalSandbox({...config,autoEvents:false});
  const round=sim.snapshot().round;
  assert.equal(round.assignments.filter(a=>a.team==="T"&&a.task==="bomb-carrier").length,1);
  assert.equal(new Set(round.assignments.filter(a=>a.team==="T").map(a=>a.siteId)).size,1);
  assert.deepEqual(new Set(round.assignments.filter(a=>a.team==="CT").map(a=>a.siteId)),new Set(["A","B"]));
  for(const assignment of round.assignments){const agent=sim.agents.get(assignment.agentId);assert.ok(sim.findPath(agent.position,assignment.target).length>0,"unreachable team assignment "+assignment.agentId+" → "+JSON.stringify(assignment.target));}
  assert.equal(new TeamTacticalCoordinator({seed:123}).chooseSite(sim.objectives,1).id,round.siteId);
});


test("carrier death transfers both round authority and squad assignment",()=>{
  const config=createPoisonRiverScenario(91),sim=new TacticalSandbox({...config,autoEvents:false});
  const previous=sim.roundController.carrierId;
  sim.trigger("remove-agent",{agentId:previous});
  sim.start();sim.step(.25);
  const next=sim.roundController.carrierId;
  const carriers=sim.coordinator.snapshot().assignments.filter(a=>a.team==="T"&&a.task==="bomb-carrier");
  assert.notEqual(next,previous);
  assert.equal(carriers.length,1);
  assert.equal(carriers[0].agentId,next);
  assert.equal(sim.agents.get(next).alive,true);
});


test("immediate visible contact overrides a stale squad-movement proposal",()=>{
  const config=createPoisonRiverScenario(99),sim=new TacticalSandbox({...config,autoEvents:false});
  const defender=sim.agents.get("CT-01"),attacker=sim.agents.get("T-01"),leader=sim.agents.get("CT-02");
  defender.position={x:45,z:20};attacker.position={x:53,z:20};leader.position={x:80,z:60};
  defender.sightRadius=30;attacker.sightRadius=30;defender.ammo=30;
  sim.runtime.decide(leader.id,{now:0,candidates:[{id:"leader-hold",action:"team-move",goalId:"A",target:{x:70,z:16},scores:{objective:1,route:1,role:1,coordination:1,commitment:1}}]});
  sim.start();sim.step(.25);
  const intent=sim.runtime.getAgent(defender.id).lastDecision;
  assert.ok(["engage","throw-grenade"].includes(intent.action),"the brain should independently choose a direct or safe ordnance response");
  assert.equal(intent.teamResponse,"independent");
  assert.ok(intent.reasonCodes.includes("brain-generated-threat-response")||intent.reasonCodes.includes("brain-generated-ordnance-choice"));
});

test("visible enemy outside weapon range causes an advance instead of passive site holding",()=>{
  const sim=new TacticalSandbox({seed:100,width:100,height:64,autoEvents:false,roundMode:"demolition",
    agents:[{id:"CT-1",team:"CT",role:"entry",weapon:"smg",position:{x:20,z:20},sightRadius:40,speed:0},{id:"T-1",team:"T",position:{x:48,z:20},sightRadius:40,speed:0}],
    objectives:[{id:"A",position:{x:20,z:8}},{id:"B",position:{x:80,z:56}}]});
  const defender=sim.agents.get("CT-1"),target=sim.agents.get("T-1");
  assert.equal(sim.visible(defender,target),true);
  const visible=sim.observe();assert.ok(visible.get(defender.id).includes(target.id));
  const candidates=sim.candidates(defender,visible.get(defender.id));
  const advance=candidates.find(c=>c.reasonCodes?.includes("contact-outside-effective-range"));
  assert.ok(advance);
  assert.equal(advance.action,"team-move");
  assert.equal(advance.goalId,target.id);
});


test("removing a defuser cancels the interaction instead of allowing a dead agent to finish",()=>{
  const config=createPoisonRiverScenario(111),sim=new TacticalSandbox({...config,autoEvents:false});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId);
  const carrier=sim.agents.get(sim.roundController.carrierId),defender=sim.agents.get("CT-01");
  carrier.position={...site.position};defender.position={...site.position};
  assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
  sim.roundController.tick(3.2,3.2);
  assert.equal(sim.roundController.phase,"planted");
  assert.equal(sim.roundController.startDefuse(defender,site.position,3.2).success,true);
  assert.equal(sim.roundController.phase,"defusing");
  sim.trigger("remove-agent",{agentId:defender.id});
  assert.equal(sim.roundController.phase,"planted");
  assert.equal(sim.roundController.defuserId,null);
  assert.equal(sim.roundController.defuseProgress,0);
});


test("confirmed bomb sighting supersedes the stale plant-sound investigation lead",()=>{
  const sim=new TacticalSandbox({seed:112,width:100,height:64,autoEvents:false,roundMode:"demolition",
    roundOptions:{plantDuration:.25,defuseRadius:5},
    agents:[{id:"T-carrier",team:"T",position:{x:50,z:8},sightRadius:6,speed:0},{id:"CT-defuser",team:"CT",position:{x:50,z:18},sightRadius:6,speed:0}],
    objectives:[{id:"A",position:{x:50,z:8}},{id:"B",position:{x:50,z:56}}]});
  const site=sim.objectives.find(o=>o.id===sim.roundController.siteId),carrier=sim.agents.get("T-carrier"),defender=sim.agents.get("CT-defuser");
  const side=site.id==="A"?1:-1;carrier.position={...site.position};defender.position={x:site.position.x,z:site.position.z+side*10};
  assert.equal(sim.roundController.startPlant(carrier,site,0).success,true);
  sim.roundController.tick(.25,.25);sim.time=.25;sim.roundController.device.position={...site.position};
  sim.trigger("sound-event",{soundType:"plant",position:site.position});sim.observe();
  assert.ok(sim.runtime.getAgent(defender.id).memory.recent(sim.time,{kind:"sound-contact"}).some(e=>e.claim==="possible-objective-interaction-nearby"));
  carrier.alive=false;defender.position={x:site.position.x,z:site.position.z+side*2};sim.observe();
  assert.ok(sim.runtime.getAgent(defender.id).belief("bomb","bomb-planted-at-site"));
  sim.coordinator.assignPostPlant([...sim.agents.values()],site,sim.time,[defender.id]);sim.applyTeamAssignments();
  const candidates=sim.candidates(defender,[]);
  assert.ok(candidates.some(c=>c.action==="defuse"));
  assert.ok(!candidates.some(c=>c.reasonCodes?.includes("sound-only-evidence")));
});
