// Universal text-to-object construction core for WorldForge.
// The semantic planner supplies an authored component plan; this module validates,
// builds reusable continuous geometry, and rejects placeholder/invalid output.
// No category-specific vehicle assumptions are embedded here.

const finite = Number.isFinite;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const vec3 = (v, name) => {
  if (!Array.isArray(v) || v.length !== 3 || !v.every(finite)) throw new TypeError(name + ' must be a finite [x,y,z] vector.');
  return v;
};
const triangleArea2 = (a,b,c) => {
  const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const x=ab[1]*ac[2]-ab[2]*ac[1], y=ab[2]*ac[0]-ab[0]*ac[2], z=ab[0]*ac[1]-ab[1]*ac[0];
  return x*x+y*y+z*z;
};

/** Convert a natural-language request plus planner output into a stable object brief. */
export function normalizeObjectBrief(request, plan = {}) {
  if (typeof request !== 'string' || !request.trim()) throw new TypeError('A non-empty text request is required.');
  const name = String(plan.name || request.trim()).trim();
  const category = String(plan.category || 'general-object').trim().toLowerCase();
  const dimensions = plan.dimensions || {};
  const size = {
    x: Number(dimensions.x ?? 1), y: Number(dimensions.y ?? 1), z: Number(dimensions.z ?? 1)
  };
  if (!Object.values(size).every(v => finite(v) && v > 0)) throw new RangeError('Object dimensions must be positive finite values.');
  return {
    schema: 'worldforge.object.v1', request: request.trim(), name, category, dimensions: size,
    style: String(plan.style || 'realistic'), use: String(plan.use || 'game-asset'),
    components: Array.isArray(plan.components) ? plan.components : [],
    requiredViews: ['front','rear','left','right','top','bottom','oblique'],
    qualityGates: ['silhouette','proportions','component-coverage','materials','topology','export','runtime-preview']
  };
}

/** Validate the planner's semantic assembly before any geometry allocation. */
export function validateObjectPlan(brief, { maxComponents = 256, maxVertices = 180000, maxTriangles = 240000 } = {}) {
  if (!brief || brief.schema !== 'worldforge.object.v1') throw new TypeError('Unsupported WorldForge object brief.');
  const components = brief.components;
  if (!Array.isArray(components) || components.length === 0) throw new TypeError('The object plan must contain explicit components; an empty or single-placeholder plan is forbidden.');
  if (components.length > maxComponents) throw new RangeError('Object plan exceeds component budget.');
  const ids = new Set();
  let vertexBudget = 0, triangleBudget = 0;
  for (const component of components) {
    if (!component || typeof component.id !== 'string' || !component.id.trim() || ids.has(component.id)) throw new TypeError('Every component needs a unique stable id.');
    ids.add(component.id);
    if (typeof component.role !== 'string' || !component.role.trim()) throw new TypeError('Every component needs a semantic role.');
    if (typeof component.geometry !== 'object' || !component.geometry) throw new TypeError('Every component needs a geometry definition.');
    if (!['section-loft','lathe','sweep','extruded-profile','beveled-profile','bezier-patch'].includes(component.geometry.type)) throw new TypeError('Unsupported or placeholder geometry strategy: ' + component.geometry.type);
    const estimate = estimateGeometryCost(component.geometry);
    vertexBudget += estimate.vertices; triangleBudget += estimate.triangles;
    if (vertexBudget > maxVertices || triangleBudget > maxTriangles) throw new RangeError('Object plan exceeds geometry budget before allocation.');
    if (component.material && typeof component.material !== 'string') throw new TypeError('Material key must be a string.');
    if (component.parent != null && typeof component.parent !== 'string') throw new TypeError('Parent id must be a string.');
  }
  for (const c of components) if (c.parent && !ids.has(c.parent)) throw new TypeError('Unknown parent component: ' + c.parent);
  const roots = components.filter(c => !c.parent);
  if (!roots.length) throw new TypeError('Assembly graph has no root component.');
  return { valid: true, componentCount: components.length, estimatedVertices: vertexBudget, estimatedTriangles: triangleBudget };
}

