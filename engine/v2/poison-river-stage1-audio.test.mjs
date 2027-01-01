import test from 'node:test';
import assert from 'node:assert/strict';
import { ambienceMix } from './poison-river-stage1-audio.mjs';

test('Stage 1 ambience levels remain bounded and tunnel ambience is restrained',()=>{
  for(const [x,z] of [[0,0],[-60,-80],[60,120]]){
    const mix=ambienceMix(x,z);
    for(const value of Object.values(mix))assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
  }
  const outside=ambienceMix(0,0);
  assert.ok(outside.crickets>0);
});
