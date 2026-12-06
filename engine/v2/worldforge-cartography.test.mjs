import test from 'node:test';
import assert from 'node:assert/strict';
import {
 applyTerrainProfile, buildTerrainLayerColors, buildBridgeLayout,
 buildArchCollectorGeometry, buildNavigationSurface, scatterAuthoredBiome, auditCartography, auditAuthoredAssetGeometry, resolveSkyPalette, buildWaterRibbonLayout
} from './worldforge-cartography.mjs';

test('terrain profiles sculpt a valley without corrupting the heightfield',()=>{
 const base=Array(25).fill(.5),result=applyTerrainProfile(base,{segmentsX:4,segmentsZ:4,width:40,depth:40,minHeight:0,maxHeight:20},[{type:'valley',x:0,z:0,radius:12,strength:.3}]);
 assert.equal(result.length,25);assert.ok(result[12]<.5);assert.ok(result.every(v=>v>=0&&v<=1));
});
test('terrain layers emit finite RGBA colors and identify steep rock',()=>{
 const positions=[0,0,0,1,20,0],normals=[0,1,0,0,.1,.995];
 const colors=buildTerrainLayerColors(positions,normals);
 assert.equal(colors.length,8);assert.ok(colors.every(Number.isFinite));assert.equal(colors[3],1);
});
test('bridge layout has a continuous deck, rails, posts and supports',()=>{
 const b=buildBridgeLayout({start:{x:-10,z:0},end:{x:10,z:0},width:5,deckY:3});
 assert.equal(b.kind,'bridge');assert.equal(b.walkSurface.minY,2.62);assert.ok(b.beams.filter(x=>x.kind==='post').length>=20);assert.ok(b.beams.some(x=>x.kind==='pier'));
});
test('arch collector is hollow, walkable and has entry/exit geometry',()=>{
 const t=buildArchCollectorGeometry({start:{x:0,z:-12},end:{x:0,z:12},centerY:-2,innerRadius:2.2});
 assert.ok(t.clearWidth>=4.4);assert.equal(t.clearHeight,2.2);assert.equal(t.entry.z,-12);assert.equal(t.exit.z,12);assert.ok(t.triangleCount>1000);
});
test('navigation surface rejects cliffs and blocked water while keeping level ground',()=>{
 const n=buildNavigationSurface({minX:0,maxX:12,minZ:0,maxZ:12,cellSize:1,groundHeightAt:(x)=>x>7?x*2:0,blockedAt:(x,z)=>z>8});
 assert.ok(n.walkableCount>0);assert.ok(n.blockedCount>0);assert.equal(n.walkable.length,n.width*n.height);
});
test('biome scatter only accepts authored instancable assets and respects exclusion zones',()=>{
 assert.throws(()=>scatterAuthoredBiome({sourceMesh:null}),/authored instancable/);
 const source={createInstance(){}};const items=scatterAuthoredBiome({sourceMesh:source,count:20,bounds:{minX:0,maxX:20,minZ:0,maxZ:20},sampleHeight:()=>0,excludeZones:[{x:10,z:10,radius:5}]});
 assert.equal(items.length,20);assert.ok(items.every(p=>Math.hypot(p.x-10,p.z-10)>=5));
});
test('cartography audit blocks missing terrain and missing walk surfaces',()=>{
 assert.equal(auditCartography({}).passed,false);
 assert.equal(auditCartography({terrain:{},structures:[{kind:'bridge'}]}).passed,false);
 assert.equal(auditCartography({terrain:{},structures:[{kind:'bridge',walkSurface:{minY:2,maxY:3}}]}).passed,true);
});

test('bridge builder supports three distinct structural systems',()=>{
 const common={start:{x:-20,z:0},end:{x:20,z:0},width:6,deckY:3};
 const truss=buildBridgeLayout({...common,style:'truss'}),suspension=buildBridgeLayout({...common,style:'suspension'}),arch=buildBridgeLayout({...common,style:'arch'});
 assert.ok(truss.cables.some(x=>x.kind==='truss-diagonal'));
 assert.ok(suspension.cables.some(x=>x.kind==='main-cable')&&suspension.beams.some(x=>x.kind==='tower'));
 assert.ok(arch.cables.some(x=>x.kind==='arch-rib'));
 assert.throws(()=>buildBridgeLayout({...common,style:'unknown'}),/Invalid bridge/);
});
test('sky presets provide distinct physically bounded atmospheric palettes',()=>{
 const overcast=resolveSkyPalette('overcast'),storm=resolveSkyPalette('storm'),dusk=resolveSkyPalette('dusk');
 assert.notDeepEqual(overcast.zenith,storm.zenith);assert.notDeepEqual(dusk.horizon,overcast.horizon);
 assert.ok([...overcast.horizon,...overcast.zenith,...overcast.sun].every(v=>v>=0&&v<=1));
 assert.throws(()=>resolveSkyPalette('missing'),/Unknown sky preset/);
});
test('linear river channels cut a continuous trench between endpoints',()=>{
 const base=Array(21*21).fill(.5),cfg={segmentsX:20,segmentsZ:20,width:100,depth:100,minHeight:0,maxHeight:20};
 const result=applyTerrainProfile(base,cfg,[{type:'channel',x:-40,z:0,endX:40,endZ:0,radius:6,strength:.2}]);
 assert.ok(result[10*21+10]<.35);assert.equal(result[6*21+10],.5);
});
test('linear ridge corridors raise a connected ridge along a selected axis',()=>{
 const base=Array(21*21).fill(.5),cfg={segmentsX:20,segmentsZ:20,width:100,depth:100,minHeight:0,maxHeight:20};
 const result=applyTerrainProfile(base,cfg,[{type:'ridge-line',x:-40,z:0,endX:40,endZ:0,radius:7,strength:.15}]);
 assert.ok(result[10*21+10]>.6);assert.equal(result[6*21+10],.5);
});
test('water ribbon layouts preserve the selected width, height, preset and direction',()=>{
 const water=buildWaterRibbonLayout({start:{x:-20,z:4},end:{x:20,z:4},width:9,y:-1.5,preset:'toxic'});
 assert.equal(water.length,40);assert.equal(water.width,9);assert.equal(water.y,-1.5);assert.equal(water.preset,'toxic');
 assert.throws(()=>buildWaterRibbonLayout({start:{x:0,z:0},end:{x:0,z:0}}),/at least 2 metres/);
});


