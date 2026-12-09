import test from "node:test";
import assert from "node:assert/strict";
import {buildExtrudeInsetGeometry,findBoundaryLoops,buildBridgeEdgeLoopsGeometry,buildWeldMergeGeometry,buildFillHolesGeometry,buildSplitComponentsGeometry,buildJoinMeshesGeometry} from "./worldforge-mfg-edit-ops.mjs";

const positions=[-1,-1,-1,1,-1,-1,1,1,-1,-1,1,-1,-1,-1,1,1,-1,1,1,1,1,-1,1,1];
const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5];
function edgeCounts(result){
 const counts=new Map();
 for(let i=0;i<result.indices.length;i+=3)for(let k=0;k<3;k++){
  const a=result.indices[i+k],b=result.indices[i+(k+1)%3],key=a<b?a+":"+b:b+":"+a;
  counts.set(key,(counts.get(key)||0)+1);
 }
 return [...counts.values()];
}

test("Extrude selected connected faces creates a separate cap and welded side walls",()=>{
 const result=buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],distance:.5});
 assert.equal(result.selectedFaces,2);
 assert.equal(result.boundaryEdges,4);
 assert.equal(result.triangleCount,20);
 assert.ok(result.positions.every(Number.isFinite));
 assert.ok(result.indices.every(index=>Number.isInteger(index)&&index>=0&&index<result.vertexCount));
 assert.ok(edgeCounts(result).every(count=>count===2),"extruded cube patch must remain closed manifold");
 assert.equal(result.positions[4*3+2],1);
 assert.equal(result.positions[8*3+2],1.5);
});

test("Inset moves the selected cap inward and closes the perimeter",()=>{
 const result=buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],inset:.2});
 assert.equal(result.insetDistance,.2);
 assert.equal(result.extrudeDistance,0);
 assert.ok(edgeCounts(result).every(count=>count===2));
 assert.ok(result.positions.some((value,index)=>index%3===0&&value<-.8&&value>-.99));
});

test("Extrude and Inset preserve UV0 for source and cap vertices",()=>{
 const uvs=Array.from({length:positions.length/3},(_,i)=>[i%2,Math.floor(i/2)%2]).flat();
 const result=buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],distance:.25,inset:.1,uvs});
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.ok(result.uvs.every(Number.isFinite));
});

test("Extrude and Inset reject invalid, disconnected, incoherent and empty selections",()=>{
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[]}),/Select one or more/i);
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[999],distance:1}),/outside/i);
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,4],distance:1}),/coherent|connected/i);
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],distance:0,inset:0}),/non-zero/i);
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],distance:1,maxTriangles:2}),/budget/i);
 assert.throws(()=>buildExtrudeInsetGeometry(positions,indices,{faceIndices:[2,3],distance:1,uvs:[0,0]}),/UV0 count/i);
});

const openCubeIndices=indices.slice(0,12);
test("Boundary scan finds two directed loops on an open cube",()=>{
 const result=findBoundaryLoops(positions,openCubeIndices);
 assert.equal(result.loops.length,2);
 assert.ok(result.loops.every(loop=>loop.length===4));
 assert.equal(result.boundaryEdges,8);
});
test("Bridge Edge Loops closes an open cube with aligned, consistently wound faces",()=>{
 const loops=findBoundaryLoops(positions,openCubeIndices).loops;
 const result=buildBridgeEdgeLoopsGeometry(positions,openCubeIndices,{loopA:loops[0],loopB:loops[1]});
 assert.equal(result.loopVertexCount,4);
 assert.equal(result.bridgedEdges,4);
 assert.equal(result.triangleCount,12);
 assert.ok(edgeCounts(result).every(count=>count===2),"bridged cube must be closed manifold");
 const directed=new Map();
 for(let i=0;i<result.indices.length;i+=3)for(let k=0;k<3;k++){
  const a=result.indices[i+k],b=result.indices[i+(k+1)%3],key=a<b?a+":"+b:b+":"+a;
  const entry=directed.get(key)||{forward:0,reverse:0};if(a<b)entry.forward++;else entry.reverse++;directed.set(key,entry);
 }
 assert.ok([...directed.values()].every(edge=>edge.forward===1&&edge.reverse===1),"each closed edge must have opposite face winding");
});
test("Bridge Edge Loops rejects invalid loops, mismatched loop topology and unsafe budgets",()=>{
 const loops=findBoundaryLoops(positions,openCubeIndices).loops;
 assert.throws(()=>buildBridgeEdgeLoopsGeometry(positions,openCubeIndices,{loopA:loops[0],loopB:loops[1].slice(0,3)}),/complete detected boundary loop/i);
 assert.throws(()=>buildBridgeEdgeLoopsGeometry(positions,openCubeIndices,{loopA:loops[0],loopB:loops[0]}),/distinct/i);
 assert.throws(()=>buildBridgeEdgeLoopsGeometry(positions,openCubeIndices,{loopA:loops[0],loopB:loops[1],maxTriangles:10}),/budget/i);
});


