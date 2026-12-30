import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRenderScale, medianOf, RESOLUTION_POLICY } from './mobile-resolution.mjs';

const warm=()=>({seen:RESOLUTION_POLICY.warmupWindows});
const run=(memory,scale,medianMs,windows)=>{for(let i=0;i<windows;i++)scale=nextRenderScale(memory,{medianMs,scale});return scale;};

test('slow frames lower resolution step by step but never below the floor',()=>{
  const memory=warm();
  assert.equal(run(memory,1,90,1),1);
  assert.equal(run(memory,1,90,1),.875);
  assert.equal(run(memory,.875,90,20),RESOLUTION_POLICY.floor);
});
test('full resolution returns once there is headroom, with backoff after a relapse',()=>{
  const memory=warm();
  assert.equal(run(memory,.75,20,5),.875);
  assert.equal(run(memory,.875,60,2),.75);
  assert.equal(run(memory,.75,20,9),.75);
  assert.equal(run(memory,.75,20,1),.875);
  assert.equal(run(warm(),.75,20,10),1);
});
test('frames inside the budget band and invalid input change nothing',()=>{
  assert.equal(run(warm(),.875,33,30),.875);
  assert.equal(run({},1,500,RESOLUTION_POLICY.warmupWindows),1);
  assert.equal(nextRenderScale({}, {medianMs:NaN,scale:1}),1);
  assert.equal(medianOf([50,10,30]),30);
});
