import test from "node:test";
import assert from "node:assert/strict";
import {buildMirroredGeometry,buildArrayOffsets,buildLoopSubdivisionGeometry} from "./worldforge-mfg-geometry-tools.mjs";

test("Mirror reflects actual vertex positions and reverses face winding",()=>{
 const result=buildMirroredGeometry([1,0,0,2,0,0,1,1,0],[0,1,2],{axis:"x",offset:0,uvs:[0,0,1,0,0,1]});
 assert.deepEqual(result.positions,[-1,0,0,-2,0,0,-1,1,0]);
 assert.deepEqual(result.indices,[0,2,1]);
 assert.equal(result.triangleCount,1);
 assert.deepEqual(result.uvs,[0,0,1,0,0,1]);
});
test("Array creates deterministic non-zero offsets and rejects unsafe counts",()=>{
 assert.deepEqual(buildArrayOffsets({count:3,axis:"z",spacing:1.5}),[{index:1,x:0,y:0,z:1.5},{index:2,x:0,y:0,z:3}]);
 assert.throws(()=>buildArrayOffsets({count:1}),/count/i);
 assert.throws(()=>buildArrayOffsets({count:33}),/count/i);
});
test("Loop subdivision smooths a closed tetrahedron and creates four child triangles per face",()=>{
 const p=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1];
 const ix=[0,2,1,0,1,3,0,3,2,1,2,3];
 const result=buildLoopSubdivisionGeometry(p,ix,{maxTriangles:100,uvs:[0,0,1,0,1,1,0,1]});
 assert.equal(result.triangleCount,16);
 assert.equal(result.vertexCount,10);
 assert.equal(result.subdivision,"Loop");
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.ok(result.uvs.every(Number.isFinite));
 assert.ok(result.positions.every(Number.isFinite));
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix,{maxTriangles:15}),/budget/i);
});
test("Loop subdivision refuses non-manifold edges",()=>{
 const p=[0,0,0,1,0,0,0,1,0,0,-1,0,0,0,1];
 const ix=[0,1,2,1,0,3,0,1,4];
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix),/non-manifold/i);
});

test("Mirror and Loop Subdivision reject UV0 buffers with mismatched vertex counts", () => {
 const p=[1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],ix=[0,2,1,0,1,3,0,3,2,1,2,3];
 assert.throws(()=>buildMirroredGeometry(p,ix,{uvs:[0,0]}),/UV0 count/i);
 assert.throws(()=>buildLoopSubdivisionGeometry(p,ix,{uvs:[0,0]}),/UV0 count/i);
});
