const finite=Number.isFinite;
const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,s)=>a.map(value=>value*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a);
const normalize=a=>{const n=length(a);if(n<1e-10)throw new Error("Selected faces contain a degenerate triangle.");return mul(a,1/n);};

function validateMesh(positions,indices){
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices))||!positions.length||positions.length%3||!indices.length||indices.length%3)throw new TypeError("A valid indexed triangle mesh is required.");
 const count=positions.length/3;
 for(const value of positions)if(!finite(Number(value)))throw new TypeError("Mesh positions must be finite.");
 for(const value of indices)if(!Number.isInteger(Number(value))||value<0||value>=count)throw new RangeError("Mesh contains an invalid triangle index.");
}

export function buildExtrudeInsetGeometry(positions,indices,{faceIndices,distance=0,inset=0,uvs=null,maxTriangles=240000}={}){
 validateMesh(positions,indices);
 const faceCount=indices.length/3;
 if(!Array.isArray(faceIndices)||!faceIndices.length)throw new TypeError("Select one or more faces before Extrude / Inset.");
 const selected=[...new Set(faceIndices.map(Number))];
 if(selected.some(face=>!Number.isInteger(face)||face<0||face>=faceCount))throw new RangeError("Selected face index is outside the source mesh.");
 if(!finite(distance)||Math.abs(distance)>100)throw new RangeError("Extrude distance must be finite and within ±100 model units.");
 if(!finite(inset)||inset<0||inset>100)throw new RangeError("Inset distance must be between 0 and 100 model units.");
 if(Math.abs(distance)<1e-10&&inset<1e-10)throw new RangeError("Set a non-zero Extrude distance or Inset distance.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Triangle budget must be an integer from 1 to 1000000.");
 if(uvs&&uvs.length!==positions.length/3*2)throw new RangeError("UV0 count must match the source vertex count.");

 const point=id=>[Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2])];
 const selectedSet=new Set(selected),faceNormals=[],selectedVertices=new Set(),edgeUse=new Map(),boundary=[];
 for(const face of selected){
  const offset=face*3,a=Number(indices[offset]),b=Number(indices[offset+1]),c=Number(indices[offset+2]),pa=point(a),pb=point(b),pc=point(c);
  const normal=normalize(cross(sub(pb,pa),sub(pc,pa)));
  faceNormals.push(normal);selectedVertices.add(a);selectedVertices.add(b);selectedVertices.add(c);
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const key=edgeKey(u,v),entry=edgeUse.get(key)||{a:u,b:v,count:0};
   entry.count++;edgeUse.set(key,entry);
  }
 }
 const normal=normalize(faceNormals.reduce((sum,n)=>add(sum,n),[0,0,0]));
 if(faceNormals.some(n=>dot(n,normal)<.9))throw new Error("Extrude / Inset currently requires a coherent face region; split strongly curved selections into smaller regions.");
 for(const edge of edgeUse.values()){if(edge.count>2)throw new Error("Selected region contains a non-manifold edge.");if(edge.count===1)boundary.push(edge);}
 if(!boundary.length)throw new Error("Selected region has no boundary loop. Select a face region with an open perimeter.");
 const adjacency=new Map();
 for(const face of selected){
  const offset=face*3,ids=[Number(indices[offset]),Number(indices[offset+1]),Number(indices[offset+2])];
  for(const id of ids){const list=adjacency.get(id)||[];list.push(face);adjacency.set(id,list);}
 }
 const connected=new Set([selected[0]]),queue=[selected[0]];
 while(queue.length){const face=queue.pop(),offset=face*3;for(const id of [Number(indices[offset]),Number(indices[offset+1]),Number(indices[offset+2])])for(const other of adjacency.get(id)||[])if(!connected.has(other)){connected.add(other);queue.push(other);}}
 if(connected.size!==selected.length)throw new Error("Selected faces must form one connected region.");

 const boundaryVertices=new Set(boundary.flatMap(edge=>[edge.a,edge.b]));
 const center=Array.from(boundaryVertices).reduce((sum,id)=>add(sum,point(id)),[0,0,0]).map(value=>value/boundaryVertices.size);
 const minEdge=Math.min(...boundary.map(edge=>length(sub(point(edge.a),point(edge.b)))));
 const actualInset=Math.min(inset,minEdge*.45);
 const outPositions=Array.from(positions,Number),outUvs=uvs?Array.from(uvs,Number):null,topIndex=new Map();
 for(const id of selectedVertices){
  let p=point(id);
  if(boundaryVertices.has(id)&&actualInset>0){
   const toward=sub(center,p),planar=sub(toward,mul(normal,dot(toward,normal))),span=length(planar);
   if(span>1e-10)p=add(p,mul(planar,actualInset/span));
  }
  p=add(p,mul(normal,distance));
  const next=outPositions.length/3;outPositions.push(...p);topIndex.set(id,next);
  if(outUvs)outUvs.push(Number(uvs[id*2]),Number(uvs[id*2+1]));
 }
 const outIndices=[],outFaceMaterials=[];
 for(let face=0;face<faceCount;face++){
  const offset=face*3,a=Number(indices[offset]),b=Number(indices[offset+1]),c=Number(indices[offset+2]);
  if(selectedSet.has(face))outIndices.push(topIndex.get(a),topIndex.get(b),topIndex.get(c));
  else outIndices.push(a,b,c);
 }
 for(const edge of boundary){
  const a=edge.a,b=edge.b,topA=topIndex.get(a),topB=topIndex.get(b);
  outIndices.push(a,b,topB,a,topB,topA);
 }
 const triangleCount=outIndices.length/3;
 if(triangleCount>maxTriangles)throw new RangeError("Extrude / Inset exceeds the triangle budget.");
 if(outPositions.some(value=>!finite(value))||outIndices.some(index=>!Number.isInteger(index)||index<0||index>=outPositions.length/3))throw new Error("Extrude / Inset produced invalid geometry.");
 return {positions:outPositions,indices:outIndices,uvs:outUvs,vertexCount:outPositions.length/3,triangleCount,selectedFaces:selected.length,boundaryEdges:boundary.length,extrudeDistance:distance,insetDistance:actualInset,operation:"extrude-inset"};
}


