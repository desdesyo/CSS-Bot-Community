// WorldForge shared-topology polygon operations. No renderer or external DCC dependency.
const EPS = 1e-9;
const finite = Number.isFinite;
const clone = value => structuredClone(value);
const add = (a,b) => a.map((v,i)=>v+b[i]);
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const mul = (a,s) => a.map(v=>v*s);
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length = a => Math.hypot(...a);
const normalize = a => { const n=length(a); return n>EPS?mul(a,1/n):[0,0,0]; };
const edgeKey = (a,b) => a<b? a+":"+b : b+":"+a;

export function validateTopologyMesh(mesh) {
  if (!mesh || !Array.isArray(mesh.positions) || mesh.positions.length<4 ||
      mesh.positions.some(p=>!Array.isArray(p)||p.length!==3||p.some(v=>!finite(v))) ||
      !Array.isArray(mesh.faces) || !mesh.faces.length) throw new TypeError("Invalid polygon mesh.");
  for (const face of mesh.faces) {
    if (!Array.isArray(face)||face.length<3||face.some(i=>!Number.isInteger(i)||i<0||i>=mesh.positions.length)||new Set(face).size!==face.length) {
      throw new TypeError("Faces must contain three or more distinct valid vertex indices.");
    }
  }
  return mesh;
}
export function topologyFaceNormal(mesh, face) {
  let n=[0,0,0];
  for(let i=0;i<face.length;i++){
    const a=mesh.positions[face[i]],b=mesh.positions[face[(i+1)%face.length]];
    n[0]+=(a[1]-b[1])*(a[2]+b[2]); n[1]+=(a[2]-b[2])*(a[0]+b[0]); n[2]+=(a[0]-b[0])*(a[1]+b[1]);
  }
  return normalize(n);
}
export function auditTopologyMesh(mesh) {
  validateTopologyMesh(mesh);
  const edges=new Map(),used=new Set(mesh.faces.flat());
  mesh.faces.forEach((face,fi)=>face.forEach((a,i)=>{
    const b=face[(i+1)%face.length],key=edgeKey(a,b),entry=edges.get(key)||{uses:[]};
    entry.uses.push({face:fi,from:a,to:b}); edges.set(key,entry);
  }));
  let boundaryEdges=0,nonManifoldEdges=0,windingErrors=0,degenerateFaces=0;
  for(const edge of edges.values()){
    if(edge.uses.length===1)boundaryEdges++;
    if(edge.uses.length>2)nonManifoldEdges++;
    if(edge.uses.length===2&&edge.uses[0].from===edge.uses[1].from)windingErrors++;
  }
  for(const face of mesh.faces){
    const p=face.map(i=>mesh.positions[i]),origin=p[0]; let area=0;
    for(let i=1;i<p.length-1;i++)area+=length(cross(sub(p[i],origin),sub(p[i+1],origin)))*.5;
    if(area<=EPS||length(topologyFaceNormal(mesh,face))<=EPS)degenerateFaces++;
  }
  return {vertices:mesh.positions.length,edges:edges.size,faces:mesh.faces.length,boundaryEdges,nonManifoldEdges,windingErrors,degenerateFaces,closed:boundaryEdges===0&&nonManifoldEdges===0&&windingErrors===0&&degenerateFaces===0,manifold:nonManifoldEdges===0&&windingErrors===0&&degenerateFaces===0};
}

/** Extrude a connected or disconnected face region with shared top vertices and boundary-only side walls. */
export function extrudeTopologyRegion(source, faceIndices, distance) {
  validateTopologyMesh(source);
  if(!Array.isArray(faceIndices)||!faceIndices.length||new Set(faceIndices).size!==faceIndices.length||
     faceIndices.some(i=>!Number.isInteger(i)||i<0||i>=source.faces.length)) throw new RangeError("Extrude requires unique valid face indices.");
  if(!finite(distance)||Math.abs(distance)<=EPS) throw new RangeError("Extrusion distance must be finite and non-zero.");
  const selected=new Set(faceIndices), vertexNormals=new Map(), selectedEdgeUses=new Map();
  for(const fi of faceIndices){
    const face=source.faces[fi],normal=topologyFaceNormal(source,face);
    if(length(normal)<=EPS)throw new Error("Cannot extrude a degenerate face.");
    for(const v of face)vertexNormals.set(v,add(vertexNormals.get(v)||[0,0,0],normal));
    for(let i=0;i<face.length;i++){
      const a=face[i],b=face[(i+1)%face.length],key=edgeKey(a,b),entry=selectedEdgeUses.get(key)||{a,b,uses:0};
      entry.uses++; selectedEdgeUses.set(key,entry);
    }
  }
  const positions=source.positions.map(p=>p.slice()),top=new Map();
  for(const [vertex,sum] of vertexNormals){
    const id=positions.length; positions.push(add(source.positions[vertex],mul(normalize(sum),distance))); top.set(vertex,id);
  }
  const faces=source.faces.filter((_,i)=>!selected.has(i)).map(f=>f.slice());
  for(const fi of faceIndices)faces.push(source.faces[fi].map(v=>top.get(v)));
  for(const edge of selectedEdgeUses.values())if(edge.uses===1){
    const owner=faceIndices.find(fi=>source.faces[fi].some((v,i)=>v===edge.a&&source.faces[fi][(i+1)%source.faces[fi].length]===edge.b || v===edge.b&&source.faces[fi][(i+1)%source.faces[fi].length]===edge.a));
    const face=source.faces[owner],aIndex=face.indexOf(edge.a),bIndex=face.indexOf(edge.b);
    const forward=face[(aIndex+1)%face.length]===edge.b;
    const a=forward?edge.a:edge.b,b=forward?edge.b:edge.a;
    faces.push([a,b,top.get(b),top.get(a)]);
  }
  const result={...clone(source),positions,faces,revision:(source.revision||0)+1,metadata:{...(source.metadata||{}),lastTopologyOperation:"extrude-region",selectedFaces:[...faceIndices]}};
  const audit=auditTopologyMesh(result);
  if(audit.nonManifoldEdges||audit.windingErrors||audit.degenerateFaces)throw new Error("Extrusion would create invalid topology; source was not modified.");
  return result;
}

