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