export function findBoundaryLoops(positions,indices){
 validateMesh(positions,indices);
 const edges=new Map();
 for(let offset=0;offset<indices.length;offset+=3){
  const tri=[Number(indices[offset]),Number(indices[offset+1]),Number(indices[offset+2])];
  for(let k=0;k<3;k++){
   const a=tri[k],b=tri[(k+1)%3],key=edgeKey(a,b),entry=edges.get(key)||{a,b,count:0};
   entry.count++;if(entry.count>2)throw new Error("Boundary scan found a non-manifold edge.");edges.set(key,entry);
  }
 }
 const boundary=[...edges.values()].filter(edge=>edge.count===1),outgoing=new Map(),incoming=new Map();
 for(const edge of boundary){
  if(outgoing.has(edge.a)||incoming.has(edge.b))throw new Error("Boundary edges branch or have inconsistent winding; a clean closed loop cannot be extracted.");
  outgoing.set(edge.a,edge.b);incoming.set(edge.b,edge.a);
 }
 for(const vertex of new Set(boundary.flatMap(edge=>[edge.a,edge.b])))if(!outgoing.has(vertex)||!incoming.has(vertex))throw new Error("Boundary loop is open or inconsistently wound.");
 const loops=[],visited=new Set();
 for(const edge of boundary){
  if(visited.has(edge.a))continue;
  const loop=[];let current=edge.a;
  for(let step=0;step<=boundary.length;step++){
   if(visited.has(current)){if(current!==loop[0])throw new Error("Boundary loops intersect or branch.");break;}
   visited.add(current);loop.push(current);current=outgoing.get(current);
   if(current===loop[0])break;
  }
  if(current!==loop[0]||loop.length<3)throw new Error("Boundary loop did not close or has fewer than three vertices.");
  loops.push(loop);
 }
 return {loops,boundaryEdges:boundary.length};
}

