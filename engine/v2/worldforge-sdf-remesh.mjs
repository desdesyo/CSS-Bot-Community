// CPU signed-distance-field remeshing for WorldForge.
// Surface voxels are rasterized from triangles; a signed chamfer distance field is
// polygonized with marching tetrahedra. Source buffers are never mutated.
const finite=Number.isFinite;
const key=(a,b)=>a<b?a+":"+b:b+":"+a;
function validate(p,ix){
 if((!Array.isArray(p)&&!ArrayBuffer.isView(p))||(!Array.isArray(ix)&&!ArrayBuffer.isView(ix))||!p.length||p.length%3||!ix.length||ix.length%3)throw new TypeError("A non-empty indexed triangle mesh is required.");
 const n=p.length/3;for(const v of p)if(!finite(Number(v)))throw new TypeError("Mesh positions must be finite.");
 for(const i of ix)if(!Number.isInteger(Number(i))||i<0||i>=n)throw new RangeError("Mesh contains an invalid index.");
}
function closed(ix){
 const e=new Map();for(let i=0;i<ix.length;i+=3){const a=+ix[i],b=+ix[i+1],c=+ix[i+2];if(a===b||b===c||c===a)throw new Error("SDF Remesh requires non-degenerate triangles.");for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=key(u,v);e.set(k,(e.get(k)||0)+1);}}
 for(const n of e.values())if(n!==2)throw new Error("SDF Remesh requires a closed two-manifold source mesh.");
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function overlap(axis,vs,h){const l=Math.hypot(...axis);if(l<1e-10)return true;const q=vs.map(v=>v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2]),r=h*(Math.abs(axis[0])+Math.abs(axis[1])+Math.abs(axis[2]));return Math.min(...q)<=r&&Math.max(...q)>=-r;}
function triBox(a,b,c,o,h){const v=[a,b,c].map(p=>sub(p,o)),e=[sub(v[1],v[0]),sub(v[2],v[1]),sub(v[0],v[2])];for(let k=0;k<3;k++){const q=v.map(p=>p[k]);if(Math.min(...q)>h||Math.max(...q)<-h)return false;}if(!overlap(cross(e[0],e[1]),v,h))return false;for(const x of e)for(const ax of [[1,0,0],[0,1,0],[0,0,1]])if(!overlap(cross(x,ax),v,h))return false;return true;}
function fillExterior(solid,nx,ny,nz){const total=solid.length,ext=new Uint8Array(total),q=new Int32Array(total);let head=0,tail=0;const at=(x,y,z)=>(z*ny+y)*nx+x,add=(x,y,z)=>{const i=at(x,y,z);if(!solid[i]&&!ext[i]){ext[i]=1;q[tail++]=i;}};for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){add(0,y,z);add(nx-1,y,z);}for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){add(x,0,z);add(x,ny-1,z);}for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){add(x,y,0);add(x,y,nz-1);}while(head<tail){const i=q[head++],x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny));if(x)add(x-1,y,z);if(x+1<nx)add(x+1,y,z);if(y)add(x,y-1,z);if(y+1<ny)add(x,y+1,z);if(z)add(x,y,z-1);if(z+1<nz)add(x,y,z+1);}for(let i=0;i<total;i++)if(!ext[i])solid[i]=1;return ext;}
const OFF=[[-1,-1,-1],[-1,-1,0],[-1,0,-1],[-1,0,0],[0,-1,-1],[0,-1,0],[0,0,-1],[0,0,0],[1,1,1]];
function chamferDistance(surface,nx,ny,nz,limit){
 const d=new Float32Array(surface.length);d.fill(limit);for(let i=0;i<d.length;i++)if(surface[i])d[i]=0;
 const relax=(x,y,z,dx,dy,dz,w)=>{const xx=x+dx,yy=y+dy,zz=z+dz;if(xx<0||yy<0||zz<0||xx>=nx||yy>=ny||zz>=nz)return;const i=(z*ny+y)*nx+x,j=(zz*ny+yy)*nx+xx,v=d[j]+w;if(v<d[i])d[i]=v;};
 for(let pass=0;pass<2;pass++){
  const z0=pass? nz-1:0,ze=pass?-1:nz,step=pass?-1:1,y0=pass?ny-1:0,ye=pass?-1:ny,ys=step,x0=pass?nx-1:0,xe=pass?-1:nx,xs=step;
  for(let z=z0;z!==ze;z+=step)for(let y=y0;y!==ye;y+=ys)for(let x=x0;x!==xe;x+=xs){
   for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy&&!dz)continue;if(pass?(dz<0||dz===0&&dy<0||dz===0&&dy===0&&dx<0):(dz>0||dz===0&&dy>0||dz===0&&dy===0&&dx>0))continue;relax(x,y,z,dx,dy,dz,Math.hypot(dx,dy,dz));}
  }
 }
 return d;
}
export function buildSdfRemeshGeometry(positions,indices,{resolution=32,maxCells=1200000,maxTriangles=120000}={}){
 validate(positions,indices);closed(indices);
 if(!Number.isInteger(resolution)||resolution<8||resolution>80)throw new RangeError("SDF resolution must be an integer from 8 to 80.");
 if(!Number.isInteger(maxCells)||maxCells<1000||maxCells>1200000)throw new RangeError("SDF maxCells must be an integer from 1000 to 1200000.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<12||maxTriangles>120000)throw new RangeError("SDF maxTriangles must be an integer from 12 to 120000.");
 const p=Array.from(positions,Number),ix=Array.from(indices,Number),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[i+k]);max[k]=Math.max(max[k],p[i+k]);}
 const extent=max.map((v,k)=>v-min[k]),longest=Math.max(...extent);if(!(longest>1e-8))throw new Error("SDF source has zero spatial extent.");
 const h=longest/resolution,origin=min.map(v=>v-2*h),dims=extent.map(v=>Math.max(1,Math.ceil(v/h))+4),[nx,ny,nz]=dims,total=nx*ny*nz;
 if(total>maxCells)throw new RangeError("SDF grid exceeds the configured cell budget.");
 const surface=new Uint8Array(total),at=(x,y,z)=>(z*ny+y)*nx+x;
 for(let t=0;t<ix.length;t+=3){const tri=[0,1,2].map(c=>[p[ix[t+c]*3],p[ix[t+c]*3+1],p[ix[t+c]*3+2]]),lo=[0,1,2].map(k=>Math.max(0,Math.floor((Math.min(...tri.map(v=>v[k]))-origin[k])/h)-1)),hi=[0,1,2].map(k=>Math.min(dims[k]-1,Math.floor((Math.max(...tri.map(v=>v[k]))-origin[k])/h)+1));for(let z=lo[2];z<=hi[2];z++)for(let y=lo[1];y<=hi[1];y++)for(let x=lo[0];x<=hi[0];x++){const center=[origin[0]+(x+.5)*h,origin[1]+(y+.5)*h,origin[2]+(z+.5)*h];if(triBox(tri[0],tri[1],tri[2],center,h*.5))surface[at(x,y,z)]=1;}}
 const inside=new Uint8Array(total),solid=surface.slice(),exterior=fillExterior(solid,nx,ny,nz);for(let i=0;i<total;i++)inside[i]=exterior[i]?0:1;
 const dist=chamferDistance(surface,nx,ny,nz,Math.max(...dims)*2),field=new Float32Array(total);for(let i=0;i<total;i++)field[i]=(inside[i]?-1:1)*dist[i]*h;
 const pos=[],ind=[],edgeCache=new Map(),samplePos=i=>{const x=i%nx,y=Math.floor(i/nx)%ny,z=Math.floor(i/(nx*ny));return [origin[0]+(x+.5)*h,origin[1]+(y+.5)*h,origin[2]+(z+.5)*h];};
 const vertex=(a,b)=>{const k=key(a,b);let id=edgeCache.get(k);if(id!==undefined)return id;const va=field[a],vb=field[b],t=va/(va-vb),pa=samplePos(a),pb=samplePos(b);id=pos.length/3;pos.push(pa[0]+(pb[0]-pa[0])*t,pa[1]+(pb[1]-pa[1])*t,pa[2]+(pb[2]-pa[2])*t);edgeCache.set(k,id);return id;};
 const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]],corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){const ids=corners.map(c=>at(x+c[0],y+c[1],z+c[2]));for(const tet of tets){const insideIds=tet.filter(k=>field[ids[k]]<0),outsideIds=tet.filter(k=>field[ids[k]]>=0);if(!insideIds.length||!outsideIds.length)continue;const tris=[];if(insideIds.length===1){const a=ids[insideIds[0]];tris.push([vertex(a,ids[outsideIds[0]]),vertex(a,ids[outsideIds[1]]),vertex(a,ids[outsideIds[2]])]);}else if(insideIds.length===3){const a=ids[outsideIds[0]];tris.push([vertex(a,ids[insideIds[0]]),vertex(a,ids[insideIds[2]]),vertex(a,ids[insideIds[1]])]);}else{const a=ids[insideIds[0]],b=ids[insideIds[1]],c=ids[outsideIds[0]],d=ids[outsideIds[1]],ac=vertex(a,c),ad=vertex(a,d),bc=vertex(b,c),bd=vertex(b,d);tris.push([ac,ad,bd],[ac,bd,bc]);}for(const tri of tris){if(ind.length/3+1>maxTriangles)throw new RangeError("SDF output exceeds the configured triangle budget.");ind.push(...tri);}}}
 if(!ind.length)throw new Error("SDF Remesh produced an empty surface.");
 return {positions:pos,indices:ind,vertexCount:pos.length/3,triangleCount:ind.length/3,resolution,grid:dims,voxelSize:h,operation:"sdf-remesh",field:"signed-chamfer-distance",closed:true,maxTriangles};
}
