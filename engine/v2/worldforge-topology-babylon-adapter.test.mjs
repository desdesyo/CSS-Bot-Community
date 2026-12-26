import test from "node:test";
import assert from "node:assert/strict";
import {topologyMeshFromBabylonMesh,getBabylonTopologyMesh,applyTopologyCommand,restoreTopologySnapshot} from "./worldforge-topology-babylon-adapter.mjs";

const sourcePositions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1];
const sourceIndices=[0,3,2,0,2,1,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
function mesh(){return{name:"Box",uniqueId:3,metadata:{},subMeshes:[],isDisposed:()=>false,isVerticesDataPresent:k=>k==="position",getVerticesData:()=>sourcePositions,getIndices:()=>sourceIndices,refreshBoundingInfo(){},computeWorldMatrix(){}};}
const B={VertexData:class{static ComputeNormals(p,i,n){for(let k=0;k<n.length;k++)n[k]=0;}applyToMesh(m){m.renderData=this;}}};
test("Babylon triangles are welded into shared editable topology",()=>{const result=topologyMeshFromBabylonMesh(mesh());assert.equal(result.positions.length,8);assert.equal(result.faces.length,12);});
test("region extrusion commits to the active mesh and stores its source snapshot",()=>{const target=mesh(),result=applyTopologyCommand(B,target,{op:"GEOMETRY.TOPOLOGY.EXTRUDE",faces:[2,3],distance:.25});assert.equal(result.ok,true);assert.equal(result.editableTopology,true);assert.ok(target.metadata.worldForgeTopology.previous);assert.equal(getBabylonTopologyMesh(target).faces.length,16);});
test("topology adapter fails closed for multi-material meshes",()=>{const target=mesh();target.subMeshes=[{},{}];assert.throws(()=>applyTopologyCommand(B,target,{op:"GEOMETRY.TOPOLOGY.EXTRUDE",faces:[0],distance:.2}),/multi-material/);assert.equal(target.metadata.worldForgeTopology,undefined);});

test("retained topology snapshot restores the original active mesh",()=>{
 const target=mesh();
 applyTopologyCommand(B,target,{op:"GEOMETRY.TOPOLOGY.EXTRUDE",faces:[2,3],distance:.25});
 const restored=restoreTopologySnapshot(B,target);
 assert.equal(restored.operation,"GEOMETRY.TOPOLOGY.RESTORE");
 assert.equal(getBabylonTopologyMesh(target).faces.length,12);
 assert.equal(target.metadata.worldForgeTopology.previous.faces.length,12);
});