export function buildBridgeEdgeLoopsGeometry(positions,indices,{loopA,loopB,uvs=null,maxTriangles=240000}={}){
 validateMesh(positions,indices);
 if(uvs&&uvs.length!==positions.length/3*2)throw new RangeError("UV0 count must match the source vertex count.");
 const found=findBoundaryLoops(positions,indices);
 const normalizeLoop=loop=>{
  if(!Array.isArray(loop)||loop.length<3||loop.some(id=>!Number.isInteger(id)||id<0||id>=positions.length/3)||new Set(loop).size!==loop.length)throw new TypeError("Bridge requires two ordered boundary loops with at least three unique vertex indices.");
  const match=found.loops.find(candidate=>candidate.length===loop.length&&candidate.every(id=>loop.includes(id)));
  if(!match)throw new Error("Bridge input must reference a complete detected boundary loop from this mesh.");
  return match;
 };
 const a=normalizeLoop(loopA),b=normalizeLoop(loopB);
 if(a===b||a.some(id=>b.includes(id)))throw new Error("Bridge loops must be distinct and must not share vertices.");
 if(a.length!==b.length)throw new Error("Bridge Edge Loops requires matching vertex counts; resample the loops before bridging.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Bridge triangle budget must be an integer from 1 to 1000000.");
 const point=id=>[Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2])];
 let bestShift=0,bestCost=Infinity;
 for(let shift=0;shift<a.length;shift++){
  let cost=0;
  for(let i=0;i<a.length;i++){const p=point(a[i]),q=point(b[(shift-i+a.length*2)%a.length]);cost+=dot(sub(p,q),sub(p,q));}
  if(cost<bestCost){bestCost=cost;bestShift=shift;}
 }
 const paired=a.map((_,i)=>b[(bestShift-i+a.length*2)%a.length]),outIndices=Array.from(indices,Number);
 for(let i=0;i<a.length;i++){
  const next=(i+1)%a.length,an=a[next],ai=a[i],bi=paired[i],bn=paired[next];
  outIndices.push(an,ai,bi,an,bi,bn);
 }
 const triangleCount=outIndices.length/3;
 if(triangleCount>maxTriangles)throw new RangeError("Bridge Edge Loops exceeds the triangle budget.");
 for(let i=0;i<outIndices.length;i+=3){
  const p=[0,1,2].map(k=>point(outIndices[i+k])),area=length(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  if(area<1e-10)throw new Error("Bridge would create a degenerate triangle; check loop alignment and spacing.");
 }
 return {positions:Array.from(positions,Number),indices:outIndices,uvs:uvs?Array.from(uvs,Number):null,vertexCount:positions.length/3,triangleCount,loopVertexCount:a.length,bridgedEdges:a.length,alignmentShift:bestShift,operation:"bridge-edge-loops"};
}


