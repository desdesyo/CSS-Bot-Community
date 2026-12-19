// WorldForge Autonomous Geometry Kernel (WAGK). Dependency-free polygon mesh kernel.
export const WAGK_SCHEMA="solo.worldforge.geometry-kernel/v1";
const EPS=1e-9,finite=Number.isFinite,clone=v=>JSON.parse(JSON.stringify(v));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),norm=a=>{const l=len(a);return l>EPS?mul(a,1/l):[0,0,0]},centroid=p=>mul(p.reduce((s,v)=>add(s,v),[0,0,0]),1/p.length),edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;
function validateRaw(p,f){if(!Array.isArray(p)||p.length<4||p.some(v=>!Array.isArray(v)||v.length!==3||v.some(x=>!finite(x))))throw new TypeError("positions must be finite XYZ tuples.");if(!Array.isArray(f)||!f.length)throw new TypeError("faces must be non-empty.");for(const face of f)if(!Array.isArray(face)||face.length<3||face.some(i=>!Number.isInteger(i)||i<0||i>=p.length)||new Set(face).size!==face.length)throw new TypeError("Faces require three or more distinct valid vertex indices.");}
export function createKernelMesh({id="mesh",name=id,positions,faces,materials=[],metadata={}}={}){validateRaw(positions,faces);return{schema:WAGK_SCHEMA,id:String(id),name:String(name),positions:positions.map(p=>p.slice()),faces:faces.map(f=>f.slice()),materials:clone(materials),metadata:clone(metadata),revision:1};}
export function assertKernelMesh(m){if(!m||m.schema!==WAGK_SCHEMA)throw new TypeError("A WorldForge kernel mesh is required.");validateRaw(m.positions,m.faces);return m;}
export function cloneKernelMesh(m){assertKernelMesh(m);return clone(m);}
export function computeKernelFaceNormal(m,f){assertKernelMesh(m);let n=[0,0,0];for(let i=0;i<f.length;i++){const a=m.positions[f[i]],b=m.positions[f[(i+1)%f.length]];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1]);}return norm(n);}
export function buildKernelTopology(m){assertKernelMesh(m);const edges=new Map(),vertexFaces=m.positions.map(()=>[]),faceNormals=m.faces.map(f=>computeKernelFaceNormal(m,f));m.faces.forEach((f,fi)=>f.forEach((v,i)=>{vertexFaces[v].push(fi);const w=f[(i+1)%f.length],k=edgeKey(v,w),e=edges.get(k)||{a:Math.min(v,w),b:Math.max(v,w),uses:[]};e.uses.push({face:fi,from:v,to:w});edges.set(k,e);}));const vertexEdges=m.positions.map(()=>[]);for(const e of edges.values()){vertexEdges[e.a].push(edgeKey(e.a,e.b));vertexEdges[e.b].push(edgeKey(e.a,e.b));}return{edges:[...edges.values()],vertexFaces,vertexEdges,faceNormals};}
export function auditKernelMesh(m){assertKernelMesh(m);const t=buildKernelTopology(m);let boundaryEdges=0,nonManifoldEdges=0,windingErrors=0,degenerateFaces=0,unusedVertices=0;for(const e of t.edges){if(e.uses.length===1)boundaryEdges++;if(e.uses.length>2)nonManifoldEdges++;if(e.uses.length===2&&e.uses[0].from===e.uses[1].from)windingErrors++;}const used=new Set(m.faces.flat());for(let i=0;i<m.positions.length;i++)if(!used.has(i))unusedVertices++;m.faces.forEach((f,i)=>{const p=f.map(id=>m.positions[id]);let area=0;for(let j=1;j<p.length-1;j++)area+=len(cross(sub(p[j],p[0]),sub(p[j+1],p[0])))*.5;if(area<=EPS||len(t.faceNormals[i])<=EPS)degenerateFaces++;});return{vertices:m.positions.length,edges:t.edges.length,faces:m.faces.length,boundaryEdges,nonManifoldEdges,windingErrors,degenerateFaces,unusedVertices,closed:boundaryEdges===0&&nonManifoldEdges===0&&windingErrors===0&&degenerateFaces===0&&unusedVertices===0,manifold:nonManifoldEdges===0&&windingErrors===0&&degenerateFaces===0};}
export function triangulateKernelMesh(m){assertKernelMesh(m);const indices=[];for(const f of m.faces)for(let i=1;i<f.length-1;i++)indices.push(f[0],f[i],f[i+1]);return{positions:m.positions.flat(),indices,vertexCount:m.positions.length,faceCount:m.faces.length,triangleCount:indices.length/3};}
export function createBoxMesh({width=1,height=1,depth=1,id="box",name="Box"}={}){for(const [v,k]of[[width,"width"],[height,"height"],[depth,"depth"]])if(!finite(v)||v<=0)throw new RangeError(k+" must be positive.");const x=width/2,y=height/2,z=depth/2;return createKernelMesh({id,name,positions:[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]],faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]});}
export function createPlaneMesh({width=1,depth=1,id="plane",name="Plane"}={}){if(!finite(width)||width<=0||!finite(depth)||depth<=0)throw new RangeError("Plane dimensions must be positive.");const x=width/2,z=depth/2;return createKernelMesh({id,name,positions:[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z]],faces:[[0,3,2,1]]});}
export function createCylinderMesh({radius=1,depth=2,segments=24,id="cylinder",name="Cylinder"}={}){if(!finite(radius)||radius<=0||!finite(depth)||depth<=0||!Number.isInteger(segments)||segments<3||segments>4096)throw new RangeError("Cylinder parameters are invalid.");const p=[];for(const y of[-depth/2,depth/2])for(let i=0;i<segments;i++){const a=2*Math.PI*i/segments;p.push([radius*Math.cos(a),y,radius*Math.sin(a)]);}const f=[Array.from({length:segments},(_,i)=>i),Array.from({length:segments},(_,i)=>segments+segments-1-i)];for(let i=0;i<segments;i++){const j=(i+1)%segments;f.push([i,segments+i,segments+j,j]);}return createKernelMesh({id,name,positions:p,faces:f});}
export function createUvSphereMesh({radius=1,segments=24,rings=12,id="sphere",name="UV Sphere"}={}){if(!finite(radius)||radius<=0||!Number.isInteger(segments)||segments<3||segments>512||!Number.isInteger(rings)||rings<2||rings>512)throw new RangeError("Sphere parameters are invalid.");const p=[[0,radius,0]];for(let r=1;r<rings;r++){const phi=Math.PI*r/rings;for(let s=0;s<segments;s++){const a=2*Math.PI*s/segments;p.push([radius*Math.sin(phi)*Math.cos(a),radius*Math.cos(phi),radius*Math.sin(phi)*Math.sin(a)]);}}const bottom=p.length;p.push([0,-radius,0]);const f=[];for(let s=0;s<segments;s++)f.push([0,1+(s+1)%segments,1+s]);for(let r=0;r<rings-2;r++)for(let s=0;s<segments;s++){const a=1+r*segments+s,b=1+r*segments+(s+1)%segments,c=b+segments,d=a+segments;f.push([a,b,c,d]);}const last=1+(rings-2)*segments;for(let s=0;s<segments;s++)f.push([last+s,last+(s+1)%segments,bottom]);return createKernelMesh({id,name,positions:p,faces:f});}
export function createTorusMesh({majorRadius=1,minorRadius=.25,majorSegments=32,minorSegments=12,id="torus",name="Torus"}={}){if(!finite(majorRadius)||!finite(minorRadius)||majorRadius<=minorRadius||minorRadius<=0||![majorSegments,minorSegments].every(Number.isInteger)||majorSegments<3||minorSegments<3||majorSegments>512||minorSegments>256)throw new RangeError("Torus parameters are invalid.");const p=[],f=[];for(let i=0;i<majorSegments;i++){const u=2*Math.PI*i/majorSegments;for(let j=0;j<minorSegments;j++){const v=2*Math.PI*j/minorSegments,r=majorRadius+minorRadius*Math.cos(v);p.push([r*Math.cos(u),minorRadius*Math.sin(v),r*Math.sin(u)]);}}for(let i=0;i<majorSegments;i++)for(let j=0;j<minorSegments;j++){const a=i*minorSegments+j,b=i*minorSegments+(j+1)%minorSegments,c=((i+1)%majorSegments)*minorSegments+(j+1)%minorSegments,d=((i+1)%majorSegments)*minorSegments+j;f.push([a,b,c,d]);}return createKernelMesh({id,name,positions:p,faces:f});}
export function translateKernelMesh(m,offset){assertKernelMesh(m);if(!Array.isArray(offset)||offset.length!==3||offset.some(v=>!finite(v)))throw new TypeError("Translation must be finite XYZ.");const o=cloneKernelMesh(m);o.positions=o.positions.map(p=>add(p,offset));o.revision++;return o;}
export function scaleKernelMesh(m,factor,{origin=[0,0,0]}={}){assertKernelMesh(m);if(!Array.isArray(factor)||factor.length!==3||factor.some(v=>!finite(v)||Math.abs(v)<EPS)||!Array.isArray(origin)||origin.length!==3||origin.some(v=>!finite(v)))throw new TypeError("Scale and origin must be finite XYZ; scale cannot be zero.");const o=cloneKernelMesh(m);o.positions=o.positions.map(p=>p.map((v,i)=>origin[i]+(v-origin[i])*factor[i]));if(factor.reduce((a,b)=>a*b,1)<0)o.faces=o.faces.map(f=>f.slice().reverse());o.revision++;return o;}
export function extrudeKernelFaces(m,faceIndices,distance){assertKernelMesh(m);if(!Array.isArray(faceIndices)||!faceIndices.length||new Set(faceIndices).size!==faceIndices.length||faceIndices.some(i=>!Number.isInteger(i)||i<0||i>=m.faces.length))throw new RangeError("Extrude requires unique valid face indices.");if(!finite(distance)||Math.abs(distance)<=EPS)throw new RangeError("Extrusion distance must be non-zero.");const selected=new Set(faceIndices),o=cloneKernelMesh(m),newFaces=[],topByFace=new Map(),edgeUse=new Map();for(const fi of faceIndices){const f=m.faces[fi],n=computeKernelFaceNormal(m,f),top=f.map(id=>{const ix=o.positions.length;o.positions.push(add(m.positions[id],mul(n,distance)));return ix;});topByFace.set(fi,top);f.forEach((a,i)=>{const b=f[(i+1)%f.length],k=edgeKey(a,b),e=edgeUse.get(k)||{a,b,count:0};e.count++;edgeUse.set(k,e);});newFaces.push(top);}for(const e of edgeUse.values())if(e.count===1){let found=null;for(const fi of faceIndices){const f=m.faces[fi];for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length];if((a===e.a&&b===e.b)||(a===e.b&&b===e.a)){found={fi,a,b};break;}}if(found)break;}const top=topByFace.get(found.fi),f=m.faces[found.fi],ia=f.indexOf(found.a),ib=f.indexOf(found.b);newFaces.push([found.a,found.b,top[ib],top[ia]]);}o.faces=o.faces.filter((_,i)=>!selected.has(i)).concat(newFaces);o.revision++;return o;}
export function insetKernelFace(m,faceIndex,amount){assertKernelMesh(m);if(!Number.isInteger(faceIndex)||faceIndex<0||faceIndex>=m.faces.length)throw new RangeError("Inset face index is invalid.");if(!finite(amount)||amount<=0||amount>=1)throw new RangeError("Inset ratio must be between zero and one.");const o=cloneKernelMesh(m),f=m.faces[faceIndex],c=centroid(f.map(i=>m.positions[i])),inner=f.map(id=>{const ix=o.positions.length;o.positions.push(add(m.positions[id],mul(sub(c,m.positions[id]),amount)));return ix;}),rings=[];for(let i=0;i<f.length;i++){const j=(i+1)%f.length;rings.push([f[i],f[j],inner[j],inner[i]]);}o.faces.splice(faceIndex,1,...rings,inner);o.revision++;return o;}
export function subdivideKernelCatmullClark(m,{levels=1,maxFaces=200000}={}){assertKernelMesh(m);if(!Number.isInteger(levels)||levels<1||levels>4||!Number.isInteger(maxFaces)||maxFaces<1)throw new RangeError("Subdivision parameters are invalid.");let o=cloneKernelMesh(m);for(let level=0;level<levels;level++){const t=buildKernelTopology(o),fps=o.faces.map(f=>centroid(f.map(i=>o.positions[i]))),eps=new Map(),boundary=o.positions.map(()=>[]);for(const e of t.edges){let q;if(e.uses.length===2)q=mul(add(add(o.positions[e.a],o.positions[e.b]),add(fps[e.uses[0].face],fps[e.uses[1].face])),.25);else{q=mul(add(o.positions[e.a],o.positions[e.b]),.5);boundary[e.a].push(e.b);boundary[e.b].push(e.a);}eps.set(edgeKey(e.a,e.b),q);}const p=[],old=[];for(let vi=0;vi<o.positions.length;vi++){const P=o.positions[vi],fs=t.vertexFaces[vi],bn=[...new Set(boundary[vi])];let q=P.slice();if(fs.length&&bn.length>=2)q=add(mul(P,.75),mul(add(o.positions[bn[0]],o.positions[bn[1]]),.125));else if(fs.length){const F=centroid(fs.map(fi=>fps[fi])),incident=t.edges.filter(e=>e.a===vi||e.b===vi),R=centroid(incident.map(e=>mul(add(o.positions[e.a],o.positions[e.b]),.5))),n=fs.length;q=mul(add(add(F,mul(R,2)),mul(P,n-3)),1/n);}old.push(p.length);p.push(q);}const edgeIds=new Map();for(const e of t.edges){edgeIds.set(edgeKey(e.a,e.b),p.length);p.push(eps.get(edgeKey(e.a,e.b)));}const faceIds=[];for(const fp of fps){faceIds.push(p.length);p.push(fp);}const f=[];for(let fi=0;fi<o.faces.length;fi++){const face=o.faces[fi],n=face.length,fp=faceIds[fi];for(let i=0;i<n;i++){const a=face[i],b=face[(i+1)%n],prev=face[(i+n-1)%n];f.push([old[a],edgeIds.get(edgeKey(a,b)),fp,edgeIds.get(edgeKey(prev,a))]);}}if(f.length>maxFaces)throw new RangeError("Subdivision exceeded face budget.");o=createKernelMesh({id:o.id,name:o.name,positions:p,faces:f,materials:o.materials,metadata:{...o.metadata,subdivision:"catmull-clark",level:level+1}});o.revision=m.revision+level+1;}return o;}
export function mergeKernelMeshes(meshes,{id="merged",name="Merged"}={}){if(!Array.isArray(meshes)||!meshes.length)throw new TypeError("Merge requires meshes.");const positions=[],faces=[];for(const m of meshes){assertKernelMesh(m);const offset=positions.length;positions.push(...m.positions.map(p=>p.slice()));faces.push(...m.faces.map(f=>f.map(i=>i+offset)));}return createKernelMesh({id,name,positions,faces,metadata:{mergedFrom:meshes.map(m=>m.id)}});}
export function kernelMeshToGeometry(m){const g=triangulateKernelMesh(m),n=Array(g.positions.length).fill(0);for(let i=0;i<g.indices.length;i+=3){const ids=g.indices.slice(i,i+3),p=ids.map(id=>g.positions.slice(id*3,id*3+3)),v=cross(sub(p[1],p[0]),sub(p[2],p[0]));for(const id of ids)for(let k=0;k<3;k++)n[id*3+k]+=v[k];}for(let i=0;i<n.length;i+=3){const v=norm(n.slice(i,i+3));n.splice(i,3,...v);}return{...g,normals:n};}

