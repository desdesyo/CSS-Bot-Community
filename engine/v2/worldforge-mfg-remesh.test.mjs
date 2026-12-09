import test from "node:test";
import assert from "node:assert/strict";
import { buildVoxelRemeshGeometry, buildSdfRemeshGeometry } from "./worldforge-mfg-remesh.mjs";
import { buildQemDecimatedGeometry } from "./worldforge-mfg-qem.mjs";
import { buildQuadRemeshGeometry } from "./worldforge-mfg-quad.mjs";
import { createMfgGeometryVariant } from "./worldforge-mfg-geometry-tools.mjs";

const cubePositions=[
  -1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1,
  -1,-1, 1, 1,-1,1, 1,1,1, -1,1,1
];
const cubeIndices=[
  0,2,1,0,3,2, 4,5,6,4,6,7,
  0,1,5,0,5,4, 3,7,6,3,6,2,
  0,4,7,0,7,3, 1,2,6,1,6,5
];

test("Voxel Remesh creates a bounded closed voxel surface from a closed cube",()=>{
  const result=buildVoxelRemeshGeometry(cubePositions,cubeIndices,{resolution:16,maxTriangles:120000});
  assert.equal(result.operation,"voxel-remesh");
  assert.ok(result.voxelCount>0);
  assert.ok(result.interiorVoxelCount>0);
  assert.ok(result.triangleCount>12);
  assert.equal(result.indices.length,result.triangleCount*3);
  assert.ok(result.positions.every(Number.isFinite));
  assert.ok(result.indices.every(i=>Number.isInteger(i)&&i>=0&&i<result.vertexCount));
  assert.equal(result.uvs,null);
  const edges=new Map();
  for(let i=0;i<result.indices.length;i+=3){
    const tri=[result.indices[i],result.indices[i+1],result.indices[i+2]];
    for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],key=a<b?a+":"+b:b+":"+a;edges.set(key,(edges.get(key)||0)+1);}
  }
  assert.ok([...edges.values()].every(count=>count===2),"voxel output must be edge-manifold");
  assert.ok(result.limitations.some(x=>x.includes("Blocky voxel")));
});

test("Voxel Remesh rejects open, invalid and over-budget inputs",()=>{
  assert.throws(()=>buildVoxelRemeshGeometry([0,0,0,1,0,0,0,1,0],[0,1,2]),/closed two-manifold/i);
  assert.throws(()=>buildVoxelRemeshGeometry(cubePositions,cubeIndices,{resolution:7}),/resolution/i);
  assert.throws(()=>buildVoxelRemeshGeometry(cubePositions,cubeIndices,{resolution:16,maxTriangles:12}),/triangle budget/i);
});

test("Voxel Remesh is available as a separate reversible Babylon geometry variant",()=>{
  const vector=()=>({x:0,y:0,z:0,copyFrom(value){this.x=value.x;this.y=value.y;this.z=value.z;}});
  class Mesh{constructor(name,scene){this.name=name;this.scene=scene;this.position=vector();this.rotation=vector();this.scaling={x:1,y:1,z:1,copyFrom(value){Object.assign(this,value);}};}}
  class VertexData{applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals,uvs:this.uvs};}}
  VertexData.ComputeNormals=(p,ix,n)=>{for(let i=0;i<p.length;i+=3)n.push(0,0,1);};
  const B={Mesh,VertexData,VertexBuffer:{PositionKind:"position",UVKind:"uv"}};
  const parent={name:"test-root"},material={name:"PBR"},source={
    name:"test-cube",parent,material,position:vector(),rotation:vector(),scaling:{x:1,y:1,z:1},
    getVerticesData:k=>k==="position"?cubePositions:null,getIndices:()=>cubeIndices
  };
  const result=createMfgGeometryVariant(B,{},source,{operation:"voxel-remesh",resolution:12,maxTriangles:120000});
  assert.notEqual(result.mesh,source);
  assert.equal(result.mesh.parent,parent);
  assert.equal(result.mesh.material,material);
  assert.equal(result.mesh.metadata.worldForgeMfg.operation,"voxel-remesh");
  assert.ok(result.mesh.data.indices.length>cubeIndices.length);
  assert.equal(result.uvs,null);
});

