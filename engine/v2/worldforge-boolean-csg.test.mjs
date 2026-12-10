import test from "node:test";
import assert from "node:assert/strict";
import {buildBooleanGeometry} from "./worldforge-boolean-csg.mjs";

function cube(min=[0,0,0],max=[1,1,1]){
 const [x0,y0,z0]=min,[x1,y1,z1]=max;
 const p=[x0,y0,z0,x1,y0,z0,x1,y1,z0,x0,y1,z0,x0,y0,z1,x1,y0,z1,x1,y1,z1,x0,y1,z1];
 const i=[
  0,3,2,0,2,1, 4,5,6,4,6,7,
  0,1,5,0,5,4, 3,7,6,3,6,2,
  0,4,7,0,7,3, 1,2,6,1,6,5
 ];
 return {positions:p,indices:i};
}
function volume(g){let v=0;for(let i=0;i<g.indices.length;i+=3){const a=g.indices[i]*3,b=g.indices[i+1]*3,c=g.indices[i+2]*3;const A=g.positions.slice(a,a+3),B=g.positions.slice(b,b+3),C=g.positions.slice(c,c+3);v+=A[0]*(B[1]*C[2]-B[2]*C[1])+A[1]*(B[2]*C[0]-B[0]*C[2])+A[2]*(B[0]*C[1]-B[1]*C[0]);}return v/6;}
function assertClosed(g){
 const edges=new Map(),q=v=>Math.round(v*1e5),p=i=>[q(g.positions[i*3]),q(g.positions[i*3+1]),q(g.positions[i*3+2])].join(",");
 for(let i=0;i<g.indices.length;i+=3)for(let e=0;e<3;e++){const a=p(g.indices[i+e]),b=p(g.indices[i+(e+1)%3]),k=a<b?a+"|"+b:b+"|"+a;edges.set(k,(edges.get(k)||0)+1);}
 assert.ok([...edges.values()].every(n=>n===2),"every result edge must be shared by exactly two triangles; incidences="+JSON.stringify([...edges.values()].reduce((a,n)=>(a[n]=(a[n]||0)+1,a),{})));
}
const A=cube(),B=cube([.5,0,0],[1.5,1,1]);
test("polygon BSP union returns the combined solid",()=>{const g=buildBooleanGeometry(A.positions,A.indices,B.positions,B.indices,{operation:"union"});assert.ok(Math.abs(volume(g)-1.5)<1e-6);assertClosed(g);assert.equal(g.algorithm,"polygon-bsp-csg");});
test("polygon BSP difference returns A minus B",()=>{const g=buildBooleanGeometry(A.positions,A.indices,B.positions,B.indices,{operation:"difference"});assert.ok(Math.abs(volume(g)-.5)<1e-6);assertClosed(g);});
test("polygon BSP intersection returns the overlap",()=>{const g=buildBooleanGeometry(A.positions,A.indices,B.positions,B.indices,{operation:"intersection"});assert.ok(Math.abs(volume(g)-.5)<1e-6);assertClosed(g);});
test("valid empty solids are returned for fully contained subtraction and disjoint intersection",()=>{
 const inner=cube([.2,.2,.2],[.8,.8,.8]),far=cube([2,0,0],[3,1,1]);
 const cut=buildBooleanGeometry(inner.positions,inner.indices,A.positions,A.indices,{operation:"difference"});
 const overlap=buildBooleanGeometry(A.positions,A.indices,far.positions,far.indices,{operation:"intersection"});
 assert.equal(cut.triangleCount,0);assert.equal(cut.closed,true);assert.equal(volume(cut),0);
 assert.equal(overlap.triangleCount,0);assert.equal(overlap.closed,true);assert.equal(volume(overlap),0);
});
test("rejects open, inward, invalid and over-budget input",()=>{
 const open={...A,indices:A.indices.slice(0,-3)};
 assert.throws(()=>buildBooleanGeometry(open.positions,open.indices,B.positions,B.indices),/closed, consistently oriented/);
 const inward={...A,indices:A.indices.slice()};for(let i=0;i<inward.indices.length;i+=3)[inward.indices[i+1],inward.indices[i+2]]=[inward.indices[i+2],inward.indices[i+1]];
 assert.throws(()=>buildBooleanGeometry(inward.positions,inward.indices,B.positions,B.indices),/winding is inward/);
 assert.throws(()=>buildBooleanGeometry(A.positions,A.indices,B.positions,B.indices,{operation:"xor"}),/union\|difference\|intersection/);
 assert.throws(()=>buildBooleanGeometry(A.positions,A.indices,B.positions,B.indices,{maxTriangles:1}),/maxTriangles/);
});
