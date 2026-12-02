import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVisualHullGeometry } from './worldforge-visual-hull.mjs';

function mask(width, height, predicate) {
  const data = new Uint8Array(width * height);
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) if (predicate(x,y)) data[y*width+x]=255;
  return data;
}
const full = mask(8,8,()=>true);

test('visual hull intersects two non-parallel full silhouettes into a closed volume', () => {
  const g = buildVisualHullGeometry([
    {direction:'front',mask:full,width:8,height:8},
    {direction:'left',mask:full,width:8,height:8}
  ], {resolution:8,dimensions:{x:2,y:2,z:2}});
  assert.equal(g.voxelCount,512);
  assert.equal(g.triangleCount,12*8*8);
  assert.equal(g.reconstruction,'orthographic-visual-hull');
  assert.deepEqual(g.viewDirections,['front','left']);
});

test('visual hull preserves silhouette constraints from a narrow side view', () => {
  const narrow = mask(8,8,(x)=>x>=3&&x<=4);
  const g = buildVisualHullGeometry([
    {direction:'front',mask:full,width:8,height:8},
    {direction:'left',mask:narrow,width:8,height:8}
  ], {resolution:8});
  assert.equal(g.voxelCount,128);
  assert.ok(g.voxelCount < 8*8*8);
});

test('visual hull accepts three projection planes and rejects parallel-only views', () => {
  const g = buildVisualHullGeometry([
    {direction:'front',mask:full,width:8,height:8},
    {direction:'right',mask:full,width:8,height:8},
    {direction:'top',mask:full,width:8,height:8}
  ], {resolution:4});
  assert.equal(g.voxelCount,64);
  assert.throws(()=>buildVisualHullGeometry([
    {direction:'front',mask:full,width:8,height:8},
    {direction:'back',mask:full,width:8,height:8}
  ]),/непараллельных/);
});

test('visual hull rejects empty intersections and malformed silhouettes', () => {
  const empty = new Uint8Array(64);
  assert.throws(()=>buildVisualHullGeometry([
    {direction:'front',mask:empty,width:8,height:8},
    {direction:'left',mask:full,width:8,height:8}
  ]),/общего объёма/);
  assert.throws(()=>buildVisualHullGeometry([
    {direction:'front',mask:new Uint8Array(3),width:8,height:8},
    {direction:'left',mask:full,width:8,height:8}
  ]),/Некорректная маска/);
  assert.throws(()=>buildVisualHullGeometry([{direction:'front',mask:full,width:8,height:8}]),/минимум два/);
});

test('visual hull caps requested voxel resolution to the memory budget', () => {
  const g = buildVisualHullGeometry([
    {direction:'front',mask:full,width:8,height:8},
    {direction:'top',mask:full,width:8,height:8}
  ], {resolution:64,maxVoxels:4096});
  assert.ok(g.voxelCount <= 4096);
  assert.ok(g.resolution.x*g.resolution.y*g.resolution.z <= 4096);
});

import { normalizeSilhouetteMask } from './worldforge-visual-hull.mjs';

test('silhouette normalization removes margins, centres the subject and preserves aspect ratio', () => {
  const source=mask(20,30,(x,y)=>x>=5&&x<15&&y>=5&&y<25);
  const result=normalizeSilhouetteMask(source,20,30,{outputSize:100,targetFraction:.8});
  assert.deepEqual(result.bounds,{minX:5,minY:5,maxX:15,maxY:25});
  assert.deepEqual(result.normalizedBounds,{minX:30,minY:10,maxX:70,maxY:90});
  assert.equal(result.width,100);
  assert.equal(result.height,100);
  assert.equal(result.sourceArea,200);
});

test('silhouette normalization rejects empty and malformed masks', () => {
  assert.throws(()=>normalizeSilhouetteMask(new Uint8Array(20),5,5),/Некорректная маска/);
  assert.throws(()=>normalizeSilhouetteMask(new Uint8Array(25),5,5),/Силуэт пуст/);
});

test('silhouette normalization supports adjustable anchoring without distortion', () => {
  const source=mask(10,10,(x,y)=>x>=2&&x<8&&y>=1&&y<9);
  const result=normalizeSilhouetteMask(source,10,10,{outputSize:100,targetFraction:.8,anchorX:.25,anchorY:.75});
  assert.equal(result.normalizedBounds.minX,10);
  assert.equal(result.normalizedBounds.minY,54);
  assert.equal(result.normalizedBounds.maxY-result.normalizedBounds.minY,80);
});
