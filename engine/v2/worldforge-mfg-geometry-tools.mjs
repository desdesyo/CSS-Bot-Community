import { buildVoxelRemeshGeometry, buildSdfRemeshGeometry } from "./worldforge-mfg-remesh.mjs?v=3-sdf-shared";
import { buildQemDecimatedGeometry } from "./worldforge-mfg-qem.mjs?v=1-qem";
import { buildQuadRemeshGeometry } from "./worldforge-mfg-quad.mjs?v=1-quad";
import { buildBooleanGeometry } from "./worldforge-mfg-boolean.mjs?v=2-uv0-transfer";
import { buildExtrudeInsetGeometry, buildBridgeEdgeLoopsGeometry, buildWeldMergeGeometry, buildFillHolesGeometry, buildSplitComponentsGeometry, buildJoinMeshesGeometry } from "./worldforge-mfg-edit-ops.mjs?v=4-split-join";

// Real, reversible geometry operations for the blue WorldForge MFG workbench.
// Source meshes are never modified. Every operation creates a separate authored mesh.
const finite=Number.isFinite;
const AXES=new Set(["x","y","z"]);
function validateGeometry(positions,indices){
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices))||!positions.length||positions.length%3||!indices.length||indices.length%3)throw new TypeError("A valid indexed triangle mesh is required.");
 const count=positions.length/3;
 for(const value of positions)if(!finite(Number(value)))throw new TypeError("Mesh positions must be finite.");
 for(const index of indices)if(!Number.isInteger(Number(index))||index<0||index>=count)throw new RangeError("Mesh contains an invalid triangle index.");
}
const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;

