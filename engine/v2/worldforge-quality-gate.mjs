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
 return {score,vertices,triangles,components:renderable.length,materials:materials.size,boundaryEdges,nonManifoldEdges,blockers,warnings,summary:vertices+' вершин · '+triangles+' треугольников · '+renderable.length+' мешей · '+materials.size+' материалов · '+boundaryEdges+' граничных рёбер',audits,visualSimilarity:'not-evaluated'};
}
export function assertModelExportable(report){if(!report||!Array.isArray(report.blockers))throw new TypeError('WorldForge QA report required');if(report.blockers.length)throw new Error('WorldForge quality gate: '+report.blockers.join('; '));return report}
