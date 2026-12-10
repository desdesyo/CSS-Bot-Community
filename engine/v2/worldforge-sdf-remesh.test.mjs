import test from "node:test";
import assert from "node:assert/strict";
import {buildSdfRemeshGeometry} from "./worldforge-sdf-remesh.mjs";
const cube={positions:[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
const edges=indices=>{const map=new Map();for(let i=0;i<indices.length;i+=3)for(const [a,b] of [[indices[i],indices[i+1]],[indices[i+1],indices[i+2]],[indices[i+2],indices[i]]]){const k=a<b?a+":"+b:b+":"+a;map.set(k,(map.get(k)||0)+1);}return [...map.values()];};
test("SDF remesh extracts a finite, closed isosurface from a closed cube",()=>{
 const r=buildSdfRemeshGeometry(cube.positions,cube.indices,{resolution:12});
 assert.equal(r.operation,"sdf-remesh");assert.equal(r.field,"signed-chamfer-distance");
 assert.ok(r.vertexCount>8&&r.triangleCount>12);assert.ok(r.positions.every(Number.isFinite));
 assert.ok(r.indices.every(i=>Number.isInteger(i)&&i>=0&&i<r.vertexCount));
 assert.ok(edges(r.indices).every(n=>n===2),"all output edges must have exactly two incident triangles");
});
test("SDF remesh rejects open meshes and invalid resolution",()=>{
 assert.throws(()=>buildSdfRemeshGeometry([0,0,0,1,0,0,0,1,0],[0,1,2]),/closed two-manifold/i);
 assert.throws(()=>buildSdfRemeshGeometry(cube.positions,cube.indices,{resolution:4}),/resolution/i);
});
test("SDF remesh enforces cell and triangle budgets",()=>{
 assert.throws(()=>buildSdfRemeshGeometry(cube.positions,cube.indices,{resolution:16,maxCells:1000}),/cell budget/i);
 assert.throws(()=>buildSdfRemeshGeometry(cube.positions,cube.indices,{resolution:12,maxTriangles:12}),/triangle budget/i);
});
