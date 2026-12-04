// WorldForge measurable geometry quality gate. Structural metrics are automated;
// resemblance, craftsmanship and visual quality still require reference-view inspection.
const finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function inspectTriangleGeometry(positions,indices,{expectedClosed=false}={}) {
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices)))throw new TypeError('Geometry buffers must be arrays');
 if(!positions.length||positions.length%3)throw new Error('Geometry has no valid vertex positions');
 if(!indices.length||indices.length%3)throw new Error('Geometry has no triangle faces');
 const vertexCount=positions.length/3,triangleCount=indices.length/3;let nonFiniteVertices=0;
 for(let i=0;i<positions.length;i++)if(!finite(Number(positions[i])))nonFiniteVertices++;
 let invalidIndices=0,degenerateTriangles=0;const edges=new Map();
 for(let i=0;i<indices.length;i+=3){const a=Number(indices[i]),b=Number(indices[i+1]),c=Number(indices[i+2]);
  if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<vertexCount)){invalidIndices++;continue}
  if(a===b||b===c||c===a){degenerateTriangles++;continue}
  const ax=positions[a*3],ay=positions[a*3+1],az=positions[a*3+2],bx=positions[b*3],by=positions[b*3+1],bz=positions[b*3+2],cx=positions[c*3],cy=positions[c*3+1],cz=positions[c*3+2];
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,area2=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
  if(!finite(area2)||area2<1e-10)degenerateTriangles++;
  for(const [p,q] of [[a,b],[b,c],[c,a]]){const key=p<q?p+':'+q:q+':'+p;edges.set(key,(edges.get(key)||0)+1)}
 }
 let boundaryEdges=0,nonManifoldEdges=0;for(const n of edges.values()){if(n===1)boundaryEdges++;else if(n!==2)nonManifoldEdges++}
 const valid=nonFiniteVertices===0&&invalidIndices===0&&degenerateTriangles===0,closed=boundaryEdges===0&&nonManifoldEdges===0,warnings=[];
 if(boundaryEdges)warnings.push(boundaryEdges+' boundary edges');if(nonManifoldEdges)warnings.push(nonManifoldEdges+' non-manifold edges');if(expectedClosed&&!closed)warnings.push('closed shell required but topology is open');
 return {valid,closed,vertexCount,triangleCount,edgeCount:edges.size,boundaryEdges,nonManifoldEdges,nonFiniteVertices,invalidIndices,degenerateTriangles,warnings};
}
export function evaluateModelMeshes(meshes,{referenceViewCount=0,referenceProvided=false,minTriangles=80,maxTriangles=250000,maxVertices=200000,maxComponents=128}={}) {
 if(!Array.isArray(meshes))throw new TypeError('meshes must be an array');
 if(![minTriangles,maxTriangles,maxVertices,maxComponents].every(finite)||minTriangles<1||maxTriangles<minTriangles||maxVertices<3||maxComponents<1)throw new RangeError('Invalid WorldForge quality limits');
 const renderable=meshes.filter(m=>m&&typeof m.getVerticesData==='function'&&typeof m.getIndices==='function'&&(m.getTotalVertices?.()||0)>0),blockers=[];
 if(!renderable.length)blockers.push('нет геометрических мешей');
 const audits=renderable.map(m=>inspectTriangleGeometry(m.getVerticesData('position')||[],m.getIndices()||[]));
 const appearanceAudits=inspectMaterialAppearance(renderable),seamAudit=inspectAssemblySeams(renderable);
 appearanceAudits.blockers.forEach(x=>blockers.push(x));
 seamAudit.blockers.forEach(x=>blockers.push(x));
 audits.forEach((a,i)=>{if(!a.valid)blockers.push('меш '+(i+1)+': повреждённая геометрия');if(a.nonManifoldEdges)blockers.push('меш '+(i+1)+': non-manifold топология')});
 const vertices=audits.reduce((n,a)=>n+a.vertexCount,0),triangles=audits.reduce((n,a)=>n+a.triangleCount,0),boundaryEdges=audits.reduce((n,a)=>n+a.boundaryEdges,0),nonManifoldEdges=audits.reduce((n,a)=>n+a.nonManifoldEdges,0),materials=new Set(renderable.map(m=>m.material).filter(Boolean));
 if(triangles<minTriangles)blockers.push('недостаточная геометрия: '+triangles+' треугольников, минимум '+minTriangles);
 if(triangles>maxTriangles)blockers.push('слишком тяжёлая геометрия: '+triangles+' треугольников, лимит '+maxTriangles);
 if(vertices>maxVertices)blockers.push('слишком много вершин: '+vertices+', лимит '+maxVertices);
 if(renderable.length>maxComponents)blockers.push('слишком много компонентов: '+renderable.length+', лимит '+maxComponents);
 const density=clamp(Math.log10(Math.max(1,triangles))/Math.log10(2500),0,1),partScore=clamp(renderable.length/8,0,1),materialScore=clamp(materials.size/4,0,1),topologyScore=nonManifoldEdges?0:boundaryEdges?Math.max(.25,1-boundaryEdges/Math.max(1,triangles*3)):1;
 const score=Math.round(100*(.5*topologyScore+.2*density+.15*partScore+.15*materialScore)),warnings=[];
 if(triangles<160)warnings.push('низкая геометрическая детализация: '+triangles+' треугольников');if(renderable.length<3)warnings.push('мало отдельных конструктивных компонентов: '+renderable.length);if(materials.size<2)warnings.push('мало материалов: '+materials.size);if(boundaryEdges)warnings.push(boundaryEdges+' открытых граничных рёбер; проверь торцы и толщину');
 if(!referenceProvided)warnings.push('эталон не привязан: визуальное сходство не оценивалось');else if(referenceViewCount<3)warnings.push('нужно не менее 3 ракурсов для межракурсной проверки');
 return {score,vertices,triangles,components:renderable.length,materials:materials.size,boundaryEdges,nonManifoldEdges,appearanceAudits,seamAudit,blockers,warnings,summary:vertices+' вершин · '+triangles+' треугольников · '+renderable.length+' мешей · '+materials.size+' материалов · '+boundaryEdges+' граничных рёбер',audits,visualSimilarity:'not-evaluated'};
}
export function assertModelExportable(report){if(!report||!Array.isArray(report.blockers))throw new TypeError('WorldForge QA report required');if(report.blockers.length)throw new Error('WorldForge quality gate: '+report.blockers.join('; '));return report}