export function buildWeldMergeGeometry(positions,indices,{tolerance=1e-4,uvs=null,faceMaterialIds=null,preserveUVSeams=true,preserveMaterialSeams=true,preserveBoundary=false,maxTriangles=240000}={}){
 validateMesh(positions,indices);
 const vertexCount=positions.length/3,faceCount=indices.length/3;
 if(!finite(tolerance)||tolerance<=0||tolerance>1)throw new RangeError("Weld tolerance must be greater than 0 and no more than 1 model unit.");
 if(uvs&&uvs.length!==vertexCount*2)throw new RangeError("UV0 count must match the source vertex count.");
 if(faceMaterialIds&&faceMaterialIds.length!==faceCount)throw new RangeError("Face material ID count must match the source triangle count.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Weld triangle budget must be an integer from 1 to 1000000.");
 const edgeCounts=new Map(),vertexMaterials=Array.from({length:vertexCount},()=>new Set());
 for(let face=0;face<faceCount;face++){
  const ids=[Number(indices[face*3]),Number(indices[face*3+1]),Number(indices[face*3+2])],material=faceMaterialIds?Number(faceMaterialIds[face]):0;
  for(const id of ids)vertexMaterials[id].add(material);
  for(let k=0;k<3;k++){const key=edgeKey(ids[k],ids[(k+1)%3]);edgeCounts.set(key,(edgeCounts.get(key)||0)+1);}
 }
 const boundaryVertices=new Set();
 for(const [key,count] of edgeCounts)if(count===1){const [a,b]=key.split(":").map(Number);boundaryVertices.add(a);boundaryVertices.add(b);}
 const materialSignature=vertexMaterials.map(set=>[...set].sort((a,b)=>a-b).join(",")),uvSignature=uvs?Array.from({length:vertexCount},(_,id)=>Math.round(Number(uvs[id*2])/tolerance)+":"+Math.round(Number(uvs[id*2+1])/tolerance)):null;
 const parent=Array.from({length:vertexCount},(_,i)=>i),find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
 const unite=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);};
 const cell=p=>p.map(value=>Math.floor(value/tolerance)),key3=c=>c.join(":");
 const buckets=new Map(),p3=id=>[Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2])];
 for(let id=0;id<vertexCount;id++){
  const p=p3(id),c=cell(p);
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   const bucket=buckets.get(key3([c[0]+x,c[1]+y,c[2]+z]))||[];
   for(const other of bucket){
    if(preserveBoundary&&(boundaryVertices.has(id)||boundaryVertices.has(other)))continue;
    if(preserveUVSeams&&uvSignature&&uvSignature[id]!==uvSignature[other])continue;
    if(preserveMaterialSeams&&materialSignature[id]!==materialSignature[other])continue;
    if(length(sub(p,p3(other)))<=tolerance)unite(id,other);
   }
  }
  const key=key3(c),bucket=buckets.get(key)||[];bucket.push(id);buckets.set(key,bucket);
 }
 const groups=new Map();
 for(let id=0;id<vertexCount;id++){const root=find(id),group=groups.get(root)||[];group.push(id);groups.set(root,group);}
 const mergedVertices=vertexCount-groups.size;
 if(!mergedVertices)throw new Error("No vertices are within the selected weld tolerance; no geometry was changed.");
 const rootToNew=new Map(),outPositions=[],outUvs=uvs?[]:null;
 for(const [root,group] of groups){
  rootToNew.set(root,outPositions.length/3);
  const average=[0,0,0];for(const id of group){const p=p3(id);for(let axis=0;axis<3;axis++)average[axis]+=p[axis];}
  outPositions.push(...average.map(value=>value/group.length));
  if(outUvs){outUvs.push(group.reduce((sum,id)=>sum+Number(uvs[id*2]),0)/group.length,group.reduce((sum,id)=>sum+Number(uvs[id*2+1]),0)/group.length);}
 }
 const remap=Array.from({length:vertexCount},(_,id)=>rootToNew.get(find(id))),outIndices=[],seenFaces=new Set();
 for(let face=0;face<faceCount;face++){
  const tri=[Number(indices[face*3]),Number(indices[face*3+1]),Number(indices[face*3+2])].map(id=>remap[id]);
  if(new Set(tri).size!==3)throw new Error("Weld would collapse a triangle; reduce tolerance or enable boundary protection.");
  const canonical=[...tri].sort((a,b)=>a-b).join(":");
  if(seenFaces.has(canonical))throw new Error("Weld would create duplicate overlapping faces; reduce tolerance.");
  seenFaces.add(canonical);outIndices.push(...tri);
 }
 if(outIndices.length/3>maxTriangles)throw new RangeError("Weld exceeds the triangle budget.");
 return {positions:outPositions,indices:outIndices,uvs:outUvs,faceMaterialIds:faceMaterialIds?Array.from(faceMaterialIds,Number):null,vertexCount:outPositions.length/3,triangleCount:outIndices.length/3,mergedVertices,weldedGroups:[...groups.values()].filter(group=>group.length>1).length,tolerance,preserveUVSeams:!!preserveUVSeams,preserveMaterialSeams:!!preserveMaterialSeams,preserveBoundary:!!preserveBoundary,operation:"weld-merge"};
}


