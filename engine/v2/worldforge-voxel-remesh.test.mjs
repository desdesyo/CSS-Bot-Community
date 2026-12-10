import test from "node:test";
import assert from "node:assert/strict";
import {buildVoxelRemeshGeometry} from "./worldforge-voxel-remesh.mjs";

const cube={
 positions:[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],
 indices:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]
};
function edgeIncidence(indices){
 const edges=new Map();
 for(let i=0;i<indices.length;i+=3)for(const [a,b] of [[indices[i],indices[i+1]],[indices[i+1],indices[i+2]],[indices[i+2],indices[i]]]){
  const key=a<b?a+":"+b:b+":"+a;edges.set(key,(edges.get(key)||0)+1);
 }
 return [...edges.values()];
}
test("voxel remesh converts a closed cube into a closed grid-aligned mesh",()=>{
 const result=buildVoxelRemeshGeometry(cube.positions,cube.indices,{resolution:12});
 assert.equal(result.operation,"voxel-remesh");
 assert.equal(result.closed,true);
 assert.ok(result.vertexCount>8);
 assert.ok(result.triangleCount>12);
 assert.ok(result.quadCount>0);
 assert.ok(result.positions.every(Number.isFinite));
 assert.ok(result.indices.every(i=>Number.isInteger(i)&&i>=0&&i<result.vertexCount));
 assert.ok(edgeIncidence(result.indices).every(count=>count===2),"all output edges must have exactly two incident faces");
});
test("voxel remesh rejects open/non-manifold sources rather than silently filling them",()=>{
 assert.throws(()=>buildVoxelRemeshGeometry([0,0,0,1,0,0,0,1,0],[0,1,2]),/closed two-manifold/i);
});
test("voxel remesh validates resolution and grid memory budget",()=>{
 assert.throws(()=>buildVoxelRemeshGeometry(cube.positions,cube.indices,{resolution:4}),/resolution/i);
 assert.throws(()=>buildVoxelRemeshGeometry(cube.positions,cube.indices,{resolution:96,maxCells:10}),/cell budget/i);
 assert.throws(()=>buildVoxelRemeshGeometry(cube.positions,cube.indices,{resolution:12,maxTriangles:12}),/triangle budget/i);
});