function duplicateTriangleVertices(sourcePositions,sourceIndices){
 const outPositions=[],outIndices=[];
 for(const id of sourceIndices){outPositions.push(...sourcePositions.slice(id*3,id*3+3));outIndices.push(outIndices.length);}
 return {positions:outPositions,indices:outIndices};
}
test("Weld Merge collapses coincident vertices with spatial hashing and keeps a closed manifold",()=>{
 const duplicated=duplicateTriangleVertices(positions,indices);
 const result=buildWeldMergeGeometry(duplicated.positions,duplicated.indices,{tolerance:1e-5});
 assert.equal(duplicated.positions.length/3,36);
 assert.equal(result.vertexCount,8);
 assert.equal(result.mergedVertices,28);
 assert.equal(result.triangleCount,12);
 assert.ok(edgeCounts(result).every(count=>count===2));
});
test("Weld Merge protects UV seams and material boundaries unless explicitly allowed",()=>{
 const duplicated=duplicateTriangleVertices(positions,indices);
 const uniqueUvs=Array.from({length:duplicated.positions.length/3},(_,id)=>[id*.1,id*.2]).flat();
 assert.throws(()=>buildWeldMergeGeometry(duplicated.positions,duplicated.indices,{tolerance:1e-5,uvs:uniqueUvs,preserveUVSeams:true}),/No vertices are within/i);
 const welded=buildWeldMergeGeometry(duplicated.positions,duplicated.indices,{tolerance:1e-5,uvs:uniqueUvs,preserveUVSeams:false});
 assert.equal(welded.vertexCount,8);
 const materialIds=Array.from({length:indices.length/3},(_,face)=>face%2);
 const separated=duplicateTriangleVertices(positions,indices);
 const protectedMaterials=buildWeldMergeGeometry(separated.positions,separated.indices,{tolerance:1e-5,faceMaterialIds:materialIds,preserveMaterialSeams:true});
 assert.ok(protectedMaterials.vertexCount>8&&protectedMaterials.vertexCount<36);
});
test("Weld Merge rejects collapsing triangles, unsafe tolerance and invalid budgets",()=>{
 const near=[0,0,0,.00001,0,0,0,1,0],tri=[0,1,2];
 assert.throws(()=>buildWeldMergeGeometry(near,tri,{tolerance:.001}),/collapse a triangle/i);
 const duplicated=duplicateTriangleVertices(positions,indices);
 assert.throws(()=>buildWeldMergeGeometry(duplicated.positions,duplicated.indices,{tolerance:0}),/tolerance/i);
 assert.throws(()=>buildWeldMergeGeometry(duplicated.positions,duplicated.indices,{tolerance:1e-5,maxTriangles:1}),/budget/i);
});


