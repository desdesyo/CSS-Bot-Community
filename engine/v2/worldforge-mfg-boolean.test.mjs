import test from "node:test";
import assert from "node:assert/strict";
import { buildBooleanGeometry } from "./worldforge-mfg-boolean.mjs";\nimport { createMfgBooleanVariant } from "./worldforge-mfg-geometry-tools.mjs";

const cubePositions=[
 -1,-1,-1, 1,-1,-1, 1,1,-1, -1,1,-1,
 -1,-1, 1, 1,-1,1, 1,1,1, -1,1,1
];
const cubeIndices=[
 0,2,1,0,3,2, 4,5,6,4,6,7,
 0,1,5,0,5,4, 3,7,6,3,6,2,
 0,4,7,0,7,3, 1,2,6,1,6,5
];
const shifted= cubePositions.map((value,index)=>value+(index%3===0?.5:0));

for(const operation of ["union","difference","intersection"]){
 test("Boolean "+operation+" creates a real bounded triangle mesh",()=>{
  const result=buildBooleanGeometry(cubePositions,cubeIndices,shifted,cubeIndices,{operation});
  assert.equal(result.operation,"boolean-"+operation);
  assert.ok(result.polygonCount>0);
  assert.ok(result.triangleCount>0);
  assert.equal(result.indices.length,result.triangleCount*3);
  assert.equal(result.faceMaterialIds.length,result.triangleCount);
  assert.ok(result.positions.every(Number.isFinite));
  assert.ok(result.indices.every(index=>Number.isInteger(index)&&index>=0&&index<result.vertexCount));
  assert.ok(result.faceMaterialIds.every(id=>id===0||id===1));
 });
}

test("Boolean rejects open, non-manifold, malformed and empty results",()=>{
 assert.throws(()=>buildBooleanGeometry([0,0,0,1,0,0,0,1,0],[0,1,2],cubePositions,cubeIndices),/closed two-manifold/i);
 assert.throws(()=>buildBooleanGeometry(cubePositions,cubeIndices,cubePositions,cubeIndices,{operation:"xor"}),/union, difference or intersection/i);
 assert.throws(()=>buildBooleanGeometry(cubePositions,cubeIndices,cubePositions,cubeIndices,{maxPolygons:2}),/polygon budget/i);
 assert.throws(()=>buildBooleanGeometry(cubePositions,cubeIndices,cubePositions,cubeIndices,{operation:"difference"}),/empty/i);
});

test("Boolean does not mutate either operand",()=>{
 const a=[...cubePositions],b=[...shifted],ai=[...cubeIndices],bi=[...cubeIndices];
 buildBooleanGeometry(a,ai,b,bi,{operation:"intersection"});
 assert.deepEqual(a,cubePositions);assert.deepEqual(ai,cubeIndices);
 assert.deepEqual(b,shifted);assert.deepEqual(bi,cubeIndices);
});

test("Boolean creates a separate Babylon mesh and keeps both operands intact",()=>{
 class Vector3{constructor(x,y,z){this.x=x;this.y=y;this.z=z;}static TransformCoordinates(v){return v;}}
 class Mesh{constructor(name,scene){this.name=name;this.scene=scene;this.subMeshes=[];this.isPickable=true;}}
 class VertexData{applyToMesh(mesh){mesh.data={positions:this.positions,indices:this.indices,normals:this.normals};}}
 VertexData.ComputeNormals=(positions,indices,normals)=>{for(let i=0;i<positions.length;i++)normals.push(0);};
 class MultiMaterial{constructor(name){this.name=name;this.subMaterials=[];}}
 const B={Mesh,VertexData,Vector3,Matrix:{Identity:()=>({}),Invert:()=>({})},VertexBuffer:{PositionKind:"position"},MultiMaterial,SubMesh:{AddToMesh:(materialIndex,verticesStart,verticesCount,indexStart,indexCount,mesh)=>mesh.subMeshes.push({materialIndex,indexStart,indexCount})}};
 const scene={},matA={name:"steel"},matB={name:"rubber"};
 const source={name:"source",parent:null,material:matA,getVerticesData:()=>cubePositions,getIndices:()=>cubeIndices,getWorldMatrix:()=>({}),computeWorldMatrix:()=>{}};
 const operand={name:"operand",parent:null,material:matB,getVerticesData:()=>shifted,getIndices:()=>cubeIndices,getWorldMatrix:()=>({}),computeWorldMatrix:()=>{}};
 const beforeA=[...cubePositions],beforeB=[...shifted];
 const result=createMfgBooleanVariant(B,scene,source,operand,{operation:"difference"});
 assert.notEqual(result.mesh,source);assert.notEqual(result.mesh,operand);
 assert.equal(result.mesh.parent,null);assert.equal(result.mesh.material.subMaterials.length,2);
 assert.ok(result.mesh.data.indices.length>0);assert.ok(result.mesh.subMeshes.length>0);
 assert.deepEqual(cubePositions,beforeA);assert.deepEqual(shifted,beforeB);
});
