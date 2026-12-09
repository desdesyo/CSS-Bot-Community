import test from "node:test";
import assert from "node:assert/strict";
import { buildBooleanGeometry } from "./worldforge-mfg-boolean.mjs";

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
