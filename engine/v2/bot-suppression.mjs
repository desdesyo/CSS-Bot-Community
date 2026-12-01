// Short-lived, team-shared last-known-threat selection for suppressive fire.
export function selectSquadSuppressionTarget({bot,teammates,now,maxAge=2400,maxDistance=24}){
  if(!bot||typeof bot.team!=="string"||!Number.isFinite(bot.position?.x)||!Number.isFinite(bot.position?.z))throw new Error("bot must include team and finite x/z position");
  if(!Array.isArray(teammates))throw new Error("teammates must be an array");
  if(!Number.isFinite(now)||!Number.isFinite(maxAge)||maxAge<0||!Number.isFinite(maxDistance)||maxDistance<=0)throw new Error("time and suppression limits must be valid");
  const candidates=[];
  for(const ally of teammates){
    if(!ally?.alive||ally.team!==bot.team||!Number.isFinite(ally.lastThreatAt)||!ally.lastThreatPosition||!Number.isFinite(ally.lastThreatPosition.x)||!Number.isFinite(ally.lastThreatPosition.z))continue;
    const age=now-ally.lastThreatAt;if(age<0||age>maxAge)continue;
    const distance=Math.hypot(ally.lastThreatPosition.x-bot.position.x,ally.lastThreatPosition.z-bot.position.z);if(distance>maxDistance)continue;
    candidates.push({position:{x:ally.lastThreatPosition.x,y:Number.isFinite(ally.lastThreatPosition.y)?ally.lastThreatPosition.y:0,z:ally.lastThreatPosition.z},sourceAllyId:ally.id,threatId:ally.lastThreatId??null,age,distance,score:age+distance*14});
  }
  candidates.sort((a,b)=>a.score-b.score||String(a.sourceAllyId??"").localeCompare(String(b.sourceAllyId??"")));
  return candidates[0]??null;
}
