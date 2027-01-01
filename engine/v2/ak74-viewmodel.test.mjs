import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source=readFileSync(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');

test('AK-74 viewmodel keeps the authored asset, both hands and a framing that clears the camera',()=>{
  assert.match(source,/createAK74Model\(B,scene\)/);
  assert.match(source,/ak74-right-hand/);
  assert.match(source,/ak74-left-hand/);
  const [x,,z]=source.match(/const REST=\[([^\]]+)\]/)[1].split(',').map(Number),yaw=Number(source.match(/YAW=(-?\.\d+)/)[1]);
  // затыльник приклада (0.39 м позади начала модели) должен оставаться дальше 25 см от глаза и уходить вправо
  assert.ok(z-.39*Math.cos(yaw)>.25);
  assert.ok(x-.39*Math.sin(yaw)>.3);
});
test('portrait screens pull the weapon towards the centre',()=>{
  assert.match(source,/restForAspect\(engine\.getRenderWidth\(\)\/engine\.getRenderHeight\(\)\)/);
});
