import { sdfClosest, sdfRayHit, assertClosedSurface } from "./worldforge-mfg-remesh.mjs?v=3-sdf-shared";

const finite=Number.isFinite;
const CORNERS=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const EDGES=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function barycentric(point,tri){
 const [a,b,c]=tri,v0=b.map((x,i)=>x-a[i]),v1=c.map((x,i)=>x-a[i]),v2=point.map((x,i)=>x-a[i]),d00=dot(v0,v0),d01=dot(v0,v1),d11=dot(v1,v1),d20=dot(v2,v0),d21=dot(v2,v1),den=d00*d11-d01*d01;
 if(Math.abs(den)<1e-14)return [1,0,0];const v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;return [1-v-w,v,w];
}
function transferQuadAttributes(rawPositions,rawQuads,sourcePositions,sourceIndices,sourceUvs,sourceMaterialIds,maxWork){
 if(sourceUvs&&sourceUvs.length!==sourcePositions.length/3*2)throw new RangeError("Quad Remesh UV0 must contain two values per source vertex.");
 if(sourceMaterialIds&&sourceMaterialIds.length!==sourceIndices.length/3)throw new RangeError("Quad Remesh material IDs must contain one value per source triangle.");
 const sourceFaces=sourceIndices.length/3,quadCount=rawQuads.length/4;
 if(!sourceUvs&&!sourceMaterialIds){const indices=[];for(let i=0;i<rawQuads.length;i+=4)indices.push(rawQuads[i],rawQuads[i+1],rawQuads[i+2],rawQuads[i],rawQuads[i+2],rawQuads[i+3]);return {positions:rawPositions,indices,uvs:null,quads:rawQuads,faceMaterialIds:null,quadCount,vertexCount:rawPositions.length/3,triangleCount:indices.length/3};}
 if(quadCount*sourceFaces>maxWork)throw new RangeError("Quad Remesh UV/material projection exceeds the configured work budget.");
 const tris=[];for(let f=0;f<sourceIndices.length;f+=3)tris.push([0,1,2].map(k=>[sourcePositions[sourceIndices[f+k]*3],sourcePositions[sourceIndices[f+k]*3+1],sourcePositions[sourceIndices[f+k]*3+2]]));
 const outP=[],outUv=sourceUvs?[]:null,outQ=[],outMaterials=[],vertexMap=new Map();
 for(let q=0;q<quadCount;q++){
  const quad=rawQuads.slice(q*4,q*4+4),center=[0,1,2].map(k=>quad.reduce((sum,id)=>sum+rawPositions[id*3+k],0)/4);
  let nearest=0,best=Infinity,tri=null;
  for(let f=0;f<tris.length;f++){const point=sdfClosest(center,tris[f][0],tris[f][1],tris[f][2]),d=point.reduce((sum,v,k)=>sum+(v-center[k])**2,0);if(d<best){best=d;nearest=f;tri=tris[f];}}
  const material=sourceMaterialIds?.[nearest]??0;
  for(const oldId of quad){
   const point=rawPositions.slice(oldId*3,oldId*3+3),closest=sdfClosest(point,tri[0],tri[1],tri[2]),weights=barycentric(closest,tri);
   const tex=sourceUvs?[0,1].map(k=>weights[0]*sourceUvs[sourceIndices[nearest*3]*2+k]+weights[1]*sourceUvs[sourceIndices[nearest*3+1]*2+k]+weights[2]*sourceUvs[sourceIndices[nearest*3+2]*2+k]):null;
   const key=oldId+":"+material+":"+(tex?tex.map(v=>Math.round(v*1e7)).join(":"):"");
   let id=vertexMap.get(key);if(id===undefined){id=outP.length/3;vertexMap.set(key,id);outP.push(...point);if(outUv)outUv.push(...tex);}
   outQ.push(id);
  }
  outMaterials.push(material);
 }
 const outI=[],faceMaterialIds=[];for(let q=0;q<outQ.length;q+=4){outI.push(outQ[q],outQ[q+1],outQ[q+2],outQ[q],outQ[q+2],outQ[q+3]);faceMaterialIds.push(outMaterials[q/4],outMaterials[q/4]);}
 return {positions:outP,indices:outI,uvs:outUv,quads:outQ,faceMaterialIds:sourceMaterialIds?faceMaterialIds:null,quadCount:outQ.length/4,vertexCount:outP.length/3,triangleCount:outI.length/3};
}
export function buildQuadRemeshGeometry(positions,indices,{resolution=24,maxQuads=240000,uvs=null,faceMaterialIds=null,maxSamples=180000,maxWork=30000000,maxProjectionWork=30000000}={}){
 if(!positions||positions.length%3||!indices||indices.length%3)throw new TypeError("Quad Remesh requires indexed triangle geometry.");
 const src=Array.from(positions,Number),ix=Array.from(indices,Number),n=src.length/3,faceCount=ix.length/3;
 if(!src.every(finite)||!ix.every(i=>Number.isInteger(i)&&i>=0&&i<n))throw new TypeError("Quad Remesh input contains invalid vertices or indices.");
 if(!Number.isInteger(resolution)||resolution<8||resolution>48)throw new RangeError("Quad Remesh resolution must be an integer from 8 to 48.");
 if(uvs&&uvs.length!==n*2)throw new RangeError("Quad Remesh UV0 must contain two values per source vertex.");
 if(faceMaterialIds&&faceMaterialIds.length!==faceCount)throw new RangeError("Quad Remesh material IDs must contain one value per source triangle.");
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(let i=0;i<src.length;i+=3)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],src[i+k]);bounds.max[k]=Math.max(bounds.max[k],src[i+k]);}
 const span=bounds.max.map((v,k)=>v-bounds.min[k]),longest=Math.max(...span),diag=Math.hypot(...span);
 if(!(longest>1e-9)||!finite(diag))throw new RangeError("Quad Remesh source bounds are degenerate.");
 assertClosedSurface(src,ix,diag);
 const step=longest/resolution,origin=bounds.min.map(v=>v-step*1.5),dims=span.map(v=>Math.ceil(v/step)+4),[nx,ny,nz]=dims,count=nx*ny*nz;
 if(count>maxSamples||count*faceCount>maxWork)throw new RangeError("Quad Remesh exceeds the configured sample/work budget.");
 const node=(x,y,z)=>(z*ny+y)*nx+x,field=new Float32Array(count),coords=new Array(count),tris=[];
 for(let f=0;f<ix.length;f+=3)tris.push([0,1,2].map(k=>[src[ix[f+k]*3],src[ix[f+k]*3+1],src[ix[f+k]*3+2]]));
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const p=[origin[0]+x*step,origin[1]+y*step,origin[2]+z*step];coords[node(x,y,z)]=p;let d2=Infinity,hits=0;
  for(const tri of tris){const q=sdfClosest(p,tri[0],tri[1],tri[2]),dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2];d2=Math.min(d2,dx*dx+dy*dy+dz*dz);if(sdfRayHit(p,tri[0],tri[1],tri[2]))hits++;}
  field[node(x,y,z)]=(hits&1)?-Math.sqrt(d2):Math.sqrt(d2);
 }
 const cx=nx-1,cy=ny-1,cz=nz-1,cellIndex=(x,y,z)=>(z*cy+y)*cx+x,cellVertices=new Int32Array(cx*cy*cz);cellVertices.fill(-1);
 const rawP=[];
 for(let z=0;z<cz;z++)for(let y=0;y<cy;y++)for(let x=0;x<cx;x++){
  const ids=CORNERS.map(([dx,dy,dz])=>node(x+dx,y+dy,z+dz)),inside=ids.some(id=>field[id]<0),outside=ids.some(id=>field[id]>=0);if(!inside||!outside)continue;
  const hits=[];for(const [a,b] of EDGES){const ia=ids[a],ib=ids[b],va=field[ia],vb=field[ib];if((va<0)===(vb<0))continue;const t=va/(va-vb),pa=coords[ia],pb=coords[ib];hits.push(pa.map((v,k)=>v+(pb[k]-v)*t));}
  if(!hits.length)continue;const point=[0,0,0];for(const hit of hits)for(let k=0;k<3;k++)point[k]+=hit[k]/hits.length;
  cellVertices[cellIndex(x,y,z)]=rawP.length/3;rawP.push(...point);
 }
 const rawQuads=[];
 const addQuad=(cells,positive)=>{const ids=cells.map(([x,y,z])=>cellVertices[cellIndex(x,y,z)]);if(ids.some(id=>id<0))return;if(!positive)ids.reverse();rawQuads.push(...ids);if(rawQuads.length/4>maxQuads)throw new RangeError("Quad Remesh output exceeds the configured quad budget.");};
 for(let z=1;z< nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=0;x<nx-1;x++){const a=node(x,y,z),b=node(x+1,y,z);if((field[a]<0)!==(field[b]<0))addQuad([[x,y-1,z-1],[x,y,z-1],[x,y,z],[x,y-1,z]],field[a]<0);}
 for(let z=1;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=1;x<nx-1;x++){const a=node(x,y,z),b=node(x,y+1,z);if((field[a]<0)!==(field[b]<0))addQuad([[x-1,y,z-1],[x-1,y,z],[x,y,z],[x,y,z-1]],field[a]<0);}
 for(let z=0;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const a=node(x,y,z),b=node(x,y,z+1);if((field[a]<0)!==(field[b]<0))addQuad([[x-1,y-1,z],[x,y-1,z],[x,y,z],[x-1,y,z]],field[a]<0);}
 if(!rawQuads.length)throw new Error("Quad Remesh produced no all-quad surface; increase resolution or inspect the source.");
 const attributes=transferQuadAttributes(rawP,rawQuads,src,ix,uvs,faceMaterialIds,maxProjectionWork);
 return {...attributes,resolution,voxelSize:step,operation:"quad-remesh",sourceBounds:bounds,limitations:["SDF surface-nets quad remesh; output is all-quad and preserves projected UV/material regions. Resolution controls cell size. It does not yet optimize a user-directed edge-flow field or semantic crease guides."]};
}