export function buildBeveledGeometry(positions,indices,{width=0.02,maxTriangles=120000}={}){
 validateGeometry(positions,indices);
 if(!finite(width)||width<=0)throw new RangeError("Bevel width must be a positive finite distance.");
 // Weld coincident seam vertices before building index-based edge adjacency.
 // This keeps UV/normal seam duplication from appearing as open mesh boundaries.
 const sourcePositions=Array.from(positions,Number),sourceIndices=Array.from(indices,Number);
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(let i=0;i<sourcePositions.length;i+=3)for(let k=0;k<3;k++){
  const value=sourcePositions[i+k];bounds.min[k]=Math.min(bounds.min[k],value);bounds.max[k]=Math.max(bounds.max[k],value);
 }
 const diagonal=Math.hypot(...bounds.max.map((value,k)=>value-bounds.min[k]));
 const weldTolerance=Math.max(1e-7,diagonal*1e-6),weldedPositions=[],remap=new Array(sourcePositions.length/3),welded=new Map();
 for(let i=0;i<sourcePositions.length;i+=3){
  const x=sourcePositions[i],y=sourcePositions[i+1],z=sourcePositions[i+2];
  const key=[x,y,z].map(value=>Math.round(value/weldTolerance)).join(":");
  let id=welded.get(key);
  if(id===undefined){id=weldedPositions.length/3;welded.set(key,id);weldedPositions.push(x,y,z);}
  remap[i/3]=id;
 }
 const weldedIndices=sourceIndices.map(index=>remap[index]);
 for(let i=0;i<weldedIndices.length;i+=3)if(weldedIndices[i]===weldedIndices[i+1]||weldedIndices[i+1]===weldedIndices[i+2]||weldedIndices[i+2]===weldedIndices[i])throw new Error("Bevel blocked: collapsed triangle after seam welding.");
 positions=weldedPositions;indices=weldedIndices;
 const vertexCount=positions.length/3,faces=[],edges=new Map(),vertexCorners=Array.from({length:vertexCount},()=>[]);
 const point=(id)=>[Number(positions[id*3]),Number(positions[id*3+1]),Number(positions[id*3+2])];
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const mul=(a,s)=>a.map(v=>v*s);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const len=a=>Math.hypot(...a);
 const norm=a=>{const l=len(a);return l>1e-10?mul(a,1/l):[0,0,0];};
 const key=(a,b)=>a<b?a+":"+b:b+":"+a;
 for(let f=0;f<indices.length;f+=3){
  const ids=[Number(indices[f]),Number(indices[f+1]),Number(indices[f+2])],p=ids.map(point),normal=norm(cross(sub(p[1],p[0]),sub(p[2],p[0])));
  if(len(normal)<.99)throw new Error("Bevel blocked: degenerate triangle.");
  const maxFaceWidth=Math.min(...[0,1,2].map(i=>len(sub(p[(i+1)%3],p[i]))*.45),...[0,1,2].map(i=>{const a=p[(i+1)%3],b=p[(i+2)%3];return Math.abs(dot(sub(p[i],a),norm(cross(sub(b,a),normal))))*.45;}));
  const w=Math.min(width,maxFaceWidth);
  const corners=ids.map((id,i)=>{
   const prev=ids[(i+2)%3],next=ids[(i+1)%3],v=point(id),toPrev=add(v,mul(norm(sub(point(prev),v)),w)),toNext=add(v,mul(norm(sub(point(next),v)),w));
   const entry={id,prev:toPrev,next:toNext,face:faces.length,normal};
   vertexCorners[id].push(entry);
   return entry;
  });
  const face={ids,corners,normal};faces.push(face);
  for(let i=0;i<3;i++){
   const a=ids[i],b=ids[(i+1)%3],ca=corners[i],cb=corners[(i+1)%3],k=key(a,b),edge=edges.get(k)||{a:Math.min(a,b),b:Math.max(a,b),sides:[]};
   edge.sides.push(a<b?{a:ca.next,b:cb.prev,normal}:{a:cb.prev,b:ca.next,normal});edges.set(k,edge);
  }
 }
 for(const edge of edges.values())if(edge.sides.length!==2)throw new Error("Bevel requires a closed two-manifold mesh; open or non-manifold edges must be repaired first.");
 const out={positions:[],indices:[]};
 const tri=(a,b,c)=>out.indices.push(a,b,c);
 const vertex=p=>{const id=out.positions.length/3;out.positions.push(...p);return id;};
 for(const face of faces){
  const ring=[];
  for(let i=0;i<3;i++){ring.push(vertex(face.corners[i].next),vertex(face.corners[(i+1)%3].prev));}
  const center=vertex(mul(face.corners.reduce((s,c)=>add(s,add(c.next,c.prev)),[0,0,0]),1/6));
  for(let i=0;i<6;i++)tri(center,ring[i],ring[(i+1)%6]);
 }
 for(const edge of edges.values()){
  const [a,b]=edge.sides;
  const ia=vertex(a.a),ib=vertex(a.b),ic=vertex(b.b),id=vertex(b.a);
  tri(ia,ib,ic);tri(ia,ic,id);
 }
 for(let id=0;id<vertexCorners.length;id++){
  const entries=vertexCorners[id];if(entries.length<3)throw new Error("Bevel vertex fan is not closed.");
  const centerPoint=point(id),average=norm(entries.reduce((s,e)=>add(s,e.normal),[0,0,0]));
  const ref=Math.abs(average[0])<.8?[1,0,0]:[0,1,0],u=norm(cross(average,ref)),v=cross(average,u);
  const ring=[];
  for(const e of entries){ring.push(e.next,e.prev);}
  ring.sort((a,b)=>{const pa=sub(a,centerPoint),pb=sub(b,centerPoint);return Math.atan2(dot(pa,v),dot(pa,u))-Math.atan2(dot(pb,v),dot(pb,u));});
  const center=vertex(mul(ring.reduce((s,p)=>add(s,p),[0,0,0]),1/ring.length)),ids=ring.map(vertex);
  for(let i=0;i<ids.length;i++)tri(center,ids[i],ids[(i+1)%ids.length]);
 }
 if(out.indices.length/3>maxTriangles)throw new RangeError("Bevel exceeds the triangle budget.");
 return {...out,uvs:null,vertexCount:out.positions.length/3,triangleCount:out.indices.length/3,bevelWidth:width,operation:"bevel"};
}

