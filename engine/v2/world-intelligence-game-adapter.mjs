import { GameBrainRuntime, createEvidenceRecord } from "./world-intelligence-core.mjs";
import { TeamTacticalCoordinator } from "./world-intelligence-tactical-round.mjs";

const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
const botAgentId=bot=>"bot-"+String(bot.id);
const targetId=target=>target.kind==="player"?"player":botAgentId(target.bot);

export class WorldIntelligenceGameAdapter {
  constructor({seed=20261230,reportLatency=.18,reportTtl=2.4}={}) {
    if(!Number.isFinite(reportLatency)||reportLatency<0||!Number.isFinite(reportTtl)||reportTtl<=0)throw new RangeError("game adapter communication timing is invalid");
    this.seed=seed;this.reportLatency=reportLatency;this.reportTtl=reportTtl;this.reset();
  }
  reset() {
    this.runtime=new GameBrainRuntime({seed:this.seed});
    this.teamCoordinators=new Map();
    this.bots=new Map();this.lastObserved=new Map();this.lastShared=new Map();this.evidenceSequence=0;this.lastFrameTime=-Infinity;
  }
  syncBots(bots=[]) {
    for(const bot of bots) {
      const id=botAgentId(bot);
      this.bots.set(id,bot);
      if(!this.runtime.getAgent(id))this.runtime.registerAgent({id,team:bot.team});
    }
  }
  beginFrame(bots=[],now=0) {
    if(!Number.isFinite(now)||now<this.lastFrameTime)throw new RangeError("game adapter time must be monotonic");
    this.lastFrameTime=now;this.syncBots(bots);
    for(const [team,coordinator] of this.teamCoordinators)coordinator.electLeaders(bots.filter(bot=>bot.alive&&bot.team===team).map(bot=>({id:botAgentId(bot),team:bot.team,role:bot.role,alive:bot.alive})),now);
    const delivered=this.runtime.communication.deliver(now);
    for(const message of delivered) {
      const payload=message.payload,recipient=this.bots.get(message.recipientId);
      const accepted=this.runtime.ingest(message.recipientId,createEvidenceRecord({
        evidenceId:"game-relay:"+message.messageId+":"+message.recipientId,
        kind:"visual-contact",observerId:message.recipientId,recipientId:message.recipientId,
        sourceId:message.senderId,observedAt:payload.observedAt,receivedAt:now,
        confidence:payload.confidence,subjectId:payload.subjectId,claim:"ally-reported-enemy",
        position:payload.position,parentEvidenceId:message.originalMessageId,
        relayChain:[message.senderId],expiresAt:message.expiresAt
      }),now);
      if(accepted.accepted&&recipient) {
        recipient.lastThreatPosition={x:payload.position.x,y:0,z:payload.position.z};
        recipient.lastThreatAt=now*1000;recipient.lastThreatId=payload.subjectId;
        recipient.lastThreatSourceId=message.senderId;
      }
    }
    return {delivered:delivered.length};
  }
  observeVisibleContacts(bot,visibleTargets,bots,now) {
    const observerId=botAgentId(bot);
    for(const target of visibleTargets) {
      const subjectId=targetId(target),position={x:target.position.x,z:target.position.z},key=observerId+":"+subjectId;
      const lastObserved=this.lastObserved.get(key)??-Infinity;
      if(now-lastObserved>=.55) {
        this.runtime.ingest(observerId,createEvidenceRecord({
          evidenceId:"game-visual:"+(++this.evidenceSequence),kind:"visual-contact",
          observerId,sourceId:observerId,observedAt:now,receivedAt:now,confidence:1,
          subjectId,claim:"enemy-visible",position
        }),now);
        this.lastObserved.set(key,now);
      }
      const lastShared=this.lastShared.get(key)??-Infinity;
      const recipients=bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id).map(botAgentId);
      if(recipients.length&&now-lastShared>=1.1) {
        const sent=this.runtime.communication.send({
          senderId:observerId,recipientIds:recipients,sentAt:now,latencyMs:this.reportLatency,
          ttlMs:this.reportTtl,payload:{kind:"visual-contact",subjectId,position,observedAt:now,confidence:.82}
        });
        if(sent.accepted)this.lastShared.set(key,now);
      }
    }
  }
  selectTacticalAction(bot,{chosen,chosenDistance,combatPlan,coverPlan=null,bots=[],now}) {
    if(!chosen||!Number.isFinite(chosenDistance)||!Number.isFinite(now))return null;
    const observerId=botAgentId(bot),role=String(bot.role||"");
    const roleProfile=role==="support"?{engage:.72,approach:.82,reposition:.8,cover:.85,suppress:1}
      :role==="roamer"?{engage:.85,approach:1,reposition:.75,cover:.55,suppress:.72}
      :role.includes("anchor")?{engage:.78,approach:.65,reposition:.9,cover:1,suppress:.82}
      :{engage:1,approach:.92,reposition:.72,cover:.68,suppress:.7};
    const candidates=[];
    if(chosen.kind==="suppression") {
      candidates.push({id:"suppress:"+String(chosen.threatId||"reported-threat"),action:"suppress",goalId:String(chosen.threatId||"reported-threat"),target:{x:chosen.position.x,z:chosen.position.z},
        scores:{information:.95,coordination:.95,threat:.8,resources:.85,survival:.7,role:roleProfile.suppress,commitment:.8},
        reasonCodes:["teammate-last-known-threat","suppressive-fire","role:"+role]});
    } else {
      const id=targetId(chosen),position={x:chosen.position.x,z:chosen.position.z};
      if(combatPlan?.mode==="approach")candidates.push({id:"approach:"+id,action:"approach",goalId:id,target:combatPlan.goal,
        scores:{route:1,survival:.78,threat:.72,role:roleProfile.approach,commitment:.95,objective:.55},
        reasonCodes:["preferred-combat-distance","route-to-contact","role:"+role]});
      else if(combatPlan?.mode==="reposition")candidates.push({id:"reposition:"+id,action:"reposition",goalId:id,target:combatPlan.goal,
        scores:{route:.85,survival:.9,threat:.72,role:roleProfile.reposition,commitment:.75},
        reasonCodes:["reposition-for-engagement","survival-distance","role:"+role]});
      else candidates.push({id:"engage:"+id,action:"engage",goalId:id,target:position,urgent:true,
        scores:{threat:.95,information:.75,survival:.62,role:roleProfile.engage,coordination:.7,commitment:.9,route:.6},
        reasonCodes:["visible-contact","inside-preferred-combat-distance","role:"+role]});
      if(coverPlan)candidates.push({id:"take-cover:"+String(coverPlan.id),action:"take-cover",goalId:String(coverPlan.id),target:{x:coverPlan.x,z:coverPlan.z},urgent:true,
        scores:{survival:1,threat:.95,route:.9,role:roleProfile.cover,coordination:.9,commitment:1},
        reasonCodes:["low-health-cover-candidate","line-of-sight-blocked","role:"+role]});
    }
    const electedLeader=this.teamCoordinators.get(bot.team)?.getLeader(bot.team),commander=electedLeader?bots.find(ally=>botAgentId(ally)===electedLeader):bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id&&this.runtime.getAgent(botAgentId(ally))?.lastDecision).sort((a,b)=>a.id-b.id)[0];
    const leaderDecision=commander&&botAgentId(commander)!==observerId?this.runtime.getAgent(botAgentId(commander))?.lastDecision:null;
    const teamProposal=leaderDecision&&candidates.some(candidate=>candidate.action===leaderDecision.action&&candidate.goalId===leaderDecision.goalId)
      ?{senderId:botAgentId(commander),action:leaderDecision.action,goalId:leaderDecision.goalId,task:"tactical-action-selection"}:null;
    const selfPosition=bot.root?.position??bot.position??{x:0,z:0};
    const cognitiveContext={self:{position:{x:selfPosition.x,z:selfPosition.z},health:bot.health,maxHealth:bot.maxHealth,ammo:bot.ammo,suppression:bot.suppression},
      allies:bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id).map(ally=>{const p=ally.root?.position??ally.position??{x:0,z:0};return{id:botAgentId(ally),position:{x:p.x,z:p.z},goalId:ally.goal??null,role:ally.role??null};}),
      visibleThreatIds:[...this.runtime.getAgent(observerId).memory.recent(now,{kind:"visual-contact",minConfidence:.5}).map(e=>e.subjectId)]};
    const intent=this.runtime.decide(observerId,{now,candidates,teamProposal,cognitiveContext});
    this.runtime.recordOutcome(observerId,intent.intentId,{success:true,actualResult:{controller:"legacy-game-executor",action:intent.action,goalId:intent.goalId,distance:chosenDistance,coverAvailable:!!coverPlan}},now);
    return intent;
  }
  selectVisibleTarget(bot,visibleTargets,bots,now) {
    if(!Array.isArray(visibleTargets)||!visibleTargets.length)return null;
    const observerId=botAgentId(bot);
    this.observeVisibleContacts(bot,visibleTargets,bots,now);
    const candidates=visibleTargets.map(target=>{
      const id=targetId(target),position={x:target.position.x,z:target.position.z};
      const origin=bot.root?.position??bot.position;
      const distance=Math.hypot(position.x-origin.x,position.z-origin.z);
      const proximity=clamp(1-distance/40);
      const support=bot.role==="support";
      return {id:"contact:"+id,action:"engage",goalId:id,target:position,
        scores:{threat:.62+proximity*.38,information:1,survival:target.kind==="player" ? 0.72 : 0.66,route:proximity,role:support ? 0.78 : 0.92,coordination:support ? 0.95 : 0.68,commitment:.8},
        reasonCodes:["game-world-visual-contact","engine-line-of-sight","role:"+String(bot.role||"rifle")]};
    });
    const electedLeader=this.teamCoordinators.get(bot.team)?.getLeader(bot.team),commander=electedLeader?bots.find(ally=>botAgentId(ally)===electedLeader):bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id&&this.runtime.getAgent(botAgentId(ally))?.lastDecision).sort((a,b)=>a.id-b.id)[0];
    const leaderDecision=commander?this.runtime.getAgent(botAgentId(commander))?.lastDecision:null;
    const teamProposal=leaderDecision?{senderId:botAgentId(commander),action:leaderDecision.action,goalId:leaderDecision.goalId,task:"visible-target-selection"}:null;
    const selfPosition=bot.root?.position??bot.position??{x:0,z:0};
    const cognitiveContext={self:{position:{x:selfPosition.x,z:selfPosition.z},health:bot.health,maxHealth:bot.maxHealth,ammo:bot.ammo,suppression:bot.suppression},
      allies:bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id).map(ally=>{const p=ally.root?.position??ally.position??{x:0,z:0};return{id:botAgentId(ally),position:{x:p.x,z:p.z},goalId:ally.goal??null,role:ally.role??null};}),
      visibleThreatIds:visibleTargets.map(targetId)};
    const intent=this.runtime.decide(observerId,{now,candidates,teamProposal,cognitiveContext});
    const selected=visibleTargets.find(target=>targetId(target)===intent.goalId)??null;
    let teamAssignment=null;
    if(selected) {
      bot.lastThreatPosition={x:selected.position.x,y:0,z:selected.position.z};bot.lastThreatAt=now*1000;bot.lastThreatId=targetId(selected);
      if(!this.teamCoordinators.has(bot.team))this.teamCoordinators.set(bot.team,new TeamTacticalCoordinator({seed:String(this.seed)+":"+bot.team,spacing:4,refreshSeconds:2.5}));
      const coordinator=this.teamCoordinators.get(bot.team);
      coordinator.assignContact(bots.filter(ally=>ally.alive&&ally.team===bot.team).map(ally=>({id:botAgentId(ally),team:ally.team,role:ally.role,alive:ally.alive})),
        {id:targetId(selected),team:bot.team,position:{x:selected.position.x,z:selected.position.z}},now);
      teamAssignment=coordinator.get(observerId);
      bot.worldTacticalTask=teamAssignment?.task??null;bot.worldTacticalTarget=teamAssignment?.target??null;
    }
    this.runtime.recordOutcome(observerId,intent.intentId,{
      success:!!selected,failureReason:selected?undefined:"selected-contact-not-present",
      actualResult:{controller:"legacy-combat",targetId:selected?targetId(selected):null,visibleCount:visibleTargets.length}
    },now);
    return {target:selected,intent,visibleCount:visibleTargets.length,teamAssignment};
  }
}