export function buildFillHolesGeometry(positions,indices,{loops,uvs=null,maxTriangles=240000,planarityRatio=.15}={}){
 validateMesh(positions,indices);
 if(uvs&&uvs.length!==positions.length/3*2)throw new RangeError("UV0 count must match the source vertex count.");
 if(!Array.isArray(loops)||!loops.length)throw new TypeError("Select one or more detected boundary loops to fill.");
 if(!finite(planarityRatio)||planarityRatio<=0||planarityRatio>.5)throw new RangeError("Planarity ratio must be within (0, 0.5].");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Fill Holes triangle budget must be an integer from 1 to 1000000.");
 const found=findBoundaryLoops(positions,indices),selected=[];
 for(const loop of loops){
  if(!Array.isArray(loop)||loop.length<3||new Set(loop).size!==loop.length||loop.some(id=>!Number.isInteger(id)||id<0||id>=positions.length/3))throw new TypeError("Each hole must be a complete boundary loop with at least three unique vertices.");
  const match=found.loops.find(candidate=>candidate.length===loop.length&&candidate.every(id=>loop.includes(id)));
  if(!match)throw new Error("Fill Holes accepts only complete detected boundary loops from this mesh.");
  if(selected.some(existing=>existing===match||existing.some(id=>match.includes(id))))throw new Error("A boundary loop can be filled only once per operation.");
  selected.push(match);
 }
 const point=id=>[Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2])],outPositions=Array.from(positions,Number),outIndices=Array.from(indices,Number),outUvs=uvs?Array.from(uvs,Number):null;
 let addedFaces=0;
 for(const loop of selected){
  const pts=loop.map(point),center=pts.reduce((sum,p)=>add(sum,p),[0,0,0]).map(value=>value/pts.length);
  let normal=[0,0,0],perimeter=0;
  for(let i=0;i<pts.length;i++){
   const p=pts[i],q=pts[(i+1)%pts.length];
   normal[0]+=(p[1]-q[1])*(p[2]+q[2]);normal[1]+=(p[2]-q[2])*(p[0]+q[0]);normal[2]+=(p[0]-q[0])*(p[1]+q[1]);
   perimeter+=length(sub(p,q));
  }
  normal=normalize(normal);
  const averageEdge=perimeter/pts.length,maxDeviation=Math.max(...pts.map(p=>Math.abs(dot(sub(p,center),normal))));
  if(maxDeviation>averageEdge*planarityRatio)throw new Error("Selected boundary loop is too non-planar for a safe fan cap; use a remesh or a planar boundary first.");
  const dropAxis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs))),project=p=>dropAxis===0?[p[1],p[2]]:dropAxis===1?[p[0],p[2]]:[p[0],p[1]],flat=pts.map(project);
  let signedArea=0;for(let i=0;i<flat.length;i++){const p=flat[i],q=flat[(i+1)%flat.length];signedArea+=p[0]*q[1]-q[0]*p[1];}
  if(Math.abs(signedArea)<1e-10)throw new Error("Selected boundary loop has zero projected area.");
  const orientation=Math.sign(signedArea);
  for(let i=0;i<flat.length;i++){const a=flat[i],b=flat[(i+1)%flat.length],d=flat[(i+2)%flat.length],turn=(b[0]-a[0])*(d[1]-b[1])-(b[1]-a[1])*(d[0]-b[0]);if(orientation*turn<=1e-10)throw new Error("Fill Holes fan caps currently require convex planar boundary loops; concave or collinear contours are rejected to prevent overlapping triangles.");}
  const centerIndex=outPositions.length/3;outPositions.push(...center);
  if(outUvs)outUvs.push(pts.reduce((sum,_,i)=>sum+Number(uvs[loop[i]*2]),0)/pts.length,pts.reduce((sum,_,i)=>sum+Number(uvs[loop[i]*2+1]),0)/pts.length);
  for(let i=0;i<loop.length;i++){
   const a=loop[i],b=loop[(i+1)%loop.length],pa=point(a),pb=point(b);
   if(length(cross(sub(pa,pb),sub(center,pa)))<1e-10)throw new Error("Fill Holes would create a degenerate cap triangle.");
   outIndices.push(b,a,centerIndex);addedFaces++;
  }
 }
 const triangleCount=outIndices.length/3;
 if(triangleCount>maxTriangles)throw new RangeError("Fill Holes exceeds the triangle budget.");
 return {positions:outPositions,indices:outIndices,uvs:outUvs,vertexCount:outPositions.length/3,triangleCount,filledLoops:selected.length,filledHoles:selected.length,addedFaces,operation:"fill-holes"};
}


