// WorldForge measurable geometry quality gate. Structural metrics are automated;
// resemblance, craftsmanship and visual quality still require reference-view inspection.
const finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function inspectTriangleGeometry(positions,indices,{expectedClosed=false}={}) {
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices)))throw new TypeError('Geometry buffers must be arrays');
 if(!positions.length||positions.length%3)throw new Error('Geometry has no valid vertex positions');
 if(!indices.length||indices.length%3)throw new Error('Geometry has no triangle faces');
 const vertexCount=positions.length/3,triangleCount=indices.length/3;let nonFiniteVertices=0;
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<positions.length;i++){const v=Number(positions[i]);if(!finite(v)){nonFiniteVertices++;continue}const axis=i%3;lo[axis]=Math.min(lo[axis],v);hi[axis]=Math.max(hi[axis],v);}
 const diagonal=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])||1;
 const coincidentTolerance=Math.max(1e-8,diagonal*1e-7),weldTolerance=Math.max(1e-7,diagonal*1e-6);
 const point=i=>[Number(positions[i*3]),Number(positions[i*3+1]),Number(positions[i*3+2])];
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const key=p=>p.map(v=>Math.round(v/weldTolerance)).join(':');
 const orientationParity=keys=>{let inversions=0;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(keys[i]>keys[j])inversions++;return inversions&1;};
 let invalidIndices=0,degenerateTriangles=0,collapsedTriangles=0,duplicateTriangles=0,duplicateBackfaceTriangles=0;
 const edges=new Map(),seenFaces=new Map();
 for(let i=0;i<indices.length;i+=3){
  const a=Number(indices[i]),b=Number(indices[i+1]),c=Number(indices[i+2]);
  if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<vertexCount)){invalidIndices++;continue}
  if(a===b||b===c||c===a){degenerateTriangles++;continue}
  const pa=point(a),pb=point(b),pc=point(c);
  if(![...pa,...pb,...pc].every(finite))continue;
  const ab=distance(pa,pb),bc=distance(pb,pc),ca=distance(pc,pa);
  const ux=pb[0]-pa[0],uy=pb[1]-pa[1],uz=pb[2]-pa[2],vx=pc[0]-pa[0],vy=pc[1]-pa[1],vz=pc[2]-pa[2];
  const area2=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
  if(Math.min(ab,bc,ca)<=coincidentTolerance){collapsedTriangles++;continue}
  if(!finite(area2)||area2<=Math.max(1e-12,diagonal*diagonal*1e-10)){degenerateTriangles++;continue}
  const vertexKeys=[key(pa),key(pb),key(pc)],canonical=vertexKeys.slice().sort(),faceKey=canonical.join('|'),parity=orientationParity(vertexKeys),previous=seenFaces.get(faceKey);
  // Babylon's DOUBLE-sided builders duplicate each face with reversed winding.
  // Count that as one geometric surface; same-winding duplicates remain defects.
  if(previous){if(previous.parity!==parity)duplicateBackfaceTriangles++;else duplicateTriangles++;continue;}
  seenFaces.set(faceKey,{parity});
  for(const [p,q] of [[pa,pb],[pb,pc],[pc,pa]]){const pk=key(p),qk=key(q),edge=pk<qk?pk+'|'+qk:qk+'|'+pk;edges.set(edge,(edges.get(edge)||0)+1)}
 }
 let boundaryEdges=0,nonManifoldEdges=0;for(const n of edges.values()){if(n===1)boundaryEdges++;else if(n!==2)nonManifoldEdges++}
 const degenerateLimit=Math.max(1,Math.ceil(triangleCount*.001)),collapsedLimit=Math.max(3,Math.ceil(triangleCount*.02));
 const closed=boundaryEdges===0&&nonManifoldEdges===0;
 const valid=nonFiniteVertices===0&&invalidIndices===0&&degenerateTriangles<=degenerateLimit&&collapsedTriangles<=collapsedLimit&&duplicateTriangles===0&&(!expectedClosed||closed),warnings=[];
 if(boundaryEdges)warnings.push(boundaryEdges+' boundary edges');if(nonManifoldEdges)warnings.push(nonManifoldEdges+' non-manifold edges');
 if(degenerateTriangles)warnings.push(degenerateTriangles+' collinear/zero-area triangles (tolerance '+degenerateLimit+')');
 if(collapsedTriangles)warnings.push(collapsedTriangles+' collapsed pole/cap triangles (tolerance '+collapsedLimit+')');
 if(duplicateBackfaceTriangles)warnings.push(duplicateBackfaceTriangles+' reverse-wound duplicate faces ignored for two-sided surface topology');
 if(duplicateTriangles)warnings.push(duplicateTriangles+' same-winding duplicate faces');
 if(expectedClosed&&!closed)warnings.push('closed shell required but topology is open');
 return {valid,closed,vertexCount,triangleCount,edgeCount:edges.size,boundaryEdges,nonManifoldEdges,nonFiniteVertices,invalidIndices,degenerateTriangles,degenerateLimit,collapsedTriangles,collapsedLimit,duplicateTriangles,duplicateBackfaceTriangles,coincidentTolerance,warnings};
}
export function repairWorldForgeGeometry(BABYLON,meshes,{maxRemovalRatio=.75}={}){
 if(!BABYLON?.SubMesh?.AddToMesh)throw new Error('Babylon SubMesh support is required for safe geometry repair.');
 if(!Number.isFinite(maxRemovalRatio)||maxRemovalRatio<=0||maxRemovalRatio>.9)throw new RangeError('Invalid geometry repair ratio.');
 const details=[],skipped=[];let removedTriangles=0,meshesRepaired=0;
 for(const mesh of meshes||[]){
  if(!mesh||mesh.isDisposed?.()||typeof mesh.getIndices!=='function'||typeof mesh.getVerticesData!=='function')continue;
  if(mesh.skeleton||mesh.morphTargetManager||mesh.isAnInstance||mesh.hasThinInstances||mesh.physicsBody||mesh.physicsImpostor||mesh.animations?.length){skipped.push({name:mesh.name,reason:'protected animated/instanced/physical mesh'});continue;}
  const positions=mesh.getVerticesData(BABYLON.VertexBuffer.PositionKind)||mesh.getVerticesData('position'),indices=mesh.getIndices();
  if(!positions?.length||!indices?.length||indices.length%3)continue;
  const vertexCount=positions.length/3,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let finitePositions=true;for(let i=0;i<positions.length;i++){const v=Number(positions[i]);if(!finite(v)){finitePositions=false;break;}const axis=i%3;lo[axis]=Math.min(lo[axis],v);hi[axis]=Math.max(hi[axis],v);}
  if(!finitePositions){skipped.push({name:mesh.name,reason:'non-finite positions; repair refused'});continue;}
  const diagonal=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])||1,tolerance=Math.max(1e-8,diagonal*1e-7);
  const point=i=>[positions[i*3],positions[i*3+1],positions[i*3+2]],distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const originalSubMeshes=(mesh.subMeshes?.length?mesh.subMeshes:[{materialIndex:0,verticesStart:0,verticesCount:vertexCount,indexStart:0,indexCount:indices.length}]);
  const filtered=[],rebuiltSubMeshes=[];let collapsed=0,invalid=0,covered=0;
  for(const sub of originalSubMeshes){
   const start=Math.max(0,sub.indexStart||0),end=Math.min(indices.length,start+(sub.indexCount??indices.length-start));
   if((end-start)%3){invalid++;continue;}
   const nextStart=filtered.length;
   for(let i=start;i<end;i+=3){
    covered+=3;const a=Number(indices[i]),b=Number(indices[i+1]),d=Number(indices[i+2]);
    if(![a,b,d].every(v=>Number.isInteger(v)&&v>=0&&v<vertexCount)){invalid++;filtered.push(a,b,d);continue;}
    const pa=point(a),pb=point(b),pc=point(d);
    if(a===b||b===d||d===a||Math.min(distance(pa,pb),distance(pb,pc),distance(pc,pa))<=tolerance){collapsed++;continue;}
    filtered.push(a,b,d);
   }
   rebuiltSubMeshes.push({materialIndex:sub.materialIndex??0,verticesStart:sub.verticesStart??0,verticesCount:sub.verticesCount??vertexCount,indexStart:nextStart,indexCount:filtered.length-nextStart});
  }
  if(covered!==indices.length){skipped.push({name:mesh.name,reason:'submesh index ranges do not cover the complete index buffer'});continue;}
  const total=indices.length/3,ratio=collapsed/Math.max(1,total);
  if(!collapsed)continue;
  if(invalid||ratio>maxRemovalRatio||filtered.length<3){skipped.push({name:mesh.name,reason:invalid?'invalid indices prevent safe cleanup':ratio>maxRemovalRatio?'more than '+Math.round(maxRemovalRatio*100)+'% of faces collapse':'all faces collapse',collapsed,total});continue;}
  const oldSubMeshes=mesh.subMeshes?.length||0;
  mesh.setIndices(filtered,vertexCount,false);mesh.releaseSubMeshes?.();
  for(const sub of rebuiltSubMeshes)if(sub.indexCount)BABYLON.SubMesh.AddToMesh(sub.materialIndex,sub.verticesStart,sub.verticesCount,sub.indexStart,sub.indexCount,mesh);
  if(BABYLON.VertexData?.ComputeNormals){
   const normals=[];BABYLON.VertexData.ComputeNormals(positions,filtered,normals);
   if(mesh.isVerticesDataPresent?.(BABYLON.VertexBuffer.NormalKind))mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind,normals,false,false);
   else mesh.setVerticesData(BABYLON.VertexBuffer.NormalKind,normals,false,3);
  }
  mesh.refreshBoundingInfo?.();
  mesh.metadata={...(mesh.metadata||{}),worldForgeGeometryRepair:{removedCollapsedTriangles:collapsed,originalTriangles:total,remainingTriangles:filtered.length/3,subMeshesRebuilt:oldSubMeshes>0}};
  removedTriangles+=collapsed;meshesRepaired++;details.push({name:mesh.name,removedTriangles:collapsed,originalTriangles:total,remainingTriangles:filtered.length/3});
 }
 return {meshesVisited:(meshes||[]).length,meshesRepaired,removedTriangles,details,skipped};
}
export function evaluateModelMeshes(meshes,{referenceViewCount=0,referenceProvided=false,minTriangles=80,maxTriangles=300000,maxVertices=200000,maxComponents=128}={}) {
 if(!Array.isArray(meshes))throw new TypeError('meshes must be an array');
 if(![minTriangles,maxTriangles,maxVertices,maxComponents].every(finite)||minTriangles<1||maxTriangles<minTriangles||maxVertices<3||maxComponents<1)throw new RangeError('Invalid WorldForge quality limits');
 const renderable=meshes.filter(m=>m&&typeof m.getVerticesData==='function'&&typeof m.getIndices==='function'&&(m.getTotalVertices?.()||0)>0),blockers=[];
 if(!renderable.length)blockers.push('нет геометрических мешей');
 const audits=renderable.map(m=>inspectTriangleGeometry(m.getVerticesData('position')||[],m.getIndices()||[]));
 audits.forEach((a,i)=>{if(!a.valid)blockers.push('меш '+(i+1)+': геометрическая ошибка (NaN '+a.nonFiniteVertices+', индексы '+a.invalidIndices+', вырожденные '+a.degenerateTriangles+', схлопнутые '+a.collapsedTriangles+', дубли '+a.duplicateTriangles+')');if(a.nonManifoldEdges)blockers.push('меш '+(i+1)+': non-manifold топология')});
 const vertices=audits.reduce((n,a)=>n+a.vertexCount,0),triangles=audits.reduce((n,a)=>n+a.triangleCount,0),boundaryEdges=audits.reduce((n,a)=>n+a.boundaryEdges,0),nonManifoldEdges=audits.reduce((n,a)=>n+a.nonManifoldEdges,0),degenerateTriangles=audits.reduce((n,a)=>n+a.degenerateTriangles,0),materials=new Set(renderable.map(m=>m.material).filter(Boolean));
 if(triangles<minTriangles)blockers.push('недостаточная геометрия: '+triangles+' треугольников, минимум '+minTriangles);
 if(triangles>maxTriangles)blockers.push('слишком тяжёлая геометрия: '+triangles+' треугольников, лимит '+maxTriangles);
 if(vertices>maxVertices)blockers.push('слишком много вершин: '+vertices+', лимит '+maxVertices);
 if(renderable.length>maxComponents)blockers.push('слишком много компонентов: '+renderable.length+', лимит '+maxComponents);
 const density=clamp(Math.log10(Math.max(1,triangles))/Math.log10(2500),0,1),partScore=clamp(renderable.length/8,0,1),materialScore=clamp(materials.size/4,0,1),topologyScore=nonManifoldEdges?0:boundaryEdges?Math.max(.25,1-boundaryEdges/Math.max(1,triangles*3)):1;
 let score=Math.floor(100*(.5*topologyScore+.2*density+.15*partScore+.15*materialScore));if(blockers.length)score=Math.min(49,score);const warnings=[];
 if(triangles<160)warnings.push('низкая геометрическая детализация: '+triangles+' треугольников');if(renderable.length<3)warnings.push('мало отдельных конструктивных компонентов: '+renderable.length);if(materials.size<2)warnings.push('мало материалов: '+materials.size);if(boundaryEdges)warnings.push(boundaryEdges+' открытых граничных рёбер; проверь торцы и толщину');if(degenerateTriangles)warnings.push(degenerateTriangles+' вырожденных треугольников; малое количество допускается только в пределах 0,1% на меш');
 if(!referenceProvided)warnings.push('эталон не привязан: визуальное сходство не оценивалось');else if(referenceViewCount<3)warnings.push('нужно не менее 3 ракурсов для межракурсной проверки');
 return {score,vertices,triangles,components:renderable.length,materials:materials.size,boundaryEdges,nonManifoldEdges,degenerateTriangles,collapsedTriangles:audits.reduce((n,a)=>n+a.collapsedTriangles,0),duplicateTriangles:audits.reduce((n,a)=>n+a.duplicateTriangles,0),duplicateBackfaceTriangles:audits.reduce((n,a)=>n+a.duplicateBackfaceTriangles,0),blockers,warnings,summary:vertices+' вершин · '+triangles+' треугольников · '+renderable.length+' мешей · '+materials.size+' материалов · '+boundaryEdges+' граничных рёбер',audits,visualSimilarity:'not-evaluated'};
}
export function assertModelExportable(report){if(!report||!Array.isArray(report.blockers))throw new TypeError('WorldForge QA report required');if(report.blockers.length)throw new Error('WorldForge quality gate: '+report.blockers.join('; '));return report}


