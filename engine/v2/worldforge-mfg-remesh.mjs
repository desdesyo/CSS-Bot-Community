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
function assertClosedSurface(positions, indices, diagonal) {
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
  resolution=24, maxTriangles=120000, maxCells=400000, maxSamples=2000000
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
  return {
    positions:outPositions,indices:outIndices,uvs:null,
    vertexCount:outPositions.length/3,triangleCount:outIndices.length/3,
    voxelCount,interiorVoxelCount:interiorCount,voxelSize,resolution,
    operation:"voxel-remesh",sourceBounds:bounds,
    limitations:["Blocky voxel surface; this is not smooth SDF remeshing or quad retopology.","Source UV0 and per-face material/submesh regions are not transferred; use a single-material mesh, then unwrap and reassign materials after remeshing."]
  };
}
