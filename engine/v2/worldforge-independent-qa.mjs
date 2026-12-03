// Independent geometry/assembly inspection. Scores are diagnostics, not visual truth.
import { validateModelPassport } from './worldforge-model-passport.mjs';
import { inspectReferenceViews } from './worldforge-reference-inspector.mjs';
const finite=Number.isFinite;
const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
function inspectMesh(component) {
  const p=component.positions||[],idx=component.indices||[],uv=component.uvs||[];
  const findings=[],edges=new Map();let degenerate=0,invalid=0;
  if (!p.length||p.length%3) findings.push('invalid-position-buffer');
  if (!idx.length||idx.length%3) findings.push('invalid-index-buffer');
  if (p.some(v=>!finite(v))) findings.push('non-finite-position');
  const vertices=p.length/3;
  for(let i=0;i<idx.length;i++) if(!Number.isInteger(idx[i])||idx[i]<0||idx[i]>=vertices) invalid++;
  for(let i=0;i+2<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    if(![a,b,c].every(n=>Number.isInteger(n)&&n>=0&&n<vertices))continue;
    const ax=p[a*3],ay=p[a*3+1],az=p[a*3+2],bx=p[b*3],by=p[b*3+1],bz=p[b*3+2],cx=p[c*3],cy=p[c*3+1],cz=p[c*3+2];
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(nx*nx+ny*ny+nz*nz<1e-18)degenerate++;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=edgeKey(u,v);edges.set(key,(edges.get(key)||0)+1);}
  }
  if(invalid) findings.push('invalid-indices');
  if(degenerate) findings.push('degenerate-triangles');
  const boundaryEdges=[...edges.values()].filter(n=>n===1).length;
  const nonManifoldEdges=[...edges.values()].filter(n=>n>2).length;
  if(nonManifoldEdges) findings.push('non-manifold-edges');
  if(boundaryEdges) findings.push('open-boundary-edges');
  if(uv.length && uv.length!==vertices*2) findings.push('uv-count-mismatch');
  return {id:component.componentId||component.id,role:component.role,vertices,triangles:Math.floor(idx.length/3),uvCount:uv.length/2,edgeCount:edges.size,boundaryEdges,nonManifoldEdges,degenerateTriangles:degenerate,invalidIndices:invalid,findings};
}
export function inspectAssemblyQuality(assembly, { passport=null, referenceViews=null, minScore=85, maxVertices=180000, maxTriangles=240000 } = {}) {
  if(!assembly||!Array.isArray(assembly.components)||!assembly.components.length)throw new TypeError('Independent QA requires a non-empty built assembly.');
  if(passport)validateModelPassport(passport);
  const meshes=assembly.components.map(inspectMesh);
  const totalVertices=meshes.reduce((s,m)=>s+m.vertices,0),totalTriangles=meshes.reduce((s,m)=>s+m.triangles,0);
  const blockers=[],warnings=[];
  for(const m of meshes)for(const f of m.findings){
    if(['invalid-position-buffer','invalid-index-buffer','non-finite-position','invalid-indices','degenerate-triangles','non-manifold-edges'].includes(f))blockers.push(m.id+':'+f);
    else warnings.push(m.id+':'+f);
  }
  if(meshes.length<2)blockers.push('assembly-has-fewer-than-two-components');
  if(totalVertices>maxVertices||totalTriangles>maxTriangles)blockers.push('geometry-budget-exceeded');
  const roles=new Set(meshes.map(m=>String(m.role||'').trim()).filter(Boolean));
  if(roles.size<2)warnings.push('low-semantic-role-diversity');
  const materialAssigned=assembly.components.filter(c=>c.material&&c.material!=='default'&&c.material!=='unassigned').length;
  const materialRatio=materialAssigned/assembly.components.length;
  if(materialRatio<1)warnings.push('some-components-use-default-material');
  const validGeometry=blockers.length===0;
  const topologyClean=meshes.every(m=>m.nonManifoldEdges===0&&m.degenerateTriangles===0);
  const componentCoverage=Math.min(1,roles.size/Math.max(3,Math.min(8,assembly.components.length)));
  const budgetRatio=Math.max(totalVertices/maxVertices,totalTriangles/maxTriangles);
  const budgetScore=budgetRatio<=.65?100:Math.max(0,100-(budgetRatio-.65)*200);
  const geometryScore=validGeometry?100:0;
  const topologyScore=topologyClean?100:Math.max(0,100-meshes.reduce((s,m)=>s+m.nonManifoldEdges*20+m.degenerateTriangles*10,0));
  const materialScore=materialRatio*100;
  const reference=referenceViews?.length?inspectReferenceViews(referenceViews):null;
  const referenceScore=reference?reference.averageScore*100:0;
  const score=Math.round(referenceScore*.30+geometryScore*.20+componentCoverage*100*.15+topologyScore*.15+materialScore*.10+budgetScore*.10);
  if(!reference)warnings.push('reference-comparison-not-provided');
  else if(!reference.releaseEligible)blockers.push(...reference.blockers.map(v=>'reference:'+v));
  if(!passport)warnings.push('engineering-passport-not-provided');
  const releaseBlockers=[...blockers];
  if(!reference)releaseBlockers.push('multi-view-reference-inspection-required');
  if(!passport)releaseBlockers.push('engineering-passport-required');
  if(score<minScore)releaseBlockers.push('quality-score-below-'+minScore);
  const releaseEligible=releaseBlockers.length===0&&validGeometry;
  return {
    schema:'worldforge.independent-qa.v1',score,threshold:minScore,previewEligible:validGeometry,
    releaseEligible,criticalBlockers:blockers,releaseBlockers,warnings,
    metrics:{totalVertices,totalTriangles,componentCount:meshes.length,semanticRoleCount:roles.size,materialCoverage:materialRatio,referenceScore,geometryScore,topologyScore,budgetScore},
    meshes,reference
  };
}