export function buildMirroredGeometry(positions,indices,{axis="x",offset=0,uvs=null}={}){
 validateGeometry(positions,indices);
 if(!AXES.has(axis)||!finite(offset))throw new RangeError("Mirror axis or offset is invalid.");
 const component={x:0,y:1,z:2}[axis],out=Array.from(positions);
 for(let i=0;i<out.length;i+=3)out[i+component]=2*offset-Number(out[i+component]);
 const faces=[];
 for(let i=0;i<indices.length;i+=3)faces.push(Number(indices[i]),Number(indices[i+2]),Number(indices[i+1]));
 if(uvs&&uvs.length!==(out.length/3)*2)throw new RangeError("Mirror UV0 count must match the source vertices.");
 return {positions:out,indices:faces,uvs:uvs?Array.from(uvs):null,vertexCount:out.length/3,triangleCount:faces.length/3,axis,offset};
}
export function buildArrayOffsets({count=3,axis="x",spacing=1}={}){
 if(!Number.isInteger(count)||count<2||count>32)throw new RangeError("Array count must be an integer from 2 to 32.");
 if(!AXES.has(axis)||!finite(spacing)||spacing===0)throw new RangeError("Array axis and non-zero spacing are required.");
 return Array.from({length:count-1},(_,i)=>({index:i+1,x:axis==="x"?spacing*(i+1):0,y:axis==="y"?spacing*(i+1):0,z:axis==="z"?spacing*(i+1):0}));
}
export function buildLoopSubdivisionGeometry(positions,indices,{maxTriangles=120000,uvs=null}={}){
 validateGeometry(positions,indices);
 const oldCount=positions.length/3,triangles=indices.length/3;
 if(uvs&&uvs.length!==oldCount*2)throw new RangeError("Loop subdivision UV0 count must match the source vertices.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<triangles*4)throw new RangeError("Subdivision exceeds the configured triangle budget.");
 const edges=new Map(),neighbors=Array.from({length:oldCount},()=>new Set()),boundary=Array.from({length:oldCount},()=>new Set());
 const faces=[];
 for(let i=0;i<indices.length;i+=3){
  const a=Number(indices[i]),b=Number(indices[i+1]),c=Number(indices[i+2]);faces.push([a,b,c]);
  for(const [u,v,op] of [[a,b,c],[b,c,a],[c,a,b]]){
   const key=edgeKey(u,v),edge=edges.get(key)||{a:Math.min(u,v),b:Math.max(u,v),opposites:[]};
   edge.opposites.push(op);edges.set(key,edge);neighbors[u].add(v);neighbors[v].add(u);
  }
 }
 for(const edge of edges.values()){
  if(edge.opposites.length>2)throw new Error("Loop subdivision blocked: non-manifold edge.");
  if(edge.opposites.length===1){boundary[edge.a].add(edge.b);boundary[edge.b].add(edge.a);}
 }
 const output=Array.from(positions,Number),outputUvs=uvs?Array.from(uvs,Number):null;
 for(let i=0;i<oldCount;i++){
  const p=[0,1,2].map(k=>Number(positions[i*3+k])),bn=[...boundary[i]];
  let next=p;
  if(bn.length===2){
   const a=bn[0],b=bn[1];next=p.map((v,k)=>.75*v+.125*(Number(positions[a*3+k])+Number(positions[b*3+k])));
  }else if(bn.length===0){
   const ring=[...neighbors[i]],n=ring.length;
   if(n>=3){const beta=n===3?3/16:3/(8*n),sum=[0,1,2].map(k=>ring.reduce((s,j)=>s+Number(positions[j*3+k]),0));next=p.map((v,k)=>(1-n*beta)*v+beta*sum[k]);}
  }
  output.splice(i*3,3,...next);
 }
 const edgeIndices=new Map();
 for(const [key,edge] of edges){
  const {a,b,opposites}=edge;let point;
  if(opposites.length===1)point=[0,1,2].map(k=>(Number(positions[a*3+k])+Number(positions[b*3+k]))/2);
  else point=[0,1,2].map(k=>3/8*(Number(positions[a*3+k])+Number(positions[b*3+k]))+1/8*(Number(positions[opposites[0]*3+k])+Number(positions[opposites[1]*3+k])));
  const id=output.length/3;output.push(...point);
  if(outputUvs){const u=Number(uvs[a*2]),v=Number(uvs[a*2+1]),u2=Number(uvs[b*2]),v2=Number(uvs[b*2+1]);outputUvs.push((u+u2)/2,(v+v2)/2);}
  edgeIndices.set(key,id);
 }
 const outIndices=[];
 for(const [a,b,c] of faces){
  const ab=edgeIndices.get(edgeKey(a,b)),bc=edgeIndices.get(edgeKey(b,c)),ca=edgeIndices.get(edgeKey(c,a));
  outIndices.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
 }
 return {positions:output,indices:outIndices,uvs:outputUvs,vertexCount:output.length/3,triangleCount:outIndices.length/3,subdivision:"Loop",levels:1};
}
export function createMfgGeometryVariant(B,scene,source,{operation="mirror",axis="x",offset=0,count=3,spacing=1,resolution=24,maxTriangles=120000,targetRatio=.5,preserveBoundary=true,preserveHardEdges=true}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const faceMaterialIds=["qem-decimate","voxel-remesh","sdf-remesh","quad-remesh"].includes(operation)&&source.subMeshes?.length?Array.from({length:indices.length/3},(_,face)=>{const sub=source.subMeshes.find(s=>face*3>=s.indexStart&&face*3<s.indexStart+s.indexCount);return sub?.materialIndex??0;}):null;
 let data;
 if(operation==="mirror")data=buildMirroredGeometry(positions,indices,{axis,offset,uvs});
 else if(operation==="subdivision")data=buildLoopSubdivisionGeometry(positions,indices,{maxTriangles,uvs});
 else if(operation==="voxel-remesh")data=buildVoxelRemeshGeometry(positions,indices,{resolution,maxTriangles,uvs,faceMaterialIds});
 else if(operation==="sdf-remesh")data=buildSdfRemeshGeometry(positions,indices,{resolution,maxTriangles,uvs,faceMaterialIds});
 else if(operation==="qem-decimate")data=buildQemDecimatedGeometry(positions,indices,{targetRatio,preserveBoundary,preserveHardEdges,uvs,faceMaterialIds,maxTriangles});
 else if(operation==="quad-remesh")data=buildQuadRemeshGeometry(positions,indices,{resolution,uvs,faceMaterialIds,maxQuads:maxTriangles});
 else throw new RangeError("Use createMfgArrayVariants for the Array operation.");
 const mesh=new B.Mesh((source.name||"mesh")+" · "+operation.toUpperCase(),scene),vertexData=new B.VertexData();
 let materialRanges=[];
 if(data.faceMaterialIds?.length){
  const grouped=new Map();for(let face=0;face<data.faceMaterialIds.length;face++){const materialIndex=data.faceMaterialIds[face],list=grouped.get(materialIndex)||[];list.push(...data.indices.slice(face*3,face*3+3));grouped.set(materialIndex,list);}
  data.indices=[...grouped].sort((a,b)=>a[0]-b[0]).flatMap(([materialIndex,groupIndices])=>{const start=materialRanges.reduce((sum,r)=>sum+r.indexCount,0);materialRanges.push({materialIndex,indexStart:start,indexCount:groupIndices.length});return groupIndices;});
 }
 vertexData.positions=data.positions;vertexData.indices=data.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
 if(materialRanges.length&&B.SubMesh?.AddToMesh){mesh.subMeshes.length=0;for(const range of materialRanges)B.SubMesh.AddToMesh(range.materialIndex,0,data.vertexCount,range.indexStart,range.indexCount,mesh);}
 for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 const {positions:_positions,indices:_indices,uvs:_uvs,faceMaterialIds:_faceMaterialIds,quads:_quads,...geometrySummary}=data;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation,sourceMesh:source.name||"unnamed",reversible:true,...geometrySummary,uvCount:data.uvs?.length??0}};
 return {mesh,...data};
}


