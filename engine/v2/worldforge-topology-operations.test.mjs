import test from "node:test";
import assert from "node:assert/strict";
import {extrudeTopologyRegion,insetTopologyFace,auditTopologyMesh} from "./worldforge-topology-operations.mjs";

const box=()=>({revision:1,positions:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]});
test("adjacent face-region extrusion shares top vertices and omits internal walls",()=>{
 const source=box(),result=extrudeTopologyRegion(source,[1,2],.5),audit=auditTopologyMesh(result);
 assert.equal(result.positions.length,12);
 assert.equal(result.faces.length,10);
 assert.equal(audit.closed,true);
 assert.equal(source.positions.length,8);
});
test("single-face extrusion remains a closed manifold",()=>{
 const result=extrudeTopologyRegion(box(),[1],.5);
 assert.equal(result.positions.length,12);
 assert.equal(auditTopologyMesh(result).closed,true);
});
test("constant-distance inset of a convex face creates a valid ring",()=>{
 const result=insetTopologyFace(box(),1,.25),audit=auditTopologyMesh(result);
 assert.equal(result.faces.length,10);
 assert.equal(audit.closed,true);
 const inner=result.faces.at(-1).map(i=>result.positions[i]);
 assert.ok(Math.abs(inner[0][0]+.75)<1e-8);
 assert.ok(Math.abs(inner[0][1]+.75)<1e-8);
 assert.ok(Math.abs(inner[0][2]-1)<1e-8);
});
test("inset rejects collapsed offsets without mutating source",()=>{
 const source=box(),before=structuredClone(source);
 assert.throws(()=>insetTopologyFace(source,1,1.1),/collapses|inverts/);
 assert.deepEqual(source,before);
});
test("inset fails closed for concave and non-planar polygons",()=>{
 const concave={positions:[[0,0,0],[2,0,0],[1,.5,0],[2,2,0],[0,2,0]],faces:[[0,1,2,3,4]]};
 assert.throws(()=>insetTopologyFace(concave,0,.1),/convex/);
 const nonplanar={positions:[[0,0,0],[1,0,0],[1,1,.1],[0,1,0]],faces:[[0,1,2,3]]};
 assert.throws(()=>insetTopologyFace(nonplanar,0,.1),/planar/);
});
test("invalid face selection and zero extrusion are rejected",()=>{
 assert.throws(()=>extrudeTopologyRegion(box(),[1,1],.2),/unique/);
 assert.throws(()=>extrudeTopologyRegion(box(),[99],.2),/valid face/);
 assert.throws(()=>extrudeTopologyRegion(box(),[1],0),/non-zero/);
});