test('GLB geometry QA rejects empty, non-finite and over-budget assets while accepting clean meshes',()=>{
 const makeMesh=(name='authored-mesh')=>({name,material:{},getTotalVertices:()=>8,getTotalIndices:()=>36,getIndices:()=>[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,2,3,7,2,7,6,0,4,7,0,7,3,1,2,6,1,6,5],getVerticesData:kind=>kind==='position'?[0,0,0,1,0,0,1,1,0,0,1,0,0,0,1,1,0,1,1,1,1,0,1,1]:kind==='normal'?Array(24).fill(1):null});
 const clean=auditAuthoredAssetGeometry({meshes:[makeMesh()]});
 assert.equal(clean.passed,true);assert.equal(clean.metrics.triangles,12);assert.deepEqual(clean.metrics.size,[1,1,1]);
 const empty=auditAuthoredAssetGeometry({meshes:[]});assert.equal(empty.passed,false);assert.ok(empty.issues.some(x=>x.code==='mesh-missing'));
 const invalid=makeMesh('bad-mesh');invalid.getVerticesData=kind=>kind==='position'?[0,0,0,1,0,0,NaN,1,0,0,1,0,0,0,1,1,0,1,1,1,1,0,1,1]:Array(24).fill(1);
 assert.equal(auditAuthoredAssetGeometry({meshes:[invalid]}).passed,false);
 const heavy=makeMesh();heavy.getIndices=()=>Array(303).fill(0).map((_,i)=>i%8);heavy.getTotalIndices=()=>303;
 assert.equal(auditAuthoredAssetGeometry({meshes:[heavy],maxTriangles:20}).passed,false);
});


test('biome scatter supports deterministic clusters, scale variation, source variants and manual corrections',()=>{
 const sources=[{createInstance(){}},{createInstance(){}}],bounds={minX:0,maxX:30,minZ:0,maxZ:30};
 const options={sourceMeshes:sources,count:40,density:1,seed:77,bounds,sampleHeight:(x,z)=>Math.sin(x*.02)*.2,distribution:'clustered',clusterCount:4,clusterRadius:5,scaleRange:[.5,1.4],minSpacing:.65,manualPlacements:[{x:2,z:2,scale:1.1,sourceIndex:1}]};
 const first=scatterAuthoredBiome(options),second=scatterAuthoredBiome(options);
 assert.deepEqual(first,second);
 assert.equal(first.at(-1).manual,true);
 assert.equal(first.at(-1).sourceIndex,1);
 assert.ok(first.every(p=>p.scale>=.5&&p.scale<=1.4));
 assert.ok(first.some(p=>p.sourceIndex===0)&&first.some(p=>p.sourceIndex===1));
 const manual=first.filter(p=>p.manual);
 assert.equal(manual.length,1);
});
test('biome scatter rejects unsupported distribution and unsafe manual exclusion overrides',()=>{
 const source={createInstance(){}},bounds={minX:0,maxX:10,minZ:0,maxZ:10};
 assert.throws(()=>scatterAuthoredBiome({sourceMesh:source,count:2,bounds,distribution:'randomized'}),/distribution/);
 assert.throws(()=>scatterAuthoredBiome({sourceMesh:source,count:2,bounds,excludeZones:[{x:5,z:5,radius:2}],manualPlacements:[{x:5,z:5}]}),/exclusion zone/);
});


test('biome category profiles vary density placement rules by authored nature type',()=>{
 const sources=[
  {createInstance(){},metadata:{worldForgeCategory:'stone'}},
  {createInstance(){},metadata:{worldForgeCategory:'moss'}}
 ];
 const profiles={
  stone:{distribution:'uniform',scaleRange:[1.5,1.6],maxSlopeDegrees:60,minSpacing:0},
  moss:{distribution:'clustered',scaleRange:[.3,.4],maxSlopeDegrees:10,minSpacing:0,clusterRadius:2},
  other:{distribution:'uniform',scaleRange:[1,1],maxSlopeDegrees:90,minSpacing:0}
 };
 const placements=scatterAuthoredBiome({sourceMeshes:sources,count:100,seed:17,bounds:{minX:0,maxX:30,minZ:0,maxZ:30},sampleHeight:()=>0,sampleSlope:()=>5,distribution:'category',categoryProfiles:profiles});
 const stones=placements.filter(p=>p.category==='stone'),moss=placements.filter(p=>p.category==='moss');
 assert.ok(stones.length>0&&moss.length>0);
 assert.ok(stones.every(p=>p.scale>=1.5&&p.scale<=1.6&&p.distribution==='uniform'));
 assert.ok(moss.every(p=>p.scale>=.3&&p.scale<=.4&&p.distribution==='clustered'));
});