/** Insert a topological edge loop through a quad manifold. t is the cut position on every crossed edge. */
export function loopCutKernelMesh(mesh, startEdge, t = 0.5) {
  assertKernelMesh(mesh);
  if (!Array.isArray(startEdge) || startEdge.length !== 2 ||
      !startEdge.every(Number.isInteger) || startEdge[0] === startEdge[1] ||
      !finite(t) || t <= 0 || t >= 1) {
    throw new TypeError("Loop Cut requires two vertex indices and t in (0,1).");
  }
  const topology = buildKernelTopology(mesh);
  const key = edgeKey(startEdge[0], startEdge[1]);
  const byKey = new Map(topology.edges.map(edge => [edgeKey(edge.a, edge.b), edge]));
  const first = byKey.get(key);
  if (!first || first.uses.length !== 2) throw new Error("Loop Cut start edge must be an interior manifold edge.");
  const loop = new Set([key]), queue = [key];
  while (queue.length) {
    const current = byKey.get(queue.shift());
    for (const use of current.uses) {
      const face = mesh.faces[use.face];
      if (face.length !== 4) throw new Error("Loop Cut currently requires quad faces along the complete loop.");
      const index = face.findIndex((v, i) => edgeKey(v, face[(i + 1) % 4]) === keyForUse(current, use));
      if (index < 0) throw new Error("Loop Cut encountered inconsistent face-edge adjacency.");
      const opposite = edgeKey(face[(index + 2) % 4], face[(index + 3) % 4]);
      const oppositeEdge = byKey.get(opposite);
      if (!oppositeEdge || oppositeEdge.uses.length !== 2) throw new Error("Loop Cut cannot cross a boundary or non-manifold edge.");
      if (!loop.has(opposite)) { loop.add(opposite); queue.push(opposite); }
    }
  }
  const positions = mesh.positions.map(p => p.slice()), cutVertices = new Map();
  for (const k of loop) {
    const edge = byKey.get(k), a = mesh.positions[edge.a], b = mesh.positions[edge.b];
    cutVertices.set(k, positions.push(add(a, mul(sub(b, a), t))) - 1);
  }
  const faces = [];
  for (const face of mesh.faces) {
    const cuts = [];
    for (let i = 0; i < face.length; i++) {
      const k = edgeKey(face[i], face[(i + 1) % face.length]);
      if (loop.has(k)) cuts.push({ index: i, vertex: cutVertices.get(k) });
    }
    if (!cuts.length) { faces.push(face.slice()); continue; }
    if (cuts.length !== 2) throw new Error("Loop Cut produced an ambiguous face intersection.");
    const [a, b] = cuts.sort((x, y) => x.index - y.index);
    const augmented = [];
    for (let i = 0; i < face.length; i++) {
      augmented.push(face[i]);
      const cut = cuts.find(item => item.index === i);
      if (cut) augmented.push(cut.vertex);
    }
    const ia = augmented.indexOf(a.vertex), ib = augmented.indexOf(b.vertex);
    const path = (from, to) => {
      const out = [augmented[from]];
      for (let i = (from + 1) % augmented.length; i !== to; i = (i + 1) % augmented.length) out.push(augmented[i]);
      out.push(augmented[to]);
      return out;
    };
    faces.push(path(ia, ib), path(ib, ia));
  }
  return createKernelMesh({
    id: mesh.id, name: mesh.name, positions, faces,
    materials: mesh.materials,
    metadata: { ...mesh.metadata, lastOperation: "loop-cut", loopEdges: [...loop], cutParameter: t }
  });
}
function keyForUse(edge, use) { return edgeKey(use.from, use.to); }
