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
   entry.count++;if(entry.count>2)throw new Error("Selected region contains a non-manifold edge.");
   if(entry.count===1)edgeUse.set(key,entry);else edgeUse.delete(key);
  }
 }
 const normal=normalize(faceNormals.reduce((sum,n)=>add(sum,n),[0,0,0]));
 if(faceNormals.some(n=>dot(n,normal)<.65))throw new Error("Extrude / Inset currently requires a coherent face region; split strongly curved selections into smaller regions.");
 for(const edge of edgeUse.values())boundary.push(edge);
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
  const a=edge.a,b=edge.b,pa=point(a),pb=point(b),na=outPositions.slice(topIndex.get(a)*3,topIndex.get(a)*3+3),nb=outPositions.slice(topIndex.get(b)*3,topIndex.get(b)*3+3);
  const base=outPositions.length/3;
  outPositions.push(...pa,...pb,...nb,...na);
  if(outUvs){const edgeLength=length(sub(pb,pa)),height=Math.max(Math.abs(distance),actualInset,1e-4);outUvs.push(0,0,edgeLength,0,edgeLength,height,0,height);}
  outIndices.push(base,base+1,base+2,base,base+2,base+3);
 }
 const triangleCount=outIndices.length/3;
 if(triangleCount>maxTriangles)throw new RangeError("Extrude / Inset exceeds the triangle budget.");
 if(outPositions.some(value=>!finite(value))||outIndices.some(index=>!Number.isInteger(index)||index<0||index>=outPositions.length/3))throw new Error("Extrude / Inset produced invalid geometry.");
 return {positions:outPositions,indices:outIndices,uvs:outUvs,vertexCount:outPositions.length/3,triangleCount,selectedFaces:selected.length,boundaryEdges:boundary.length,extrudeDistance:distance,insetDistance:actualInset,operation:"extrude-inset"};
}
