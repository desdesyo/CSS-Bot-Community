import test from "node:test";
import assert from "node:assert/strict";
import {buildQuadRemeshGeometry} from "./worldforge-quad-remesh.mjs";
const cube={positions:[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
test("Quad Remesh creates quad-dominant dual-contouring topology",()=>{
 const r=buildQuadRemeshGeometry(cube.positions,cube.indices,{resolution:12});
 assert.equal(r.operation,"quad-remesh");assert.equal(r.algorithm,"uniform-dual-contouring");
 assert.ok(r.quadCount>0);assert.equal(r.quads.length,r.quadCount);
 assert.ok(r.quads.every(q=>q.length===4&&new Set(q).size===4&&q.every(i=>i>=0&&i<r.vertexCount)));
 assert.equal(r.indices.length,r.quadCount*6);assert.ok(r.positions.every(Number.isFinite));
});
test("Quad Remesh rejects open/non-manifold sources and invalid budgets",()=>{
 assert.throws(()=>buildQuadRemeshGeometry([0,0,0,1,0,0,0,1,0],[0,1,2]),/closed two-manifold/i);
 assert.throws(()=>buildQuadRemeshGeometry(cube.positions,cube.indices,{resolution:4}),/resolution/i);
 assert.throws(()=>buildQuadRemeshGeometry(cube.positions,cube.indices,{maxCells:1000}),/cell budget/i);
 assert.throws(()=>buildQuadRemeshGeometry(cube.positions,cube.indices,{resolution:12,maxQuads:12}),/maxQuads budget/i);
});