const TRANSPARENT_MATERIAL_HINT=/glass|clear|transparent|translucent|crystal|lens|bubble|refraction|liquid|soda|water|juice|fluid/i;
const REFLECTIVE_MATERIAL_HINT=/metal|steel|chrome|aluminium|aluminum|glass|crystal|polished|lacquer|gloss/i;
export function inspectMaterialQuality(meshes,{environmentReady=false}={}){
 const materials=[...new Set((meshes||[]).map(mesh=>mesh?.material).filter(Boolean))],blockers=[],warnings=[],details=[];
 let transparentCount=0,reflectiveCount=0,matteMetalCount=0;
 for(const material of materials){
  const name=String(material.name||'unnamed material'),alpha=Number.isFinite(material.alpha)?material.alpha:1;
  const roughness=Number.isFinite(material.roughness)?material.roughness:null,metallic=Number.isFinite(material.metallic)?material.metallic:null;
  const transparent=alpha<.985||material.transparencyMode===2||material.useAlphaFromAlbedoTexture===true;
  const intentional=TRANSPARENT_MATERIAL_HINT.test(name);
  const reflective=(metallic!==null&&metallic>=.25)||REFLECTIVE_MATERIAL_HINT.test(name);
  if(transparent)transparentCount++;
  if(reflective)reflectiveCount++;
  if(transparent&&!intentional&&alpha<.96)blockers.push('Непредусмотренная прозрачность материала «'+name+'» (alpha '+alpha.toFixed(2)+'): непрозрачная деталь может просвечивать.');
  if(reflective&&roughness!==null&&roughness>.68&&metallic!==null&&metallic>.45){matteMetalCount++;warnings.push('Слишком матовая отражающая поверхность «'+name+'»: metallic '+metallic.toFixed(2)+', roughness '+roughness.toFixed(2)+'.');}
  if(intentional&&alpha<.32)warnings.push('Слишком прозрачный слой «'+name+'» (alpha '+alpha.toFixed(2)+'): внутренние стыки могут чрезмерно просвечивать.');
  details.push({name,alpha,roughness,metallic,transparent,intentional,reflective,environmentIntensity:Number.isFinite(material.environmentIntensity)?material.environmentIntensity:null});
 }
 if(reflectiveCount&&!environmentReady)blockers.push('Есть отражающие материалы, но окружение для PBR-отражений не загружено.');
 return {materialCount:materials.length,transparentCount,reflectiveCount,matteMetalCount,blockers,warnings,details};
}
export function repairWorldForgeMaterials(meshes,{environmentIntensity=1.15}={}){
 const materials=[...new Set((meshes||[]).map(mesh=>mesh?.material).filter(Boolean))],changes=[];
 for(const material of materials){
  const name=String(material.name||'unnamed material');
  if(material.alpha<.985&&!TRANSPARENT_MATERIAL_HINT.test(name)&&material.alpha<.96){
   changes.push(name+': восстановлена непрозрачность');material.alpha=1;
   if('transparencyMode' in material)material.transparencyMode=0;
   if('useAlphaFromAlbedoTexture' in material)material.useAlphaFromAlbedoTexture=false;
  }
  const alpha=Number.isFinite(material.alpha)?material.alpha:1,intentionalTransparent=TRANSPARENT_MATERIAL_HINT.test(name)&&alpha<.985,crystal=/crystal/i.test(name),liquid=/liquid|soda|water|juice|fluid/i.test(name),glass=/glass|lens/i.test(name);
  if('environmentIntensity' in material){const current=Number.isFinite(material.environmentIntensity)?material.environmentIntensity:1;if(intentionalTransparent){const target=crystal ? 0.95 : liquid ? 0.78 : glass ? 0.78 : 0.85;material.environmentIntensity=Math.min(current,target);}else if(REFLECTIVE_MATERIAL_HINT.test(name)||(Number.isFinite(material.metallic)&&material.metallic>.2)|| (Number.isFinite(material.roughness)&&material.roughness<.25)){material.environmentIntensity=Math.max(current,environmentIntensity);}}
  if(Number.isFinite(material.metallic)&&Number.isFinite(material.roughness)&&material.metallic>.45&&material.roughness>.68){
   const previous=material.roughness;material.roughness=.56;
   changes.push(name+': roughness '+previous.toFixed(2)+' → 0.56 для читаемых отражений');
  }
  if(intentionalTransparent&&material.alpha>0){
   const target=crystal ? 0.42 : glass ? (/inner/i.test(name) ? 0.34 : 0.44) : liquid ? 0.96 : 0.4;
   if(material.alpha<target){const previous=material.alpha;material.alpha=target;changes.push(name+': прозрачность откалибрована '+previous.toFixed(2)+' → '+material.alpha.toFixed(2));}
   if('transparencyMode' in material)material.transparencyMode=2;
   if('separateCullingPass' in material)material.separateCullingPass=true;
   if('needDepthPrePass' in material)material.needDepthPrePass=true;
  }
 }
 return {materials:materials.length,changes};
}
export function analyzeRenderedView(imageData,width,height){
 if(!imageData||!imageData.length||!Number.isInteger(width)||!Number.isInteger(height)||imageData.length<width*height*4)throw new TypeError('Rendered view pixels are missing');
 const sample=(x,y)=>{const i=(y*width+x)*4;return [imageData[i],imageData[i+1],imageData[i+2]]};
 const corners=[sample(2,2),sample(width-3,2),sample(2,height-3),sample(width-3,height-3)];
 const bg=corners[0].map((_,k)=>corners.reduce((sum,p)=>sum+p[k],0)/corners.length);
 let foreground=0,bright=0,veryDark=0,sum=0,sumSq=0,opaque=0;
 const stride=Math.max(1,Math.floor(Math.sqrt(width*height/12000)));
 for(let y=0;y<height;y+=stride)for(let x=0;x<width;x+=stride){
  const i=(y*width+x)*4,r=imageData[i],g=imageData[i+1],b=imageData[i+2],a=imageData[i+3],lum=.2126*r+.7152*g+.0722*b;
  const distance=Math.hypot(r-bg[0],g-bg[1],b-bg[2]);
  if(distance>24)foreground++;
  if(Math.min(r,g,b)>205)bright++;
  if(lum<18)veryDark++;
  sum+=lum;sumSq+=lum*lum;if(a>250)opaque++;
 }
 const total=Math.ceil(width/stride)*Math.ceil(height/stride),mean=sum/total,variance=Math.max(0,sumSq/total-mean*mean);
 return {foregroundRatio:foreground/total,highlightRatio:bright/total,darkRatio:veryDark/total,meanLuminance:mean,luminanceDeviation:Math.sqrt(variance),opaqueRatio:opaque/total};
}

