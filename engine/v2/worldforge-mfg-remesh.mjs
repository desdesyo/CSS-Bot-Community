// Bounded CPU voxel remeshing for the blue WorldForge MFG workbench.
// Produces a real voxel-derived surface mesh; it does not pretend to be smooth SDF or quad retopology.
const finite = Number.isFinite;
const AXES = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const FACES = [
  { n:[-1,0,0], c:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]] },
  { n:[1,0,0], c:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]] },
  { n:[0,-1,0], c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]] },
  { n:[0,1,0], c:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
  { n:[0,0,-1], c:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]] },
  { n:[0,0,1], c:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]] }
];
function validate(positions, indices) {
  if ((!Array.isArray(positions) && !ArrayBuffer.isView(positions)) ||
      (!Array.isArray(indices) && !ArrayBuffer.isView(indices)) ||
      !positions.length || positions.length % 3 || !indices.length || indices.length % 3) {
    throw new TypeError("Voxel Remesh requires indexed triangle geometry.");
  }
  const count=positions.length/3;
  for (const value of positions) if (!finite(Number(value))) throw new TypeError("Voxel Remesh positions must be finite.");
  for (const index of indices) if (!Number.isInteger(Number(index)) || index<0 || index>=count) throw new RangeError("Voxel Remesh found an invalid triangle index.");
}
export function assertClosedSurface(positions, indices, diagonal) {
  const tolerance=Math.max(1e-9,diagonal*1e-7), remap=new Array(positions.length/3), welded=new Map();
  for(let i=0;i<positions.length;i+=3){
    const key=[0,1,2].map(k=>Math.round(Number(positions[i+k])/tolerance)).join(":");
    let id=welded.get(key);
    if(id===undefined){id=welded.size;welded.set(key,id);}
    remap[i/3]=id;
  }
  const edges=new Map();
  for(let i=0;i<indices.length;i+=3){
    const a=remap[Number(indices[i])],b=remap[Number(indices[i+1])],c=remap[Number(indices[i+2])];
    if(a===b||b===c||c===a)throw new Error("Voxel Remesh blocked: degenerate triangle after position welding.");
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=u<v?u+":"+v:v+":"+u;
      edges.set(key,(edges.get(key)||0)+1);
    }
  }
  for(const count of edges.values())if(count!==2)throw new Error("Voxel Remesh requires a closed two-manifold source; repair open or non-manifold edges first.");
}
function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
export function buildVoxelRemeshGeometry(positions, indices, {
  resolution=24, maxTriangles=120000, maxCells=400000, maxSamples=2000000, uvs=null, faceMaterialIds=null, maxProjectionWork=30000000
}={}) {
  validate(positions,indices);
  if(!Number.isInteger(resolution)||resolution<8||resolution>48)throw new RangeError("Voxel resolution must be an integer from 8 to 48.");
  if(!Number.isInteger(maxTriangles)||maxTriangles<12)throw new RangeError("Voxel Remesh triangle budget is invalid.");
  const source=Array.from(positions,Number),faces=Array.from(indices,Number);
  const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
  for(let i=0;i<source.length;i+=3)for(let k=0;k<3;k++){
    bounds.min[k]=Math.min(bounds.min[k],source[i+k]);
    bounds.max[k]=Math.max(bounds.max[k],source[i+k]);
  }
  const span=bounds.max.map((v,k)=>v-bounds.min[k]),diagonal=Math.hypot(...span),longest=Math.max(...span);
  if(!(longest>1e-9)||!finite(diagonal))throw new RangeError("Voxel Remesh source bounds are degenerate.");
  assertClosedSurface(source,faces,diagonal);
  const voxelSize=longest/resolution,gridMin=bounds.min.map(v=>v-voxelSize);
  const dims=span.map(v=>Math.ceil(v/voxelSize)+3),[nx,ny,nz]=dims;
  const cellCount=nx*ny*nz;
  if(!Number.isSafeInteger(cellCount)||cellCount>maxCells)throw new RangeError("Voxel Remesh grid exceeds the configured cell budget.");
  const index=(x,y,z)=>(z*ny+y)*nx+x;
  const surface=new Uint8Array(cellCount),outside=new Uint8Array(cellCount);
  let sampleCount=0;
  const mark=(x,y,z)=>{
    for(const [dx,dy,dz] of [[0,0,0],...AXES]){
      const xx=x+dx,yy=y+dy,zz=z+dz;
      if(xx>=0&&yy>=0&&zz>=0&&xx<nx&&yy<ny&&zz<nz)surface[index(xx,yy,zz)]=1;
    }
  };
  for(let f=0;f<faces.length;f+=3){
    const a=faces[f]*3,b=faces[f+1]*3,c=faces[f+2]*3;
    const A=[source[a],source[a+1],source[a+2]],B=[source[b],source[b+1],source[b+2]],C=[source[c],source[c+1],source[c+2]];
    const steps=Math.max(1,Math.ceil(Math.max(distance(A,B),distance(B,C),distance(C,A))/(voxelSize*.35)));
    const needed=(steps+1)*(steps+2)/2;
    sampleCount+=needed;
    if(sampleCount>maxSamples)throw new RangeError("Voxel Remesh surface sampling exceeds the configured work budget.");
    for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
      const u=i/steps,v=j/steps,w=1-u-v;
      const px=A[0]*w+B[0]*u+C[0]*v,py=A[1]*w+B[1]*u+C[1]*v,pz=A[2]*w+B[2]*u+C[2]*v;
      const gx=Math.floor((px-gridMin[0])/voxelSize),gy=Math.floor((py-gridMin[1])/voxelSize),gz=Math.floor((pz-gridMin[2])/voxelSize);
      mark(gx,gy,gz);
    }
  }
  // Flood-fill empty cells from the grid boundary. Remaining empty cells are the enclosed volume.
  const queue=new Int32Array(cellCount);let head=0,tail=0;
  const seed=(x,y,z)=>{
    const id=index(x,y,z);
    if(!surface[id]&&!outside[id]){outside[id]=1;queue[tail++]=id;}
  };
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){seed(0,y,z);seed(nx-1,y,z);}
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){seed(x,0,z);seed(x,ny-1,z);}
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){seed(x,y,0);seed(x,y,nz-1);}
  while(head<tail){
    const id=queue[head++],x=id%nx,y=Math.floor(id/nx)%ny,z=Math.floor(id/(nx*ny));
    for(const [dx,dy,dz] of AXES){
      const xx=x+dx,yy=y+dy,zz=z+dz;
      if(xx<0||yy<0||zz<0||xx>=nx||yy>=ny||zz>=nz)continue;
      const next=index(xx,yy,zz);
      if(!surface[next]&&!outside[next]){outside[next]=1;queue[tail++]=next;}
    }
  }
  let voxelCount=0,interiorCount=0;
  const occupied=new Uint8Array(cellCount);
  for(let i=0;i<cellCount;i++){
    if(surface[i]||!outside[i]){occupied[i]=1;voxelCount++;if(!surface[i])interiorCount++;}
  }
  if(!interiorCount)throw new Error("Voxel Remesh could not enclose a volume at this resolution; increase resolution or inspect the source surface.");
  const outPositions=[],outIndices=[],vertexMap=new Map();
  const vertex=(gx,gy,gz)=>{
    const key=gx+":"+gy+":"+gz;
    let id=vertexMap.get(key);
    if(id===undefined){
      id=outPositions.length/3;vertexMap.set(key,id);
      outPositions.push(gridMin[0]+gx*voxelSize,gridMin[1]+gy*voxelSize,gridMin[2]+gz*voxelSize);
    }
    return id;
  };
  let exposedFaces=0;
  for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    if(!occupied[index(x,y,z)])continue;
    for(const face of FACES){
      const nx2=x+face.n[0],ny2=y+face.n[1],nz2=z+face.n[2];
      if(nx2>=0&&ny2>=0&&nz2>=0&&nx2<nx&&ny2<ny&&nz2<nz&&occupied[index(nx2,ny2,nz2)])continue;
      exposedFaces++;
      if(exposedFaces*2>maxTriangles)throw new RangeError("Voxel Remesh output exceeds the configured triangle budget.");
      const ids=face.c.map(([dx,dy,dz])=>vertex(x+dx,y+dy,z+dz));
      outIndices.push(ids[0],ids[1],ids[2],ids[0],ids[2],ids[3]);
    }
  }
  if(!outIndices.length)throw new Error("Voxel Remesh produced no surface faces.");
  const attributes=transferRemeshAttributes(outPositions,outIndices,source,faces,uvs,faceMaterialIds,maxProjectionWork);
  return {
    ...attributes,vertexCount:attributes.positions.length/3,triangleCount:attributes.indices.length/3,
    voxelCount,interiorVoxelCount:interiorCount,voxelSize,resolution,
    operation:"voxel-remesh",sourceBounds:bounds,
    limitations:["Blocky voxel surface; this is not smooth SDF remeshing or quad retopology.",...(uvs?[]:["UV0 was not supplied; unwrap the generated surface before baking."])]
  };
}

