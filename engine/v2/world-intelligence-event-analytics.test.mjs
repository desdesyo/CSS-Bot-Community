import test from "node:test";
import assert from "node:assert/strict";
import {SandboxEventAnalytics,EVENT_CATALOG,EVENT_NOVELTY_ROUND_LIMIT} from "./world-intelligence-event-analytics.mjs";

function memoryStorage(){const data=new Map();return{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};}
function round(analytics,n,{action="engage",agentId="T-01",reason="visible-contact",winner="T"}={}){
 analytics.ingest({type:"round-started",time:n*100,data:{roundNumber:n}});
 analytics.ingest({type:"agent-decision",time:n*100,data:{agentId,success:true,intent:{action,goalId:"attack-position:T-01",reasonCodes:[reason]}}});
 return analytics.ingest({type:"round-ended",time:n*100+10,data:{roundNumber:n,winner,reason:"eliminated"}});
}

test("catalog is broad and descriptive but never generates or executes events",()=>{
 assert.ok(EVENT_CATALOG.length>=70);
 assert.ok(EVENT_CATALOG.some(item=>item.id==="carrier-handoff"));
 assert.ok(EVENT_CATALOG.some(item=>item.id==="knowledge-boundary"));
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 assert.equal(analytics.report().totalEvents,0);
 assert.equal(analytics.report().roundsObserved,0);
});

test("agent identity and coordinates do not create false novelty",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 round(analytics,1,{agentId:"T-01"});
 let report=round(analytics,2,{agentId:"T-07"});
 assert.equal(report.noNoveltyRounds,1);
 report=round(analytics,3,{agentId:"T-04"});
 assert.equal(report.noNoveltyRounds,2);
 assert.equal(report.distinctSignatures,3);
});

test("new action/context signature resets consecutive no-novelty rounds",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 round(analytics,1);
 let report=round(analytics,2);
 assert.equal(report.noNoveltyRounds,1);
 report=round(analytics,3,{action:"retreat",reason:"self-preservation-priority"});
 assert.equal(report.noNoveltyRounds,0);
 assert.equal(report.saturated,false);
});

test("50 consecutive completed rounds without novelty mark preliminary saturation",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 for(let n=1;n<=EVENT_NOVELTY_ROUND_LIMIT+1;n++)var report=round(analytics,n);
 assert.equal(report.roundsObserved,EVENT_NOVELTY_ROUND_LIMIT+1);
 assert.equal(report.noNoveltyRounds,EVENT_NOVELTY_ROUND_LIMIT);
 assert.equal(report.saturated,true);
});

test("analytics aggregates persist and reload without changing the learning store",()=>{
 const storage=memoryStorage(),analytics=new SandboxEventAnalytics({storage});
 const report=round(analytics,1);
 const restored=new SandboxEventAnalytics({storage});
 assert.equal(restored.report().roundsObserved,1);
 assert.equal(restored.report().distinctSignatures,report.distinctSignatures);
 assert.equal(storage.getItem("solo.wg.policy-learning.v1"),null);
});

test("new ordered tactical event motifs count as novelty even when individual events are familiar",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 const send=(n,types)=>{analytics.ingest({type:"round-started",data:{roundNumber:n}});for(const type of types)analytics.ingest({type,data:{agentId:"T-01",success:true,intent:{action:"engage",goalId:"contact"}}});return analytics.ingest({type:"round-ended",data:{roundNumber:n,winner:"T",reason:"eliminated"}});};
 send(1,["agent-decision","weapon-fired","weapon-hit"]);
 const report=send(2,["agent-decision","weapon-hit","weapon-fired"]);
 assert.equal(report.noNoveltyRounds,0);
 assert.ok(report.distinctMotifs>=4);
 assert.equal(report.roundsObserved,2);
});

test("generic agent decisions do not falsely mark specific tactics as observed",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 round(analytics,1,{action:"engage"});
 assert.ok(analytics.report().unobservedConcepts.some(item=>item.id==="retreat"));
 round(analytics,2,{action:"retreat"});
 assert.ok(analytics.report().observedConcepts.some(item=>item.id==="retreat"));
});

test("reused round numbers after a match reset do not manufacture novelty",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 round(analytics,1);
 const report=round(analytics,1);
 assert.equal(report.noNoveltyRounds,1);
 assert.equal(report.roundsObserved,2);
});

test("existing learning round history is analyzed separately from live-event novelty",()=>{
 const analytics=new SandboxEventAnalytics({storage:memoryStorage()});
 const report=analytics.ingestLearningExport({roundHistory:[
  {roundNumber:1,winner:"CT",reason:"eliminated",siteId:"A",plantCompleted:false,defuseCompleted:false,actions:[{action:"retreat",context:{role:"scout",task:"survival"},attempts:3,successes:2,failures:1,damage:12}]},
  {roundNumber:2,winner:"T",reason:"bomb-exploded",siteId:"B",plantCompleted:true,defuseCompleted:false,actions:[{action:"retreat",context:{role:"scout",task:"survival"},attempts:2,successes:1,failures:1,damage:5},{action:"defuse",context:{role:"support",task:"bomb-response"},attempts:1,successes:1,failures:0,damage:0}]}
 ],strategyMemory:{rounds:2,lastSiteId:"B",sites:{A:{success:0,failure:1,samples:1},B:{success:1,failure:0,samples:1}}}});
 assert.equal(report.learningHistory.rounds,2);
 assert.equal(report.learningHistory.actionContexts,2);
 assert.equal(report.learningHistory.actions.find(item=>item.action==="retreat").attempts,5);
 assert.equal(report.learningHistory.outcomes.plantsCompleted,1);
 assert.equal(report.learningHistory.outcomes.sites.B,1);
 assert.equal(report.learningHistory.strategyMemory.sites.find(item=>item.siteId==="B").samples,1);
 assert.equal(report.roundsObserved,0,"learning aggregates must not masquerade as raw event rounds");
});
