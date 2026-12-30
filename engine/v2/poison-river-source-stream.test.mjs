import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIGHTS,RIVER,SOURCE_STREAM,mountainCrest,mountainHeight,riverCentreZ,
  sourceStreamPointAt,sourceStreamDistance,sourceStreamWaterHeightAt,terrainHeight,waterHeight,inTunnelCut
} from './poison-river-layout.mjs';

test('Poison River mountain is a large continuous massif above the right tunnel',()=>{
  assert.equal(HEIGHTS.mountainM,40);
  const tunnelX=(851-500)*.15;
  assert.ok(mountainHeight(tunnelX,4)>24,'huge mountain above the tunnel');
  assert.ok(mountainHeight(tunnelX+10,4)>26&&mountainHeight(tunnelX+30,4)>18,'massif continues beyond the tunnel');
  // broad volume, not a needle: wide at half height and no deep slot along the river mouth
  assert.ok(mountainHeight(tunnelX+18,-12)>12&&mountainHeight(tunnelX+18,20)>12);
  assert.ok(mountainHeight(30,14)<6&&mountainHeight(30,-10)<6,'no tall walls around the open river');
  assert.ok(inTunnelCut(tunnelX,-12)&&inTunnelCut(tunnelX,19),'both tunnel portals need open approach aprons through the mountain foot');
});

test('mountain spring follows the mountain surface downhill into the existing toxic river',()=>{
  const samples=Array.from({length:41},(_,i)=>sourceStreamPointAt(i/40));
  const start=samples[0],end=samples.at(-1),startY=sourceStreamWaterHeightAt(start.x,start.z),endY=sourceStreamWaterHeightAt(end.x,end.z);
  const tunnelX=(851-500)*.15;
  assert.ok(start.x<SOURCE_STREAM.startX+.001&&start.x>RIVER.endX);
  assert.ok(start.x<tunnelX-2.5&&!inTunnelCut(start.x,start.z),'the spring must begin outside the tunnel excavation on the upper mountain flank');
  assert.ok(Math.abs(SOURCE_STREAM.startZ-(3+5*Math.sin(SOURCE_STREAM.startX/17)))<.05,'the source must begin on the mountain crown, not emerge from the river wall');
  assert.ok(startY>22,'spring must visibly begin on the mountain surface, y='+startY.toFixed(2));
  assert.ok(end.x>RIVER.endX&&end.x<SOURCE_STREAM.startX);
  assert.ok(Math.abs(end.z-riverCentreZ(end.x))<.1,'stream outlet must point into the main river axis');
  assert.ok(startY>endY+4,'the surface channel must descend along the mountain');
  let previous=Infinity;
  for(const p of samples){
    const y=sourceStreamWaterHeightAt(p.x,p.z);
    assert.ok(y<=previous+.03,'stream must not reverse uphill along its centreline');
    previous=y;
    assert.ok(sourceStreamDistance(p.x,p.z)<.2,'authored centreline must remain inside its own channel');
  }
  const joinY=waterHeight(RIVER.endX-1.25);
  assert.ok(endY>joinY+12,'the mountain stream must visibly cascade down into the lower river');
  assert.ok(RIVER.endX-1.25<SOURCE_STREAM.riverJoinX-.5,'the waterfall must project beyond the mountain face into open river space');
  const nearSurface=sourceStreamWaterHeightAt(start.x,start.z)-terrainHeight(start.x,start.z);
  assert.ok(nearSurface>SOURCE_STREAM.channelDepth*.75,'water must sit near the top of its incised channel, not hidden deep below the terrain surface');
  assert.ok(terrainHeight(start.x,start.z)<mountainHeight(start.x,start.z),'the source channel must be incised into the mountain surface');
});

test('the spring does not replace the three existing crossings or shift their shared map axis',()=>{
  assert.equal(RIVER.endX,40);
  assert.ok(SOURCE_STREAM.startX<(851-500)*.15-2.5&&SOURCE_STREAM.startX>RIVER.endX&&!inTunnelCut(SOURCE_STREAM.startX,SOURCE_STREAM.startZ));
  assert.ok(Math.abs(SOURCE_STREAM.endX-40.35)<.01);
  assert.equal(SOURCE_STREAM.riverJoinX,39.78);
  assert.ok(SOURCE_STREAM.width>=2.2&&SOURCE_STREAM.waterfallWidth>=3.5);
  assert.ok(sourceStreamDistance(-48,0)>10,'the left bridge stays outside the new channel');
  assert.ok(sourceStreamDistance(3.3,0)>10,'the four central cubes stay outside the new channel');
});
