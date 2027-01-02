import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceWeights, splitIntoTiles } from './poison-river-ground.mjs';
import * as L from './poison-river-layout.mjs';

test('every point of the map gets a bounded surface mix; trails are dirt',()=>{
  for(let x=-75;x<=75;x+=5)for(let z=-150;z<=150;z+=5){
    const w=surfaceWeights(x,z,L.terrainHeight(x,z));
    assert.equal(w.length,4);w.forEach(v=>assert.ok(v>=0&&v<=1,String(v)));
  }
  const p=L.planToWorld(...L.TRAILS['t-to-a'][3]);
  assert.ok(surfaceWeights(p.x,p.z,L.terrainHeight(p.x,p.z))[0]>.9);
});


test('terrain tiling preserves every triangle and its vertex attributes',()=>{
  const strides={position:3,normal:3,splat:4};
  class MockMesh{
    constructor(name){this.name=name;this.data={};this.indices=[];this.material={name:'ground'};this.receiveShadows=true;this.isPickable=false;this.useVertexColors=false;}
    getIndices(){return this.indices;}
    getVerticesDataKinds(){return Object.keys(this.data);}
    getVerticesData(kind){return this.data[kind];}
    getVertexBuffer(kind){return{getSize:()=>strides[kind]};}
    setVerticesData(kind,values){this.data[kind]=Array.from(values);}
    setIndices(values){this.indices=Array.from(values);}
    refreshBoundingInfo(){}
  }
  const mesh=new MockMesh('terrain');
  mesh.data.position=[1,0,1,2,0,1,1,0,2,21,0,1,22,0,1,21,0,2];
  mesh.data.normal=Array(18).fill(0).map((_,i)=>i%3===1?1:0);
  mesh.data.splat=Array.from({length:24},(_,i)=>i/24);
  mesh.indices=[0,1,2,3,4,5];
  const B={VertexBuffer:{PositionKind:'position'},Mesh:MockMesh};
  const chunks=splitIntoTiles(B,{},mesh,10);
  assert.equal(chunks.length,2);
  assert.equal(chunks.reduce((sum,part)=>sum+part.getIndices().length,0),6);
  for(const part of chunks){
    assert.equal(part.getIndices().length,3,'each tile must retain one complete triangle');
    assert.equal(part.data.position.length,9);
    assert.equal(part.data.normal.length,9);
    assert.equal(part.data.splat.length,12);
    assert.equal(part.material,mesh.material);
  }
  const sourceXs=[1,2,1,21,22,21].sort((a,b)=>a-b);
  const tiledXs=chunks.flatMap(part=>part.data.position.filter((_,i)=>i%3===0)).sort((a,b)=>a-b);
  assert.deepEqual(tiledXs,sourceXs);
});