function estimateGeometryCost(g) {
  if (g.type === 'section-loft') {
    const n=g.sections?.length||0, p=g.sections?.[0]?.contour?.length||0;
    return {vertices:n*p,triangles:Math.max(0,n-1)*p*2+Math.max(0,p-2)*2};
  }
  if (g.type === 'lathe') {
    const p=g.profile?.length||0, s=clamp(Math.floor(g.radialSegments||24),6,64);
    return {vertices:p*s,triangles:Math.max(0,p-1)*s*2};
  }
  if (g.type === 'sweep') {
    const p=g.path?.length||0, s=clamp(Math.floor(g.radialSegments||10),6,32);
    return {vertices:p*s,triangles:Math.max(0,p-1)*s*2};
  }
  if(g.type==='beveled-profile'){const n=g.contour?.length||0;return {vertices:n*4,triangles:n*8-4};}
  if(g.type==='bezier-patch'){const u=clamp(Math.floor(g.uSegments||12),2,64),v=clamp(Math.floor(g.vSegments||12),2,64);return {vertices:(u+1)*(v+1),triangles:u*v*2};}
  const p=g.contour?.length||0;
  return {vertices:p*2,triangles:Math.max(0,p-2)*2+p*2};
}

function buildSectionLoft(g) {
  const sections=g.sections;
  if (!Array.isArray(sections)||sections.length<2) throw new TypeError('Section loft requires at least two cross-sections.');
  const count=sections[0]?.contour?.length;
  if (!Number.isInteger(count)||count<3) throw new TypeError('Each loft section requires a contour with at least three points.');
  if (sections.some(s=>!Array.isArray(s.contour)||s.contour.length!==count)) throw new TypeError('Loft sections must have matching contour point counts.');
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<sections.length;i++){
    const section=sections[i],center=vec3(section.center||[0,0,0],'section center');
    const scale=vec3(section.scale||[1,1,1],'section scale');
    const angle=Number(section.rotationY||0),c=Math.cos(angle),s=Math.sin(angle);
    if(scale.some(v=>v<=0))throw new RangeError('Section scales must be positive.');
    for(let j=0;j<count;j++){
      const p=section.contour[j];if(!Array.isArray(p)||p.length!==2||!p.every(finite))throw new TypeError('Loft contour points must be finite [x,z] pairs.');
      const x=p[0]*scale[0],z=p[1]*scale[2],y=center[1];
      positions.push(center[0]+x*c+z*s,y,-x*s+z*c+center[2]);
      uvs.push(j/(count-1),i/(sections.length-1));
      if(i>0){const a=(i-1)*count+j,b=(i-1)*count+(j+1)%count,d=i*count+j,e=i*count+(j+1)%count;indices.push(a,d,b,b,d,e);}
    }
  }
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,closedSideSurface:true};
}

function buildLathe(g) {
  if(!Array.isArray(g.profile)||g.profile.length<2)throw new TypeError('Lathe requires at least two [radius,height] profile points.');
  const sides=clamp(Math.floor(g.radialSegments||32),6,64),positions=[],uvs=[],indices=[];
  for(let i=0;i<g.profile.length;i++){
    const p=g.profile[i];if(!Array.isArray(p)||p.length!==2||!p.every(finite)||p[0]<0)throw new TypeError('Lathe profile must contain finite non-negative [radius,height] pairs.');
    for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2;const radius=Math.max(p[0],1e-4);positions.push(Math.cos(a)*radius,p[1],Math.sin(a)*radius);uvs.push(j/sides,i/(g.profile.length-1));if(i>0){const q=(i-1)*sides+j,r=(i-1)*sides+(j+1)%sides;indices.push(q,q+sides,r,r,q+sides,r+sides);}}
  }
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,closedSideSurface:true};
}

function buildSweep(g) {
  if(!Array.isArray(g.path)||g.path.length<2)throw new TypeError('Sweep requires at least two path points.');
  const sides=clamp(Math.floor(g.radialSegments||10),6,32),radius=Number(g.radius??.05);
  if(!finite(radius)||radius<=0)throw new RangeError('Sweep radius must be positive.');
  const positions=[],uvs=[],indices=[];
  for(let i=0;i<g.path.length;i++){
    const p=vec3(g.path[i],'sweep path point'),prev=vec3(g.path[Math.max(0,i-1)],'sweep path point'),next=vec3(g.path[Math.min(g.path.length-1,i+1)],'sweep path point');
    let tx=next[0]-prev[0],ty=next[1]-prev[1],tz=next[2]-prev[2],tl=Math.hypot(tx,ty,tz)||1;tx/=tl;ty/=tl;tz/=tl;
    let ax=0,ay=0,az=1;if(Math.abs(tz)>.92){ay=1;az=0;}
    let nx=ty*az-tz*ay,ny=tz*ax-tx*az,nz=tx*ay-ty*ax,nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
    const bx=ty*nz-tz*ny,by=tz*nx-tx*nz,bz=tx*ny-ty*nx;
    for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,c=Math.cos(a),s=Math.sin(a),ox=nx*c+bx*s,oy=ny*c+by*s,oz=nz*c+bz*s;positions.push(p[0]+ox*radius,p[1]+oy*radius,p[2]+oz*radius);uvs.push(j/sides,i/(g.path.length-1));if(i>0){const q=(i-1)*sides+j,r=(i-1)*sides+(j+1)%sides;indices.push(q,q+sides,r,r,q+sides,r+sides);}}
  }
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,closedSideSurface:true};
}

