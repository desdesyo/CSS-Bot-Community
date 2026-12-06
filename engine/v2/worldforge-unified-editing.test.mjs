import test from 'node:test';
import assert from 'node:assert/strict';
import {applySurfaceBrush,applyTerrainHeightBrush,collectEditableGeometry,restoreSurfaceSnapshots} from './worldforge-unified-editing.mjs';

class Vec3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;this.x/=n;this.y/=n;this.z/=n;return this;}
  static TransformCoordinates(v,m){return new Vec3(v.x+m.offset.x,v.y+m.offset.y,v.z+m.offset.z);}
  static TransformNormal(v,m){return new Vec3(v.x,v.y,v.z);}
}
class Matrix {
  constructor(){this.offset=new Vec3();}
  clone(){const m=new Matrix();m.offset=new Vec3(this.offset.x,this.offset.y,this.offset.z);return m;}
  invert(){this.offset.x=-this.offset.x;this.offset.y=-this.offset.y;this.offset.z=-this.offset.z;return this;}
}
const B={
  VertexBuffer:{PositionKind:'position',NormalKind:'normal'},Vector3:Vec3,
  VertexData:{ComputeNormals(positions,indices,out){for(let i=0;i<positions.length;i+=3)out.push(0,1,0);}}
};
function meshFixture(positions,indices,normals){
  const data={position:positions.slice(),normal:normals.slice()};
  return {
    name:'fixture',isDisposed:()=>false,getTotalVertices:()=>data.position.length/3,
    isVerticesDataPresent:k=>!!data[k],getVerticesData:k=>data[k],getIndices:()=>indices,
    getWorldMatrix:()=>new Matrix(),computeWorldMatrix(){},makeGeometryUnique(){},
    setVerticesData(k,v){data[k]=v.slice();},updateVerticesData(k,v){data[k]=v.slice();},refreshBoundingInfo(){},
    get positions(){return data.position;},get normals(){return data.normal;}
  };
}

test('editable geometry collection includes a mesh root and its editable descendants once',()=>{
  const child=meshFixture([0,0,0,1,0,0,0,0,1],[0,1,2],[0,1,0,0,1,0,0,1,0]);
  const root={getTotalVertices:()=>0,getChildMeshes:()=>[child,child]};
  assert.deepEqual(collectEditableGeometry(root),[child]);
  assert.deepEqual(collectEditableGeometry(child),[child]);
});

test('3D inflate displaces vertices along their surface normals, not world Y only',()=>{
  const m=meshFixture([0,0,0,1,0,0,0,0,1],[0,1,2],[1,0,0,1,0,0,1,0,0]);
  const before=m.positions.slice();
  const result=applySurfaceBrush(B,[m],{x:.3,y:0,z:.3},{radius:3,strength:.5,mode:'inflate'});
  assert.ok(result.changedVertices>0);
  assert.ok(m.positions[0]>before[0]);
  assert.equal(m.positions[1],before[1]);
  assert.equal(result.snapshots.length,1);
});

test('deflate moves inward and restore returns exact original positions and normals',()=>{
  const original=[0,0,0,1,0,0,0,0,1],normals=[1,0,0,1,0,0,1,0,0];
  const m=meshFixture(original,[0,1,2],normals);
  const result=applySurfaceBrush(B,[m],{x:0,y:0,z:0},{radius:4,strength:.4,mode:'deflate'});
  assert.ok(m.positions[0]<original[0]);
  restoreSurfaceSnapshots(B,result.snapshots);
  assert.deepEqual(m.positions,original);
  assert.deepEqual(m.normals,normals);
});

test('smooth brush averages the full XYZ neighborhood',()=>{
  const m=meshFixture([0,0,0,1,1,0,0,0,1,1,0,1],[0,1,2,1,3,2],Array(12).fill(0).flatMap((_,i)=>i%3===1?[1]:[0]));
  const before=m.positions.slice();
  applySurfaceBrush(B,[m],{x:.5,y:.25,z:.5},{radius:5,strength:1,mode:'smooth'});
  assert.notDeepEqual(m.positions,before);
  assert.notEqual(m.positions[1],before[1]);
  assert.notEqual(m.positions[3],before[3]);
});

test('flatten projects points onto the brush plane and invalid sculpt modes are rejected',()=>{
  const m=meshFixture([0,2,0,1,3,0,0,4,1],[0,1,2],[0,1,0,0,1,0,0,1,0]);
  const before=m.positions.slice();
  applySurfaceBrush(B,[m],{x:0,y:1,z:0},{radius:5,strength:1,mode:'flatten'});
  for(let index=1;index<m.positions.length;index+=3)assert.ok(Math.abs(m.positions[index]-1)<Math.abs(before[index]-1),'each affected vertex must move toward the flatten plane according to brush falloff');
  assert.throws(()=>applySurfaceBrush(B,[m],{x:0,y:0,z:0},{mode:'unknown'}),/Invalid sculpt brush/);
});


test('shared terrain height brush raises and lowers world-space relief and can be undone',()=>{
  const original=[0,0,0,1,0,0,0,0,1],normals=[0,1,0,0,1,0,0,1,0];
  const m=meshFixture(original,[0,1,2],normals);
  const raised=applyTerrainHeightBrush(B,m,{x:0,y:0,z:0},{radius:3,strength:1,direction:1});
  assert.ok(raised.changedVertices>0);
  assert.ok(m.positions[1]>original[1]);
  const afterRaise=m.positions.slice();
  const lowered=applyTerrainHeightBrush(B,m,{x:0,y:0,z:0},{radius:3,strength:.5,direction:-1});
  assert.ok(lowered.changedVertices>0);
  assert.ok(m.positions[1]<afterRaise[1]);
  restoreSurfaceSnapshots(B,raised.snapshots);
  assert.deepEqual(m.positions,original);
  assert.deepEqual(m.normals,normals);
  assert.throws(()=>applyTerrainHeightBrush(B,m,{x:0,y:0,z:0},{direction:0}),/Invalid terrain brush/);
});
