import test from "node:test";
import assert from "node:assert/strict";
import {buildExtrudeInsetGeometry} from "./worldforge-mfg-edit-ops.mjs";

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