const openTubeIndices=indices.slice(12);
test("Fill Holes caps selected planar boundary loops with manifold triangles",()=>{
 const loops=findBoundaryLoops(positions,openTubeIndices).loops;
 const result=buildFillHolesGeometry(positions,openTubeIndices,{loops});
 assert.equal(result.filledLoops,2);
 assert.equal(result.addedFaces,8);
 assert.equal(result.triangleCount,16);
 assert.equal(result.vertexCount,10);
 assert.ok(edgeCounts(result).every(count=>count===2),"filled tube must be closed manifold");
});
test("Fill Holes preserves UV0 and rejects incomplete, duplicate, non-planar and unsafe caps",()=>{
 const loops=findBoundaryLoops(positions,openTubeIndices).loops;
 const uvs=Array.from({length:8},(_,id)=>[id%2,(id>>1)%2]).flat();
 const result=buildFillHolesGeometry(positions,openTubeIndices,{loops:[loops[0]],uvs});
 assert.equal(result.uvs.length,result.vertexCount*2);
 assert.equal(result.filledLoops,1);
 assert.throws(()=>buildFillHolesGeometry(positions,openTubeIndices,{loops:[loops[0].slice(0,3)]}),/complete detected/i);
 assert.throws(()=>buildFillHolesGeometry(positions,openTubeIndices,{loops:[loops[0],loops[0]]}),/only once/i);
 const warped=Array.from(positions);warped[2]+=2;
 assert.throws(()=>buildFillHolesGeometry(warped,openTubeIndices,{loops}),/non-planar/i);
 assert.throws(()=>buildFillHolesGeometry(positions,openTubeIndices,{loops,maxTriangles:10}),/budget/i);
 const concave2D=[[0,0],[2,0],[2,2],[1,1],[0,2]],concavePositions=[...concave2D.map(([x,y])=>[x,y,-1]).flat(),...concave2D.map(([x,y])=>[x,y,1]).flat()],concaveIndices=[];for(let i=0;i<5;i++){const j=(i+1)%5;concaveIndices.push(i,j,5+j,i,5+j,5+i);}const concaveLoops=findBoundaryLoops(concavePositions,concaveIndices).loops;
 assert.throws(()=>buildFillHolesGeometry(concavePositions,concaveIndices,{loops:concaveLoops}),/convex planar/i);
});


test("Split Components separates disconnected mesh islands and preserves UV0 and material IDs",()=>{
 const second=cubePositions.map((value,index)=>value+(index%3===0?4:0)),joinedPositions=[...cubePositions,...second],joinedIndices=[...cubeIndices,...cubeIndices.map(id=>id+8)],uvs=Array.from({length:16},(_,id)=>[id%2,(id>>1)%2]).flat(),materials=Array.from({length:24},(_,face)=>face<12?0:1);
 const result=buildSplitComponentsGeometry(joinedPositions,joinedIndices,{uvs,faceMaterialIds:materials});
 assert.equal(result.componentCount,2);
 assert.ok(result.components.every(component=>component.vertexCount===8&&component.triangleCount===12));
 assert.ok(result.components.every(component=>component.uvs.length===component.vertexCount*2&&component.faceMaterialIds.length===12));
 assert.throws(()=>buildSplitComponentsGeometry(cubePositions,cubeIndices),/only one connected component/i);
});
test("Join Meshes combines independent transformed-ready buffers and preserves UV and material regions",()=>{
 const shiftedSecond=cubePositions.map((value,index)=>value+(index%3===0?4:0)),uvs=Array.from({length:8},(_,id)=>[id%2,(id>>1)%2]).flat();
 const result=buildJoinMeshesGeometry([{positions:cubePositions,indices:cubeIndices,uvs,faceMaterialIds:Array(12).fill(0)},{positions:shiftedSecond,indices:cubeIndices,uvs,faceMaterialIds:Array(12).fill(1)}]);
 assert.equal(result.sourceCount,2);assert.equal(result.vertexCount,16);assert.equal(result.triangleCount,24);
 assert.equal(result.uv0Mode,"preserved");assert.equal(result.uvs.length,32);assert.equal(result.faceMaterialIds.filter(id=>id===1).length,12);
 assert.ok(edgeCounts(result).every(count=>count===2));
 const fallback=buildJoinMeshesGeometry([{positions:cubePositions,indices:cubeIndices,uvs},{positions:shiftedSecond,indices:cubeIndices}]);
 assert.equal(fallback.uv0Mode,"mixed-planar-fallback");assert.equal(fallback.uvs.length,fallback.vertexCount*2);
 assert.throws(()=>buildJoinMeshesGeometry([{positions:cubePositions,indices:cubeIndices}]),/at least two/i);
 assert.throws(()=>buildJoinMeshesGeometry([{positions:cubePositions,indices:cubeIndices},{positions:shiftedSecond,indices:cubeIndices}],{maxTriangles:10}),/budget/i);
});
