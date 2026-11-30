import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTextureOverlaps } from './texture-overlap-audit.mjs';
function makeScene(uv,indices=[0,1,2,3,4,5],positions=[0,0,0,1,0,0,0,1,0,2,0,0,3,0,0,2,1,0]){
 const mesh={name:'test-mesh',uniqueId:7,material:null,isEnabled:()=>true,isDisposed:()=>false,getVerticesData:k=>k==='uv'?uv:k==='position'?positions:null,getIndices:()=>indices,computeWorldMatrix:()=>({m:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]})};
 return {meshes:[mesh]};
}
const B={VertexBuffer:{UVKind:'uv'}};
test('detects UV overlap between separate surfaces',()=>{const r=analyzeTextureOverlaps(makeScene([0,0,1,0,0,1,.1,.1,.9,.1,.1,.9]),B);assert.equal(r.stats.uvOverlaps,1);assert.equal(r.findings[0].kind,'uv-overlap')});
test('does not report separated UV islands',()=>{const r=analyzeTextureOverlaps(makeScene([0,0,.2,0,0,.2,.6,.6,.8,.6,.6,.8]),B);assert.equal(r.stats.uvOverlaps,0)});
test('does not report triangles sharing mesh vertices',()=>{const r=analyzeTextureOverlaps(makeScene([0,0,1,0,0,1,1,1],[0,1,2,1,3,2],[0,0,0,1,0,0,0,1,0,1,1,0]),B);assert.equal(r.stats.uvOverlaps,0)});

test('detects overlap when UV triangle winding is clockwise',()=>{const r=analyzeTextureOverlaps(makeScene([0,0,0,1,1,0,.1,.1,.1,.9,.9,.1]),B);assert.equal(r.stats.uvOverlaps,1)});