export function createMfgExtrudeInsetVariant(B,scene,source,{faceIndices,distance=0,inset=0,maxTriangles=240000}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const data=buildExtrudeInsetGeometry(positions,indices,{faceIndices,distance,inset,uvs,maxTriangles});
 const mesh=new B.Mesh((source.name||"mesh")+" · EXTRUDE/INSET",scene),vertexData=new B.VertexData();
 vertexData.positions=data.positions;vertexData.indices=data.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
 for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:"extrude-inset",sourceMesh:source.name||"unnamed",reversible:true,selectedFaces:data.selectedFaces,boundaryEdges:data.boundaryEdges,extrudeDistance:data.extrudeDistance,insetDistance:data.insetDistance,uv0Transferred:!!data.uvs}};
 return {mesh,...data};
}


export function createMfgBridgeEdgeLoopsVariant(B,scene,source,{loopA,loopB,maxTriangles=240000}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const data=buildBridgeEdgeLoopsGeometry(positions,indices,{loopA,loopB,uvs,maxTriangles});
 const mesh=new B.Mesh((source.name||"mesh")+" · BRIDGE EDGE LOOPS",scene),vertexData=new B.VertexData();
 vertexData.positions=data.positions;vertexData.indices=data.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
 for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:"bridge-edge-loops",sourceMesh:source.name||"unnamed",reversible:true,loopVertexCount:data.loopVertexCount,bridgedEdges:data.bridgedEdges,alignmentShift:data.alignmentShift,uv0Transferred:!!data.uvs}};
 return {mesh,...data};
}