export function sdfClosest(p,a,b,c){
 const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],sub=(u,v)=>u.map((x,i)=>x-v[i]);
 const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);
 if(d1<=0&&d2<=0)return a;
 const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);
 if(d3>=0&&d4<=d3)return b;
 const vc=d1*d4-d3*d2;
 if(vc<=0&&d1>=0&&d3<=0){const v=d1/(d1-d3);return a.map((x,i)=>x+v*ab[i]);}
 const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);
 if(d6>=0&&d5<=d6)return c;
 const vb=d5*d2-d1*d6;
 if(vb<=0&&d2>=0&&d6<=0){const w=d2/(d2-d6);return a.map((x,i)=>x+w*ac[i]);}
 const va=d3*d6-d5*d4;
 if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return b.map((x,i)=>x+w*(c[i]-b[i]));}
 const inv=1/(va+vb+vc),v=vb*inv,w=vc*inv;
 return a.map((x,i)=>x+ab[i]*v+ac[i]*w);
}
export function sdfRayHit(p,a,b,c){
 const dir=[1,1e-10,2e-10],sub=(u,v)=>u.map((x,i)=>x-v[i]),cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
 const e1=sub(b,a),e2=sub(c,a),h=cross(dir,e2),det=dot(e1,h);
 if(Math.abs(det)<1e-12)return false;
 const inv=1/det,s=sub(p,a),u=inv*dot(s,h);if(u<0||u>1)return false;
 const q=cross(s,e1),v=inv*dot(dir,q);if(v<0||u+v>1)return false;
 return inv*dot(e2,q)>1e-10;
}
export function buildSdfRemeshGeometry(positions,indices,{resolution=24,maxTriangles=120000,maxSamples=180000,maxWork=30000000,uvs=null,faceMaterialIds=null,maxProjectionWork=30000000}={}){
 validate(positions,indices);
 if(!Number.isInteger(resolution)||resolution<8||resolution>48)throw new RangeError("SDF Remesh resolution must be an integer from 8 to 48.");
 const src=Array.from(positions,Number),ix=Array.from(indices,Number),bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(let i=0;i<src.length;i+=3)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],src[i+k]);bounds.max[k]=Math.max(bounds.max[k],src[i+k]);}
 const span=bounds.max.map((v,k)=>v-bounds.min[k]),longest=Math.max(...span),diag=Math.hypot(...span);
 if(!(longest>1e-9)||!finite(diag))throw new RangeError("SDF Remesh source bounds are degenerate.");
 assertClosedSurface(src,ix,diag);
 const step=longest/resolution,origin=bounds.min.map(v=>v-step*1.5),dims=span.map(v=>Math.ceil(v/step)+4),[nx,ny,nz]=dims;
 const count=nx*ny*nz,faceCount=ix.length/3;
 if(count>maxSamples||count*faceCount>maxWork)throw new RangeError("SDF Remesh exceeds the configured sample/work budget.");
 const node=(x,y,z)=>(z*ny+y)*nx+x,field=new Float32Array(count),coords=new Array(count),tris=[];
 for(let f=0;f<ix.length;f+=3)tris.push([0,1,2].map(k=>[src[ix[f+k]*3],src[ix[f+k]*3+1],src[ix[f+k]*3+2]]));
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const p=[origin[0]+x*step,origin[1]+y*step,origin[2]+z*step];coords[node(x,y,z)]=p;
  let d2=Infinity,hits=0;
  for(const t of tris){const q=sdfClosest(p,t[0],t[1],t[2]),dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2];d2=Math.min(d2,dx*dx+dy*dy+dz*dz);if(sdfRayHit(p,t[0],t[1],t[2]))hits++;}
  field[node(x,y,z)]=(hits&1)?-Math.sqrt(d2):Math.sqrt(d2);
 }
 const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 const outP=[],outI=[],emap=new Map();
 const vertex=(a,b)=>{const lo=Math.min(a,b),hi=Math.max(a,b),key=lo+":"+hi;if(emap.has(key))return emap.get(key);const va=field[a],vb=field[b],t=va/(va-vb),pa=coords[a],pb=coords[b],id=outP.length/3;outP.push(pa[0]+(pb[0]-pa[0])*t,pa[1]+(pb[1]-pa[1])*t,pa[2]+(pb[2]-pa[2])*t);emap.set(key,id);return id;};
 const orient=(ids,inside,outside)=>{const a=ids[0]*3,b=ids[1]*3,c=ids[2]*3,ab=[outP[b]-outP[a],outP[b+1]-outP[a+1],outP[b+2]-outP[a+2]],ac=[outP[c]-outP[a],outP[c+1]-outP[a+1],outP[c+2]-outP[a+2]],n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],d=outside.map((v,i)=>v-inside[i]);if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<0)[ids[1],ids[2]]=[ids[2],ids[1]];};
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const ids=corners.map(([dx,dy,dz])=>node(x+dx,y+dy,z+dz));if(ids.every(i=>field[i]>=0)||ids.every(i=>field[i]<0))continue;
  for(const tet of tets){const inside=tet.filter(k=>field[ids[k]]<0),outside=tet.filter(k=>field[ids[k]]>=0);if(!inside.length||!outside.length)continue;
   const ip=[0,0,0],op=[0,0,0];for(const k of inside)for(let q=0;q<3;q++)ip[q]+=coords[ids[k]][q]/inside.length;for(const k of outside)for(let q=0;q<3;q++)op[q]+=coords[ids[k]][q]/outside.length;
   const cut=[];for(const a of inside)for(const b of outside)cut.push(vertex(ids[a],ids[b]));
   if(cut.length===3){orient(cut,ip,op);outI.push(...cut);}else if(cut.length===4){const a=[cut[0],cut[1],cut[2]],b=[cut[0],cut[2],cut[3]];orient(a,ip,op);orient(b,ip,op);outI.push(...a,...b);}
   if(outI.length/3>maxTriangles)throw new RangeError("SDF Remesh output exceeds the configured triangle budget.");
  }
 }
 if(!outI.length)throw new Error("SDF Remesh found no zero-isosurface.");
 const attributes=transferRemeshAttributes(outP,outI,src,ix,uvs,faceMaterialIds,maxProjectionWork);
 return {...attributes,vertexCount:attributes.positions.length/3,triangleCount:attributes.indices.length/3,resolution,voxelSize:step,operation:"sdf-remesh",sourceBounds:bounds,limitations:["Smooth signed-distance surface sampled on a bounded grid; details thinner than one cell can be lost.",...(uvs?[]:["UV0 was not supplied; unwrap the generated surface before baking."])]};
}

