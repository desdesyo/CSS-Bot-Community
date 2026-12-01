/**
 * Poison River — shared Babylon.js geometry builder for the playable runtime and visual workbench.
 */
export const POISON_RIVER_SPEC = Object.freeze({
  id:'poison-river',version:2,
  bounds:Object.freeze({width:176,depth:132}),
  objectives:Object.freeze({A:Object.freeze({name:'LABORATORY',elevation:5.2,side:'west-bank'}),B:Object.freeze({name:'SERVER ROOM',elevation:-1.35,side:'east-bank'})}),
  river:Object.freeze({width:18,depth:2.4,crossingRisk:'high',waterSurface:.05,riverBed:-2.35,damage:Object.freeze({perSecond:null,intervalMs:null,status:'pending-balance'})}),
  crossings:Object.freeze([Object.freeze({id:'left-bridge',type:'bridge'}),Object.freeze({id:'right-underwater-tunnel',type:'underwater-tunnel'}),Object.freeze({id:'mid-container-jump',type:'high-risk-jump'})]),
  sniperPositions:Object.freeze([Object.freeze({id:'west-high',bank:'west',elevation:8.4}),Object.freeze({id:'east-low',bank:'east',elevation:4.1})]),
  spawnAnchors:Object.freeze({T:Object.freeze({x:-22,z:-59}),CT:Object.freeze({x:22,z:59})}),
  forestTreeCount:192,status:'runtime-integrated-preview'
});
const HEIGHT_PROFILE=Object.freeze([[-88,3],[-68,4],[-54,4.9],[-42,5.2],[-28,5.2],[-9,-.8],[0,-2.35],[9,-.8],[12,-.1],[22,.35],[30,-.6],[42,-1.35],[54,-1.1],[68,-.5],[88,.2]]);
const clamp01=v=>Math.max(0,Math.min(1,v)),smooth01=v=>{const t=clamp01(v);return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
function baseTerrainHeight(x){if(x<=HEIGHT_PROFILE[0][0])return HEIGHT_PROFILE[0][1];for(let i=1;i<HEIGHT_PROFILE.length;i++){const [x1,h1]=HEIGHT_PROFILE[i],[x0,h0]=HEIGHT_PROFILE[i-1];if(x<=x1)return lerp(h0,h1,smooth01((x-x0)/(x1-x0)));}return HEIGHT_PROFILE.at(-1)[1];}
function rectBlend(x,z,cx,cz,halfWidth,halfDepth,blend){return (1-smooth01((Math.abs(x-cx)-halfWidth)/blend))*(1-smooth01((Math.abs(z-cz)-halfDepth)/blend));}
const PAD_DEFINITIONS=[
{x:-42,z:35,halfWidth:8.5,halfDepth:6.5,blend:3,height:5.2},
{x:42,z:-35,halfWidth:8.5,halfDepth:6.5,blend:3,height:-1.35},
{x:22,z:59,halfWidth:5.5,halfDepth:4.5,blend:8,height:.35},
{x:-48,z:-28,halfWidth:7,halfDepth:6,blend:6,height:baseTerrainHeight(-48)},
{x:49,z:27,halfWidth:7.5,halfDepth:6.5,blend:6,height:baseTerrainHeight(49)},
{x:48,z:-3,halfWidth:6,halfDepth:5,blend:6,height:baseTerrainHeight(48)},
{x:-48,z:5,halfWidth:6,halfDepth:5,blend:6,height:baseTerrainHeight(-48)}
];
export function samplePoisonRiverHeight(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
 let height=baseTerrainHeight(x),strongestPad=0;
 for(const pad of PAD_DEFINITIONS){const weight=rectBlend(x,z,pad.x,pad.z,pad.halfWidth,pad.halfDepth,pad.blend);if(weight>0)height=lerp(height,pad.height,weight);strongestPad=Math.max(strongestPad,weight);}
 const outsideRiver=smooth01((Math.abs(x)-10)/8),undulation=.045*Math.sin(z*.075)*Math.cos(x*.047)*outsideRiver*(1-strongestPad);
 const landform=(cx,cz,radius,amplitude)=>amplitude*(1-smooth01(Math.hypot(x-cx,z-cz)/radius));
 return height+undulation+landform(-70,20,20,3.0)+landform(70,-20,18,2.8)+landform(-70,-38,16,-1.8)+landform(70,38,16,-1.5);
}

/** Walkable surface height, including the raised bridge and submerged tunnel ramps. */
export const POISON_RIVER_JUMP_PLATFORMS=Object.freeze([
 Object.freeze({id:'cube-1',x:-5.4,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:2.25}),
 Object.freeze({id:'cube-2',x:-1.8,z:2.5,halfWidth:1.8,halfDepth:1.8,top:2.25}),
 Object.freeze({id:'cube-3',x:1.8,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:2.25}),
 Object.freeze({id:'cube-4',x:5.4,z:2.5,halfWidth:1.8,halfDepth:1.8,top:2.25})
]);
export const POISON_RIVER_JUMP_PHYSICS=Object.freeze({velocity:9.8,gravity:20,airSpeed:6.4});
const POISON_RIVER_WALK_RAMPS=Object.freeze([
 {id:'bridge-west',x1:-17.2,x2:-9.6,y1:samplePoisonRiverHeight(-17.2,-44),y2:1.2,z:-44,width:5.6},
 {id:'bridge-east',x1:9.6,x2:17.2,y1:1.2,y2:samplePoisonRiverHeight(17.2,-44),z:-44,width:5.6},
 {id:'tunnel-west',x1:-9,x2:-4,y1:samplePoisonRiverHeight(-9,43),y2:-2.9,z:43,width:4.8},
 {id:'tunnel-east',x1:4,x2:9,y1:-2.9,y2:samplePoisonRiverHeight(9,43),z:43,width:4.8},
 {id:'jump-west-bank',x1:-15,x2:-9.6,y1:samplePoisonRiverHeight(-15,0),y2:.24,z:0,width:4.8},
 {id:'jump-east-bank',x1:10.2,x2:15,y1:1.45,y2:samplePoisonRiverHeight(15,0),z:0,width:4.8},
 {id:'sniper-west',x1:-40,x2:-31.75,y1:samplePoisonRiverHeight(-40,-12),y2:8.4,z:-12,width:3.4},
 {id:'sniper-east',x1:40,x2:31.75,y1:samplePoisonRiverHeight(40,13),y2:4.1,z:13,width:3.4}
]);
export function samplePoisonRiverWalkHeight(x,z){
 const terrain=samplePoisonRiverHeight(x,z);
 if(!Number.isFinite(terrain))return NaN;
 if(Math.abs(z-43)<=2.36&&Math.abs(x)<=4)return -2.9;
 if(Math.abs(x+9)<=.56&&Math.abs(z)<=2.36)return .24;
 if(Math.abs(x-9)<=1.18&&Math.abs(z)<=2.32)return 1.45;
 if(Math.abs(x+28)<=3.75&&Math.abs(z+12)<=4)return 8.4;
 if(Math.abs(x-28)<=3.75&&Math.abs(z-13)<=4)return 4.1;
 for(const platform of POISON_RIVER_JUMP_PLATFORMS){
  if(Math.abs(x-platform.x)<=platform.halfWidth-.08&&Math.abs(z-platform.z)<=platform.halfDepth-.08)return platform.top;
 }
 for(const ramp of POISON_RIVER_WALK_RAMPS){
  const t=(x-ramp.x1)/(ramp.x2-ramp.x1);
  if(t>=0&&t<=1&&Math.abs(z-ramp.z)<=ramp.width/2-.04)return lerp(ramp.y1,ramp.y2,t);
 }
 return terrain;
}
function sampledRange(x0,z0,width,depth){let min=Infinity,max=-Infinity;for(let x=x0-width/2;x<=x0+width/2+.001;x+=1)for(let z=z0-depth/2;z<=z0+depth/2+.001;z+=1){const h=samplePoisonRiverHeight(x,z);min=Math.min(min,h);max=Math.max(max,h);}return{min,max,spread:max-min};}
export function auditPoisonRiverGeometry(scene){
 const meshes=scene?.meshes||[],terrain=meshes.find(m=>m.name==='PR terrain');let maxGrade=0;
 for(let x=-87;x<=87;x+=2)for(let z=-65;z<=65;z+=2){const dx=(samplePoisonRiverHeight(x+1,z)-samplePoisonRiverHeight(x-1,z))/2,dz=(samplePoisonRiverHeight(x,z+1)-samplePoisonRiverHeight(x,z-1))/2;maxGrade=Math.max(maxGrade,Math.hypot(dx,dz));}
 const markers=meshes.filter(m=>m.name.startsWith('PR T spawn marker')||m.name.startsWith('PR CT spawn marker'));
 const tGroup=markers.filter(m=>m.name.startsWith('PR T spawn marker')),ctGroup=markers.filter(m=>m.name.startsWith('PR CT spawn marker'));
 const tMarkers=tGroup.length,ctMarkers=ctGroup.length,minT=tGroup.length?Math.min(...tGroup.map(m=>m.metadata?.groundHeight??-Infinity)):-Infinity,minCT=ctGroup.length?Math.min(...ctGroup.map(m=>m.metadata?.groundHeight??-Infinity)):-Infinity;
 const treeColliders=meshes.filter(m=>m.name.startsWith('PR forest trunk collider')).length;
 const trunks=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('trunk instances')),canopies=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('canopy instances'));
 const treeCount=trunks.reduce((n,m)=>n+(m.metadata?.instanceCount||0),0),canopyCount=canopies.reduce((n,m)=>n+(m.metadata?.instanceCount||0),0);
 const padA=sampledRange(-42,35,17,13),padB=sampledRange(42,-35,17,13),spawnT=samplePoisonRiverHeight(-22,-59),spawnCT=samplePoisonRiverHeight(22,59);
 const required=['PR west bank access road','PR east bank access road','PR bridge west approach ramp','PR bridge east approach ramp','PR tunnel west approach ramp','PR tunnel east approach ramp','PR west sniper access ramp','PR east sniper access ramp'];
 const missingConnections=required.filter(name=>!meshes.some(m=>m.name===name));
 const bankEdges=meshes.filter(m=>m.name==='PR river bank retaining edge');
 const crossingZones=[{id:'bridge',z:-44,half:3},{id:'jump',z:0,half:3},{id:'tunnel',z:43,half:3}];
 const blockedBankCrossings=crossingZones.filter(zone=>bankEdges.some(edge=>edge.metadata?.startZ<zone.z+zone.half&&edge.metadata?.endZ>zone.z-zone.half)).map(zone=>zone.id);
 const rampMeshes=meshes.filter(m=>/ramp/i.test(m.name));
 const rampSamples=POISON_RIVER_WALK_RAMPS.map(ramp=>{const x=(ramp.x1+ramp.x2)/2,expected=lerp(ramp.y1,ramp.y2,.5),actual=samplePoisonRiverWalkHeight(x,ramp.z);return{id:ramp.id,expected:+expected.toFixed(3),actual:+actual.toFixed(3),passed:Math.abs(expected-actual)<.02};});
 const tunnelRoofMeshes=meshes.filter(m=>m.metadata?.role==='tunnel-roof'),tunnelSideWalls=meshes.filter(m=>m.metadata?.role==='tunnel-side-wall'),tunnelPortalLintels=meshes.filter(m=>m.metadata?.role==='tunnel-portal-lintel'),tunnelPortalJambs=meshes.filter(m=>m.metadata?.role==='tunnel-portal-jamb');
 const tunnelRoof={roofPanels:tunnelRoofMeshes.length,sideWalls:tunnelSideWalls.length,portalLintels:tunnelPortalLintels.length,portalJambs:tunnelPortalJambs.length,clearance:2.325,passed:tunnelRoofMeshes.length===3&&tunnelSideWalls.length===2&&tunnelPortalLintels.length===2&&tunnelPortalJambs.length===4&&[...tunnelRoofMeshes,...tunnelSideWalls,...tunnelPortalLintels,...tunnelPortalJambs].every(m=>m.checkCollisions===true)};
 const waterMesh=meshes.find(m=>m.name==='PR toxic river'),waterColor=waterMesh?.material?.diffuseColor;
 const waterBrightness=waterColor?.r*.2126+waterColor?.g*.7152+waterColor?.b*.0722;
 const water={present:!!waterMesh,brightness:Number.isFinite(waterBrightness)?+waterBrightness.toFixed(3):null,passed:!!waterMesh&&Number.isFinite(waterBrightness)&&waterBrightness>.12};
 const skyMesh=meshes.find(m=>m.name==='PR dusk sky atmosphere');
 const sky={present:!!skyMesh,collidable:!!skyMesh?.checkCollisions,gradientTexture:!!skyMesh?.material?.emissiveTexture,passed:!!skyMesh&&!skyMesh.checkCollisions&&!!skyMesh.material?.emissiveTexture};
 const jumpCubeMeshes=meshes.filter(m=>m.metadata?.role==='fixed-plastic-jump-cube');
 const jumpCubes={expected:4,count:jumpCubeMeshes.length,allPlastic:jumpCubeMeshes.every(m=>String(m.material?.name||'').includes('plastic safety')),allStationary:jumpCubeMeshes.every(m=>m.metadata?.stationary===true&&m.metadata?.walkTop===2.25),passed:jumpCubeMeshes.length===4&&jumpCubeMeshes.every(m=>String(m.material?.name||'').includes('plastic safety')&&m.metadata?.stationary===true&&m.metadata?.walkTop===2.25)};
 const ramps={expected:POISON_RIVER_WALK_RAMPS.length,meshes:rampMeshes.length,collidable:rampMeshes.filter(m=>m.checkCollisions).length,samples:rampSamples,passed:rampMeshes.length===POISON_RIVER_WALK_RAMPS.length&&rampMeshes.every(m=>!m.checkCollisions)&&rampSamples.every(s=>s.passed)};
 const sniperPlatformMeshes=meshes.filter(m=>m.name==='PR west sniper perch platform'||m.name==='PR east sniper perch platform');
 const sniperPlatforms={expected:2,meshes:sniperPlatformMeshes.length,collidable:sniperPlatformMeshes.filter(m=>m.checkCollisions).length,
  westHeight:samplePoisonRiverWalkHeight(-31.5,-12),eastHeight:samplePoisonRiverWalkHeight(31.5,13),
  passed:sniperPlatformMeshes.length===2&&sniperPlatformMeshes.every(m=>!m.checkCollisions)&&samplePoisonRiverWalkHeight(-31.5,-12)===8.4&&samplePoisonRiverWalkHeight(31.5,13)===4.1};
 return{heightfield:!!terrain?.metadata?.heightfield,heightfieldSegments:terrain?.metadata?.heightfield?.segments||0,maxGrade:+maxGrade.toFixed(4),gradeLimit:.48,gradePassed:maxGrade<=.48,
 objectivePads:{A:padA,B:padB,maxAllowedSpread:.03,passed:padA.spread<=.03&&padB.spread<=.03},
 spawn:{T:{x:-22,z:-59,height:+spawnT.toFixed(3),minMarkerHeight:+minT.toFixed(3),markerCount:tMarkers},CT:{x:22,z:59,height:+spawnCT.toFixed(3),minMarkerHeight:+minCT.toFixed(3),markerCount:ctMarkers},waterSurface:.05,dryClearance:.2,passed:minT>=.25&&minCT>=.25&&tMarkers===5&&ctMarkers===5},
 forest:{trees:treeCount,canopyInstances:canopyCount,trunkColliders:treeColliders,passed:treeCount===192&&canopyCount===576&&treeColliders===192},
 crossings:{missingConnections,blockedBankCrossings,passed:missingConnections.length===0&&blockedBankCrossings.length===0},
 ramps,sniperPlatforms,sky,jumpCubes,water,tunnelRoof,
 passed:!!terrain?.metadata?.heightfield&&maxGrade<=.48&&padA.spread<=.03&&padB.spread<=.03&&minT>=.25&&minCT>=.25&&tMarkers===5&&ctMarkers===5&&treeCount===192&&canopyCount===576&&treeColliders===192&&missingConnections.length===0&&blockedBankCrossings.length===0&&ramps.passed&&sniperPlatforms.passed&&sky.passed&&jumpCubes.passed&&water.passed&&tunnelRoof.passed};
}
export function validatePoisonRiverLayout(scene){
 const names=(scene?.meshes||[]).map(m=>m.name),required=['PR terrain','PR toxic river','PR left bridge deck','PR bridge pier','PR right tunnel shell','PR plastic jump cube','PR dusk sky atmosphere','PR toxic river','PR laboratory main','PR server room main','PR Gazelle service truck cargo body','PR west sniper perch','PR east sniper perch','PR forest west trunk instances','PR forest east trunk instances','PR forest west canopy instances','PR forest east canopy instances','PR ruined building west','PR intact building east','PR T spawn marker','PR CT spawn marker'];
 const missing=required.filter(p=>!names.some(n=>n===p||n.startsWith(p+' '))),geometry=auditPoisonRiverGeometry(scene);
 return{valid:missing.length===0&&geometry.passed,missing,meshCount:(scene?.meshes||[]).filter(m=>m.name.startsWith('PR ')).length,geometry,spec:POISON_RIVER_SPEC};
}
function createPoisonRiverSky(B,scene){
 const sky=B.MeshBuilder.CreateSphere('PR dusk sky atmosphere',{diameter:420,segments:32,sideOrientation:B.Mesh.BACKSIDE},scene);
 const texture=new B.DynamicTexture('PR dusk sky gradient',{width:512,height:256},scene,false),ctx=texture.getContext();
 const gradient=ctx.createLinearGradient(0,0,0,256);
 gradient.addColorStop(0,'#07112b');gradient.addColorStop(.28,'#1a2342');gradient.addColorStop(.43,'#57445a');gradient.addColorStop(.50,'#b66c4b');gradient.addColorStop(.56,'#d18a5a');gradient.addColorStop(.68,'#263047');gradient.addColorStop(1,'#071321');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256);texture.update();
 texture.wrapU=B.Texture.CLAMP_ADDRESSMODE;texture.wrapV=B.Texture.CLAMP_ADDRESSMODE;
 const material=new B.StandardMaterial('PR dusk sky material',scene);
 material.disableLighting=true;material.backFaceCulling=false;material.diffuseColor=new B.Color3(0,0,0);material.emissiveColor=new B.Color3(1,1,1);material.emissiveTexture=texture;material.specularColor=new B.Color3(0,0,0);
 sky.material=material;sky.infiniteDistance=true;sky.isPickable=false;sky.checkCollisions=false;sky.applyFog=false;sky.renderingGroupId=0;sky.alwaysSelectAsActiveMesh=true;sky.metadata={role:'sky',gradientTexture:true};
 scene.clearColor=new B.Color4(.025,.035,.07,1);
 return sky;
}
export function buildPoisonRiverMap(B,scene,mobile=false){
 const start=scene.meshes.length;
 createPoisonRiverSky(B,scene);
 const mat=(name,color,roughness=.82,metallic=0)=>{const m=new B.PBRMaterial('PR material '+name,scene);m.albedoColor=B.Color3.FromHexString(color);m.roughness=roughness;m.metallic=metallic;if(!mobile&&m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.16;m.clearCoat.roughness=.38;}return m;};
 const materials={
 ground:mat('continuous sculpted terrain','#ffffff',.98),grass:mat('dark forest foliage','#263b2c',.96),bark:mat('wet tree bark','#493426',.94),
 concrete:mat('industrial concrete','#72766f',.9),concreteDark:mat('ruined concrete','#484e4a',.95),brick:mat('weathered brick','#66564b',.94),
 plaster:mat('aged plaster','#969083',.94),roof:mat('roof','#343a38',.95),steel:mat('steel','#3d4848',.48,.62),
 rust:mat('rust','#80513b',.72,.32),yellow:mat('hazard paint','#c5a345',.58,.18),glass:mat('dark glass','#203b40',.22,.28),
 water:mat('toxic water','#123d35',.88,0),waterGlow:mat('toxic water glow','#397c58',.3,0),sand:mat('path gravel','#565c4d',.98),
 lab:mat('lab clean panels','#a8b0a5',.55,.12),server:mat('server panels','#202d35',.42,.35),truck:mat('service van paint','#89928b',.56,.18),
 plasticBlue:mat('plastic safety blue','#1679bd',.32,.02),plasticOrange:mat('plastic safety orange','#d86c2e',.34,.02),plasticGreen:mat('plastic safety green','#3d9b63',.34,.02),plasticYellow:mat('plastic safety yellow','#d9b936',.32,.02),
 black:mat('rubber','#171b1b',.92),collider:mat('invisible collision proxy','#171b1b',1)
 };
 const toxicWater=new B.StandardMaterial('PR toxic water material',scene);toxicWater.diffuseColor=B.Color3.FromHexString('#0b3826');toxicWater.specularColor=B.Color3.FromHexString('#3c7754');toxicWater.emissiveColor=B.Color3.FromHexString('#082619');toxicWater.specularPower=72;toxicWater.alpha=1;materials.water=toxicWater;
 const box=(name,x,y,z,w,h,d,material,collide=false)=>{const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y+h/2,z);m.material=material;m.isPickable=true;m.checkCollisions=collide;return m;};
 const ground=(name,x,z,w,d,material,y=0)=>{const m=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);m.position.set(x,y,z);m.material=material;m.isPickable=true;return m;};
 const terrainPath=(name,points,width,material)=>{const positions=[],indices=[];for(let i=0;i<points.length;i++){const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)],p=points[i],dx=next[0]-prev[0],dz=next[1]-prev[1],length=Math.hypot(dx,dz)||1,px=-dz/length*width/2,pz=dx/length*width/2;for(const side of [-1,1]){const x=p[0]+px*side,z=p[1]+pz*side;positions.push(x,samplePoisonRiverHeight(x,z)+.045,z);}if(i>0){const a=i*2-2,b=i*2-1,c=i*2,d=i*2+1;indices.push(a,c,b,b,c,d);}}const mesh=new B.Mesh(name,scene),normals=[];B.VertexData.ComputeNormals(positions,indices,normals);const vd=new B.VertexData();vd.positions=positions;vd.indices=indices;vd.normals=normals;vd.applyToMesh(mesh,true);mesh.material=material;mesh.checkCollisions=false;mesh.isPickable=true;mesh.receiveShadows=true;mesh.metadata={role:'terrain-following-gravel-road',width};return mesh;};
 const cylinder=(name,x,y,z,diameter,height,material,tessellation=12)=>{const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation},scene);m.position.set(x,y+height/2,z);m.material=material;m.isPickable=true;return m;};
 const ramp=(name,x1,y1,x2,y2,z,width,thickness,material)=>{const length=Math.hypot(x2-x1,y2-y1),angle=Math.atan2(y2-y1,x2-x1),m=B.MeshBuilder.CreateBox(name,{width:length,height:thickness,depth:width},scene);m.position.set((x1+x2)/2,(y1+y2)/2-thickness*.5*Math.cos(angle),z);m.rotation.z=angle;m.material=material;m.checkCollisions=false;m.metadata={...(m.metadata||{}),walkableRamp:true,walkSurface:'samplePoisonRiverWalkHeight'};m.isPickable=true;m.receiveShadows=true;return m;};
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
 const bankSegments=[[-62,-47],[-41,-3],[3,40],[46,62 ]];
 for(const side of [-1,1])for(const [startZ,endZ] of bankSegments){const x=side*9.25,z=(startZ+endZ)/2,bankY=samplePoisonRiverHeight(x,z),wall=box('PR river bank retaining edge',x,bankY,z,.42,.9,endZ-startZ,materials.concreteDark,true);wall.metadata={role:'river-embankment',terrainHeight:bankY,startZ,endZ,side};}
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
 // Submerged tunnel: floor ramps, flat center, continuous side walls and a roof below water level.
 const tunnelZ=43,tunnelFloor=-2.9;
 ramp('PR tunnel west approach ramp',-9,samplePoisonRiverHeight(-9,tunnelZ),-4,tunnelFloor,tunnelZ,4.8,.24,materials.concrete);
 box('PR right tunnel floor',0,tunnelFloor-.12,tunnelZ,8,.24,4.8,materials.concrete,true);
 ramp('PR tunnel east approach ramp',4,tunnelFloor,9,samplePoisonRiverHeight(9,tunnelZ),tunnelZ,4.8,.24,materials.concrete);
 for(const z of [40.55,45.45]){const wall=box('PR tunnel side wall',0,tunnelFloor+1.1625,z,8,2.325,.38,materials.concrete,true);wall.metadata={role:'tunnel-side-wall',crossing:'underwater-tunnel',clearance:2.325};}
 const tunnelRoof=box('PR right tunnel shell',0,tunnelFloor+2.45,tunnelZ,8,.25,4.8,materials.concrete,true);tunnelRoof.metadata={role:'tunnel-roof',crossing:'underwater-tunnel',sealedInterior:true,clearance:2.325,waterSurface:.05};
 const westRoof=ramp('PR tunnel west roof panel',-9,samplePoisonRiverHeight(-9,tunnelZ)+2.575,-4,tunnelFloor+2.575,tunnelZ,4.8,.25,materials.concrete);westRoof.checkCollisions=true;westRoof.metadata={role:'tunnel-roof',crossing:'underwater-tunnel',clearance:2.325,section:'west'};
 const eastRoof=ramp('PR tunnel east roof panel',4,tunnelFloor+2.575,9,samplePoisonRiverHeight(9,tunnelZ)+2.575,tunnelZ,4.8,.25,materials.concrete);eastRoof.checkCollisions=true;eastRoof.metadata={role:'tunnel-roof',crossing:'underwater-tunnel',clearance:2.325,section:'east'};
 for(const x of [-8.9,8.9]){const floorAt=samplePoisonRiverHeight(x,tunnelZ),portalCenterY=floorAt+1.1625;for(const z of [41.0,45.0]){const jamb=box('PR tunnel portal jamb',x,portalCenterY,z,.25,2.325,.25,materials.yellow,true);jamb.metadata={role:'tunnel-portal-jamb',crossing:'underwater-tunnel'};}const lintel=box('PR tunnel portal lintel',x,floorAt+2.45,tunnelZ,.25,.25,4.8,materials.yellow,true);lintel.metadata={role:'tunnel-portal-lintel',crossing:'underwater-tunnel',clearance:2.325};}
 const tunnelLamp=new B.StandardMaterial('PR tunnel warning lamp emissive material',scene);tunnelLamp.disableLighting=true;tunnelLamp.diffuseColor=B.Color3.FromHexString('#d59a55');tunnelLamp.emissiveColor=B.Color3.FromHexString('#c77b42');tunnelLamp.specularColor=new B.Color3(0,0,0);
 for(const x of [-6,0,6]){const floorAt=samplePoisonRiverWalkHeight(x,tunnelZ);box('PR tunnel warning light',x,floorAt+2.12,tunnelZ,.5,.12,.12,tunnelLamp,false);}
 // Four fixed low-profile plastic cargo cubes form the central zig-zag crossing.
 // The route starts at the centre of the west bank, steps diagonally left to cube 1,
 // then diagonally right across cubes 2–4, and exits diagonally left to the east bank.
 const jumpPlatforms=[
  {id:1,x:-5.4,z:-2.5,material:materials.plasticBlue},
  {id:2,x:-1.8,z:2.5,material:materials.plasticOrange},
  {id:3,x:1.8,z:-2.5,material:materials.plasticGreen},
  {id:4,x:5.4,z:2.5,material:materials.plasticYellow}
 ];
 for(const p of jumpPlatforms){
  const cube=box('PR plastic jump cube '+p.id,p.x,.05,p.z,3.6,2.2,3.6,p.material,true);
  cube.metadata={role:'fixed-plastic-jump-cube',crossing:'mid-container-jump',platformId:p.id,walkTop:2.25,stationary:true,material:'plastic'};
  for(const side of [-1,1])box('PR plastic jump cube '+p.id+' corner brace '+side,p.x+side*1.55,.12,p.z+side*1.55,.12,2.24,.12,materials.yellow,false,false);
 }
 box('PR jump launch west',-9,.08,0,1.2,.16,4.8,materials.yellow,false,false);
 box('PR jump landing east',9,.05,0,2.4,1.4,4.8,materials.sand,true,true);
 ramp('PR jump west bank approach ramp',-15,samplePoisonRiverHeight(-15,0),-9.6,.24,0,4.8,.22,materials.sand);
 ramp('PR jump east bank approach ramp',10.2,1.45,15,samplePoisonRiverHeight(15,0),0,4.8,.22,materials.sand);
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
 // Accessible sniper platforms with continuous approach ramps.
 const westPerchBase=7.9,westPerchTop=8.4,eastPerchBase=3.6,eastPerchTop=4.1;
 ramp('PR west sniper access ramp',-40,samplePoisonRiverHeight(-40,-12),-31.75,westPerchTop,-12,3.4,.28,materials.sand);const westPlatform=box('PR west sniper perch platform',-28,westPerchBase,-12,7.5,.5,8,materials.concrete,false);westPlatform.metadata={...(westPlatform.metadata||{}),walkablePlatform:true,walkSurface:'samplePoisonRiverWalkHeight'};box('PR west sniper perch',-28,westPerchTop,-12,5.8,1.1,5.8,materials.steel,true);
 ramp('PR east sniper access ramp',40,samplePoisonRiverHeight(40,13),31.75,eastPerchTop,13,3.4,.28,materials.sand);const eastPlatform=box('PR east sniper perch platform',28,eastPerchBase,13,7.5,.5,8,materials.concrete,false);eastPlatform.metadata={...(eastPlatform.metadata||{}),walkablePlatform:true,walkSurface:'samplePoisonRiverWalkHeight'};box('PR east sniper perch',28,eastPerchTop,13,5.8,1.1,5.8,materials.rust,true);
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
 const meshes=scene.meshes.slice(start);for(const mesh of meshes)mesh.computeWorldMatrix(true);scene.metadata=scene.metadata||{};scene.metadata.poisonRiver=POISON_RIVER_SPEC;
 return{...validatePoisonRiverLayout(scene),mapId:POISON_RIVER_SPEC.id,terrainBands:{westHigh:5.2,eastLow:-1.35,riverBed:-2.35},forests:{west:96,east:96,total:192,instanced:true},crossings:POISON_RIVER_SPEC.crossings.map(x=>x.id),objectives:['A laboratory','B server room'],prototype:false,runtimeIntegrated:true};
}