function projectFace(mesh,face){
  const origin=mesh.positions[face[0]],normal=topologyFaceNormal(mesh,face);
  if(length(normal)<=EPS)throw new Error("Inset face is degenerate.");
  const u=normalize(sub(mesh.positions[face[1]],origin)),v=normalize(cross(normal,u));
  const points=face.map(i=>{const d=sub(mesh.positions[i],origin);return [dot(d,u),dot(d,v)];});
  const distances=face.map(i=>Math.abs(dot(sub(mesh.positions[i],origin),normal)));
  if(Math.max(...distances)>1e-6)throw new Error("Inset requires a planar polygon.");
  return {origin,normal,u,v,points};
}
const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function lineIntersection(p,d,q,e){
  const den=d[0]*e[1]-d[1]*e[0];
  if(Math.abs(den)<=EPS)throw new Error("Inset has parallel adjacent edges.");
  const t=((q[0]-p[0])*e[1]-(q[1]-p[1])*e[0])/den;
  return [p[0]+d[0]*t,p[1]+d[1]*t];
}
/** Constant-distance inset for simple convex planar polygons. Unsupported concave/self-intersecting offsets fail closed. */
export function insetTopologyFace(source, faceIndex, distance) {
  validateTopologyMesh(source);
  if(!Number.isInteger(faceIndex)||faceIndex<0||faceIndex>=source.faces.length)throw new RangeError("Inset face index is invalid.");
  if(!finite(distance)||distance<=EPS)throw new RangeError("Inset distance must be positive and finite.");
  const face=source.faces[faceIndex],frame=projectFace(source,face),p=frame.points,n=p.length;
  let signedArea=0;for(let i=0;i<n;i++)signedArea+=p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1];
  if(Math.abs(signedArea)<=EPS)throw new Error("Inset polygon has zero projected area.");
  const orientation=Math.sign(signedArea),directions=p.map((a,i)=>{const b=p[(i+1)%n];return normalize([b[0]-a[0],b[1]-a[1]]);});
  for(let i=0;i<n;i++)if(cross2(p[i],p[(i+1)%n],p[(i+2)%n])*orientation<=EPS)throw new Error("Constant-distance inset currently requires a strictly convex polygon.");
  const shifted=p.map((a,i)=>{const d=directions[i],inward=[-d[1]*orientation,d[0]*orientation];return [a[0]+inward[0]*distance,a[1]+inward[1]*distance];});
  const inner=[];
  for(let i=0;i<n;i++){
    const prev=(i+n-1)%n;
    inner.push(lineIntersection(shifted[prev],directions[prev],shifted[i],directions[i]));
  }
  for(const q of inner)for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n],edgeLength=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const clearance=cross2(a,b,q)*orientation/(edgeLength||1);
    if(clearance<distance-1e-7)throw new Error("Inset distance collapses or inverts the polygon.");
  }
  const area=inner.reduce((sum,a,i)=>sum+a[0]*inner[(i+1)%n][1]-a[1]*inner[(i+1)%n][0],0)*.5;
  if(area*signedArea<=EPS||Math.abs(area)>=Math.abs(signedArea))throw new Error("Inset distance collapses or inverts the polygon.");
  const positions=source.positions.map(v=>v.slice()),innerIds=inner.map(([x,y])=>{const id=positions.length;positions.push(add(frame.origin,add(mul(frame.u,x),mul(frame.v,y))));return id;});
  const faces=source.faces.filter((_,i)=>i!==faceIndex).map(f=>f.slice());
  for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([face[i],face[j],innerIds[j],innerIds[i]]);}
  faces.push(innerIds);
  const result={...clone(source),positions,faces,revision:(source.revision||0)+1,metadata:{...(source.metadata||{}),lastTopologyOperation:"inset",insetFace:faceIndex,insetDistance:distance}};
  const audit=auditTopologyMesh(result);
  if(audit.nonManifoldEdges||audit.windingErrors||audit.degenerateFaces)throw new Error("Inset would create invalid topology; source was not modified.");
  return result;
}