function flattenMaterials(materials) {
 const out=new Set();
 const visit=m=>{if(!m||out.has(m))return;out.add(m);for(const sub of m.subMaterials||[])visit(sub)};
 for(const material of materials)visit(material);
 return [...out];
}

/** Audits PBR reflectance and unintended transparency without silently rewriting author materials. */
export function inspectMaterialAppearance(meshes=[],{roughnessWarning=.9,alphaTolerance=.005}={}) {
 const materials=flattenMaterials(meshes.map(mesh=>mesh?.material)),blockers=[],warnings=[],rows=[];
 for(const material of materials) {
  const name=String(material.name||'material'),alpha=Number.isFinite(material.alpha)?material.alpha:1;
  const metallic=Number.isFinite(material.metallic)?material.metallic:null;
  const roughness=Number.isFinite(material.roughness)?material.roughness:
   Number.isFinite(material.microSurface)?1-material.microSurface:null;
  const intentional=!!(material.metadata?.worldforgeTransparencyIntent||material.worldforgeTransparencyIntent);
  const environment=material.reflectionTexture||material.environmentTexture||material.getScene?.()?.environmentTexture;
  const hasEnvironment=!!environment&&!(typeof environment.isReady==='function'&&!environment.isReady());
  const row={name,alpha,metallic,roughness,transparent:alpha<1-alphaTolerance,intentionalTransparency:intentional,hasEnvironment};
  if(row.transparent&&!intentional)blockers.push('материал '+name+': непреднамеренная прозрачность (alpha '+alpha.toFixed(3)+')');
  if(metallic!==null&&metallic>.15&&!hasEnvironment)blockers.push('материал '+name+': металлический PBR без environment/reflection texture — отражения не будут корректными');
  if(metallic!==null&&metallic>.15&&roughness!==null&&roughness>roughnessWarning)warnings.push('материал '+name+': высокая roughness '+roughness.toFixed(2)+' делает металл визуально матовым');
  if(roughness!==null&&roughness<.08)warnings.push('материал '+name+': почти зеркальная roughness '+roughness.toFixed(2)+' — проверьте пересвет и отражения');
  rows.push(row);
 }
 return {passed:blockers.length===0,materials:rows.length,blockers,warnings,rows};
}