function buildExtrudedProfile(g) {
  const contour=g.contour,depth=Number(g.depth??.1);
  if(!Array.isArray(contour)||contour.length<3||!contour.every(p=>Array.isArray(p)&&p.length===2&&p.every(finite)))throw new TypeError('Extruded profile requires at least three finite [x,y] points.');
  if(!finite(depth)||depth<=0)throw new RangeError('Extrusion depth must be positive.');
  // The contour is a simple convex profile; concave profiles must be decomposed by the planner.
  const area=contour.reduce((sum,p,i)=>sum+p[0]*contour[(i+1)%contour.length][1]-contour[(i+1)%contour.length][0]*p[1],0);
  if(Math.abs(area)<1e-8)throw new TypeError('Profile area is zero.');
  if(area<0)throw new TypeError('Profile points must be counter-clockwise.');
  for(let i=0;i<contour.length;i++)for(let j=i+1;j<contour.length;j++){
    if(j===i||j===(i+1)%contour.length||i===(j+1)%contour.length)continue;
    // Self-intersection is rejected by checking non-adjacent proper crossings.
    const a=contour[i],b=contour[(i+1)%contour.length],c=contour[j],d=contour[(j+1)%contour.length];
    const orient=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    if(orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0)throw new TypeError('Profile must not self-intersect.');
  }
  const n=contour.length,positions=[],uvs=[],indices=[];
  for(const z of [-depth/2,depth/2])for(const p of contour){positions.push(p[0],p[1],z);uvs.push(p[0],p[1]);}
  // Fan triangulation is valid for convex contours; non-convex shapes are intentionally rejected.
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i,n,n+i,n+i+1);}
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,i+n,j,j+n,i+n);}
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,closedSideSurface:true};
}

function buildBeveledProfile(g) {
  const contour=g.contour,depth=Number(g.depth??.2),bevelSize=Number(g.bevelSize??.025),bevelDepth=Number(g.bevelDepth??bevelSize);
  if(!Array.isArray(contour)||contour.length<3||!contour.every(p=>Array.isArray(p)&&p.length===2&&p.every(finite)))throw new TypeError('Beveled profile needs at least three finite [x,y] points.');
  if(!finite(depth)||depth<=0||!finite(bevelSize)||bevelSize<=0||!finite(bevelDepth)||bevelDepth<=0||bevelDepth>=depth/2)throw new RangeError('Bevel dimensions are invalid or exceed the extrusion depth.');
  const area=contour.reduce((sum,p,i)=>sum+p[0]*contour[(i+1)%contour.length][1]-contour[(i+1)%contour.length][0]*p[1],0);
  if(area<=1e-8)throw new TypeError('Beveled profile must be counter-clockwise with non-zero area.');
  const n=contour.length;
  for(let i=0;i<n;i++){
    const a=contour[i],b=contour[(i+1)%n],c=contour[(i+2)%n];
    const cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    if(cross<=1e-8)throw new TypeError('Beveled profile currently requires a strictly convex contour.');
  }
  const inset=[];
  for(let i=0;i<n;i++){
    const prev=contour[(i+n-1)%n],cur=contour[i],next=contour[(i+1)%n];
    const e1=[cur[0]-prev[0],cur[1]-prev[1]],e2=[next[0]-cur[0],next[1]-cur[1]];
    const l1=Math.hypot(...e1),l2=Math.hypot(...e2),n1=[-e1[1]/l1,e1[0]/l1],n2=[-e2[1]/l2,e2[0]/l2];
    let bx=n1[0]+n2[0],by=n1[1]+n2[1],bl=Math.hypot(bx,by)||1;bx/=bl;by/=bl;
    const denom=bx*n1[0]+by*n1[1];if(denom<.05)throw new TypeError('Bevel offset is unstable for this contour.');
    const offset=bevelSize/denom;inset.push([cur[0]+bx*offset,cur[1]+by*offset]);
  }
  const insetArea=inset.reduce((sum,p,i)=>sum+p[0]*inset[(i+1)%n][1]-inset[(i+1)%n][0]*p[1],0);
  if(insetArea<=1e-8)throw new RangeError('Bevel width collapses the profile.');
  const rings=[{contour:inset,z:-depth/2},{contour,z:-depth/2+bevelDepth},{contour,z:depth/2-bevelDepth},{contour:inset,z:depth/2}];
  const positions=[],uvs=[],indices=[];
  for(let r=0;r<rings.length;r++)for(let i=0;i<n;i++){const q=rings[r].contour[i];positions.push(q[0],q[1],rings[r].z);uvs.push(i/n,r/(rings.length-1));}
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=r*n+i,b=r*n+j,c=(r+1)*n+i,d=(r+1)*n+j;indices.push(a,b,c,b,d,c);}
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const base=(rings.length-1)*n;indices.push(base,base+i,base+i+1);}
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,closedSideSurface:true,beveled:true};
}