export function createMfgWeldMergeVariant(B,scene,source,{tolerance=1e-4,preserveUVSeams=true,preserveMaterialSeams=true,preserveBoundary=false,maxTriangles=240000}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const faceCount=indices.length/3,faceMaterialIds=Array(faceCount).fill(0);
 for(const sub of source.subMeshes||[]){const start=Math.floor(sub.indexStart/3),end=Math.min(faceCount,Math.ceil((sub.indexStart+sub.indexCount)/3));for(let face=start;face<end;face++)faceMaterialIds[face]=Number(sub.materialIndex)||0;}
 const data=buildWeldMergeGeometry(positions,indices,{tolerance,uvs,faceMaterialIds,preserveUVSeams,preserveMaterialSeams,preserveBoundary,maxTriangles});
 const mesh=new B.Mesh((source.name||"mesh")+" · WELD/MERGE",scene),vertexData=new B.VertexData();
 vertexData.positions=data.positions;vertexData.indices=data.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
 for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
 if(B.SubMesh&&source.subMeshes?.length){
  const groups=new Map();
  for(let face=0;face<data.triangleCount;face++){const material=data.faceMaterialIds?.[face]??0,group=groups.get(material)||[];group.push(...data.indices.slice(face*3,face*3+3));groups.set(material,group);}
  const ordered=[...groups.entries()].sort((a,b)=>a[0]-b[0]),flat=[];mesh.subMeshes=[];
  for(const [material,triangles] of ordered){const start=flat.length;flat.push(...triangles);new B.SubMesh(material,0,data.vertexCount,start,triangles.length,mesh);}
  mesh.setIndices(flat);
 }
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:"weld-merge",sourceMesh:source.name||"unnamed",reversible:true,mergedVertices:data.mergedVertices,weldedGroups:data.weldedGroups,tolerance:data.tolerance,preserveUVSeams:data.preserveUVSeams,preserveMaterialSeams:data.preserveMaterialSeams,preserveBoundary:data.preserveBoundary,uv0Transferred:!!data.uvs,materialRegionsTransferred:!!data.faceMaterialIds}};
 return {mesh,...data};
}


export function createMfgFillHolesVariant(B,scene,source,{loops,maxTriangles=240000,planarityRatio=.15}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const data=buildFillHolesGeometry(positions,indices,{loops,uvs,maxTriangles,planarityRatio});
 const mesh=new B.Mesh((source.name||"mesh")+" · FILL HOLES",scene),vertexData=new B.VertexData();
 vertexData.positions=data.positions;vertexData.indices=data.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
 for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:"fill-holes",sourceMesh:source.name||"unnamed",reversible:true,filledLoops:data.filledLoops,addedFaces:data.addedFaces,planarityRatio,uv0Transferred:!!data.uvs}};
 return {mesh,...data};
}



