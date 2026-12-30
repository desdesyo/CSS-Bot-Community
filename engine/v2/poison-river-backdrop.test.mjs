import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import { BACKDROP, backdropHeight, planBackdrop } from './poison-river-backdrop.mjs';

test('дальний массив стыкуется с краем рельефа и поднимается за ним',()=>{
  for(const z of [-120,-40,0,3,40,120])assert.ok(Math.abs(backdropHeight(87,z)-L.terrainHeight(87,z))<.01);
  assert.ok(backdropHeight(130,4)>30);
  assert.ok(backdropHeight(BACKDROP.x1,4)<1,'на горизонте хребет сходит на нет');
});
test('дальний массив целиком за игровой зоной',()=>{
  const plan=planBackdrop();
  for(let i=0;i<plan.positions.length;i+=3){assert.ok(plan.positions[i]>L.BOUNDS.halfX+10);assert.ok(Number.isFinite(plan.positions[i+1]));}
  assert.ok(plan.firs.length>100);
});