export function inspectTransparentLayerIntersections(meshes){
 const transparent=(meshes||[]).filter(mesh=>mesh?.material&&((mesh.material.alpha??1)<.985||mesh.material.transparencyMode===2));
 const warnings=[],pairs=[],containedPairs=[];const bounds=mesh=>{mesh.computeWorldMatrix?.(true);const b=mesh.getBoundingInfo?.()?.boundingBox;if(!b)return null;const lo=b.minimumWorld,hi=b.maximumWorld;return {lo,hi,volume:Math.max(0,hi.x-lo.x)*Math.max(0,hi.y-lo.y)*Math.max(0,hi.z-lo.z)}};
 const all=(meshes||[]).map(mesh=>({mesh,b:bounds(mesh)})).filter(x=>x.b),index=new Map(all.map((x,i)=>[x.mesh,i])),transparentSet=new Set(transparent);
 for(const item of transparent){const a=bounds(item);if(!a)continue;for(const other of all){if(other.mesh===item||!other.b)continue;if(transparentSet.has(other.mesh)&&index.get(other.mesh)<index.get(item))continue;
  const dx=Math.max(0,Math.min(a.hi.x,other.b.hi.x)-Math.max(a.lo.x,other.b.lo.x)),dy=Math.max(0,Math.min(a.hi.y,other.b.hi.y)-Math.max(a.lo.y,other.b.lo.y)),dz=Math.max(0,Math.min(a.hi.z,other.b.hi.z)-Math.max(a.lo.z,other.b.lo.z)),intersection=dx*dy*dz,ratio=intersection/Math.max(1e-9,Math.min(a.volume,other.b.volume));
  if(ratio>=.92){containedPairs.push({transparentMesh:item.name,containedMesh:other.mesh.name,overlapRatio:ratio});continue;}
  if(ratio>.08)pairs.push({transparentMesh:item.name,overlappingMesh:other.mesh.name,overlapRatio:ratio});
 }}
 if(pairs.length)warnings.push('Обнаружено '+pairs.length+' частичных пересечений AABB прозрачных слоёв с другими деталями; требуется контроль стыков вблизи. Полное вложение слоёв ('+containedPairs.length+') не считается пересечением: AABB не доказывает самопересечение сеток.');
 return {count:pairs.length,containedCount:containedPairs.length,pairs,containedPairs,warnings};
}
