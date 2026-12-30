import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceWeights } from './poison-river-ground.mjs';
import * as L from './poison-river-layout.mjs';

test('every point of the map gets a bounded surface mix; trails are dirt',()=>{
  for(let x=-75;x<=75;x+=5)for(let z=-150;z<=150;z+=5){
    const w=surfaceWeights(x,z,L.terrainHeight(x,z));
    assert.equal(w.length,4);w.forEach(v=>assert.ok(v>=0&&v<=1,String(v)));
  }
  const p=L.planToWorld(...L.TRAILS['t-to-a'][3]);
  assert.ok(surfaceWeights(p.x,p.z,L.terrainHeight(p.x,p.z))[0]>.9);
});
