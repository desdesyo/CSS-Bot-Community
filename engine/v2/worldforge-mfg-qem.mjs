// Bounded quadric-error-metric edge collapse for WorldForge.
// Boundary edges and material boundaries are preserved by default.
const finite=Number.isFinite;
const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
function planeFor(p0,p1,p2){
 const u=sub(p1,p0),v=sub(p2,p0),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);
 if(length<1e-12)return null;
 const a=n[0]/length,b=n[1]/length,c=n[2]/length,d=-(a*p0[0]+b*p0[1]+c*p0[2]);
 return [a,b,c,d];
}
function addPlane(q,p){
 const [a,b,c,d]=p;
 q[0]+=a*a;q[1]+=a*b;q[2]+=a*c;q[3]+=a*d;q[4]+=b*b;q[5]+=b*c;q[6]+=b*d;q[7]+=c*c;q[8]+=c*d;q[9]+=d*d;
}
function evaluate(q,p){const [x,y,z]=p;return q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9];}
function solve3(q){
 const a=[[q[0],q[1],q[2],-q[3]],[q[1],q[4],q[5],-q[6]],[q[2],q[5],q[7],-q[8]]];
 for(let i=0;i<3;i++){let pivot=i;for(let j=i+1;j<3;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;if(Math.abs(a[pivot][i])<1e-12)return null;[a[i],a[pivot]]=[a[pivot],a[i]];const d=a[i][i];for(let k=i;k<4;k++)a[i][k]/=d;for(let j=0;j<3;j++)if(j!==i){const f=a[j][i];for(let k=i;k<4;k++)a[j][k]-=f*a[i][k];}}
 return [a[0][3],a[1][3],a[2][3]];
}
export function buildQemDecimatedGeometry(positions,indices,{targetRatio=.5,preserveBoundary=true,preserveHardEdges=true,faceMaterialIds=null,uvs=null,maxTriangles=120000,maxCandidates=300000}={}){
 if(!positions||!positions.length||positions.length%3||!indices||!indices.length||indices.length%3)throw new TypeError("QEM requires non-empty indexed triangle geometry.");
 const p=Array.from(positions,Number),ix=Array.from(indices,Number),uv=uvs?Array.from(uvs,Number):null,n=p.length/3,faceCount=ix.length/3;
 if(!p.every(finite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw new TypeError("QEM input contains invalid vertices or indices.");
 if(!Number.isFinite(targetRatio)||targetRatio<=0||targetRatio>=1)throw new RangeError("QEM targetRatio must be between 0 and 1.");
 if(uv&&uv.length!==n*2)throw new RangeError("QEM UV0 must contain two values per source vertex.");
 if(uv&&!uv.every(finite))throw new TypeError("QEM UV0 must contain finite values.");
 if(faceMaterialIds&&faceMaterialIds.length!==faceCount)throw new RangeError("QEM faceMaterialIds must contain one material id per triangle.");
 if(faceMaterialIds&&!Array.from(faceMaterialIds).every(id=>Number.isInteger(id)&&id>=0))throw new TypeError("QEM material IDs must be non-negative integers.");
 if(!Number.isInteger(maxCandidates)||maxCandidates<1)throw new RangeError("QEM maxCandidates must be a positive integer.");
 if(faceCount>maxTriangles)throw new RangeError("QEM source exceeds the configured triangle budget.");
 const quadrics=Array.from({length:n},()=>new Float64Array(10)),edgeMap=new Map(),boundary=new Set(),locked=new Set(),faceNormals=[];
 for(let f=0;f<faceCount;f++){
  const ids=ix.slice(f*3,f*3+3),a=ids[0]*3,b=ids[1]*3,c=ids[2]*3,pa=p.slice(a,a+3),pb=p.slice(b,b+3),pc=p.slice(c,c+3),plane=planeFor(pa,pb,pc);
  if(!plane)throw new Error("QEM blocked: source contains a degenerate triangle.");
  faceNormals.push(plane.slice(0,3));for(const id of ids)addPlane(quadrics[id],plane);
  for(const [u,v] of [[ids[0],ids[1]],[ids[1],ids[2]],[ids[2],ids[0]]]){const key=edgeKey(u,v),entry=edgeMap.get(key)||{a:Math.min(u,v),b:Math.max(u,v),faces:[]};entry.faces.push(f);edgeMap.set(key,entry);}
 }
 if(uv){
  const positionGroups=new Map();
  for(let id=0;id<n;id++){const key=[p[id*3],p[id*3+1],p[id*3+2]].map(v=>Math.round(v*1e7)).join(":");const list=positionGroups.get(key)||[];list.push(id);positionGroups.set(key,list);}
  for(const list of positionGroups.values())if(list.length>1){const uvKeys=new Set(list.map(id=>Math.round(uv[id*2]*1e7)+":"+Math.round(uv[id*2+1]*1e7)));if(uvKeys.size>1)for(const id of list)locked.add(id);}
 }
 for(const edge of edgeMap.values()){
  if(edge.faces.length===1){boundary.add(edge.a);boundary.add(edge.b);}
  if(edge.faces.length>2)throw new Error("QEM blocked: source has non-manifold edges.");
  if(faceMaterialIds&&edge.faces.length===2&&faceMaterialIds[edge.faces[0]]!==faceMaterialIds[edge.faces[1]]){locked.add(edge.a);locked.add(edge.b);}
  if(preserveHardEdges&&edge.faces.length===2){const n0=faceNormals[edge.faces[0]],n1=faceNormals[edge.faces[1]];if(dot(n0,n1)<.35){locked.add(edge.a);locked.add(edge.b);}}
 }
 if(preserveBoundary)for(const id of boundary)locked.add(id);
 const candidates=[];
 for(const edge of edgeMap.values()){
  if(locked.has(edge.a)||locked.has(edge.b))continue;
  const q=new Float64Array(10);for(let k=0;k<10;k++)q[k]=quadrics[edge.a][k]+quadrics[edge.b][k];
  const optimum=solve3(q),mid=[0,1,2].map(k=>(p[edge.a*3+k]+p[edge.b*3+k])*.5),point=optimum&&optimum.every(finite)?optimum:mid;
  candidates.push({a:edge.a,b:edge.b,point,cost:Math.max(0,evaluate(q,point)),faces:edge.faces});
 }
 if(candidates.length>maxCandidates)throw new RangeError("QEM candidate budget exceeded.");
 candidates.sort((a,b)=>a.cost-b.cost);
 const alive=new Uint8Array(n);alive.fill(1);const uvOut=uv?uv.slice():null,materials=faceMaterialIds?Array.from(faceMaterialIds):null;
 let faces=Array.from({length:faceCount},(_,f)=>ix.slice(f*3,f*3+3)),collapsed=0,target=Math.max(4,Math.floor(faceCount*targetRatio)),activeFaceCount=faceCount;
 const vertexFaces=Array.from({length:n},()=>new Set()),vertexNeighbors=Array.from({length:n},()=>new Set());
 for(let f=0;f<faces.length;f++){
  const tri=faces[f];for(const id of tri)vertexFaces[id].add(f);
  for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];vertexNeighbors[a].add(b);vertexNeighbors[b].add(a);}
 }
 const validCollapse=(a,b,point,affected)=>{
  for(const f of affected){const tri=faces[f];if(!tri)continue;const next=tri.map(id=>id===b?a:id);if(new Set(next).size<3)continue;
   const old=tri.map(id=>p.slice(id*3,id*3+3)),neu=next.map(id=>id===a?point:p.slice(id*3,id*3+3)),oldN=planeFor(...old),newN=planeFor(...neu);if(!newN||dot(oldN.slice(0,3),newN.slice(0,3))<.05)return false;
  }return true;
 };
 for(const candidate of candidates){
  if(activeFaceCount<=target)break;
  const {a,b,point}=candidate;if(!alive[a]||!alive[b]||locked.has(a)||locked.has(b))continue;
  const edgeFaces=candidate.faces.filter(f=>faces[f]&&faces[f].includes(a)&&faces[f].includes(b));
  if(!edgeFaces.length)continue;
  const opposite=new Set(edgeFaces.map(f=>faces[f].find(id=>id!==a&&id!==b)));
  const common=new Set([...vertexNeighbors[a]].filter(id=>vertexNeighbors[b].has(id)));
  if(common.size!==opposite.size||[...common].some(id=>!opposite.has(id)))continue;
  const affected=new Set([...vertexFaces[a],...vertexFaces[b]]);
  if(!validCollapse(a,b,point,affected))continue;
  if(uvOut){const pa=p.slice(a*3,a*3+3),pb=p.slice(b*3,b*3+3),axis=sub(pb,pa),den=dot(axis,axis),t=den?Math.max(0,Math.min(1,dot(sub(point,pa),axis)/den)):.5;uvOut[a*2]=uvOut[a*2]*(1-t)+uvOut[b*2]*t;uvOut[a*2+1]=uvOut[a*2+1]*(1-t)+uvOut[b*2+1]*t;}
  for(let k=0;k<3;k++)p[a*3+k]=point[k];
  for(let k=0;k<10;k++)quadrics[a][k]+=quadrics[b][k];
  alive[b]=0;collapsed++;
  for(const f of affected){
   const tri=faces[f];if(!tri)continue;
   for(const id of tri)vertexFaces[id].delete(f);
   for(let k=0;k<3;k++){const u=tri[k],v=tri[(k+1)%3];vertexNeighbors[u].delete(v);vertexNeighbors[v].delete(u);}
   const next=tri.map(id=>id===b?a:id);
   if(new Set(next).size<3){faces[f]=null;activeFaceCount--;continue;}
   faces[f]=next;for(const id of next)vertexFaces[id].add(f);
   for(let k=0;k<3;k++){const u=next[k],v=next[(k+1)%3];vertexNeighbors[u].add(v);vertexNeighbors[v].add(u);}
  }
  vertexFaces[b].clear();vertexNeighbors[b].clear();
 }
 const outP=[],outUv=uv?[]:null,remap=new Int32Array(n);remap.fill(-1);
 for(let f=0;f<faces.length;f++)if(faces[f])for(const id of faces[f])if(remap[id]<0){remap[id]=outP.length/3;outP.push(p[id*3],p[id*3+1],p[id*3+2]);if(outUv)outUv.push(uvOut[id*2],uvOut[id*2+1]);}
 const outI=[],outM=[],outEdges=new Map();for(let f=0;f<faces.length;f++)if(faces[f]){const tri=faces[f].map(id=>remap[id]);if(new Set(tri).size===3){outI.push(...tri);if(materials)outM.push(materials[f]);for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],key=edgeKey(a,b);outEdges.set(key,(outEdges.get(key)||0)+1);}}}
 if([...outEdges.values()].some(count=>count>2))throw new Error("QEM blocked: collapse would create non-manifold output edges.");
 if(boundary.size===0&&[...outEdges.values()].some(count=>count!==2))throw new Error("QEM blocked: closed source did not remain closed after edge collapse.");
 return {positions:outP,indices:outI,uvs:outUv,faceMaterialIds:outM.length?outM:null,vertexCount:outP.length/3,triangleCount:outI.length/3,operation:"qem-decimate",collapsedEdges:collapsed,targetRatio,limitations:["QEM uses a bounded greedy edge-collapse candidate pass with a manifold link condition; UV seams and sharp/material boundaries are protected rather than collapsed."]};
}
