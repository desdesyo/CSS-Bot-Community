// Preflight risk analysis runs before geometry allocation and never fabricates missing measurements.
const finite=Number.isFinite;
export function predictModelRisks(plan,{minimumReferenceViews=3}={}) {
 if(!plan||!Array.isArray(plan.components)||!plan.dimensions)throw new TypeError('Preflight needs a semantic plan with dimensions and components.');
 const risks=[],add=(code,severity,detail,componentId=null,points=0)=>risks.push({code,severity,detail,componentId,points});
 const d=plan.dimensions;
 for(const axis of ['x','y','z'])if(!finite(Number(d[axis]))||Number(d[axis])<=0)add('invalid-dimension','critical','Dimension '+axis+' is missing or invalid.',null,100);
 if(Number(d.confidence??0)<.5)add('low-dimension-confidence','high','Dimensions are inferred with low confidence.',null,18);
 if(!d.source||d.source==='inferred')add('unverified-dimensions','medium','No verified dimension source is attached.',null,10);
 const uncertainties=Array.isArray(plan.uncertainties)?plan.uncertainties:[];
 if(uncertainties.length)add('unresolved-uncertainties','high',uncertainties.length+' unresolved planning uncertainty item(s).',null,Math.min(24,uncertainties.length*6));
 const refs=Array.isArray(plan.referenceComparisons)?plan.referenceComparisons:[];
 if(refs.length<minimumReferenceViews)add('insufficient-reference-views','high','Only '+refs.length+' reference view(s); '+minimumReferenceViews+' are required for multi-view release inspection.',null,20);
 const ids=new Set(),roles=new Set();
 for(const c of plan.components){
  if(!c||!c.id||ids.has(c.id))add('unstable-component-id','critical','Component id is missing or duplicated.',c?.id||null,100);
  if(c?.id)ids.add(c.id);
  if(c?.role)roles.add(String(c.role).trim().toLowerCase());
  const g=c?.geometry||{};
  const recipe=g.type==='section-loft'?Array.isArray(g.sections)&&g.sections.length>=2:g.type==='lathe'?Array.isArray(g.profile)&&g.profile.length>=2:g.type==='sweep'?Array.isArray(g.path)&&g.path.length>=2:g.type==='extruded-profile'?Array.isArray(g.contour)&&g.contour.length>=3:g.type==='bezier-patch'?Array.isArray(g.controlPoints)&&g.controlPoints.length===4:g.type==='beveled-profile'?Array.isArray(g.contour)&&g.contour.length>=3:false;
  if(!recipe)add('incomplete-geometry-recipe','critical','Component '+(c?.id||'?')+' has an incomplete or unsupported geometry recipe.',c?.id||null,100);
  if(!c?.material)add('missing-material-assignment','medium','Component '+(c?.id||'?')+' has no material key.',c?.id||null,5);
  if(c?.parent&&!plan.components.some(p=>p.id===c.parent))add('missing-parent','critical','Component '+c.id+' references a missing parent.',c.id,100);
 }
 if(plan.components.length<3)add('low-component-coverage','high','Fewer than three explicit components are planned.',null,15);
 if(roles.size<Math.min(3,plan.components.length))add('low-role-diversity','medium','Component roles are not sufficiently differentiated.',null,8);
 const score=Math.max(0,100-Math.min(100,risks.reduce((s,r)=>s+r.points,0)));
 const critical=risks.some(r=>r.severity==='critical');
 const high=risks.some(r=>r.severity==='high');
 return {schema:'worldforge.preflight-risk.v1',readinessScore:score,riskLevel:critical?'critical':high||score<70?'high':score<88?'medium':'low',buildRecommended:!critical,risks,summary:{critical:risks.filter(r=>r.severity==='critical').length,high:risks.filter(r=>r.severity==='high').length,medium:risks.filter(r=>r.severity==='medium').length}};
}
