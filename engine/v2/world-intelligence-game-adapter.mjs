import { GameBrainRuntime, createEvidenceRecord } from "./world-intelligence-core.mjs";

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
    const commander=bots.filter(ally=>ally.alive&&ally.team===bot.team&&ally.id!==bot.id&&this.runtime.getAgent(botAgentId(ally))?.lastDecision).sort((a,b)=>a.id-b.id)[0];
    const leaderDecision=commander?this.runtime.getAgent(botAgentId(commander))?.lastDecision:null;
    const teamProposal=leaderDecision?{senderId:botAgentId(commander),action:leaderDecision.action,goalId:leaderDecision.goalId,task:"visible-target-selection"}:null;
    const intent=this.runtime.decide(observerId,{now,candidates,teamProposal});
    const selected=visibleTargets.find(target=>targetId(target)===intent.goalId)??null;
    if(selected){bot.lastThreatPosition={x:selected.position.x,y:0,z:selected.position.z};bot.lastThreatAt=now*1000;bot.lastThreatId=targetId(selected);}
    this.runtime.recordOutcome(observerId,intent.intentId,{
      success:!!selected,failureReason:selected?undefined:"selected-contact-not-present",
      actualResult:{controller:"legacy-combat",targetId:selected?targetId(selected):null,visibleCount:visibleTargets.length}
    },now);
    return {target:selected,intent,visibleCount:visibleTargets.length};
  }
}
