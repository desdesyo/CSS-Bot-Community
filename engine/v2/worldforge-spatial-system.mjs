// WorldForge spatial assembly: local frames, named anchors, joints and narrow-phase contact checks.
export const WORLDFORGE_SPATIAL_SCHEMA="solo.worldforge.spatial/v2";
const finite=Number.isFinite, axes=["x","y","z"];
const plain=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const vec=(v,label)=>{if(!plain(v)||!axes.every(k=>finite(v[k])))throw new TypeError(label+" must be a finite XYZ vector");return v;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const len=v=>Math.hypot(v.x,v.y,v.z);
const norm=(v,label)=>{vec(v,label);const l=len(v);if(l<1e-9)throw new RangeError(label+" must not be zero");return {x:v.x/l,y:v.y/l,z:v.z/l};};
export function validateAnchor(anchor){
 if(!plain(anchor)||typeof anchor.id!=="string"||!anchor.id.trim())throw new TypeError("Anchor id required");
 if(typeof anchor.componentId!=="string"||!anchor.componentId.trim())throw new TypeError("Anchor componentId required");
 vec(anchor.position,"anchor position");norm(anchor.normal,"anchor normal");
 if(anchor.tangent!==undefined){const t=norm(anchor.tangent,"anchor tangent");if(Math.abs(dot(t,norm(anchor.normal,"anchor normal")))>1e-4)throw new RangeError("Anchor tangent must be perpendicular to normal");}
 return anchor;
}
export function validateJoint(joint){
 if(!plain(joint)||typeof joint.id!=="string"||!joint.id.trim())throw new TypeError("Joint id required");
 if(typeof joint.anchorA!=="string"||typeof joint.anchorB!=="string"||joint.anchorA===joint.anchorB)throw new TypeError("Joint requires two distinct anchor ids");
 if(!["contact","weld","hinge","slider","clearance"].includes(joint.type))throw new TypeError("Unsupported joint type");
 for(const k of ["minGap","maxGap","positionTolerance","angleToleranceDeg"])if(joint[k]!==undefined&&(!finite(joint[k])||joint[k]<0))throw new TypeError("Invalid joint "+k);
 if(joint.minGap!==undefined&&joint.maxGap!==undefined&&joint.minGap>joint.maxGap)throw new RangeError("Joint minGap exceeds maxGap");
 return joint;
}
export function evaluateAnchorJoint(joint,a,b){
 validateJoint(joint);validateAnchor(a);validateAnchor(b);
 const delta={x:b.worldPosition.x-a.worldPosition.x,y:b.worldPosition.y-a.worldPosition.y,z:b.worldPosition.z-a.worldPosition.z};
 const gap=len(delta),na=norm(a.worldNormal,"world anchor A normal"),nb=norm(b.worldNormal,"world anchor B normal");
 const opposing=clamp(-dot(na,nb),-1,1),angle=Math.acos(opposing)*180/Math.PI;
 const maxGap=joint.maxGap??(joint.type==="clearance"?.02:.005),minGap=joint.minGap??0;
 const positionTolerance=joint.positionTolerance??.002,angleTolerance=joint.angleToleranceDeg??(joint.type==="contact"?15:5);
 const issues=[];
 if(gap<minGap-positionTolerance)issues.push({code:"JOINT_EXCESS_PENETRATION",actual:gap,expectedMin:minGap});
 if(gap>maxGap+positionTolerance)issues.push({code:"JOINT_GAP_TOO_LARGE",actual:gap,expectedMax:maxGap});
 if(joint.type!=="slider"&&angle>angleTolerance)issues.push({code:"JOINT_NORMAL_MISALIGNMENT",actualDegrees:angle,expectedMaxDegrees:angleTolerance});
 return {jointId:joint.id,type:joint.type,gap,angleDegrees:angle,passed:issues.length===0,issues};
}
export function evaluateSpatialAssembly(components,{required=[],joints=[],anchors=[],exactContact=null,maxOverlapPairs=2000}={}){
 const issues=[],byId=new Map(components.map(c=>[c.id,c])),anchorMap=new Map(anchors.map(a=>[a.id,a]));
 for(const id of required)if(!byId.has(id))issues.push({severity:"critical",code:"MISSING_COMPONENT",component:id});
 for(const c of components){
  if(!c.bounds||!axes.every(k=>finite(c.bounds.min?.[k])&&finite(c.bounds.max?.[k])&&c.bounds.min[k]<=c.bounds.max[k])){issues.push({severity:"critical",code:"INVALID_BOUNDS",component:c.id});continue;}
  for(const rule of c.constraints||[]){
   const target=byId.get(rule.target);if(!target){issues.push({severity:"critical",code:"MISSING_RELATION_TARGET",component:c.id,target:rule.target});continue;}if(!target.bounds)continue;
   const a=c.bounds,b=target.bounds,axis=rule.axis||({above:"y",below:"y",left_of:"x",right_of:"x",in_front_of:"z",behind:"z"}[rule.type]||"y"),tol=rule.tolerance??.01;
   let pass=true,actual=null;
   switch(rule.type){
    case "above":actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "below":actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "left_of":actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "right_of":actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "in_front_of":actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "behind":actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "inside":pass=axes.every(k=>a.min[k]>=b.min[k]-tol&&a.max[k]<=b.max[k]+tol);break;
    case "near":actual=Math.hypot(...axes.map(k=>(a.min[k]+a.max[k]-b.min[k]-b.max[k])/2));pass=actual<=(rule.maxDistance??.05);break;
    case "centered_on":actual=Math.hypot(...axes.map(k=>(a.min[k]+a.max[k]-b.min[k]-b.max[k])/2));pass=actual<=(rule.tolerance??.02);break;
    case "no_overlap":pass=!axes.every(k=>a.min[k]<=b.max[k]+tol&&a.max[k]>=b.min[k]-tol);break;
    default:issues.push({severity:"warning",code:"UNKNOWN_CONSTRAINT",component:c.id,target:rule.target});continue;
   }
   if(!pass)issues.push({severity:rule.severity||"critical",code:"SPATIAL_RELATION_FAILED",component:c.id,target:rule.target,relation:rule.type,actual});
  }
 }
 const jointReports=[];
 for(const j of joints){
  const a=anchorMap.get(j.anchorA),b=anchorMap.get(j.anchorB);
  if(!a||!b){issues.push({severity:"critical",code:"JOINT_ANCHOR_MISSING",joint:j.id,anchor:!a?j.anchorA:j.anchorB});continue;}
  const r=evaluateAnchorJoint(j,a,b);jointReports.push(r);
  for(const e of r.issues)issues.push({severity:"critical",...e,joint:j.id});
  if(exactContact&&["contact","weld"].includes(j.type)){
   const hit=exactContact(a.componentId,b.componentId);
   if(hit===true)issues.push({severity:"critical",code:"JOINT_UNEXPECTED_INTERSECTION",joint:j.id,components:[a.componentId,b.componentId]});
   else if(hit===null||hit===undefined)issues.push({severity:"warning",code:"JOINT_EXACT_TEST_UNAVAILABLE",joint:j.id});
  }
 }
 let overlapPairs=0;
 for(let i=0;i<components.length&&overlapPairs<maxOverlapPairs;i++)for(let j=i+1;j<components.length&&overlapPairs<maxOverlapPairs;j++){
  const a=components[i],b=components[j];if(!a.bounds||!b.bounds||a.groupId!==b.groupId)continue;
  if(axes.every(k=>a.bounds.min[k]<=b.bounds.max[k]+1e-5&&a.bounds.max[k]>=b.bounds.min[k]-1e-5)){overlapPairs++;if(a.allowIntersection!==true&&b.allowIntersection!==true)issues.push({severity:"warning",code:"AABB_OVERLAP_REVIEW",component:a.id,target:b.id});}
 }
 const critical=issues.filter(x=>x.severity==="critical").length;
 return {schema:WORLDFORGE_SPATIAL_SCHEMA,passed:critical===0,componentCount:components.length,anchorCount:anchors.length,jointCount:joints.length,jointReports,criticalIssues:critical,warningCount:issues.length-critical,issues,components};
}