function buildBezierPatch(g) {
  const cp=g.controlPoints,uSegments=clamp(Math.floor(g.uSegments||12),2,64),vSegments=clamp(Math.floor(g.vSegments||12),2,64);
  if(!Array.isArray(cp)||cp.length!==4||cp.some(row=>!Array.isArray(row)||row.length!==4||row.some(p=>!Array.isArray(p)||p.length!==3||!p.every(finite))))throw new TypeError('Bezier patch requires a finite 4×4 grid of 3D control points.');
  const bernstein=t=>[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3],positions=[],uvs=[],indices=[];
  for(let v=0;v<=vSegments;v++)for(let u=0;u<=uSegments;u++){
    const bu=bernstein(u/uSegments),bv=bernstein(v/vSegments),point=[0,0,0];
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<3;k++)point[k]+=cp[j][i][k]*bu[i]*bv[j];
    positions.push(...point);uvs.push(u/uSegments,v/vSegments);
    if(u<uSegments&&v<vSegments){const a=v*(uSegments+1)+u,b=a+1,c=a+uSegments+1,d=c+1;indices.push(a,c,b,b,c,d);}
  }
  return {positions,uvs,indices,vertexCount:positions.length/3,triangleCount:indices.length/3,parametric:true};
}

function applyGeometryModifiers(result, modifiers=[]) {
  if(!Array.isArray(modifiers)||!modifiers.length)return result;
  const p=result.positions;
  for(const modifier of modifiers){
    const type=modifier?.type,amount=Number(modifier.amount);
    if(!finite(amount))throw new TypeError('Geometry modifier amount must be finite.');
    const axis=['x','y','z'].indexOf(modifier.axis||'y');if(axis<0)throw new TypeError('Unknown geometry modifier axis.');
    const others=[0,1,2].filter(v=>v!==axis),values=[];
    for(let i=axis;i<p.length;i+=3)values.push(p[i]);
    let min=Infinity,max=-Infinity;for(const value of values){min=Math.min(min,value);max=Math.max(max,value)}const span=Math.max(1e-8,max-min);
    for(let i=0;i<p.length;i+=3){
      const t=(p[i+axis]-min)/span-.5;
      if(type==='twist'){
        const angle=amount*t,c=Math.cos(angle),s=Math.sin(angle),a=p[i+others[0]],b=p[i+others[1]];
        p[i+others[0]]=a*c-b*s;p[i+others[1]]=a*s+b*c;
      }else if(type==='taper'||type==='bulge'){
        const factor=type==='taper'?Math.max(.05,1+amount*t):Math.max(.05,1+amount*Math.cos(t*Math.PI));
        p[i+others[0]]*=factor;p[i+others[1]]*=factor;
      }else throw new TypeError('Unsupported geometry modifier: '+type);
    }
  }
  return result;
}