function groupIndicesByMaterial(indices,faceMaterialIds){
 const groups=new Map();
 for(let face=0;face<indices.length/3;face++){const materialIndex=Number(faceMaterialIds?.[face]??0),list=groups.get(materialIndex)||[];list.push(...indices.slice(face*3,face*3+3));groups.set(materialIndex,list);}
 const ordered=[],ranges=[];
 for(const [materialIndex,triangles] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){const start=ordered.length;ordered.push(...triangles);ranges.push({materialIndex,indexStart:start,indexCount:triangles.length});}
 return {indices:ordered,ranges};
}
function attachMaterialRanges(B,mesh,ranges,vertexCount){
 if(!B.SubMesh||!ranges.length)return;
 mesh.subMeshes.length=0;
 for(const range of ranges){if(B.SubMesh.AddToMesh)B.SubMesh.AddToMesh(range.materialIndex,0,vertexCount,range.indexStart,range.indexCount,mesh);else new B.SubMesh(range.materialIndex,0,vertexCount,range.indexStart,range.indexCount,mesh);}
}
function sourceFaceMaterialIds(source,faceCount){
 const ids=Array(faceCount).fill(0);
 for(const sub of source.subMeshes||[]){const start=Math.floor(sub.indexStart/3),end=Math.min(faceCount,Math.ceil((sub.indexStart+sub.indexCount)/3));for(let face=start;face<end;face++)ids[face]=Number(sub.materialIndex)||0;}
 return ids;
}
export function createMfgSplitComponentsVariant(B,scene,source,{maxTriangles=240000}={}){
 if(!B?.Mesh||!B?.VertexData||!scene||!source?.getVerticesData||!source?.getIndices)throw new TypeError("Babylon.js scene and source mesh are required.");
 const positions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),indices=source.getIndices(),uvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv"),faceMaterialIds=sourceFaceMaterialIds(source,indices.length/3);
 const data=buildSplitComponentsGeometry(positions,indices,{uvs,faceMaterialIds,maxTriangles}),meshes=[];
 for(let index=0;index<data.components.length;index++){
  const component=data.components[index],grouped=groupIndicesByMaterial(component.indices,component.faceMaterialIds),mesh=new B.Mesh((source.name||"mesh")+" · COMPONENT "+(index+1),scene),vertexData=new B.VertexData();
  vertexData.positions=component.positions;vertexData.indices=grouped.indices;
  const normals=[];B.VertexData.ComputeNormals(component.positions,grouped.indices,normals);vertexData.normals=normals;
  if(component.uvs)vertexData.uvs=Array.from(component.uvs);
  vertexData.applyToMesh(mesh,true);mesh.material=source.material||null;mesh.parent=source.parent||null;
  for(const key of ["position","rotation","scaling"])if(mesh[key]?.copyFrom&&source[key])mesh[key].copyFrom(source[key]);
  attachMaterialRanges(B,mesh,grouped.ranges,component.vertexCount);
  mesh.isVisible=true;mesh.isPickable=source.isPickable;
  mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:"split-components",sourceMesh:source.name||"unnamed",componentIndex:index,componentCount:data.componentCount,sourceFaceIndices:component.sourceFaceIndices,reversible:true,uv0Transferred:!!component.uvs,materialRegionsTransferred:!!component.faceMaterialIds}};
  meshes.push(mesh);
 }
 return {meshes,...data};
}
export function createMfgJoinMeshesVariant(B,scene,sources,{maxTriangles=240000}={}){
 if(!B?.Mesh||!B?.VertexData||!B?.Vector3||!scene||!Array.isArray(sources)||sources.length<2)throw new TypeError("Babylon.js scene and at least two source meshes are required.");
 const parent=sources[0].parent||null,materials=[],meshData=[];parent?.computeWorldMatrix?.(true);const parentWorld=parent?.getWorldMatrix?.(),parentInverse=parentWorld?B.Matrix.Invert(parentWorld):B.Matrix.Identity();
 const addMaterial=material=>{let index=materials.indexOf(material);if(index<0){materials.push(material);index=materials.length-1;}return index;};
 for(const source of sources){
  if(!source?.getVerticesData||!source?.getIndices)throw new TypeError("Join source must be a Babylon indexed mesh.");
  const sourcePositions=source.getVerticesData(B.VertexBuffer.PositionKind)||source.getVerticesData("position"),sourceIndices=source.getIndices(),sourceUvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv");
  if(!sourcePositions?.length||!sourceIndices?.length)throw new Error("Join source "+(source.name||"mesh")+" has no indexed geometry.");
  source.computeWorldMatrix?.(true);parent?.computeWorldMatrix?.(true);
  const world=source.getWorldMatrix(),localPositions=[];
  for(let i=0;i<sourcePositions.length;i+=3){const worldPoint=B.Vector3.TransformCoordinates(new B.Vector3(sourcePositions[i],sourcePositions[i+1],sourcePositions[i+2]),world),localPoint=parent?B.Vector3.TransformCoordinates(worldPoint,parentInverse):worldPoint;localPositions.push(localPoint.x,localPoint.y,localPoint.z);}
  const localMaterials=B.MultiMaterial&&source.material instanceof B.MultiMaterial?source.material.subMaterials:[source.material||null],materialMap=localMaterials.map(addMaterial),faceMaterialIds=Array(sourceIndices.length/3).fill(materialMap[0]??0);
  for(const sub of source.subMeshes||[]){const localIndex=Math.max(0,Number(sub.materialIndex)||0),globalIndex=materialMap[localIndex]??materialMap[0]??0,start=Math.floor(sub.indexStart/3),end=Math.min(faceMaterialIds.length,Math.ceil((sub.indexStart+sub.indexCount)/3));for(let face=start;face<end;face++)faceMaterialIds[face]=globalIndex;}
  meshData.push({positions:localPositions,indices:sourceIndices,uvs:sourceUvs,faceMaterialIds});
 }
 if(materials.length>1&&!B.MultiMaterial)throw new Error("Joining meshes with different materials requires Babylon MultiMaterial.");
 const data=buildJoinMeshesGeometry(meshData,{maxTriangles}),grouped=groupIndicesByMaterial(data.indices,data.faceMaterialIds),mesh=new B.Mesh("JOINED · "+sources.length+" MESHES",scene),vertexData=new B.VertexData();
 vertexData.positions=data.positions;vertexData.indices=grouped.indices;
 const normals=[];B.VertexData.ComputeNormals(data.positions,grouped.indices,normals);vertexData.normals=normals;
 if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 vertexData.applyToMesh(mesh,true);mesh.parent=parent;
 if(materials.length>1){const multi=new B.MultiMaterial(mesh.name+" · materials",scene);multi.subMaterials=materials;mesh.material=multi;}else mesh.material=materials[0]||null;
 attachMaterialRanges(B,mesh,grouped.ranges,data.vertexCount);
 mesh.isVisible=true;mesh.isPickable=sources.some(source=>source.isPickable);
 mesh.metadata={worldForgeMfg:{operation:"join-meshes",sourceMeshes:sources.map(source=>source.name||"unnamed"),sourceCount:sources.length,reversible:true,uv0Mode:data.uv0Mode,materialCount:materials.length,materialRegionsTransferred:true}};
 return {mesh,...data,sourceMeshes:sources};
}