test("SDF Remesh creates a smooth bounded isosurface from a closed cube",()=>{
 const result=buildSdfRemeshGeometry(cubePositions,cubeIndices,{resolution:12,maxTriangles:120000});
 assert.equal(result.operation,"sdf-remesh");
 assert.ok(result.triangleCount>12);
 assert.ok(result.positions.every(Number.isFinite));
 assert.ok(result.indices.every(i=>Number.isInteger(i)&&i>=0&&i<result.vertexCount));
 assert.ok(result.limitations.some(x=>x.includes("signed-distance")));
});
test("SDF Remesh rejects open meshes and bounded-work overflow",()=>{
 assert.throws(()=>buildSdfRemeshGeometry([0,0,0,1,0,0,0,1,0],[0,1,2]),/closed two-manifold/i);
 assert.throws(()=>buildSdfRemeshGeometry(cubePositions,cubeIndices,{resolution:48,maxWork:10}),/work budget/i);
});

test("QEM performs real edge collapses and preserves UV0 on a closed mesh",()=>{
 const uv=[0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1];
 const result=buildQemDecimatedGeometry(cubePositions,cubeIndices,{targetRatio:.8,preserveHardEdges:false,uvs:uv});
 assert.equal(result.operation,"qem-decimate");
 assert.ok(result.collapsedEdges>0);
 assert.ok(result.triangleCount<cubeIndices.length/3);
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.ok(result.positions.every(Number.isFinite));
 assert.ok(result.indices.every(i=>Number.isInteger(i)&&i>=0&&i<result.vertexCount));
});
test("QEM preserves hard edges and rejects malformed inputs",()=>{
 const result=buildQemDecimatedGeometry(cubePositions,cubeIndices,{targetRatio:.5,preserveHardEdges:true});
 assert.equal(result.collapsedEdges,0);
 assert.throws(()=>buildQemDecimatedGeometry(cubePositions,cubeIndices,{targetRatio:1}),/between 0 and 1/i);
});

test("Quad Remesh converts a closed triangle mesh into connected all-quad patches and keeps UV0",()=>{
 const uv=[0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1];
 const result=buildQuadRemeshGeometry(cubePositions,cubeIndices,{uvs:uv});
 assert.equal(result.operation,"quad-remesh");
 assert.ok(result.quadCount>0);
 assert.equal(result.quads.length,result.quadCount*4);
 assert.equal(result.indices.length,result.quadCount*6);
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.ok(result.quads.every(i=>Number.isInteger(i)&&i>=0&&i<result.vertexCount));
});
test("Quad Remesh output has only quad faces and a closed edge manifold",()=>{
 const result=buildQuadRemeshGeometry(cubePositions,cubeIndices,{resolution:12});
 const edges=new Map();
 for(let q=0;q<result.quads.length;q+=4)for(let k=0;k<4;k++){const a=result.quads[q+k],b=result.quads[q+(k+1)%4],key=a<b?a+":"+b:b+":"+a;edges.set(key,(edges.get(key)||0)+1);}
 assert.ok([...edges.values()].every(count=>count===2));
});
test("Quad Remesh enforces a bounded quad budget",()=>{
 assert.throws(()=>buildQuadRemeshGeometry(cubePositions,cubeIndices,{maxQuads:1}),/quad budget/i);
});

test("Voxel and SDF Remesh transfer UV0 and source material regions onto split output vertices",()=>{
 const uv=[0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],materials=Array.from({length:cubeIndices.length/3},(_,i)=>i<6?0:1);
 for(const build of [buildVoxelRemeshGeometry,buildSdfRemeshGeometry,buildQuadRemeshGeometry]){
  const result=build(cubePositions,cubeIndices,{resolution:12,uvs:uv,faceMaterialIds:materials,maxProjectionWork:30000000});
  assert.equal(result.uvs.length,result.vertexCount*2);
  assert.equal(result.faceMaterialIds.length,result.triangleCount);
  assert.ok(result.faceMaterialIds.includes(0));
  assert.ok(result.faceMaterialIds.includes(1));
  assert.ok(result.uvs.every(Number.isFinite));
 }
});

test("QEM preserves source material regions as per-face material IDs",()=>{
 const materials=Array.from({length:cubeIndices.length/3},(_,i)=>i<6?0:1);
 const result=buildQemDecimatedGeometry(cubePositions,cubeIndices,{targetRatio:.8,preserveHardEdges:false,faceMaterialIds:materials});
 assert.equal(result.faceMaterialIds.length,result.triangleCount);
 assert.ok(result.faceMaterialIds.includes(0));
 assert.ok(result.faceMaterialIds.includes(1));
});