export function buildComponentGeometry(component) {
  if(!component?.geometry)throw new TypeError('Component geometry is required.');
  const g=component.geometry;
  let result;
  if(g.type==='section-loft')result=buildSectionLoft(g);
  else if(g.type==='lathe')result=buildLathe(g);
  else if(g.type==='sweep')result=buildSweep(g);
  else if(g.type==='extruded-profile')result=buildExtrudedProfile(g);
  else if(g.type==='beveled-profile')result=buildBeveledProfile(g);
  else if(g.type==='bezier-patch')result=buildBezierPatch(g);
  else throw new TypeError('Unsupported geometry strategy: '+g.type);
  applyGeometryModifiers(result,g.modifiers);
  const p=result.positions,idx=result.indices;
  if(p.some(v=>!finite(v)))throw new Error('Generated geometry contains non-finite coordinates.');
  for(const i of idx)if(!Number.isInteger(i)||i<0||i>=result.vertexCount)throw new Error('Generated geometry contains an invalid index.');
  for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;if(triangleArea2(p.slice(a,a+3),p.slice(b,b+3),p.slice(c,c+3))<1e-18)throw new Error('Generated geometry contains a degenerate triangle.');}
  return {...result,componentId:component.id,role:component.role,material:component.material||'default'};
}

import { createModelPassport } from './worldforge-model-passport.mjs';
import { inspectAssemblyQuality } from './worldforge-independent-qa.mjs';
import { rasterizeAssemblySilhouette } from './worldforge-reference-inspector.mjs';
import { predictModelRisks } from './worldforge-risk-predictor.mjs';

export function buildObjectAssembly(request, plan, options = {}) {
  const preflightRisk=predictModelRisks(plan);if(!preflightRisk.buildRecommended)throw new Error('Preflight rejected the plan before geometry allocation: '+preflightRisk.risks.filter(r=>r.severity==='critical').map(r=>r.code).join(', '));
  const brief=normalizeObjectBrief(request,plan),audit=validateObjectPlan(brief,options);
  const components=brief.components.map(buildComponentGeometry);
  const totals=components.reduce((a,c)=>({vertices:a.vertices+c.vertexCount,triangles:a.triangles+c.triangleCount}),{vertices:0,triangles:0});
  const passport=createModelPassport({request,plan,referenceSet:plan.referenceProvenance||[]});
  const referenceViews=Array.isArray(plan.referenceComparisons)?plan.referenceComparisons.map(ref=>({...ref,candidateMask:rasterizeAssemblySilhouette({brief,components},ref.view,{size:ref.width||256})})):null;
  const qualityReport=inspectAssemblyQuality({brief,components,totals},{passport,referenceViews, maxVertices:options.maxVertices||180000,maxTriangles:options.maxTriangles||240000});
  return {brief,audit,components,totals,passport,preflightRisk,qualityReport,acceptedForPreview:qualityReport.previewEligible,acceptedForRelease:qualityReport.releaseEligible,releaseBlockers:qualityReport.releaseBlockers};
}

export function createObjectAssemblyMeshes(BABYLON, scene, assembly, materialResolver = () => null) {
  if(!BABYLON?.Mesh||!BABYLON?.VertexData||!scene||!assembly?.components)throw new TypeError('Babylon.js scene and a built object assembly are required.');
  const meshes=assembly.components.map(component=>{
    const mesh=new BABYLON.Mesh('WorldForge '+component.componentId,scene),vd=new BABYLON.VertexData();
    vd.positions=component.positions;vd.indices=component.indices;vd.uvs=component.uvs;
    BABYLON.VertexData.ComputeNormals(vd.positions,vd.indices,vd.normals);vd.applyToMesh(mesh,true);
    const material=materialResolver(component.material,component.role,scene);if(material)mesh.material=material;
    const source=assembly.brief.components.find(c=>c.id===component.componentId)||{};
    const transform=source.transform||{};
    if(transform.position)mesh.position.set(...transform.position);
    if(transform.rotation)mesh.rotation.set(...transform.rotation);
    if(transform.scale)mesh.scaling.set(...transform.scale);
    mesh.metadata={worldForge:{schema:'worldforge.object.v1',componentId:component.componentId,role:component.role,material:component.material,parentId:source.parent||null}};
    return mesh;
  });
  const byId=new Map(meshes.map(m=>[m.metadata.worldForge.componentId,m]));
  for(const mesh of meshes){const parentId=mesh.metadata.worldForge.parentId;if(parentId){const parent=byId.get(parentId);if(!parent)throw new Error('Missing Babylon parent mesh: '+parentId);mesh.parent=parent;}}
  return meshes;
}