export function createMfgBooleanVariant(B,scene,source,operand,{operation="union",maxPolygons=120000}={}){
 if(!B?.Mesh||!B?.VertexData||!B?.Vector3||!scene||!source?.getVerticesData||!operand?.getVerticesData)throw new TypeError("Babylon.js scene and two source meshes are required.");
 if(source===operand)throw new Error("Boolean requires two different mesh operands.");
 const parent=source.parent||null;
 const toParentPositions=mesh=>{
  mesh.computeWorldMatrix?.(true);parent?.computeWorldMatrix?.(true);
  const world=mesh.getWorldMatrix(),inverse=parent?B.Matrix.Invert(parent.getWorldMatrix()):B.Matrix.Identity();
  const values=mesh.getVerticesData(B.VertexBuffer.PositionKind)||mesh.getVerticesData("position");
  if(!values?.length)throw new Error("Boolean operand has no position data.");
  const output=[];
  for(let i=0;i<values.length;i+=3){
   const worldPoint=B.Vector3.TransformCoordinates(new B.Vector3(values[i],values[i+1],values[i+2]),world);
   const localPoint=parent?B.Vector3.TransformCoordinates(worldPoint,inverse):worldPoint;
   output.push(localPoint.x,localPoint.y,localPoint.z);
  }
  return output;
 };
 const sourceIndices=source.getIndices(),operandIndices=operand.getIndices();
 if(!sourceIndices?.length||!operandIndices?.length)throw new Error("Boolean operands must be indexed triangle meshes.");
 const sourceUvs=source.getVerticesData(B.VertexBuffer.UVKind||"uv"),operandUvs=operand.getVerticesData(B.VertexBuffer.UVKind||"uv");
 const data=buildBooleanGeometry(toParentPositions(source),sourceIndices,toParentPositions(operand),operandIndices,{operation,maxPolygons,sourceUvs,operandUvs});
 const mesh=new B.Mesh((source.name||"mesh")+" · BOOLEAN "+operation.toUpperCase(),scene);
 const materials=[];for(const material of [source.material,operand.material])if(material&&!materials.includes(material))materials.push(material);
 let materialRanges=[];
 if(materials.length>1){
  const grouped=new Map();
  for(let face=0;face<data.faceMaterialIds.length;face++){
   const original=data.faceMaterialIds[face]===0?source.material:operand.material,index=Math.max(0,materials.indexOf(original));
   const list=grouped.get(index)||[];list.push(...data.indices.slice(face*3,face*3+3));grouped.set(index,list);
  }
  const ordered=[],orderedMaterials=[];
  for(const [materialIndex,groupIndices] of [...grouped].sort((a,b)=>a[0]-b[0])){
   const start=ordered.length;ordered.push(...groupIndices);orderedMaterials.push(...Array(groupIndices.length/3).fill(materialIndex));
   materialRanges.push({materialIndex,indexStart:start,indexCount:groupIndices.length});
  }
  data.indices=ordered;data.faceMaterialIds=orderedMaterials;
 }
 const vertexData=new B.VertexData();vertexData.positions=data.positions;vertexData.indices=data.indices;if(data.uvs)vertexData.uvs=Array.from(data.uvs);
 const normals=[];B.VertexData.ComputeNormals(data.positions,data.indices,normals);vertexData.normals=normals;vertexData.applyToMesh(mesh,true);
 mesh.parent=parent;mesh.material=source.material||null;
 if(materials.length>1&&B.MultiMaterial){
  const multi=new B.MultiMaterial(mesh.name+" · materials",scene);multi.subMaterials=materials;mesh.material=multi;
  mesh.subMeshes.length=0;for(const range of materialRanges)B.SubMesh.AddToMesh(range.materialIndex,0,data.vertexCount,range.indexStart,range.indexCount,mesh);
 }
 mesh.isVisible=true;mesh.isPickable=source.isPickable;
 mesh.metadata={...(source.metadata||{}),worldForgeMfg:{operation:data.operation,sourceMesh:source.name||"unnamed",operandMesh:operand.name||"unnamed",reversible:true,triangleCount:data.triangleCount,polygonCount:data.polygonCount,limitations:data.limitations,uvTransferred:data.uv0Transferred,uv0Mode:data.uv0Mode}};
 return {mesh,...data};
}
export function createMfgArrayVariants(B,scene,source,options={}){
 if(!source?.clone)throw new TypeError("A clonable source mesh is required.");
 const offsets=buildArrayOffsets(options),created=[];
 try{
  for(const offset of offsets){
   const clone=source.clone((source.name||"mesh")+" · ARRAY "+offset.index,source.parent,true);
   if(!clone)throw new Error("Could not clone source mesh for Array.");
   clone.position.x+=offset.x;clone.position.y+=offset.y;clone.position.z+=offset.z;
   clone.material=source.material;clone.isVisible=true;
   clone.metadata={...(clone.metadata||{}),worldForgeMfg:{operation:"array",sourceMesh:source.name||"unnamed",index:offset.index,offset,reversible:true}};
   created.push(clone);
  }
  return {created,count:created.length+1,offsets};
 }catch(error){for(const mesh of created)mesh.dispose(false,false);throw error;}
}
