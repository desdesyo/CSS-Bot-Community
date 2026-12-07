// WorldForge spatial authoring contract v1.
// Object coordinates: right-handed XYZ, +X right, +Y up, +Z forward.
// All dimensions are in metres. Components are authored in a named local frame,
// then transformed through their parent frame into world space.
export const WORLDFORGE_SPATIAL_SCHEMA = "solo.worldforge.spatial/v1";
const finite = Number.isFinite;
const plain = v => !!v && typeof v === "object" && !Array.isArray(v);
const axes = ["x","y","z"];
const clone = v => JSON.parse(JSON.stringify(v));
function vec(v,label){if(!plain(v)||!axes.every(k=>finite(v[k])))throw new TypeError(label+" must be a finite XYZ vector.");return v;}
function bounds(v,label){if(!plain(v))throw new TypeError(label+" bounds required.");vec(v.min,label+".min");vec(v.max,label+".max");for(const k of axes)if(v.min[k]>v.max[k])throw new RangeError(label+" min exceeds max.");return v;}
export function validateSpatialPlan(plan){
 if(!plain(plan)||plan.schema!==WORLDFORGE_SPATIAL_SCHEMA)throw new TypeError("Unsupported WorldForge spatial plan.");
 if(typeof plan.id!=="string"||!plan.id.trim())throw new TypeError("Spatial plan id required.");
 if(!plain(plan.frame)||plan.frame.handedness!=="right"||plan.frame.up!=="Y"||plan.frame.forward!=="Z"||plan.frame.units!=="metres")throw new TypeError("Spatial frame must be right-handed XYZ, +Y up, +Z forward, metres.");
 if(!Array.isArray(plan.groups)||!Array.isArray(plan.components))throw new TypeError("Spatial groups and components must be arrays.");
 const groups=new Map();
 for(const g of plan.groups){if(!plain(g)||typeof g.id!=="string"||!g.id.trim()||groups.has(g.id))throw new TypeError("Invalid or duplicate spatial group.");vec(g.origin,"group origin");vec(g.rotation,"group rotation");groups.set(g.id,g);}
 for(const g of plan.groups)if(g.parentId&&!groups.has(g.parentId))throw new Error("Unknown parent group "+g.parentId);
 for(const g of plan.groups){const seen=new Set([g.id]);let parent=g.parentId;while(parent){if(seen.has(parent))throw new Error("Spatial group hierarchy contains a cycle at "+parent);seen.add(parent);parent=groups.get(parent)?.parentId||null;}}
 const ids=new Set();
 for(const c of plan.components){
  if(!plain(c)||typeof c.id!=="string"||!c.id.trim()||ids.has(c.id))throw new TypeError("Invalid or duplicate spatial component.");
  ids.add(c.id);if(!groups.has(c.groupId))throw new Error("Component "+c.id+" references unknown group "+c.groupId);
  vec(c.localPosition,"component localPosition");vec(c.localRotation,"component localRotation");bounds(c.localBounds,"component localBounds");
  if(c.constraints!==undefined&&!Array.isArray(c.constraints))throw new TypeError("Component constraints must be an array.");
  for(const rule of c.constraints||[]){if(!plain(rule)||typeof rule.type!=="string")throw new TypeError("Invalid spatial constraint.");if(rule.target&&!ids.has(rule.target)&&!plan.components.some(x=>x.id===rule.target))throw new Error("Unknown constraint target "+rule.target);}
 }
 return plan;
}
const center=b=>axes.map(k=>(b.min[k]+b.max[k])/2);
const overlap=(a,b,eps=0)=>axes.every(k=>a.min[k]<=b.max[k]+eps&&a.max[k]>=b.min[k]-eps);
export function evaluateSpatialAssembly(components,{required=[],maxOverlapPairs=2000}={}){
 const issues=[],byId=new Map(components.map(c=>[c.id,c]));
 for(const id of required)if(!byId.has(id))issues.push({severity:"critical",code:"MISSING_COMPONENT",component:id,message:"Required component is missing."});
 for(const c of components){
  if(!c.bounds||!axes.every(k=>finite(c.bounds.min?.[k])&&finite(c.bounds.max?.[k])&&c.bounds.min[k]<=c.bounds.max[k])){issues.push({severity:"critical",code:"INVALID_BOUNDS",component:c.id,message:"Component has invalid world bounds."});continue;}
  for(const rule of c.constraints||[]){
   const target=byId.get(rule.target);
   if(!target){issues.push({severity:"critical",code:"MISSING_RELATION_TARGET",component:c.id,target:rule.target,message:"Constraint target is missing."});continue;}
   if(!target.bounds)continue;
   const a=c.bounds,b=target.bounds,ca=center(a),cb=center(b),axis=rule.axis||({above:"y",below:"y",left_of:"x",right_of:"x",in_front_of:"z",behind:"z"}[rule.type]||"y"),i=axes.indexOf(axis),tol=Number.isFinite(rule.tolerance)?Math.max(0,rule.tolerance):.01;
   let pass=true,actual=null;
   switch(rule.type){
    case "above": actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "below": actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "left_of": actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "right_of": actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "in_front_of": actual=a.min[axis]-b.max[axis];pass=actual>=-tol;break;
    case "behind": actual=b.min[axis]-a.max[axis];pass=actual>=-tol;break;
    case "inside": pass=axes.every(k=>a.min[k]>=b.min[k]-tol&&a.max[k]<=b.max[k]+tol);break;
    case "near": actual=Math.hypot(...ca.map((v,j)=>v-cb[j]));pass=actual<=(rule.maxDistance??.05);break;
    case "centered_on": actual=Math.hypot(...ca.map((v,j)=>v-cb[j]));pass=actual<=(rule.tolerance??.02);break;
    case "no_overlap": pass=!overlap(a,b,tol);break;
    default: issues.push({severity:"warning",code:"UNKNOWN_CONSTRAINT",component:c.id,target:rule.target,message:"Unknown spatial rule "+rule.type});continue;
   }
   if(!pass)issues.push({severity:rule.severity||"critical",code:"SPATIAL_RELATION_FAILED",component:c.id,target:rule.target,relation:rule.type,actual,message:"Spatial relation "+rule.type+" failed."});
  }
 }
 let overlapPairs=0;
 for(let i=0;i<components.length&&overlapPairs<maxOverlapPairs;i++)for(let j=i+1;j<components.length&&overlapPairs<maxOverlapPairs;j++){
  const a=components[i],b=components[j];if(!a.bounds||!b.bounds||a.groupId!==b.groupId)continue;
  if(overlap(a.bounds,b.bounds,1e-5)){overlapPairs++;if(a.allowIntersection!==true&&b.allowIntersection!==true)issues.push({severity:"warning",code:"AABB_OVERLAP_REVIEW",component:a.id,target:b.id,message:"World AABBs overlap; inspect exact surfaces (AABB overlap alone is not proof of mesh intersection)."});}
 }
 const critical=issues.filter(x=>x.severity==="critical").length;
 return {schema:WORLDFORGE_SPATIAL_SCHEMA,passed:critical===0,componentCount:components.length,criticalIssues:critical,warningCount:issues.length-critical,issues,components};
}
