// WorldForge texture/geometry audit for Babylon.js workbench.
// Reports UV-space triangle overlap separately from geometric coplanarity.
// It never rewrites meshes or materials.
const EPS=1e-8;
function area(poly){let s=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];s+=a[0]*b[1]-b[0]*a[1]}return Math.abs(s)*.5}
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function clip(subject,clipper){
 if(cross(clipper[0],clipper[1],clipper[2])<0)clipper=[...clipper].reverse();
 let out=subject;
 for(let e=0;e<clipper.length;e++){
  const a=clipper[e],b=clipper[(e+1)%clipper.length],input=out;out=[];if(!input.length)break;
  for(let i=0;i<input.length;i++){
   const p=input[i],q=input[(i+1)%input.length],dp=cross(a,b,p),dq=cross(a,b,q),pin=dp>=-EPS,qin=dq>=-EPS;
   if(pin&&qin)out.push(q);
   else if(pin&&!qin){const t=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}
   else if(!pin&&qin){const t=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);out.push(q)}
  }
 }
 return out;
}
function bounds(t){return [Math.min(...t.map(p=>p[0])),Math.min(...t.map(p=>p[1])),Math.max(...t.map(p=>p[0])),Math.max(...t.map(p=>p[1]))]}
function overlapsBounds(a,b){return a[0]<b[2]-EPS&&a[2]>b[0]+EPS&&a[1]<b[3]-EPS&&a[3]>b[1]+EPS}
function textureNames(mesh){const m=mesh.material;if(!m)return[];const out=[];for(const [k,v] of Object.entries(m)){if(v&&typeof v==='object'&&('getTextureMatrix' in v||v.isTexture))out.push({slot:k,name:v.name||v.url||k})}return out}
function getMeshTriangles(mesh,uvKind){
 const uv=mesh.getVerticesData(uvKind),pos=mesh.getVerticesData('position'),idx=mesh.getIndices();if(!uv||!pos||!idx)return null;
 const world=mesh.computeWorldMatrix(true),v=mesh.getVerticesData('position'),uvs=mesh.getVerticesData(uvKind),tri=[];
 for(let i=0;i+2<idx.length;i+=3){const ids=[idx[i],idx[i+1],idx[i+2]],p=ids.map(id=>{const x=v[id*3],y=v[id*3+1],z=v[id*3+2],q=world.m;return [q[0]*x+q[4]*y+q[8]*z+q[12],q[1]*x+q[5]*y+q[9]*z+q[13],q[2]*x+q[6]*y+q[10]*z+q[14]]}),t=ids.map(id=>[uvs[id*2],uvs[id*2+1]]);
  if(t.flat().every(Number.isFinite)&&Math.abs(cross(t[0],t[1],t[2]))>EPS)tri.push({ids,uv:t,box:bounds(t),world:p,index:i/3});
 }
 return tri;
}
function shareVertex(a,b){return a.ids.some(x=>b.ids.includes(x))}
function isSameSurface(a,b,tol=1e-4){const ds=a.world.map((p,i)=>Math.hypot(p[0]-b.world[i][0],p[1]-b.world[i][1],p[2]-b.world[i][2]));return ds.every(d=>d<tol)||ds.every((d,i)=>d<tol&&Math.hypot(a.world[i][0]-b.world[2-i][0],a.world[i][1]-b.world[2-i][1],a.world[i][2]-b.world[2-i][2])<tol)}
export function analyzeTextureOverlaps(scene,BABYLON,{minOverlapArea=0.0005,maxTrianglesPerMesh=120000,maxFindings=5000}={}){
 const findings=[],stats={meshesScanned:0,trianglesScanned:0,uvOverlaps:0,skippedMeshes:0,truncated:false};
 for(const mesh of scene.meshes||[]){
  if(!mesh||mesh.isDisposed?.()||!mesh.getVerticesData||!mesh.getIndices?.()||!mesh.isEnabled?.())continue;
  const tris=getMeshTriangles(mesh,BABYLON.VertexBuffer.UVKind);
  if(!tris){stats.skippedMeshes++;continue}
  stats.meshesScanned++;stats.trianglesScanned+=tris.length;
  if(tris.length>maxTrianglesPerMesh){stats.skippedMeshes++;continue}
  // UV grid broad phase: handles tiled UVs as well as the 0..1 square.
  const cells=new Map(),seen=new Set();
  const add=(key,i)=>{if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i)};
  tris.forEach((t,i)=>{const [x0,y0,x1,y1]=t.box,cx0=Math.floor(x0),cy0=Math.floor(y0),cx1=Math.floor(x1),cy1=Math.floor(y1);if((cx1-cx0+1)*(cy1-cy0+1)>256)return;for(let x=cx0;x<=cx1;x++)for(let y=cy0;y<=cy1;y++)add(x+','+y,i)});
  for(const bucket of cells.values())for(let a=0;a<bucket.length;a++)for(let b=a+1;b<bucket.length;b++){
   const i=bucket[a],j=bucket[b],key=i<j?i+':'+j:j+':'+i;if(seen.has(key))continue;seen.add(key);
   const A=tris[i],B=tris[j];if(shareVertex(A,B)||!overlapsBounds(A.box,B.box))continue;
   const overlap=area(clip(A.uv,B.uv));if(overlap<minOverlapArea)continue;
   const identical=isSameSurface(A,B),classification=identical?'coincident-geometry':'uv-overlap';
   findings.push({kind:classification,mesh:mesh.name||'unnamed mesh',meshId:mesh.uniqueId,triangleA:A.index,triangleB:B.index,uvArea:Number(overlap.toFixed(6)),uvBounds:[Math.max(A.box[0],B.box[0]),Math.max(A.box[1],B.box[1]),Math.min(A.box[2],B.box[2]),Math.min(A.box[3],B.box[3])],textures:textureNames(mesh),severity:identical?'info':'warning',note:identical?'Triangles occupy the same geometry; likely duplicate faces or intentional coincident surface.':'Different surface triangles share UV texture area. Verify whether this is intentional mirrored/stacked UV usage.'});
   stats.uvOverlaps++;if(findings.length>=maxFindings){stats.truncated=true;break}
  }
  if(stats.truncated)break;
 }
 return {stats,findings};
}