export function transferRemeshAttributes(outPositions,outIndices,sourcePositions,sourceIndices,sourceUvs,sourceMaterialIds,maxProjectionWork){
 if(sourceUvs&&sourceUvs.length!==sourcePositions.length/3*2)throw new RangeError("Remesh UV0 must contain two values per source vertex.");
 if(sourceMaterialIds&&sourceMaterialIds.length!==sourceIndices.length/3)throw new RangeError("Remesh material IDs must contain one value per source triangle.");
 if(!sourceUvs&&!sourceMaterialIds)return {positions:outPositions,indices:outIndices,uvs:null,faceMaterialIds:null};
 const outputFaces=outIndices.length/3,sourceFaces=sourceIndices.length/3;
 if(outputFaces*sourceFaces>maxProjectionWork)throw new RangeError("Remesh UV/material projection exceeds the configured work budget.");
 const p=Array.from(sourcePositions,Number),ix=Array.from(sourceIndices,Number),uv=sourceUvs?Array.from(sourceUvs,Number):null;
 const triangles=[];for(let f=0;f<ix.length;f+=3)triangles.push([0,1,2].map(k=>[p[ix[f+k]*3],p[ix[f+k]*3+1],p[ix[f+k]*3+2]]));
 const outP=[],outI=[],outUv=uv?[]:null,outMaterials=[],map=new Map();
 const project=(point,tri)=>{const a=tri[0],b=tri[1],c=tri[2],v0=b.map((x,i)=>x-a[i]),v1=c.map((x,i)=>x-a[i]),q=point.map((x,i)=>x-a[i]),dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2],d00=dot(v0,v0),d01=dot(v0,v1),d11=dot(v1,v1),d20=dot(q,v0),d21=dot(q,v1),den=d00*d11-d01*d01;
  if(Math.abs(den)<1e-14)return [1,0,0];const v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;return [1-v-w,v,w];};
 for(let f=0;f<outputFaces;f++){
  const ids=outIndices.slice(f*3,f*3+3),center=[0,1,2].map(k=>(outPositions[ids[0]*3+k]+outPositions[ids[1]*3+k]+outPositions[ids[2]*3+k])/3);
  let nearest=0,best=Infinity,closest=null;
  for(let t=0;t<triangles.length;t++){const q=sdfClosest(center,triangles[t][0],triangles[t][1],triangles[t][2]),d=q.reduce((sum,v,k)=>sum+(v-center[k])**2,0);if(d<best){best=d;nearest=t;closest=triangles[t];}}
  const material=sourceMaterialIds?.[nearest]??0;
  for(const oldId of ids){
   const point=outPositions.slice(oldId*3,oldId*3+3),bary=project(sdfClosest(point,closest[0],closest[1],closest[2]),closest);
   const tex=uv?[0,1].map(k=>bary[0]*uv[ix[nearest*3]*2+k]+bary[1]*uv[ix[nearest*3+1]*2+k]+bary[2]*uv[ix[nearest*3+2]*2+k]):null;
   const key=oldId+":"+material+":"+(tex?tex.map(v=>Math.round(v*1e7)).join(":"):"");
   let id=map.get(key);if(id===undefined){id=outP.length/3;map.set(key,id);outP.push(...point);if(outUv)outUv.push(...tex);}
   outI.push(id);
  }
  outMaterials.push(material);
 }
 return {positions:outP,indices:outI,uvs:outUv,faceMaterialIds:sourceMaterialIds?outMaterials:null};
}
