// All-quad topology conversion for WorldForge.
// Converts each source triangle patch into three connected quads with shared edge midpoints.
const edgeKey=(a,b)=>a<b?a+":"+b:b+":"+a;
export function buildQuadRemeshGeometry(positions,indices,{uvs=null,maxQuads=240000}={}){
 if(!positions||positions.length%3||!indices||indices.length%3)throw new TypeError("Quad Remesh requires indexed triangle geometry.");
 const p=Array.from(positions,Number),ix=Array.from(indices,Number),uv=uvs?Array.from(uvs,Number):null,n=p.length/3;
 if(!p.every(Number.isFinite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw new TypeError("Quad Remesh input contains invalid vertices or indices.");
 if(uv&&uv.length!==n*2)throw new RangeError("Quad Remesh UV0 must contain two values per source vertex.");
 if(ix.length/3*3>maxQuads)throw new RangeError("Quad Remesh output exceeds the configured quad budget.");
 const outP=p.slice(),outUv=uv?uv.slice():null,midpoints=new Map(),quads=[],outI=[];
 const midpoint=(a,b)=>{const key=edgeKey(a,b);if(midpoints.has(key))return midpoints.get(key);const id=outP.length/3;outP.push((p[a*3]+p[b*3])*.5,(p[a*3+1]+p[b*3+1])*.5,(p[a*3+2]+p[b*3+2])*.5);if(outUv)outUv.push((uv[a*2]+uv[b*2])*.5,(uv[a*2+1]+uv[b*2+1])*.5);midpoints.set(key,id);return id;};
 for(let f=0;f<ix.length;f+=3){
  const a=ix[f],b=ix[f+1],c=ix[f+2],ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a),center=outP.length/3;
  outP.push((p[a*3]+p[b*3]+p[c*3])/3,(p[a*3+1]+p[b*3+1]+p[c*3+1])/3,(p[a*3+2]+p[b*3+2]+p[c*3+2])/3);
  if(outUv)outUv.push((uv[a*2]+uv[b*2]+uv[c*2])/3,(uv[a*2+1]+uv[b*2+1]+uv[c*2+1])/3);
  const faces=[[a,ab,center,ca],[b,bc,center,ab],[c,ca,center,bc]];
  for(const q of faces){quads.push(...q);outI.push(q[0],q[1],q[2],q[0],q[2],q[3]);}
 }
 return {positions:outP,indices:outI,uvs:outUv,quads,quadCount:quads.length/4,vertexCount:outP.length/3,triangleCount:outI.length/3,operation:"quad-remesh",limitations:["Produces connected all-quad patches by converting each source triangle into three quads; it is not field-aligned edge-flow retopology or density-optimized global quad remeshing."]};
}
