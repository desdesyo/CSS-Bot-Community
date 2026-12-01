// Deterministic cover selection for low-health soldiers.
export function chooseBotCoverPosition({position,target,candidates,isReachable=()=>true,hasLineOfSight=()=>true,preferredDistance=7,maxTravelDistance=20,minTargetDistance=3.5,maxTargetDistance=16}) {
  if (![position?.x,position?.z,target?.x,target?.z].every(Number.isFinite)) throw new Error("position and target must contain finite x and z coordinates");
  if (!Array.isArray(candidates)) throw new Error("candidates must be an array");
  if (!Number.isFinite(preferredDistance)||preferredDistance<=0) throw new Error("preferredDistance must be positive");
  const ranked=[];
  for(const candidate of candidates){
    if(![candidate?.x,candidate?.z].every(Number.isFinite))continue;
    const travelDistance=Math.hypot(candidate.x-position.x,candidate.z-position.z);
    const targetDistance=Math.hypot(candidate.x-target.x,candidate.z-target.z);
    if(travelDistance<.8||travelDistance>maxTravelDistance||targetDistance<minTargetDistance||targetDistance>maxTargetDistance)continue;
    if(hasLineOfSight(candidate,target)||!isReachable(candidate))continue;
    ranked.push({...candidate,score:travelDistance+Math.abs(targetDistance-preferredDistance)*.7,travelDistance,targetDistance});
  }
  ranked.sort((a,b)=>a.score-b.score||String(a.id??"").localeCompare(String(b.id??"")));
  return ranked[0]??null;
}
