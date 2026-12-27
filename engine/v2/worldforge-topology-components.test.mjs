import test from "node:test";
import assert from "node:assert/strict";
import {splitTopologyComponents,joinTopologyMeshes} from "./worldforge-topology-components.mjs";
import {auditTopologyMesh} from "./worldforge-topology-operations.mjs";

const cube=(id,offset=0)=>({
 id,name:id,revision:1,metadata:{tag:id},
 positions:[[offset,0,0],[offset+1,0,0],[offset+1,1,0],[offset,1,0],[offset,0,1],[offset+1,0,1],[offset+1,1,1],[offset,1,1]],
 faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
});

test("Split separates disconnected shells and preserves source winding and metadata",()=>{
 const a=cube("A"),b=cube("B",3),source={...a,positions:[...a.positions,...b.positions],faces:[...a.faces,...b.faces.map(face=>face.map(i=>i+8))]};
 const parts=splitTopologyComponents(source);
 assert.equal(parts.length,2);
 assert.deepEqual(parts.map(item=>item.faces.length),[6,6]);
 assert.deepEqual(parts.map(item=>item.positions.length),[8,8]);
 assert.deepEqual(parts.map(item=>item.metadata.tag),["A","A"]);
 for(const part of parts){
  const originalFaces=part.metadata.sourceFaceIndices.map(index=>source.faces[index]);
  assert.deepEqual(part.faces.map(face=>face.map(index=>part.positions[index])),originalFaces.map(face=>face.map(index=>source.positions[index])));
 }
 assert.equal(auditTopologyMesh(parts[0]).closed,true);
 assert.equal(auditTopologyMesh(parts[1]).closed,true);
 assert.equal(source.positions.length,16);
});

test("faces sharing a vertex remain one connected component",()=>{
 const source={id:"touching",positions:[[0,0,0],[1,0,0],[0,1,0],[0,0,1],[-1,0,0]],faces:[[0,1,2],[0,3,4]]};
 assert.equal(splitTopologyComponents(source).length,1);
});

test("Join offsets indices and retains separate shells without implicit welding",()=>{
 const a=cube("A"),b=cube("B",3),joined=joinTopologyMeshes([a,b],{id:"assembly",name:"Assembly"});
 assert.equal(joined.positions.length,16);
 assert.equal(joined.faces.length,12);
 assert.deepEqual(joined.faces[6],[8,11,10,9]);
 assert.equal(joined.metadata.joinedSources.length,2);
 assert.equal(auditTopologyMesh(joined).closed,true);
 assert.equal(a.positions.length,8);
 assert.equal(b.positions.length,8);
});

test("Split and Join reject invalid or insufficient inputs",()=>{
 assert.throws(()=>splitTopologyComponents({positions:[],faces:[]}),/Invalid polygon mesh/);
 assert.throws(()=>joinTopologyMeshes([cube("A")]),/at least two/);
 assert.throws(()=>joinTopologyMeshes([cube("A"),{positions:[],faces:[]}]),/Invalid polygon mesh/);
});