/** Detects duplicate coplanar triangles across separate parts — a deterministic z-fighting/internal-face warning. */
export function inspectAssemblySeams(meshes=[],{precision=1e-5,maxReported=100}={}) {
 if(!Number.isFinite(precision)||precision<=0)throw new RangeError('precision must be positive');
 const owners=new Map();
 const quantize=v=>Math.round(Number(v)/precision);
 for(let meshIndex=0;meshIndex<meshes.length;meshIndex++) {
  const mesh=meshes[meshIndex],positions=mesh?.getVerticesData?.('position')||[],indices=mesh?.getIndices?.()||[];
  if(!positions.length||!indices.length)continue;
  mesh.computeWorldMatrix?.(true);
  const matrix=mesh.getWorldMatrix?.()?.m;
  const worldPoint=id=>{
   const x=Number(positions[id*3]),y=Number(positions[id*3+1]),z=Number(positions[id*3+2]);
   if(!matrix||matrix.length<16)return [x,y,z];
   const w=x*matrix[3]+y*matrix[7]+z*matrix[11]+matrix[15]||1;
   return [(x*matrix[0]+y*matrix[4]+z*matrix[8]+matrix[12])/w,(x*matrix[1]+y*matrix[5]+z*matrix[9]+matrix[13])/w,(x*matrix[2]+y*matrix[6]+z*matrix[10]+matrix[14])/w];
  };
  for(let i=0;i+2<indices.length;i+=3) {
   const ids=[indices[i],indices[i+1],indices[i+2]];
   if(ids.some(id=>!Number.isInteger(id)||id<0||id*3+2>=positions.length))continue;
   const vertices=ids.map(id=>worldPoint(id).map(quantize).join(',')).sort();
   const key=vertices.join('|'),owner=owners.get(key)||new Set();owner.add(meshIndex);owners.set(key,owner);
  }
 }
 const duplicates=[...owners.entries()].filter(([,owner])=>owner.size>1);
 const blockers=duplicates.length?['обнаружено '+duplicates.length+' совпадающих треугольников между деталями: возможны внутренние поверхности и z-fighting']: [];
 return {passed:duplicates.length===0,duplicateTriangleCount:duplicates.length,examples:duplicates.slice(0,maxReported).map(([key,owner])=>({triangle:key,meshIndices:[...owner]})),blockers};
}

/** A delivery certificate requires evidence from every canonical inspection angle, not a self-declared checkbox. */
export function auditMultiViewEvidence(evidence=[],{requiredAngles=20}={}) {
 if(!Number.isInteger(requiredAngles)||requiredAngles<4||requiredAngles>64)throw new RangeError('requiredAngles must be between 4 and 64');
 const angles=new Set(),invalid=[];
 for(const item of evidence) {
  const angle=Number(item?.angle);
  if(!Number.isFinite(angle)||angle<0||angle>=360||typeof item?.imageHash!=='string'||item.imageHash.length<16) {invalid.push(item);continue;}
  angles.add(Math.round(angle*100)/100);
 }
 const missing=requiredAngles-angles.size;
 return {passed:missing===0&&invalid.length===0,requiredAngles,capturedAngles:angles.size,missingAngles:Math.max(0,missing),invalidEvidence:invalid.length,blockers:[...(missing?['не хватает подтверждённых ракурсов: '+angles.size+'/'+requiredAngles]:[]),...(invalid.length?['есть ракурсы без валидного imageHash или угла']:[])]};
}
