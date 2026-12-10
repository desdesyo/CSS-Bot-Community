// Deterministic CPU voxel remeshing for WorldForge.
// Produces a closed, grid-aligned surface from a closed triangle shell.
// It never mutates the source mesh; callers must publish the returned buffers as a new variant.
const finite = Number.isFinite;
const AXES = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const key3 = (x,y,z)=>x+","+y+","+z;
function validate(positions,indices){
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices))||!positions.length||positions.length%3||!indices.length||indices.length%3)throw new TypeError("A non-empty indexed triangle mesh is required.");
 const count=positions.length/3;
 for(const v of positions)if(!finite(Number(v)))throw new TypeError("Mesh positions must be finite.");
 for(const i of indices)if(!Number.isInteger(Number(i))||i<0||i>=count)throw new RangeError("Mesh contains an invalid index.");
}
function assertClosedManifold(indices){
 const edges=new Map();
 for(let i=0;i<indices.length;i+=3){
  const a=Number(indices[i]),b=Number(indices[i+1]),c=Number(indices[i+2]);
  if(a===b||b===c||c===a)throw new Error("Voxel Remesh requires non-degenerate triangles.");
  for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=u<v?u+":"+v:v+":"+u;edges.set(k,(edges.get(k)||0)+1);}
 }
 for(const count of edges.values())if(count!==2)throw new Error("Voxel Remesh requires a closed two-manifold source mesh.");
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function overlapAxis(axis,verts,half){
 const length=Math.hypot(...axis);if(length<1e-10)return true;
 const p=verts.map(v=>v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2]);
 const min=Math.min(...p),max=Math.max(...p),radius=half*(Math.abs(axis[0])+Math.abs(axis[1])+Math.abs(axis[2]));
 return min<=radius&&max>=-radius;
}
function triangleBoxOverlap(a,b,c,center,half){
 const v=[a,b,c].map(p=>sub(p,center)),edges=[sub(v[1],v[0]),sub(v[2],v[1]),sub(v[0],v[2])];
 for(let axis=0;axis<3;axis++){const min=Math.min(v[0][axis],v[1][axis],v[2][axis]),max=Math.max(v[0][axis],v[1][axis],v[2][axis]);if(min>half||max< -half)return false;}
 if(!overlapAxis(cross(edges[0],edges[1]),v,half))return false;
 for(const e of edges)for(const axis of [[1,0,0],[0,1,0],[0,0,1]])if(!overlapAxis(cross(e,axis),v,half))return false;
 return true;
}
function floodExterior(solid,nx,ny,nz){
 const total=nx*ny*nz,exterior=new Uint8Array(total),queue=new Int32Array(total);let head=0,tail=0;
 const index=(x,y,z)=>(z*ny+y)*nx+x;
 const add=(x,y,z)=>{const i=index(x,y,z);if(!solid[i]&&!exterior[i]){exterior[i]=1;queue[tail++]=i;}};
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){add(0,y,z);add(nx-1,y,z);}
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){add(x,0,z);add(x,ny-1,z);}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){add(x,y,0);add(x,y,nz-1);}
 while(head<tail){
  const i=queue[head++],x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny));
  if(x>0)add(x-1,y,z);if(x+1<nx)add(x+1,y,z);if(y>0)add(x,y-1,z);if(y+1<ny)add(x,y+1,z);if(z>0)add(x,y,z-1);if(z+1<nz)add(x,y,z+1);
 }
 for(let i=0;i<total;i++)if(!exterior[i])solid[i]=1;
}
export function buildVoxelRemeshGeometry(positions,indices,{resolution=32,maxCells=1200000,maxTriangles=120000}={}){
 validate(positions,indices);assertClosedManifold(indices);
 if(!Number.isInteger(resolution)||resolution<8||resolution>96)throw new RangeError("Voxel resolution must be an integer from 8 to 96.");
 const p=Array.from(positions,Number),ix=Array.from(indices,Number),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[i+k]);max[k]=Math.max(max[k],p[i+k]);}
 const extent=max.map((v,k)=>v-min[k]),longest=Math.max(...extent);
 if(!(longest>1e-8))throw new Error("Voxel Remesh source has zero spatial extent.");
 const voxelSize=longest/resolution,origin=min.map(v=>v-voxelSize),dims=extent.map(v=>Math.max(1,Math.ceil(v/voxelSize))+2),[nx,ny,nz]=dims,total=nx*ny*nz;
 if(total>maxCells)throw new RangeError("Voxel Remesh grid exceeds the configured cell budget.");\n if(!Number.isInteger(maxTriangles)||maxTriangles<12||maxTriangles>120000)throw new RangeError("Voxel Remesh triangle budget must be an integer from 12 to 120000.");
 const solid=new Uint8Array(total),index=(x,y,z)=>(z*ny+y)*nx+x,half=voxelSize*.5;
 for(let t=0;t<ix.length;t+=3){
  const tri=[0,1,2].map(c=>[p[ix[t+c]*3],p[ix[t+c]*3+1],p[ix[t+c]*3+2]]);
  const lo=[0,1,2].map(k=>Math.max(0,Math.floor((Math.min(...tri.map(v=>v[k]))-origin[k])/voxelSize)-1));
  const hi=[0,1,2].map(k=>Math.min(dims[k]-1,Math.floor((Math.max(...tri.map(v=>v[k]))-origin[k])/voxelSize)+1));
  for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){
   const center=[origin[0]+(x+.5)*voxelSize,origin[1]+(y+.5)*voxelSize,origin[2]+(z+.5)*voxelSize];
   if(triangleBoxOverlap(tri[0],tri[1],tri[2],center,half))solid[index(x,y,z)]=1;
  }
 }
 floodExterior(solid,nx,ny,nz);
 const outPositions=[],outIndices=[],vertices=new Map();
 const vertex=(x,y,z)=>{const key=key3(x,y,z);let id=vertices.get(key);if(id===undefined){id=outPositions.length/3;vertices.set(key,id);outPositions.push(origin[0]+x*voxelSize,origin[1]+y*voxelSize,origin[2]+z*voxelSize);}return id;};
 const faces=[
  {d:[1,0,0],c:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},{d:[-1,0,0],c:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]},
  {d:[0,1,0],c:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]},{d:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},
  {d:[0,0,1],c:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]},{d:[0,0,-1],c:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]}
 ];
 let quads=0;
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  if(!solid[index(x,y,z)])continue;
  for(const face of faces){const ax=x+face.d[0],ay=y+face.d[1],az=z+face.d[2];if(ax>=0&&ay>=0&&az>=0&&ax<nx&&ay<ny&&az<nz&&solid[index(ax,ay,az)])continue;
   const q=face.c.map(c=>vertex(x+c[0],y+c[1],z+c[2]));if(outIndices.length/3+2>maxTriangles)throw new RangeError('Voxel Remesh output exceeds the configured triangle budget.');outIndices.push(q[0],q[1],q[2],q[0],q[2],q[3]);quads++;
  }
 }
 if(!outIndices.length)throw new Error("Voxel Remesh produced an empty surface.");
 return {positions:outPositions,indices:outIndices,vertexCount:outPositions.length/3,triangleCount:outIndices.length/3,quadCount:quads,voxelSize,resolution,grid:dims,operation:"voxel-remesh",closed:true,maxTriangles};
}
