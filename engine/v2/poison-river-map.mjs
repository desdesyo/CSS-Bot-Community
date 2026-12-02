/**
 * Poison River — shared Babylon.js geometry builder for the playable runtime and visual workbench.
 */
export const POISON_RIVER_HILL_STREAM_SPEC=Object.freeze({
 id:'west-natural-hill-stream',center:Object.freeze({x:-34,z:-10}),
 hill:Object.freeze({halfWidth:55,halfLength:38,shoulderHeight:5.4,baseLevelOffset:-5}),
 channel:Object.freeze({halfWidth:2.1,depth:2.8,length:29,transition:10}),
 water:Object.freeze({width:5.2,length:27,surfaceOffset:.12}),
 naturalTerrain:true,concreteStructures:false
});
export const POISON_RIVER_SPEC = Object.freeze({
  id:'poison-river',version:3,orientation:'east-west',mapRotationDegrees:90,
  bounds:Object.freeze({width:176,depth:132}),
  objectives:Object.freeze({A:Object.freeze({name:'LABORATORY',elevation:5.2,side:'west-bank'}),B:Object.freeze({name:'SERVER ROOM',elevation:-1.35,side:'east-bank'})}),
  river:Object.freeze({width:18,depth:2.4,crossingRisk:'high',waterSurface:.05,riverBed:-2.35,damage:Object.freeze({perSecond:null,intervalMs:null,status:'pending-balance'})}),
  crossings:Object.freeze([Object.freeze({id:'left-bridge',type:'bridge'}),Object.freeze({id:'right-underwater-tunnel',type:'underwater-tunnel'}),Object.freeze({id:'mid-container-jump',type:'high-risk-jump'})]),
  hillStream:POISON_RIVER_HILL_STREAM_SPEC,
  sniperPositions:Object.freeze([Object.freeze({id:'west-high',bank:'west',elevation:8.4}),Object.freeze({id:'east-low',bank:'east',elevation:4.1})]),
  spawnAnchors:Object.freeze({T:Object.freeze({x:-59,z:22}),CT:Object.freeze({x:59,z:-22})}),
  forestTreeCount:192,status:'runtime-integrated-preview'
});
const HEIGHT_PROFILE=Object.freeze([[-88,3],[-68,4],[-54,4.9],[-42,5.2],[-28,5.2],[-9,-.8],[0,-2.35],[9,-.8],[12,-.1],[22,.35],[30,-.6],[42,-1.35],[54,-1.1],[68,-.5],[88,.2]]);
const clamp01=v=>Math.max(0,Math.min(1,v)),smooth01=v=>{const t=clamp01(v);return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
function baseTerrainHeight(x){if(x<=HEIGHT_PROFILE[0][0])return HEIGHT_PROFILE[0][1];for(let i=1;i<HEIGHT_PROFILE.length;i++){const [x1,h1]=HEIGHT_PROFILE[i],[x0,h0]=HEIGHT_PROFILE[i-1];if(x<=x1)return lerp(h0,h1,smooth01((x-x0)/(x1-x0)));}return HEIGHT_PROFILE.at(-1)[1];}
function rectBlend(x,z,cx,cz,halfWidth,halfDepth,blend){return (1-smooth01((Math.abs(x-cx)-halfWidth)/blend))*(1-smooth01((Math.abs(z-cz)-halfDepth)/blend));}
const PAD_DEFINITIONS=[
{x:-42,z:35,halfWidth:8.5,halfDepth:6.5,blend:8,height:5.2},
{x:42,z:-35,halfWidth:8.5,halfDepth:6.5,blend:8,height:-1.35},
{x:22,z:59,halfWidth:5.5,halfDepth:4.5,blend:8,height:.35},
{x:-48,z:-28,halfWidth:7,halfDepth:6,blend: 10,height:baseTerrainHeight(-48)},
{x:49,z:27,halfWidth:7.5,halfDepth:6.5,blend: 10,height:baseTerrainHeight(49)},
{x:48,z:-3,halfWidth:6,halfDepth:5,blend: 10,height:baseTerrainHeight(48)},
{x:-48,z:5,halfWidth:6,halfDepth:5,blend: 10,height:baseTerrainHeight(-48)}
];
export function samplePoisonRiverHeight(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
 const base=baseTerrainHeight(x),outsideRiver=smooth01((Math.abs(x)-10)/8);
 const undulation=.045*Math.sin(z*.075)*Math.cos(x*.047)*outsideRiver;
 const landform=(cx,cz,radius,amplitude)=>amplitude*(1-smooth01(Math.hypot(x-cx,z-cz)/radius));
 const hill=POISON_RIVER_HILL_STREAM_SPEC,dz=z-hill.center.z;
 // A broad elliptical earth mound rises out of the surrounding terrain.
 // Its crown is cut by a shallow, meandering channel; the cut is part of the
 // heightfield itself, not a separate flat water plane or decorative trench.
 const channelCenterX=hill.center.x+.65*Math.sin(dz*.16);
 const dx=Math.abs(x-channelCenterX);
 const moundRadius=Math.sqrt((dx/hill.hill.halfWidth)**2+(dz/hill.hill.halfLength)**2);
 const moundProfile=1-smooth01(moundRadius);
 // Keep the mound on the west bank: its east toe eases into the existing
 // central river valley instead of lifting the river-bed anchor at (0, 0).
 const westBankMask=smooth01(Math.max(0,-x)/40);
 const hillBlend=moundProfile*westBankMask;
 const hillBase=baseTerrainHeight(hill.center.x)+hill.hill.baseLevelOffset;
 const leveledBase=lerp(base,hillBase,hillBlend);
 const channelLongitudinalFade=1-smooth01((Math.abs(dz)-hill.channel.length/2)/hill.channel.transition);
 const channelProfile=1-smooth01(dx/(hill.channel.halfWidth+hill.channel.transition));
 const hillRelief=hill.hill.shoulderHeight*hillBlend;
 const channelCut=hill.channel.depth*channelProfile*channelLongitudinalFade*westBankMask;
 let height=leveledBase+undulation+hillRelief-channelCut
  +landform(-70,20,20,3.0)+landform(70,-20,18,2.8)
  +landform(-70,-38,16,-1.8)+landform(70,38,16,-1.5);
 // Apply level objective/spawn pads after all sculpting so no hill shoulder can tilt a floor.
 for(const pad of PAD_DEFINITIONS){const weight=rectBlend(x,z,pad.x,pad.z,pad.halfWidth,pad.halfDepth,pad.blend);if(weight>0)height=lerp(height,pad.height,weight);}
 return height;
}

/** Walkable surface height, including the raised bridge and submerged tunnel ramps. */
export const POISON_RIVER_LOCAL_JUMP_PLATFORMS=Object.freeze([
 Object.freeze({id:'cube-1',x:-5.4,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-2',x:-1.8,z:2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-3',x:1.8,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-4',x:5.4,z:2.5,halfWidth:1.8,halfDepth:1.8,top:1.45})
]);
export function samplePoisonRiverLocalWalkHeight(x,z){
 const terrain=samplePoisonRiverHeight(x,z);
 if(!Number.isFinite(terrain))return NaN;
 // The short launch/landing ramps are real walk surfaces, not solid obstacles.
 if(Math.abs(z)<=2.32){
  if(x>=-15&&x< -9.6)return lerp(samplePoisonRiverHeight(-15,0),.12,(x+15)/5.4);
  if(x>=-9.6&&x<=-8.4)return .24;
  if(x>9.6&&x<=15)return lerp(.12,samplePoisonRiverHeight(15,0),(x-9.6)/5.4);
 }
 if(Math.abs(x-9)<=1.18&&Math.abs(z)<=2.32)return 1.45;
 for(const platform of POISON_RIVER_LOCAL_JUMP_PLATFORMS){
  if(Math.abs(x-platform.x)<=platform.halfWidth-.08&&Math.abs(z-platform.z)<=platform.halfDepth-.08)return platform.top;
 }
 if(Math.abs(z+44)<=2.8){
  if(x>=-17.2&&x< -9.6){const t=(x+17.2)/7.6;return lerp(samplePoisonRiverHeight(-17.2,-44),1.2,t);}
  if(x>=-9.6&&x<=9.6)return 1.2;
  if(x>9.6&&x<=17.2){const t=(x-9.6)/7.6;return lerp(1.2,samplePoisonRiverHeight(17.2,-44),t);}
 }
 if(Math.abs(z-43)<=2.4){
  if(x>=-9&&x< -4)return lerp(samplePoisonRiverHeight(-9,43),-3.4,(x+9)/5);
  if(x>=-4&&x<=4)return -3.4;
  if(x>4&&x<=9)return lerp(-3.4,samplePoisonRiverHeight(9,43),(x-4)/5);
 }
 return terrain;
}
export const POISON_RIVER_JUMP_PLATFORMS=Object.freeze(POISON_RIVER_LOCAL_JUMP_PLATFORMS.map(p=>Object.freeze({...p,x:p.z,z:-p.x})));
/** World-space height query after the complete map is rotated 90 degrees. */
export function samplePoisonRiverWalkHeight(x,z){return samplePoisonRiverLocalWalkHeight(-z,x);}
function sampledRange(x0,z0,width,depth){let min=Infinity,max=-Infinity;for(let x=x0-width/2;x<=x0+width/2+.001;x+=1)for(let z=z0-depth/2;z<=z0+depth/2+.001;z+=1){const h=samplePoisonRiverHeight(x,z);min=Math.min(min,h);max=Math.max(max,h);}return{min,max,spread:max-min};}
export function auditPoisonRiverGeometry(scene){
 const meshes=scene?.meshes||[],terrain=meshes.find(m=>m.name==='PR terrain'),skybox=meshes.find(m=>m.name==='PR dusk sky');let maxGrade=0;
 for(let x=-87;x<=87;x+=2)for(let z=-65;z<=65;z+=2){const dx=(samplePoisonRiverHeight(x+1,z)-samplePoisonRiverHeight(x-1,z))/2,dz=(samplePoisonRiverHeight(x,z+1)-samplePoisonRiverHeight(x,z-1))/2;maxGrade=Math.max(maxGrade,Math.hypot(dx,dz));}
 const markers=meshes.filter(m=>m.name.startsWith('PR T spawn marker')||m.name.startsWith('PR CT spawn marker'));
 const tGroup=markers.filter(m=>m.name.startsWith('PR T spawn marker')),ctGroup=markers.filter(m=>m.name.startsWith('PR CT spawn marker'));
 const tMarkers=tGroup.length,ctMarkers=ctGroup.length,minT=tGroup.length?Math.min(...tGroup.map(m=>m.metadata?.groundHeight??-Infinity)):-Infinity,minCT=ctGroup.length?Math.min(...ctGroup.map(m=>m.metadata?.groundHeight??-Infinity)):-Infinity;
 const treeColliders=meshes.filter(m=>m.name.startsWith('PR forest trunk collider')).length;
 const trunks=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('trunk instances')),canopies=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('canopy instances'));
 const treeCount=trunks.reduce((n,m)=>n+(m.metadata?.instanceCount||0),0),canopyCount=canopies.reduce((n,m)=>n+(m.metadata?.instanceCount||0),0);
 const hillStream=meshes.find(m=>m.name==='PR hilltop toxic stream');
 const hillStreamBanks=meshes.filter(m=>m.metadata?.role==='natural-hill-stream-bank');
 const hillSpec=POISON_RIVER_HILL_STREAM_SPEC,hillX=hillSpec.center.x,hillZ=hillSpec.center.z;
 const channelFloor=samplePoisonRiverHeight(hillX,hillZ),shoulderLeft=samplePoisonRiverHeight(hillX-8,hillZ),shoulderRight=samplePoisonRiverHeight(hillX+8,hillZ),surroundingTerrain=samplePoisonRiverHeight(hillX+40,hillZ);
 const shoulderRise=Math.min(shoulderLeft,shoulderRight)-channelFloor,surroundingRise=Math.min(shoulderLeft,shoulderRight)-surroundingTerrain;
 const hillShapePassed=shoulderRise>=1.2&&surroundingRise>=.8;
 const hillStreamPassed=!!hillStream&&hillStreamBanks.length===2&&hillStream.metadata?.channelCarvedIntoTerrain===true&&hillShapePassed;
 const walkableRamps=meshes.filter(m=>m.metadata?.walkableSurface===true),collidableWalkableRamps=walkableRamps.filter(m=>m.checkCollisions);
 const padA=sampledRange(-42,35,17,13),padB=sampledRange(42,-35,17,13),spawnT=samplePoisonRiverHeight(-22,-59),spawnCT=samplePoisonRiverHeight(22,59);
 const required=['PR west bank access road','PR east bank access road','PR bridge west approach ramp','PR bridge east approach ramp','PR tunnel west approach ramp','PR tunnel east approach ramp','PR west sniper perch access ramp','PR east sniper perch access ramp'];
 const missingConnections=required.filter(name=>!meshes.some(m=>m.name===name));
 const bankEdges=meshes.filter(m=>m.name==='PR river bank retaining edge');
 const crossingZones=[{id:'bridge',z:-44,half:3},{id:'jump',z:0,half:3},{id:'tunnel',z:43,half:3}];
 const blockedBankCrossings=crossingZones.filter(zone=>bankEdges.some(edge=>edge.metadata?.startZ<zone.z+zone.half&&edge.metadata?.endZ>zone.z-zone.half)).map(zone=>zone.id);
 return{heightfield:!!terrain?.metadata?.heightfield,heightfieldSegments:terrain?.metadata?.heightfield?.segments||0,maxGrade:+maxGrade.toFixed(4),gradeLimit:.48,gradePassed:maxGrade<=.48,
 objectivePads:{A:padA,B:padB,maxAllowedSpread:.03,passed:padA.spread<=.03&&padB.spread<=.03},
 spawn:{T:{x:-22,z:-59,height:+spawnT.toFixed(3),minMarkerHeight:+minT.toFixed(3),markerCount:tMarkers},CT:{x:22,z:59,height:+spawnCT.toFixed(3),minMarkerHeight:+minCT.toFixed(3),markerCount:ctMarkers},waterSurface:.05,dryClearance:.2,passed:minT>=.25&&minCT>=.25&&tMarkers===5&&ctMarkers===5},
 forest:{trees:treeCount,canopyInstances:canopyCount,trunkColliders:treeColliders,passed:treeCount===192&&canopyCount===576&&treeColliders===192},
 sky:{exists:!!skybox,passed:!!skybox},
 ramps:{walkableSurfaces:walkableRamps.length,collidableSurfaces:collidableWalkableRamps.length,passed:collidableWalkableRamps.length===0},
 crossings:{missingConnections,blockedBankCrossings,passed:missingConnections.length===0&&blockedBankCrossings.length===0},
 hillStream:{exists:!!hillStream,bankCount:hillStreamBanks.length,channelCarved:!!hillStream?.metadata?.channelCarvedIntoTerrain,channelFloor:+channelFloor.toFixed(3),shoulderLeft:+shoulderLeft.toFixed(3),shoulderRight:+shoulderRight.toFixed(3),shoulderRise:+shoulderRise.toFixed(3),surroundingTerrain:+surroundingTerrain.toFixed(3),surroundingRise:+surroundingRise.toFixed(3),shapePassed:hillShapePassed,passed:hillStreamPassed},
 passed:!!terrain?.metadata?.heightfield&&maxGrade<=.48&&padA.spread<=.03&&padB.spread<=.03&&minT>=.25&&minCT>=.25&&tMarkers===5&&ctMarkers===5&&treeCount===192&&canopyCount===576&&treeColliders===192&&!!skybox&&collidableWalkableRamps.length===0&&missingConnections.length===0&&blockedBankCrossings.length===0&&hillStreamPassed};
}
export function validatePoisonRiverLayout(scene){
 const names=(scene?.meshes||[]).map(m=>m.name),required=['PR terrain','PR toxic river','PR left bridge deck','PR bridge pier','PR right tunnel shell','PR hilltop toxic stream','PR hill stream bank left','PR hill stream bank right','PR container jump stack','PR laboratory main','PR server room main','PR Gazelle service truck cargo body','PR west sniper perch','PR east sniper perch','PR forest west trunk instances','PR forest east trunk instances','PR forest west canopy instances','PR forest east canopy instances','PR ruined building west','PR intact building east','PR T spawn marker','PR CT spawn marker'];
 const missing=required.filter(p=>!names.some(n=>n===p||n.startsWith(p+' '))),geometry=auditPoisonRiverGeometry(scene);
 return{valid:missing.length===0&&geometry.passed,missing,meshCount:(scene?.meshes||[]).filter(m=>m.name.startsWith('PR ')).length,geometry,spec:POISON_RIVER_SPEC};
}
export function buildPoisonRiverMap(B,scene,mobile=false){
 const start=scene.meshes.length;
 const mat=(name,color,roughness=.82,metallic=0)=>{const m=new B.PBRMaterial('PR material '+name,scene);m.albedoColor=B.Color3.FromHexString(color);m.roughness=roughness;m.metallic=metallic;if(!mobile&&m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.16;m.clearCoat.roughness=.38;}return m;};
 // A lightweight textured dusk dome prevents the map from rendering into a black void.
 const sky=B.MeshBuilder.CreateSphere('PR dusk sky',{diameter:360,segments:16},scene);
 const skyTexture=new B.DynamicTexture('PR dusk sky gradient',{width:512,height:256},scene,false);
 const skyContext=skyTexture.getContext(),skyGradient=skyContext.createLinearGradient(0,0,0,256);
 skyGradient.addColorStop(0,'#101a32');skyGradient.addColorStop(.48,'#37384d');skyGradient.addColorStop(.76,'#805747');skyGradient.addColorStop(1,'#c17b53');
 skyContext.fillStyle=skyGradient;skyContext.fillRect(0,0,512,256);skyTexture.update(false);
 const skyMaterial=new B.StandardMaterial('PR dusk sky material',scene);skyMaterial.backFaceCulling=false;skyMaterial.disableLighting=true;skyMaterial.diffuseColor=B.Color3.White();skyMaterial.emissiveColor=B.Color3.White();skyMaterial.diffuseTexture=skyTexture;skyMaterial.emissiveTexture=skyTexture;skyMaterial.specularColor=B.Color3.Black();skyMaterial.fogEnabled=false;skyMaterial.disableDepthWrite=true;
 sky.material=skyMaterial;sky.infiniteDistance=true;sky.isPickable=false;sky.checkCollisions=false;sky.receiveShadows=false;
 const materials={
 ground:mat('continuous sculpted terrain','#ffffff',.98),grass:mat('dark forest foliage','#263b2c',.96),bark:mat('wet tree bark','#493426',.94),
 concrete:mat('industrial concrete','#72766f',.9),concreteDark:mat('ruined concrete','#484e4a',.95),brick:mat('weathered brick','#66564b',.94),
 plaster:mat('aged plaster','#969083',.94),roof:mat('roof','#343a38',.95),steel:mat('steel','#3d4848',.48,.62),
 rust:mat('rust','#80513b',.72,.32),yellow:mat('hazard paint','#c5a345',.58,.18),glass:mat('dark glass','#203b40',.22,.28),
 water:mat('toxic water','#123d35',.88,0),waterGlow:mat('toxic water glow','#397c58',.3,0),sand:mat('path gravel','#565c4d',.98),
 lab:mat('lab clean panels','#a8b0a5',.55,.12),server:mat('server panels','#202d35',.42,.35),truck:mat('service van paint','#89928b',.56,.18),
 black:mat('rubber','#171b1b',.92),collider:mat('invisible collision proxy','#171b1b',1)
 };

 const toxicWater=new B.StandardMaterial('PR toxic water material',scene);toxicWater.diffuseColor=B.Color3.FromHexString('#0b3025');toxicWater.specularColor=B.Color3.FromHexString('#12392c');toxicWater.emissiveColor=B.Color3.FromHexString('#08261b');toxicWater.alpha=1;materials.water=toxicWater;
 const box=(name,x,y,z,w,h,d,material,collide=false)=>{const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y+h/2,z);m.material=material;m.isPickable=true;m.checkCollisions=collide;return m;};
 const ground=(name,x,z,w,d,material,y=0)=>{const m=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);m.position.set(x,y,z);m.material=material;m.isPickable=true;return m;};
 const terrainPath=(name,points,width,material)=>{const positions=[],indices=[];for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],p=points[i],dx=next[0]-prev[0],dz=next[1]-prev[1],length=Math.hypot(dx,dz)||1,px=-dz/length*width/2,pz=dx/length*width/2;for(const side of [-1,1]){const x=p[0]+px*side,z=p[1]+pz*side;positions.push(x,samplePoisonRiverHeight(x,z)+.045,z);}if(i>0){const a=i*2-2,b=i*2-1,c=i*2,d=i*2+1;indices.push(a,c,b,b,c,d);}}const mesh=new B.Mesh(name,scene),normals=[];B.VertexData.ComputeNormals(positions,indices,normals);const vd=new B.VertexData();vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.applyToMesh(mesh,true);mesh.material=material;mesh.checkCollisions=false;mesh.isPickable=true;mesh.receiveShadows=true;mesh.metadata={role:'terrain-following-gravel-road',width};return mesh;};
 const cylinder=(name,x,y,z,diameter,height,material,tessellation=12)=>{const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation},scene);m.position.set(x,y+height/2,z);m.material=material;m.isPickable=true;return m;};
 const ramp=(name,x1,y1,x2,y2,z,width,thickness,material)=>{const length=Math.hypot(x2-x1,y2-y1),angle=Math.atan2(y2-y1,x2-x1),m=B.MeshBuilder.CreateBox(name,{width:length,height:thickness,depth:width},scene);m.position.set((x1+x2)/2,(y1+y2)/2-thickness*.5*Math.cos(angle),z);m.rotation.z=angle;m.material=material;m.checkCollisions=false;m.metadata={role:'walkable-ramp-surface',walkableSurface:true};m.isPickable=true;m.receiveShadows=true;return m;};
 const building=(name,x,z,w,d,h,material,ruined=false,baseY=0)=>{
  const wall=.55,doorWidth=2.8,doorHeight=2.35,sideWidth=(w-doorWidth)/2;
  box(name+' floor slab',x,baseY-.2,z,w,.2,d,materials.concrete,true);
  box(name+' north wall',x,baseY,z-d/2,w,h,wall,material,true);
  box(name+' south wall west segment',x-(doorWidth+sideWidth)/2,baseY,z+d/2,sideWidth,h,wall,material,true);
  box(name+' south wall east segment',x+(doorWidth+sideWidth)/2,baseY,z+d/2,sideWidth,h,wall,material,true);
  box(name+' south wall door lintel',x,baseY+doorHeight,z+d/2,doorWidth,h-doorHeight,wall,material,true);
  box(name+' doorway left frame',x-doorWidth/2,baseY,z+d/2+.12,.16,doorHeight,.18,materials.yellow);
  box(name+' doorway right frame',x+doorWidth/2,baseY,z+d/2+.12,.16,doorHeight,.18,materials.yellow);
  box(name+' doorway header',x,baseY+doorHeight,z+d/2+.12,doorWidth+.16,.16,.18,materials.yellow);
  box(name+' west wall',x-w/2,baseY,z,wall,h,d,material,true);
  if(!ruined)box(name+' east wall',x+w/2,baseY,z,wall,h,d,material,true);
  else{box(name+' broken east pier north',x+w/2,baseY,z-d*.32,wall,h*.72,d*.22,materials.concreteDark,true);box(name+' broken east pier south',x+w/2,baseY,z+d*.31,wall,h*.45,d*.18,materials.concreteDark,true);}
  if(!ruined)box(name+' roof',x,baseY+h,z,w+.8,.45,d+.8,materials.roof);
  for(const offset of [-w*.25,w*.25]){box(name+' facade window frame',x+offset,baseY+h*.52,z+d/2+.29,1.9,1.45,.12,materials.steel);box(name+' facade glass',x+offset,baseY+h*.52+.12,z+d/2+.36,1.45,1.05,.04,materials.glass);box(name+' north facade window frame',x+offset,baseY+h*.52,z-d/2-.29,1.9,1.45,.12,materials.steel);box(name+' north facade glass',x+offset,baseY+h*.52+.12,z-d/2-.36,1.45,1.05,.04,materials.glass);}
  for(const offset of [-d*.25,d*.25]){box(name+' west facade window frame',x-w/2-.29,baseY+h*.52,z+offset,.12,1.45,1.9,materials.steel);box(name+' west facade glass',x-w/2-.36,baseY+h*.52+.12,z+offset,.04,1.05,1.45,materials.glass);if(!ruined){box(name+' east facade window frame',x+w/2+.29,baseY+h*.52,z+offset,.12,1.45,1.9,materials.steel);box(name+' east facade glass',x+w/2+.36,baseY+h*.52+.12,z+offset,.04,1.05,1.45,materials.glass);}}
  return{x,z,width:w,depth:d,height:h,ruined,baseY};
 };
 const terrain=B.MeshBuilder.CreateGround('PR terrain',{width:176,height:132,subdivisions:88,updatable:true},scene);
 const positions=terrain.getVerticesData(B.VertexBuffer.PositionKind),indices=terrain.getIndices(),colors=new Float32Array((positions.length/3)*4);
 for(let i=0,v=0;i<positions.length;i+=3,v++){const x=positions[i],z=positions[i+2],h=samplePoisonRiverHeight(x,z);positions[i+1]=h;const forest=Math.abs(x)>55,slope=Math.abs(samplePoisonRiverHeight(x+.5,z)-samplePoisonRiverHeight(x-.5,z)),rock=clamp01((slope-.12)*2.8),variation=.84+.16*(.5+.5*Math.sin(x*.17+z*.11)*Math.cos(z*.13-x*.09)),base=forest?[.15,.23,.16]:[.25,.29,.22],grey=[.31,.32,.29];colors[v*4]=lerp(base[0],grey[0],rock)*variation;colors[v*4+1]=lerp(base[1],grey[1],rock)*variation;colors[v*4+2]=lerp(base[2],grey[2],rock)*variation;colors[v*4+3]=1;}
 terrain.updateVerticesData(B.VertexBuffer.PositionKind,positions);const normals=new Float32Array(positions.length);B.VertexData.ComputeNormals(positions,indices,normals);terrain.setVerticesData(B.VertexBuffer.NormalKind,normals,true);terrain.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);
 terrain.material=materials.ground;terrain.material.useVertexColors=true;terrain.material.albedoColor=new B.Color3(1,1,1);terrain.checkCollisions=false;terrain.receiveShadows=true;
 terrain.metadata={role:'continuous-heightfield',heightfield:{width:176,depth:132,segments:88,minX:-88,maxX:88,minZ:-66,maxZ:66}};terrain.refreshBoundingInfo(true);
 const water=ground('PR toxic river',0,0,18,124,materials.water,.05);water.material.alpha=1;water.material.emissiveColor=B.Color3.FromHexString('#061d18');water.material.transparencyMode=B.Material.MATERIAL_OPAQUE;water.isPickable=false;materials.waterGlow.emissiveColor=B.Color3.FromHexString('#123c27');
 const glowWest=ground('PR toxic river glow west',-8.78,0,.18,120,materials.waterGlow,.065),glowEast=ground('PR toxic river glow east',8.78,0,.18,120,materials.waterGlow,.065);glowWest.material.alpha=.58;glowEast.material.alpha=.58;
 const bankSegments=[[-62,-47],[-41,-3],[3,40],[46,62]];
 for(const side of [-1,1])for(const [startZ,endZ] of bankSegments){const x=side*9.25,z=(startZ+endZ)/2,bankY=samplePoisonRiverHeight(x,z),wall=box('PR river bank retaining edge',x,bankY,z,.42,.9,endZ-startZ,materials.concreteDark,true);wall.metadata={role:'river-embankment',terrainHeight:bankY,startZ,endZ,side};}
 // Natural raised earth mound with a broad toxic stream cut into its crown.
 // No concrete headwall, pipes, outlets or man-made tunnel portals.
 const hs=POISON_RIVER_HILL_STREAM_SPEC,cx=hs.center.x,cz=hs.center.z;
 // Build a subdivided water ribbon that follows the carved heightfield instead of
 // floating as a flat rectangle above the natural slope at either end of the hill.
 const stream=B.MeshBuilder.CreateGround('PR hilltop toxic stream',{width:hs.water.width,height:hs.water.length,subdivisions:24,updatable:true},scene);
 stream.position.set(cx,0,cz);
 const streamPositions=stream.getVerticesData(B.VertexBuffer.PositionKind);
 for(let i=0;i<streamPositions.length;i+=3){
  const localZ=streamPositions[i+2],worldZ=cz+localZ;
  const centerlineOffset=.65*Math.sin(localZ*.16);
  streamPositions[i]+=centerlineOffset;
  streamPositions[i+1]=samplePoisonRiverHeight(cx+streamPositions[i],worldZ)+hs.water.surfaceOffset;
 }
 stream.updateVerticesData(B.VertexBuffer.PositionKind,streamPositions);
 const streamNormals=new Float32Array(streamPositions.length);
 B.VertexData.ComputeNormals(streamPositions,stream.getIndices(),streamNormals);
 stream.setVerticesData(B.VertexBuffer.NormalKind,streamNormals,true);
 stream.material=materials.water;stream.isPickable=false;stream.checkCollisions=false;stream.receiveShadows=false;
 stream.metadata={role:'toxic-stream-on-natural-hill',channelCarvedIntoTerrain:true,width:hs.water.width,length:hs.water.length,terrainFollowing:true,surfaceOffset:hs.water.surfaceOffset};
 for(const side of ['left','right']){
  const sign=side==='left'?-1:1,offset=sign*(hs.channel.halfWidth+hs.channel.transition*.75);
  const bankPoints=[cz-hs.channel.length/2,cz,cz+hs.channel.length/2].map(z=>[cx+.65*Math.sin((z-cz)*.16)+offset,z]);
  const bank=terrainPath('PR hill stream bank '+side,bankPoints,1.35,materials.grass);
  bank.metadata={role:'natural-hill-stream-bank',side,terrainFollowing:true,meandering:true};
 }
 terrainPath('PR west bank access road',[[-22,-59],[-30,-40],[-38,-20],[-40,0],[-44,20],[-42,43]],4.2,materials.sand);
 terrainPath('PR east bank access road',[[22,59],[30,40],[35,20],[38,0],[42,-15],[42,-22]],4.2,materials.sand);
 // Bridge deck and both terrain-matched approach ramps.
 const bridgeY=1.2;box('PR left bridge deck',0,.8,-44,19.2,.4,5.6,materials.steel,true);
 ramp('PR bridge west approach ramp',-17.2,samplePoisonRiverHeight(-17.2,-44),-9.6,bridgeY,-44,5.6,.28,materials.steel);
 ramp('PR bridge east approach ramp',9.6,bridgeY,17.2,samplePoisonRiverHeight(17.2,-44),-44,5.6,.28,materials.steel);
 for(const z of [-46.55,-41.45])box('PR left bridge rail',0,1.2,z,19.2,.65,.16,materials.yellow);
 for(const x of [-7,7])for(const z of [-47.2,-40.8])box('PR bridge pier',x,-2.35,z,.85,3.15,1.0,materials.concrete,true);
 for(const z of [-47.2,-40.8])box('PR bridge longitudinal girder',0,.2,z,19.2,.6,.42,materials.steel,true);
 for(const x of [-6,0,6])box('PR bridge crossbeam',x,.5,-44,.48,.3,5.2,materials.steel,true);
 // Fully enclosed dry concrete passage beneath the river: a 3.1 m clear interior,
 // continuous floor, two sloped approaches, sealed roof, thick sidewalls and framed portals.
 const tunnelZ=43,tunnelFloor=-3.4,tunnelRoofBottom=-.3,tunnelLength=18.2,tunnelWidth=5.6;
 ramp('PR tunnel west approach ramp',-9,samplePoisonRiverHeight(-9,tunnelZ),-4,tunnelFloor,tunnelZ,tunnelWidth,.3,materials.concrete);
 box('PR right tunnel floor',0,tunnelFloor-.28,tunnelZ,8,.28,tunnelWidth,materials.concrete,true);
 ramp('PR tunnel east approach ramp',4,tunnelFloor,9,samplePoisonRiverHeight(9,tunnelZ),tunnelZ,tunnelWidth,.3,materials.concrete);
 for(const z of [tunnelZ-tunnelWidth/2,tunnelZ+tunnelWidth/2]){
  const wall=box('PR tunnel side wall',0,tunnelFloor,z,tunnelLength,3.1,.48,materials.concrete,true);
  wall.metadata={role:'sealed-concrete-tunnel-wall',crossing:'dry-concrete-passage'};
 }
 const tunnelRoof=box('PR right tunnel shell',0,tunnelRoofBottom,tunnelZ,tunnelLength,.3,tunnelWidth+.48,materials.concrete,true);
 tunnelRoof.metadata={crossing:'dry-concrete-passage',sealedInterior:true,waterSurface:.05,clearHeight:3.1};
 for(const x of [-9.05,9.05]){
  for(const side of [-1,1])box('PR tunnel portal jamb',x,tunnelFloor,tunnelZ+side*2.58,.55,3.1,.55,materials.concrete,true);
  box('PR tunnel portal lintel',x,tunnelRoofBottom,tunnelZ,.55,.55,5.7,materials.concrete,true);
  box('PR tunnel portal hazard stripe',x-.29,-1.55,tunnelZ,.08,2.5,5.35,materials.yellow,false);
 }
 for(const x of [-6,-3,0,3,6]){
  box('PR tunnel ceiling light housing',x,-.48,tunnelZ,.72,.12,.72,materials.steel);
  box('PR tunnel ceiling light',x,-.55,tunnelZ,.48,.035,.48,materials.yellow);
  box('PR tunnel wall guide strip',x,-2.75,tunnelZ-tunnelWidth/2+.27,.9,.12,.08,materials.yellow);
 }
 box('PR tunnel interior drainage channel',0,tunnelFloor+.03,tunnelZ,.55,.06,17.2,materials.concreteDark);

 // Four fixed low-profile plastic cargo cubes form the central zig-zag crossing.
 // The route starts at the centre of the west bank, steps diagonally left to cube 1,
 // then diagonally right across cubes 2–4, and exits diagonally left to the east bank.
 const jumpPlatforms=[
  {id:1,x:-5.4,z:-2.5,material:materials.rust},
  {id:2,x:-1.8,z:2.5,material:materials.steel},
  {id:3,x:1.8,z:-2.5,material:materials.rust},
  {id:4,x:5.4,z:2.5,material:materials.steel}
 ];
 for(const p of jumpPlatforms){
  const cube=box(p.id===1?'PR container jump stack':'PR jump cube '+p.id,p.x,.05,p.z,3.6,1.4,3.6,p.material,true);
  cube.metadata={crossing:'mid-container-jump',platformId:p.id,walkTop:1.45,stationary:true};
  for(const side of [-1,1])box('PR jump cube '+p.id+' corner brace '+side,p.x+side*1.55,.12,p.z+side*1.55,.12,1.48,.12,materials.yellow,false,false);
 }
 box('PR jump launch west',-9,.08,0,1.2,.16,4.8,materials.yellow,false,false);
 box('PR jump landing east',9,.05,0,2.4,1.4,4.8,materials.sand,true,true);
 ramp('PR jump west bank approach ramp',-15,samplePoisonRiverHeight(-15,0),-9.8,.12,0,4.8,.22,materials.sand);
 ramp('PR jump east bank approach ramp',9.8,.12,15,samplePoisonRiverHeight(15,0),0,4.8,.22,materials.sand);
 // 192 trees: shared instanced render geometry and terrain-following collision proxies.
 const treePlacements=[];
 const trees=(label,cx,count,spreadX,spreadZ,seed)=>{let state=seed>>>0;const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
  const trunk=B.MeshBuilder.CreateCylinder('PR forest '+label+' trunk instances',{diameter:1,height:1,tessellation:8},scene);trunk.material=materials.bark;trunk.isPickable=false;trunk.position.y=-1000;trunk.computeWorldMatrix(true);
  const canopy=B.MeshBuilder.CreateCylinder('PR forest '+label+' canopy instances',{height:1,diameterTop:.08,diameterBottom:1,tessellation:mobile?7:9},scene);canopy.convertToFlatShadedMesh();canopy.material=materials.grass;canopy.isPickable=false;canopy.position.y=-1000;canopy.computeWorldMatrix(true);
  const trunkMatrices=[],canopyMatrices=[];
  for(let i=0;i<count;i++){const x=cx+(rand()-.5)*spreadX,z=(rand()-.5)*spreadZ,baseY=samplePoisonRiverHeight(x,z),trunkH=3.2+rand()*2.1,diameter=.34+rand()*.18,yaw=rand()*Math.PI*2;
   const tm=B.Matrix.Compose(new B.Vector3(diameter,trunkH,diameter),B.Quaternion.RotationYawPitchRoll(yaw,0,0),new B.Vector3(x,baseY+trunkH/2+1000,z));trunkMatrices.push(...tm.m);
   const crownScale=.86+rand()*.28,layers=[{diameter:3.1,height:2.1,offset:1.05},{diameter:2.45,height:1.85,offset:2.0},{diameter:1.65,height:1.5,offset:2.85}];
   for(const layer of layers){const size=layer.diameter*crownScale,height=layer.height*crownScale,cm=B.Matrix.Compose(new B.Vector3(size,height,size),B.Quaternion.RotationYawPitchRoll(rand()*Math.PI*2,0,0),new B.Vector3(x+(rand()-.5)*.32,baseY+trunkH+layer.offset+1000,z+(rand()-.5)*.32));canopyMatrices.push(...cm.m);}
   const collider=cylinder('PR forest trunk collider '+label+' '+(i+1),x,baseY,z,diameter,trunkH,materials.collider,8);collider.visibility=0;collider.isPickable=false;collider.checkCollisions=true;treePlacements.push({label,x,z,baseY,trunkH});
  }
  trunk.thinInstanceSetBuffer('matrix',new Float32Array(trunkMatrices),16,true);canopy.thinInstanceSetBuffer('matrix',new Float32Array(canopyMatrices),16,true);trunk.thinInstanceRefreshBoundingInfo(true);canopy.thinInstanceRefreshBoundingInfo(true);
  trunk.metadata={instanceCount:count,sharedGeometry:true,sourceOffsetY:-1000};canopy.metadata={instanceCount:count*3,sharedGeometry:true,sourceOffsetY:-1000};
 };
 trees('west',-69,96,24,116,1337);trees('east',69,96,24,116,7331);scene.metadata=scene.metadata||{};scene.metadata.poisonRiverTreePlacements=treePlacements;
 // A laboratory pad and B server lowland are level over their full footprints.
 ground('PR laboratory apron',-42,35,18,14,materials.concrete,5.22);building('PR laboratory main',-42,35,17,13,6.2,materials.lab,false,5.2);
 for(const x of [-46.5,-37.5])box('PR laboratory interior bench',x,5.2,34,4.2,.92,1.25,materials.steel,true);
 box('PR laboratory interior analysis island',-42,5.2,30.5,3.6,1.0,1.4,materials.concrete,true);
 for(const x of [-48,-46,-38,-36]){cylinder('PR laboratory sample vessel',x,6.12,34,.34,.62,materials.glass,12);cylinder('PR laboratory reagent glow',x,6.12,34,.26,.2,materials.waterGlow,12);}
 for(const [x,z] of [[-53,28],[-53,35],[-53,42],[-29,29],[-29,38]]){const y=samplePoisonRiverHeight(x,z);cylinder('PR laboratory chemical tank',x,y,z,2.8,4.5,materials.steel,16);cylinder('PR laboratory tank hazard band',x,y+2.55,z,2.9,.16,materials.yellow,16);cylinder('PR laboratory tank cap',x,y+4.5,z,1.3,.35,materials.yellow,16);}
 for(const [x,z] of [[-51,47],[-47,47],[-33,47],[-29,47]])cylinder('PR laboratory chemical barrel',x,samplePoisonRiverHeight(x,z),z,.8,1.2,materials.rust,12);
 for(const x of [-54,-28])box('PR laboratory pipe rack',x,samplePoisonRiverHeight(x,35),35,.32,3.8,12,materials.yellow);
 ground('PR server lowland',42,-35,18,14,materials.concreteDark,-1.33);building('PR server room main',42,-35,17,13,5.2,materials.server,false,-1.35);
 for(let i=0;i<6;i++){const x=36+(i%3)*3.1,z=-38+Math.floor(i/3)*5.1;box('PR server rack',x,-1.35,z,1.05,3.5,1.2,materials.server);for(let j=0;j<5;j++)box('PR server status LED',x-.52,-.15+j*.38,z,.045,.07,.045,materials.waterGlow);}
 // Terrain-aligned Gazelle-style service van.
 const vanY=samplePoisonRiverHeight(25,-19);box('PR Gazelle service truck cargo body',25,vanY+.35,-19,5.4,2.7,3.1,materials.truck);box('PR Gazelle service truck cab',25,vanY+.35,-22.2,2.5,2.35,2.7,materials.truck);box('PR Gazelle windshield',25,vanY+1.75,-23.58,2,1.1,.04,materials.glass);box('PR Gazelle front grille',25,vanY+1.05,-23.62,1.25,.48,.08,materials.steel);for(const x of [24.1,25.9])box('PR Gazelle headlight',x,vanY+1.35,-23.66,.34,.26,.08,materials.yellow);for(const x of [23.62,26.38])box('PR Gazelle side mirror',x,vanY+1.95,-22.7,.16,.18,.4,materials.steel);for(const z of [-20.58,-17.42])box('PR Gazelle cargo hazard stripe',25,vanY+1.25,z,5.1,.14,.06,materials.yellow);
 for(const x of [23.2,26.8])for(const z of [-23,-17.2]){const wheel=B.MeshBuilder.CreateCylinder('PR Gazelle wheel',{diameter:.88,height:.4,tessellation:12},scene);wheel.position.set(x,vanY+.44,z);wheel.rotation.z=Math.PI/2;wheel.material=materials.black;wheel.isPickable=false;}
 // Two authored AWP nests: elevated concrete firing rooms with real access ramps,
 // slit windows, parapets, structural supports and partial roofs.
 const sniperNest=(label,x,z,baseY,material,approachX)=>{
  const width=9.2,depth=9.2,wall=.48,floorTop=baseY+.5;
  ramp('PR '+label+' access ramp',approachX,samplePoisonRiverHeight(approachX,z),x-5.2,baseY,z,3.8,.32,materials.concrete);
  box('PR '+label+' access landing',x-5.1,baseY,z,2.2,.5,3.8,materials.concrete,true);
  box('PR '+label+' platform',x,baseY,z,width,.5,depth,materials.concrete,true);
  for(const side of [-1,1]){
   box('PR '+label+' rear support '+side,x+side*3.8,floorTop,z-3.8,.55,3.1,.55,materials.concrete,true);
   box('PR '+label+' front support '+side,x+side*3.8,floorTop,z+3.8,.55,3.1,.55,materials.concrete,true);
   box('PR '+label+' side wall '+side,x+side*4.35,floorTop,z,.48,3.1,depth,material,true);
  }
  box('PR '+label+' rear wall',x,floorTop,z-4.35,width,3.1,.48,material,true);
  box('PR '+label+' firing slit left',x-3.1,floorTop,z+4.35,3.0,3.1,.48,material,true);
  box('PR '+label+' firing slit right',x+3.1,floorTop,z+4.35,3.0,3.1,.48,material,true);
  box('PR '+label+' firing slit lintel',x,floorTop+2.62,z+4.35,3.2,.48,.48,material,true);
  box('PR '+label+' firing sill',x,floorTop,z+4.35,3.2,.32,.48,materials.concrete,true);
  box('PR '+label+' partial roof',x,floorTop+3.1,z-2.15,width,.38,4.7,materials.roof,true);
  box('PR '+label+' interior firing bench',x,floorTop+.82,z+1.8,3.2,.18,1.0,materials.steel,true);
  box('PR '+label+' exterior parapet',x,floorTop,z+4.8,width,.95,.45,materials.concrete,true);
  return true;
 };
 sniperNest('west sniper perch',-28,-12,7.9,materials.steel,-42);
 sniperNest('east sniper perch',28,13,3.6,materials.rust,42);
 // Intact and ruined structures rest on locally levelled terrain pads.
 building('PR ruined building west',-48,-28,14,12,7.5,materials.brick,true,baseTerrainHeight(-48));building('PR intact building east',49,27,15,13,7,materials.plaster,false,baseTerrainHeight(49));building('PR ruined pump house east',48,-3,12,10,5.4,materials.concreteDark,true,baseTerrainHeight(48));building('PR intact guard house west',-48,5,12,10,5.2,materials.brick,false,baseTerrainHeight(-48));
 // Industrial clutter and cable runs follow sampled ground height.
 for(const [x,z] of [[-22,-28],[-25,-24],[22,27],[26,30]]){const y=samplePoisonRiverHeight(x,z);cylinder('PR industrial drum',x,y,z,1.1,1.35,materials.rust,12);cylinder('PR drum lid',x,y+1.35,z,.88,.12,materials.yellow,12);}
 for(const side of [-1,1])for(let z=-54;z<=54;z+=12){const x=side*24,y=samplePoisonRiverHeight(x,z);box('PR cable conduit',x,y+.35,z,.18,.25,12,materials.steel);box('PR pipe support',x,y+.05,z,.5,.3,.5,materials.rust);}
 // Dry opposite-end spawn groups with five explicit markers per team.
 const spawnGroups=[{team:'T',x:-22,z:-59,material:materials.rust},{team:'CT',x:22,z:59,material:materials.lab}],spawnOffsets=[[0,0],[-3.2,-2.2],[3.2,-2.2],[-3.2,2.2],[3.2,2.2]];
 for(const g of spawnGroups){for(const side of [-1,1]){const bx=g.x+side*5.7,by=samplePoisonRiverHeight(bx,g.z);box('PR '+g.team+' base barricade',bx,by+.05,g.z,.45,1.7,7.6,materials.steel,true);}
  for(let i=0;i<spawnOffsets.length;i++){const [dx,dz]=spawnOffsets[i],x=g.x+dx,z=g.z+dz,y=samplePoisonRiverHeight(x,z),m=B.MeshBuilder.CreateCylinder('PR '+g.team+' spawn marker '+(i+1),{diameter:.8,height:.12,tessellation:16},scene);m.position.set(x,y+.11,z);m.material=materials.yellow;m.isPickable=true;m.metadata={team:g.team,spawnIndex:i+1,groundHeight:y};}
 }
 const routeMarkers=[['PR route T to left bridge',-7,.7,-51],['PR route left bridge to A',-15,samplePoisonRiverHeight(-15,20)+.5,20],['PR route T to right tunnel',7,.7,-50],['PR route right tunnel to B',17,samplePoisonRiverHeight(17,20)+.5,20],['PR route MID jump',0,6.2,0],['PR route CT to A',-25,samplePoisonRiverHeight(-25,51)+.5,51],['PR route B to east sniper',28,4.3,13]];
 for(const [name,x,y,z] of routeMarkers){const m=B.MeshBuilder.CreateSphere(name,{diameter:.35,segments:6},scene);m.position.set(x,y,z);m.material=materials.yellow;m.isPickable=true;}
 const meshes=scene.meshes.slice(start);
 // The authored layout is built in its design coordinate frame, then the entire
 // level is rotated 90° around Y so the river runs horizontally east-to-west.
 const mapRoot=new B.TransformNode('PR horizontal map root',scene);
 for(const mesh of meshes)mesh.parent=mapRoot;
 mapRoot.rotation.y=Math.PI/2;mapRoot.computeWorldMatrix(true);
 for(const mesh of meshes)mesh.computeWorldMatrix(true);
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiver=POISON_RIVER_SPEC;
 scene.metadata.poisonRiverOrientation={axis:'east-west',rotationDegrees:90,root:'PR horizontal map root'};
 return{...validatePoisonRiverLayout(scene),mapId:POISON_RIVER_SPEC.id,terrainBands:{westHigh:5.2,eastLow:-1.35,riverBed:-2.35},forests:{west:96,east:96,total:192,instanced:true},crossings:POISON_RIVER_SPEC.crossings.map(x=>x.id),objectives:['A laboratory','B server room'],prototype:false,runtimeIntegrated:true};
}