export function buildSplitComponentsGeometry(positions,indices,{uvs=null,faceMaterialIds=null,maxTriangles=240000}={}){
 validateMesh(positions,indices);
 const vertexCount=positions.length/3,faceCount=indices.length/3;
 if(uvs&&uvs.length!==vertexCount*2)throw new RangeError("Split UV0 count must match the source vertex count.");
 if(faceMaterialIds&&faceMaterialIds.length!==faceCount)throw new RangeError("Split face material IDs must match source triangles.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Split triangle budget must be 1..1000000.");
 const vertexFaces=Array.from({length:vertexCount},()=>[]);
 for(let face=0;face<faceCount;face++)for(let k=0;k<3;k++)vertexFaces[Number(indices[face*3+k])].push(face);
 const visited=new Uint8Array(faceCount),components=[];
 for(let seed=0;seed<faceCount;seed++){
  if(visited[seed])continue;
  const faces=[],queue=[seed];visited[seed]=1;
  while(queue.length){const face=queue.pop();faces.push(face);for(let k=0;k<3;k++){const id=Number(indices[face*3+k]);for(const adjacent of vertexFaces[id])if(!visited[adjacent]){visited[adjacent]=1;queue.push(adjacent);}}}
  const vertices=[...new Set(faces.flatMap(face=>[Number(indices[face*3]),Number(indices[face*3+1]),Number(indices[face*3+2])]))],remap=new Map(vertices.map((id,index)=>[id,index]));
  const componentPositions=[],componentUvs=uvs?[]:null,componentIndices=[],componentMaterials=faceMaterialIds?[]:null;
  for(const id of vertices){componentPositions.push(Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2]));if(componentUvs)componentUvs.push(Number(uvs[id*2]),Number(uvs[id*2+1]));}
  for(const face of faces){componentIndices.push(remap.get(Number(indices[face*3])),remap.get(Number(indices[face*3+1])),remap.get(Number(indices[face*3+2])));if(componentMaterials)componentMaterials.push(Number(faceMaterialIds[face]));}
  components.push({positions:componentPositions,indices:componentIndices,uvs:componentUvs,faceMaterialIds:componentMaterials,vertexCount:vertices.length,triangleCount:faces.length,sourceFaceIndices:faces});
 }
 if(components.length<2)throw new Error("Mesh contains only one connected component; nothing to split.");
 if(components.reduce((sum,item)=>sum+item.triangleCount,0)>maxTriangles)throw new RangeError("Split Components exceeds the triangle budget.");
 components.sort((a,b)=>b.triangleCount-a.triangleCount);
 return {components,componentCount:components.length,totalVertices:components.reduce((sum,item)=>sum+item.vertexCount,0),totalTriangles:faceCount,operation:"split-components"};
}

export function buildJoinMeshesGeometry(meshes,{maxTriangles=240000}={}){
 if(!Array.isArray(meshes)||meshes.length<2)throw new TypeError("Join requires at least two source meshes.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<1||maxTriangles>1000000)throw new RangeError("Join triangle budget must be 1..1000000.");
 let positions=[],indices=[],uvs=[],faceMaterialIds=[],uv0Mode="preserved",sourceTriangles=0;
 for(let meshIndex=0;meshIndex<meshes.length;meshIndex++){
  const mesh=meshes[meshIndex];validateMesh(mesh?.positions,mesh?.indices);
  const vertexCount=mesh.positions.length/3,faceCount=mesh.indices.length/3,offset=positions.length/3;
  if(mesh.uvs&&mesh.uvs.length!==vertexCount*2)throw new RangeError("Join source "+meshIndex+" UV0 count does not match vertices.");
  if(mesh.faceMaterialIds&&mesh.faceMaterialIds.length!==faceCount)throw new RangeError("Join source "+meshIndex+" material IDs do not match triangles.");
  positions.push(...Array.from(mesh.positions,Number));
  indices.push(...Array.from(mesh.indices,id=>Number(id)+offset));
  if(mesh.uvs)uvs.push(...Array.from(mesh.uvs,Number));
  else{uv0Mode="mixed-planar-fallback";const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let id=0;id<vertexCount;id++)for(let axis=0;axis<3;axis++){const value=Number(mesh.positions[id*3+axis]);min[axis]=Math.min(min[axis],value);max[axis]=Math.max(max[axis],value);}const span=[0,1,2].map(axis=>Math.max(1e-9,max[axis]-min[axis]));for(let id=0;id<vertexCount;id++)uvs.push((Number(mesh.positions[id*3])-min[0])/span[0],(Number(mesh.positions[id*3+1])-min[1])/span[1]);}
  if(mesh.faceMaterialIds)faceMaterialIds.push(...Array.from(mesh.faceMaterialIds,Number));else faceMaterialIds.push(...Array(faceCount).fill(0));
  sourceTriangles+=faceCount;
 }
 if(sourceTriangles>maxTriangles)throw new RangeError("Join exceeds the triangle budget.");
 return {positions,indices,uvs,faceMaterialIds,vertexCount:positions.length/3,triangleCount:sourceTriangles,sourceCount:meshes.length,uv0Mode,operation:"join-meshes"};
}
