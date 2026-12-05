import test from 'node:test';
import assert from 'node:assert/strict';
import { POISON_RIVER_LAYOUT, getPoisonRiverBlueprintHeight } from './poison-river-blueprint-v1.mjs';

test('blueprint keeps the portrait 1000 x 2000 footprint and three zero-datum crossings',()=>{
  assert.equal(POISON_RIVER_LAYOUT.width,1000);
  assert.equal(POISON_RIVER_LAYOUT.length,2000);
  assert.equal(POISON_RIVER_LAYOUT.mountainHeight,300);
  assert.equal(POISON_RIVER_LAYOUT.gorgeDepth,-300);
  assert.deepEqual(POISON_RIVER_LAYOUT.crossings.map(p=>[p.x,p.y,p.elevation]),[[-330,0,0],[0,0,0],[330,0,0]]);
});

test('mountain and gorge reach their authored relief and taper into the MID platform',()=>{
  assert.ok(getPoisonRiverBlueprintHeight(330,500)>250);
  assert.ok(getPoisonRiverBlueprintHeight(-330,-500)<-250);
  assert.ok(Math.abs(getPoisonRiverBlueprintHeight(0,0)+18)<.01,'MID is level except for the recessed river bed');
  assert.ok(Math.abs(getPoisonRiverBlueprintHeight(90,0))<30,'relief eases into the central MID platform');
});

test('river bed stays below its banks and the collector cuts a level passage through the mountain',()=>{
  const waterSurface=-2.2;
  assert.ok(getPoisonRiverBlueprintHeight(15,0)>waterSurface,'water surface must sit below both river banks');
  assert.ok(getPoisonRiverBlueprintHeight(23,0)>waterSurface,'outer bank must rise above the water');
  assert.ok(Math.abs(getPoisonRiverBlueprintHeight(330,0))<.01,'collector floor corridor is cut to Z=0');
  assert.ok(getPoisonRiverBlueprintHeight(330,40)>200,'mountain remains intact outside the tunnel corridor');
});

test('map width scales mountain, gorge and collector corridor proportionally',()=>{
  assert.ok(getPoisonRiverBlueprintHeight(660,500,{width:2000})>250);
  assert.ok(getPoisonRiverBlueprintHeight(-660,-500,{width:2000})<-250);
  assert.ok(Math.abs(getPoisonRiverBlueprintHeight(660,0,{width:2000}))<.01);
});

test('height controls preserve the requested mountain and gorge amplitudes',()=>{
  assert.ok(getPoisonRiverBlueprintHeight(330,500,{mountainHeight:180})>150);
  assert.ok(getPoisonRiverBlueprintHeight(-330,-500,{gorgeDepth:-180})<-150);
});
