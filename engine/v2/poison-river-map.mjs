/**
 * SOLO: Game Alive — Poison River.
 * Authored in a north/south river frame; the complete map root rotates 90° at build time,
 * placing the toxic river horizontally across the playable map.
 */
export const POISON_RIVER_SPEC=Object.freeze({
 id:'poison-river',version:8,orientation:'diagonal-southwest-northeast',mapRotationDegrees:90,coordinateFrame:'diagonal-channel-local-before-root-rotation',
 bounds:Object.freeze({width:148,depth:176}),
 objectives:Object.freeze({
  A:Object.freeze({name:'LABORATORY',x:35,z:42,elevation:5.2,side:'south-bank'}),
  B:Object.freeze({name:'SERVER ROOM',x:-35,z:-42,elevation:-1.35,side:'north-bank'})
 }),
 river:Object.freeze({axis:'southwest-northeast',width:18,length:124,depth:2.4,waterSurface:.05,riverBed:-2.35,channelFrame:'diagonal-local'}),
 crossings:Object.freeze([{id:'left-bridge',type:'bridge'},{id:'dry-concrete-collector',type:'dry-concrete-collector'},{id:'mid-container-jump',type:'high-risk-jump'}]),
 spawnAnchors:Object.freeze({T:Object.freeze({x:-68,z:22}),CT:Object.freeze({x:68,z:-22})}),
 sniperPositions:Object.freeze([{id:'north-awp-bunker',elevation:8.4},{id:'south-awp-bunker',elevation:4.1}]),
 hillStream:Object.freeze({localCenter:Object.freeze({x:-58,z:-20}),channelWidth:5.2,length:34,minimumRelief:2.0}),
 tacticalLanes:Object.freeze({
  coordinateFrame:'diagonal-map-local',
  long:Object.freeze([
   Object.freeze({id:'T-to-B',from:'T',to:'B',crossing:'left-bridge',points:Object.freeze([[-22,-68],[-28,-55],[-31.1,-44],[-31.1,-31.1],[-15,-26],[12,-31],[42,-35]])}),
   Object.freeze({id:'CT-to-A',from:'CT',to:'A',crossing:'dry-concrete-collector',points:Object.freeze([[22,68],[28,55],[30.4,44],[30.4,30.4],[15,26],[-12,31],[-42,35]])})
  ]),
  short:Object.freeze([
   Object.freeze({id:'T-to-A',from:'T',to:'A',crossing:null,points:Object.freeze([[-22,-68],[-36,-48],[-49,-25],[-52,0],[-49,23],[-42,35]])}),
   Object.freeze({id:'CT-to-B',from:'CT',to:'B',crossing:null,points:Object.freeze([[22,68],[36,48],[49,25],[52,0],[49,-23],[42,-35]])})
  ]),
  mid:Object.freeze({id:'four-fixed-cubes-five-jumps',center:Object.freeze({x:0,z:0}),cubeCount:4,jumpCount:5,sequence:Object.freeze(['diagonal-left','diagonal-right','diagonal-right','diagonal-right','diagonal-left']),bypassAllowed:false})
 }),
 forestTreeCount:192
});
export function poisonRiverLocalToWorld(x,z){return{x:z,z:-x};}
export function poisonRiverWorldToLocal(x,z){return{x:-z,z:x};}
const DIAGONAL_INV=Math.SQRT1_2;
/** Channel cross/along coordinates: the river follows the user's SW→NE diagonal blueprint. */
export function poisonRiverChannelToLocal(cross,along){return{x:(along+cross)*DIAGONAL_INV,z:(along-cross)*DIAGONAL_INV};}
export function poisonRiverLocalToChannel(x,z){return{cross:(x-z)*DIAGONAL_INV,along:(x+z)*DIAGONAL_INV};}
export function poisonRiverChannelToWorld(cross,along){const p=poisonRiverChannelToLocal(cross,along);return poisonRiverLocalToWorld(p.x,p.z);}
export function isPoisonRiverCollectorAt(worldX,worldZ){if(!Number.isFinite(worldX)||!Number.isFinite(worldZ))return false;const local=poisonRiverWorldToLocal(worldX,worldZ),p=poisonRiverLocalToChannel(local.x,local.z);return Math.abs(p.along-43)<=9.35&&Math.abs(p.cross)<=9.35;}
const LOCAL_JUMPS=Object.freeze([
 Object.freeze({id:'cube-1',x:-5.4,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-2',x:-1.8,z:2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-3',x:1.8,z:-2.5,halfWidth:1.8,halfDepth:1.8,top:1.45}),
 Object.freeze({id:'cube-4',x:5.4,z:2.5,halfWidth:1.8,halfDepth:1.8,top:1.45})
]);
export const POISON_RIVER_LOCAL_JUMP_PLATFORMS=Object.freeze(LOCAL_JUMPS.map(p=>Object.freeze({...p,...poisonRiverChannelToLocal(p.x,p.z)})));
export const POISON_RIVER_JUMP_PLATFORMS=Object.freeze(LOCAL_JUMPS.map(p=>{const local=poisonRiverChannelToLocal(p.x,p.z),world=poisonRiverLocalToWorld(local.x,local.z);return Object.freeze({...p,localX:local.x,localZ:local.z,...world});}));
const LOCAL_JUMP_LINKS=Object.freeze([
 Object.freeze([Object.freeze({x:-9,z:0}),Object.freeze({x:-5.4,z:-2.5})]),
 Object.freeze([Object.freeze({x:-5.4,z:-2.5}),Object.freeze({x:-1.8,z:2.5})]),
 Object.freeze([Object.freeze({x:-1.8,z:2.5}),Object.freeze({x:1.8,z:-2.5})]),
 Object.freeze([Object.freeze({x:1.8,z:-2.5}),Object.freeze({x:5.4,z:2.5})]),
 Object.freeze([Object.freeze({x:5.4,z:2.5}),Object.freeze({x:9,z:0})])
]);
export const POISON_RIVER_JUMP_LINKS=Object.freeze(LOCAL_JUMP_LINKS.map(link=>Object.freeze(link.map(point=>{const local=poisonRiverChannelToLocal(point.x,point.z);return Object.freeze(poisonRiverLocalToWorld(local.x,local.z));}))));
export function isPoisonRiverWalkableAt(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 const local=poisonRiverWorldToLocal(x,z),channel=poisonRiverLocalToChannel(local.x,local.z);
 if(Math.abs(channel.cross)>=8.8)return true;
 if(Math.abs(channel.along+44)<=2.8&&Math.abs(channel.cross)<=17.2)return true;
 if(Math.abs(channel.along-43)<=2.4&&Math.abs(channel.cross)<=9.35)return true;
 return POISON_RIVER_JUMP_PLATFORMS.some(p=>Math.abs(x-p.x)<=1.42&&Math.abs(z-p.z)<=1.42);
}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const PROFILE=[[-88,4.4],[-68,5.0],[-52,5.15],[-42,5.2],[-30,4.2],[-20,2.7],[-12,.6],[-8,-.4],[0,-2.35],[8,-.4],[12,.6],[20,.9],[28,-.3],[42,-1.35],[54,-1.05],[68,-.3],[88,.4]];
function profileHeight(x){
 if(x<=PROFILE[0][0])return PROFILE[0][1];
 for(let i=1;i<PROFILE.length;i++){const [x1,h1]=PROFILE[i],[x0,h0]=PROFILE[i-1];if(x<=x1)return lerp(h0,h1,smooth((x-x0)/(x1-x0)));}
 return PROFILE.at(-1)[1];
}
const rectWeight=(x,z,cx,cz,hw,hd,blendX,blendZ=blendX)=>(1-smooth((Math.abs(x-cx)-hw)/blendX))*(1-smooth((Math.abs(z-cz)-hd)/blendZ));
const PADS=[
 {x:-42,z:35,hw:8.5,hd:6.5,blend:8,height:5.2},
 {x:42,z:-35,hw:8.5,hd:6.5,blend:8,height:-1.35},
 {x:-22,z:-68,hw:5.5,hd:4.5,blend:25,blendZ:19,height:.734016139},
 {x:22,z:68,hw:5.5,hd:4.5,blend:25,blendZ:19,height:2.834483861},
 
 {x:49,z:27,hw:7.5,hd:6.5,blend:8,height:profileHeight(49)},
 {x:48,z:-3,hw:6,hd:5,blend:8,height:profileHeight(48)},
 {x:-78,z:-48,hw:7,hd:6,blend:8,height:5.583387243251964}
];
function rawHeight(x,z){
 const channel=poisonRiverLocalToChannel(x,z),base=profileHeight(channel.cross);
 const undulation=.055*Math.sin(channel.along*.071)*Math.cos(channel.cross*.053)*smooth((Math.abs(channel.cross)-10)/8);
 // Broad natural hill on the west bank with a recessed meandering stream channel.
 const hx=-58,hz=-20,dx=x-(hx+3.3*Math.sin((z-hz)*.1)+.85*Math.sin((z-hz)*.23)),dz=z-hz;
 const radius=Math.sqrt((dx/42)**2+(dz/48)**2);
 const hillBlend=(1-smooth(radius))*smooth((-x-18)/20);
 const mound=8.0*hillBlend;
 const channelAcross=smooth((Math.abs(dx)-2.6)/24);
 const channelAlong=1-smooth((Math.abs(dz)-17)/12);
 const channelCut=6.5*(1-channelAcross)*channelAlong*hillBlend;
 return base+undulation+mound-channelCut
  +3.0*(1-smooth(Math.hypot(x+72,z-25)/22))
  +2.7*(1-smooth(Math.hypot(x-72,z+20)/20))
  -1.4*(1-smooth(Math.hypot(x+70,z+40)/18));
}
export function samplePoisonRiverHeight(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
 let h=rawHeight(x,z);
 for(const p of PADS){const w=rectWeight(x,z,p.x,p.z,p.hw,p.hd,p.blend,p.blendZ??p.blend);if(w>0)h=lerp(h,p.height,w);}
 return h;
}
// LOCAL_JUMP_PLATFORMS exposes map-local coordinates; LOCAL_JUMPS remains channel-local.
const TOXIC_RIVER_DAMAGE=Object.freeze([12,16,20,24,28]);
const TOXIC_RIVER_SURFACE_Y=.05;
/** World-space toxic water test; bridge, dry collector and raised jump pads remain safe. */
export function isPoisonRiverChannelAt(worldX,worldZ){
 if(!Number.isFinite(worldX)||!Number.isFinite(worldZ))return false;
 const local=poisonRiverWorldToLocal(worldX,worldZ),channel=poisonRiverLocalToChannel(local.x,local.z),cross=channel.cross,along=channel.along;
 if(Math.abs(along)>62)return false;
 // The bridge, dry collector and four fixed central cubes are safe crossings.
 if(Math.abs(along+44)<=2.8&&Math.abs(cross)<=9.6)return false;
 if(Math.abs(along-43)<=2.8&&Math.abs(cross)<=9.35)return false;
 if(Math.abs(along)<=2.6&&Math.abs(Math.abs(cross)-9)<=2.8)return false;
 if(LOCAL_JUMPS.some(p=>Math.abs(cross-p.x)<=p.halfWidth&&Math.abs(along-p.z)<=p.halfDepth))return false;
 const center=1.9*Math.sin(along*.052)+.8*Math.sin(along*.137);
 const halfWidth=8.6+.95*Math.sin(along*.083)+.55*Math.cos(along*.19);
 return Math.abs(cross-center)<=halfWidth;
}
export function isPoisonRiverWaterAt(worldX,worldZ,footY=TOXIC_RIVER_SURFACE_Y){
 return Number.isFinite(footY)&&footY<=TOXIC_RIVER_SURFACE_Y+.22&&isPoisonRiverChannelAt(worldX,worldZ);
}
/** Advances continuous exposure and emits one damage tick per completed second. */
export function advancePoisonRiverExposure(elapsedSeconds,deltaSeconds){
 if(!Number.isFinite(elapsedSeconds)||elapsedSeconds<0||!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new RangeError('Invalid toxic-water exposure time.');
 let elapsed=elapsedSeconds+deltaSeconds,tick=Math.floor(elapsed+1e-9)-Math.floor(elapsedSeconds+1e-9),damage=0;
 const ticks=[];
 for(let i=0;i<tick;i++){const index=Math.floor(elapsedSeconds+1e-9)+i;if(index>=TOXIC_RIVER_DAMAGE.length)break;const amount=TOXIC_RIVER_DAMAGE[index];damage+=amount;ticks.push({second:index+1,damage:amount});}
 return {elapsedSeconds:elapsed,damage,ticks,totalDamage:TOXIC_RIVER_DAMAGE.slice(0,Math.min(TOXIC_RIVER_DAMAGE.length,Math.floor(elapsed+1e-9))).reduce((a,b)=>a+b,0),dead:elapsed+1e-9>=TOXIC_RIVER_DAMAGE.length};
}

export function samplePoisonRiverLocalWalkHeight(x,z){
 let h=samplePoisonRiverHeight(x,z);const channel=poisonRiverLocalToChannel(x,z),cross=channel.cross,along=channel.along;
 if(Math.abs(along)<=2.32){
  if(cross>=-15&&cross< -9.6){const p=poisonRiverChannelToLocal(-15,0);return lerp(samplePoisonRiverHeight(p.x,p.z),.12,(cross+15)/5.4);}
  if(cross>=-9.6&&cross<=-8.4)return .24;
  if(cross>9.6&&cross<=15){const p=poisonRiverChannelToLocal(15,0);return lerp(.12,samplePoisonRiverHeight(p.x,p.z),(cross-9.6)/5.4);}
 }
 if(Math.abs(cross-9)<=1.18&&Math.abs(along)<=2.32)return 1.45;
 for(const p of LOCAL_JUMPS)if(Math.abs(cross-p.x)<=p.halfWidth-.08&&Math.abs(along-p.z)<=p.halfDepth-.08)return p.top;
 if(Math.abs(along+44)<=2.8){
  if(cross>=-17.2&&cross< -9.6){const p=poisonRiverChannelToLocal(-17.2,-44);return lerp(samplePoisonRiverHeight(p.x,p.z),1.2,(cross+17.2)/7.6);}
  if(cross>=-9.6&&cross<=9.6)return 1.2;
  if(cross>9.6&&cross<=17.2){const p=poisonRiverChannelToLocal(17.2,-44);return lerp(1.2,samplePoisonRiverHeight(p.x,p.z),(cross-9.6)/7.6);}
 }
 if(Math.abs(along-43)<=4.4){
  if(cross>=-20.8&&cross< -9){const p=poisonRiverChannelToLocal(-20.8,43);return lerp(samplePoisonRiverHeight(p.x,p.z),1.2,(cross+20.8)/11.8);}
  if(cross>=-9&&cross<=9)return 1.2;
  if(cross>9&&cross<=20.8){const p=poisonRiverChannelToLocal(20.8,43);return lerp(1.2,samplePoisonRiverHeight(p.x,p.z),(cross-9)/11.8);}
 }
 // AWP towers have traversable ramps and level fighting platforms.
 const westRampStart=samplePoisonRiverHeight(-42,-12),eastRampStart=samplePoisonRiverHeight(14,13);
 if(Math.abs(z+12)<=1.9&&x>=-42&&x<=-33.2)return lerp(westRampStart,8.4,(x+42)/8.8);
 if(Math.abs(z-13)<=1.9&&x>=14&&x<=22.8)return lerp(eastRampStart,4.1,(x-14)/8.8);
 if(x>=-34.2&&x<=-23.4&&Math.abs(z+12)<=4.6)return 8.4;
 if(x>=21.8&&x<=32.6&&Math.abs(z-13)<=4.6)return 4.1;
 return h;
}
/** World-space terrain height uses the exact inverse of the authored 90° root transform. */
export function samplePoisonRiverWalkHeight(x,z){const local=poisonRiverWorldToLocal(x,z);return isPoisonRiverChannelAt(x,z)?-.32:samplePoisonRiverLocalWalkHeight(local.x,local.z);}
function sampledRange(cx,cz,w,d){let min=Infinity,max=-Infinity;for(let x=cx-w/2;x<=cx+w/2+.001;x+=1)for(let z=cz-d/2;z<=cz+d/2+.001;z+=1){const h=samplePoisonRiverHeight(x,z);min=Math.min(min,h);max=Math.max(max,h);}return{min,max,spread:max-min};}
export function auditPoisonRiverGeometry(scene){
 const meshes=scene?.meshes||[],names=meshes.map(m=>m.name),terrain=meshes.find(m=>m.name==='PR terrain'),sky=meshes.find(m=>m.name==='PR overcast sky');
 let maxGrade=0;
 for(let x=-87;x<=87;x+=2)for(let z=-73;z<=73;z+=2){const dx=(samplePoisonRiverHeight(x+1,z)-samplePoisonRiverHeight(x-1,z))/2,dz=(samplePoisonRiverHeight(x,z+1)-samplePoisonRiverHeight(x,z-1))/2;maxGrade=Math.max(maxGrade,Math.hypot(dx,dz));}
 const spawn=team=>meshes.filter(m=>m.name.startsWith('PR '+team+' spawn marker'));
 const t=spawn('T'),ct=spawn('CT'),trees=meshes.filter(m=>m.name.startsWith('PR forest trunk collider')).length;
 const trunk=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('trunk instances')).reduce((n,m)=>n+(m.metadata?.instanceCount||0),0);
 const canopy=meshes.filter(m=>m.name.includes('forest')&&m.name.includes('canopy instances')).reduce((n,m)=>n+(m.metadata?.instanceCount||0),0);
 const ramps=meshes.filter(m=>m.metadata?.walkableSurface),collidableRamps=ramps.filter(m=>m.checkCollisions);
 const padsA=sampledRange(-42,35,17,13),padsB=sampledRange(42,-35,17,13);
 const collector=meshes.find(m=>m.name==='PR right collector shell'),collectorApproachCutTriangles=terrain?.metadata?.collectorApproachCutTriangles||0;
 const awp=['PR west sniper perch access ramp','PR east sniper perch access ramp'].every(n=>names.includes(n));
 const crossings=['PR bridge west approach ramp','PR bridge east approach ramp','PR collector west approach ramp','PR collector east approach ramp'].every(n=>names.includes(n));
 const orientation=scene?.metadata?.poisonRiverOrientation?.axis==='diagonal-southwest-northeast';
 const worldPosition=mesh=>{if(!mesh)return null;mesh.computeWorldMatrix?.(true);return mesh.getAbsolutePosition?.()||null;};
 const tWorld=worldPosition(t[0]),ctWorld=worldPosition(ct[0]);
 const spawnAnchorsPassed=!!tWorld&&!!ctWorld&&Math.hypot(tWorld.x-POISON_RIVER_SPEC.spawnAnchors.T.x,tWorld.z-POISON_RIVER_SPEC.spawnAnchors.T.z)<.25&&Math.hypot(ctWorld.x-POISON_RIVER_SPEC.spawnAnchors.CT.x,ctWorld.z-POISON_RIVER_SPEC.spawnAnchors.CT.z)<.25;
 const river=meshes.find(m=>m.name==='PR toxic river'),banks=meshes.filter(m=>m.name.startsWith('PR natural gravel river bank'));
 const riverPassed=river?.metadata?.role==='natural-meandering-river'&&river.metadata.axis==='southwest-northeast'&&(river.metadata.centerlineAmplitude||0)>=.5&&(river.metadata.widthVariation||0)>=1&&banks.length===2;
 const terrainTexture=!!terrain?.material?.albedoTexture;
 const hillStream=meshes.find(m=>m.name==='PR hilltop toxic stream'),hillRocks=meshes.find(m=>m.name==='PR hill shoulder boulder instances'),channelRelief=hillStream?.metadata?.channelRelief||0,hillPassed=!!hillStream&&channelRelief>=POISON_RIVER_SPEC.hillStream.minimumRelief&&hillStream.metadata?.meandering===true&&(hillStream.metadata?.width||99)<=2.5&&(hillRocks?.metadata?.instanceCount||0)>=30;
 const passed=!!terrain?.metadata?.heightfield&&terrainTexture&&riverPassed&&!!sky&&maxGrade<=.48&&padsA.spread<=.03&&padsB.spread<=.03&&t.length===5&&ct.length===5&&spawnAnchorsPassed&&trees===192&&trunk===192&&canopy===576&&collidableRamps.length===0&&!!collector?.metadata?.sealedInterior&&collectorApproachCutTriangles>0&&awp&&crossings&&orientation&&hillPassed;
 return{
  heightfield:!!terrain?.metadata?.heightfield,terrainTexture,river:{exists:!!river,role:river?.metadata?.role||null,centerlineAmplitude:river?.metadata?.centerlineAmplitude||0,widthVariation:river?.metadata?.widthVariation||0,naturalBanks:banks.length,passed:riverPassed},maxGrade:+maxGrade.toFixed(4),gradeLimit:.48,
  objectivePads:{A:padsA,B:padsB,maxAllowedSpread:.03,passed:padsA.spread<=.03&&padsB.spread<=.03},
  spawn:{T:{count:t.length,world:tWorld?{x:+tWorld.x.toFixed(3),z:+tWorld.z.toFixed(3)}:null},CT:{count:ct.length,world:ctWorld?{x:+ctWorld.x.toFixed(3),z:+ctWorld.z.toFixed(3)}:null},anchorsPassed:spawnAnchorsPassed,passed:t.length===5&&ct.length===5&&spawnAnchorsPassed},
  forest:{trees,trunkInstances:trunk,canopyInstances:canopy,passed:trees===192&&trunk===192&&canopy===576},
  sky:{exists:!!sky,passed:!!sky},
  ramps:{walkableSurfaces:ramps.length,collidableSurfaces:collidableRamps.length,passed:collidableRamps.length===0},
  orientation:{axis:scene?.metadata?.poisonRiverOrientation?.axis||null,rotationDegrees:scene?.metadata?.poisonRiverOrientation?.rotationDegrees||null,passed:orientation},
  collector:{exists:!!collector,sealed:!!collector?.metadata?.sealedInterior,clearHeight:collector?.metadata?.clearHeight||null,approachCutTriangles:collectorApproachCutTriangles,approachCutsPassed:collectorApproachCutTriangles>0},
  sniperZones:{accessRamps:awp,passed:awp},
  crossings:{passed:crossings,collidableWalkableRamps:collidableRamps.length},
  hillStream:{exists:!!hillStream,channelCarved:!!hillStream?.metadata?.channelCarvedIntoTerrain,meandering:!!hillStream?.metadata?.meandering,width:hillStream?.metadata?.width||null,shoulderRocks:hillRocks?.metadata?.instanceCount||0,channelRelief:+channelRelief.toFixed(2),minimumRelief:POISON_RIVER_SPEC.hillStream.minimumRelief,passed:hillPassed},
  passed
 };
}
export function validatePoisonRiverLayout(scene){
 const names=(scene?.meshes||[]).map(m=>m.name);
 const required=['PR terrain','PR toxic river','PR left bridge deck','PR bridge pier','PR right collector shell','PR collector west approach ramp','PR collector east approach ramp','PR container jump stack','PR laboratory main','PR server room main','PR west sniper perch platform','PR east sniper perch platform','PR forest west trunk instances','PR forest east trunk instances','PR forest west canopy instances','PR forest east canopy instances','PR ruined building west','PR intact building east','PR T spawn marker','PR CT spawn marker','PR hilltop toxic stream','PR lane Long T-to-B','PR lane Long CT-to-A','PR lane Short T-to-A','PR lane Short CT-to-B'];
 const missing=required.filter(n=>!names.some(x=>x===n||x.startsWith(n+' '))),geometry=auditPoisonRiverGeometry(scene);
 return{valid:missing.length===0&&geometry.passed,missing,meshCount:names.filter(n=>n.startsWith('PR ')).length,geometry,spec:POISON_RIVER_SPEC};
}
export function buildPoisonRiverMap(B,scene,mobile=false,shadowGen=null){
 const start=scene.meshes.length;
 const mat=(name,color,roughness=.84,metallic=0)=>{const m=new B.PBRMaterial('PR material '+name,scene);m.albedoColor=B.Color3.FromHexString(color);m.roughness=roughness;m.metallic=metallic;if(!mobile&&m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.12;m.clearCoat.roughness=.45;}return m;};
 const box=(name,x,y,z,w,h,d,material,collide=false)=>{const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.position.set(x,y+h/2,z);m.material=material;m.isPickable=true;m.checkCollisions=collide;return m;};
 const ground=(name,x,z,w,d,material,y=0)=>{const m=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);m.position.set(x,y,z);m.material=material;m.isPickable=true;m.checkCollisions=false;return m;};
 const cylinder=(name,x,y,z,diameter,height,material,tessellation=12)=>{const m=B.MeshBuilder.CreateCylinder(name,{diameter,height,tessellation},scene);m.position.set(x,y+height/2,z);m.material=material;m.isPickable=true;return m;};
 const ramp=(name,x1,y1,x2,y2,z,width,thickness,material)=>{const length=Math.hypot(x2-x1,y2-y1),angle=Math.atan2(y2-y1,x2-x1),m=B.MeshBuilder.CreateBox(name,{width:length,height:thickness,depth:width},scene);m.position.set((x1+x2)/2,(y1+y2)/2-thickness*.5*Math.cos(angle),z);m.rotation.z=angle;m.material=material;m.checkCollisions=false;m.metadata={role:'walkable-ramp-surface',walkableSurface:true};m.isPickable=true;return m;};
 const building=(name,x,z,w,d,h,wallMat,ruined=false,baseY=0)=>{
  const wall=.48,door=2.8,doorH=2.3,side=(w-door)/2,front=z+d/2;
  box(name+' foundation apron',x,baseY-.42,z,w+1.1,.22,d+1.1,materials.concreteDark,true);
  box(name+' floor',x,baseY-.2,z,w,.2,d,materials.concrete,true);
  box(name+' north wall',x,baseY,z-d/2,w,h,wall,wallMat,true);
  box(name+' south wall west',x-(door+side)/2,baseY,z+d/2,side,h,wall,wallMat,true);
  box(name+' south wall east',x+(door+side)/2,baseY,z+d/2,side,h,wall,wallMat,true);
  box(name+' doorway lintel',x,baseY+doorH,z+d/2,door,h-doorH,wall,wallMat,true);
  box(name+' west wall',x-w/2,baseY,z,wall,h,d,wallMat,true);
  if(!ruined)box(name+' east wall',x+w/2,baseY,z,wall,h,d,wallMat,true);
  else{box(name+' east broken pier north',x+w/2,baseY,z-d*.3,wall,h*.7,d*.25,materials.concreteDark,true);box(name+' east broken pier south',x+w/2,baseY,z+d*.3,wall,h*.5,d*.2,materials.concreteDark,true);box(name+' broken roof beam',x+w*.18,baseY+h*.78,z,wall*.7,.28,d*.8,materials.rust);}
  if(!ruined){
   box(name+' roof',x,baseY+h,z,w+.7,.35,d+.7,materials.roof,false);
   box(name+' roof parapet north',x,baseY+h+.18,z-d/2,w+.85,.28,.22,materials.steel);
   box(name+' roof parapet south',x,baseY+h+.18,z+d/2,w+.85,.28,.22,materials.steel);
   box(name+' roof parapet west',x-w/2,baseY+h+.18,z,.22,.28,d+.5,materials.steel);
   box(name+' entrance canopy',x,baseY+2.48,front+.85,4.5,.18,1.8,materials.roof);
   for(const sideSign of [-1,1]){
    box(name+' canopy support '+sideSign,x+sideSign*2.05,baseY,front+1.55,.18,2.45,.18,materials.steel,true);
    box(name+' exterior wall lamp '+sideSign,x+sideSign*2.15,baseY+2.05,front+.32,.42,.28,.12,materials.lamp);
    box(name+' door jamb trim '+sideSign,x+sideSign*1.55,baseY,front+.26,.16,2.4,.14,materials.steel);
   }
   for(let step=0;step<3;step++)box(name+' entrance stair '+(step+1),x,baseY-.16-step*.15,front+.28+step*.48,door+.55,.16,.52,materials.concrete,true);
   box(name+' open service door',x+1.18,baseY,front+.25,.14,2.18,2.1,materials.steel);
   box(name+' roof HVAC housing',x-w*.24,baseY+h+.35,z-d*.18,2.6,.72,1.9,materials.steel);
   box(name+' roof HVAC grille',x-w*.24,baseY+h+.76,z-d*.18,1.9,.08,1.25,materials.concreteDark);
   cylinder(name+' roof exhaust stack',x+w*.25,baseY+h+.28,z-d*.2,.72,1.35,materials.concreteDark,10);
   cylinder(name+' roof exhaust cap',x+w*.25,baseY+h+1.58,z-d*.2,.94,.16,materials.rust,10);
   box(name+' roof cable tray',x,baseY+h+.22,z+d*.18,w*.72,.12,.28,materials.steel);
  }else{
   for(let i=0;i<7;i++){const rx=x-w*.34+(i%4)*w*.22,rz=z+d*.22+Math.floor(i/4)*1.15;box(name+' rubble '+(i+1),rx,baseY-.08,rz,.65+(i%3)*.3,.32+(i%2)*.22,.55,materials.concreteDark);}
  }
  for(const off of [-w*.25,w*.25]){
   box(name+' window frame',x+off,baseY+h*.52,z+d/2+.27,1.8,1.35,.12,materials.steel);
   box(name+' window glass',x+off,baseY+h*.52+.1,z+d/2+.34,1.35,1.0,.04,materials.glass);
   box(name+' window sill',x+off,baseY+h*.52-.72,z+d/2+.36,2.0,.14,.22,materials.concreteDark);
   box(name+' north window frame',x+off,baseY+h*.55,z-d/2-.27,1.8,1.25,.12,materials.steel);
   box(name+' north window glass',x+off,baseY+h*.55+.08,z-d/2-.34,1.35,.95,.04,materials.glass);
  }
  return{x,z,w,d,h,baseY};
 };
 const materials={
  ground:mat('sculpted terrain','#ffffff',.98),grass:mat('pine foliage','#17291b',.96),bark:mat('wet bark','#493426',.94),
  concrete:mat('aged concrete','#5b625e',.9),concreteDark:mat('broken concrete','#353c39',.96),brick:mat('old brick','#66564b',.94),
  plaster:mat('residential plaster','#a09a89',.94),roof:mat('dark roof','#303638',.95),steel:mat('painted steel','#3d4848',.48,.55),
  rust:mat('rusted steel','#80513b',.72,.28),yellow:mat('hazard paint','#c5a345',.58,.12),glass:mat('dark glass','#203b40',.22,.2),
  water:mat('toxic water','#398a46',.28,.08),waterGlow:mat('toxic glow','#9fce52',.24,.04),plastic:mat('moulded plastic crossing cubes','#647b73',.46,.025),gravel:mat('gravel','#252e27',.98),shore:mat('wet shoreline gravel','#5a4c36',.96),
  lab:mat('laboratory panels','#a8b0a5',.55,.1),server:mat('server panels','#202d35',.42,.3),lamp:mat('warm industrial lamp','#d59b4e',.28,.08),truck:mat('service truck','#89928b',.56,.15),black:mat('rubber','#171b1b',.92),collider:mat('invisible collider','#171b1b',1)
 };
 materials.lamp.emissiveColor=B.Color3.FromHexString('#e8a85d');
 materials.water.emissiveColor=B.Color3.FromHexString('#163d1b');
 materials.waterGlow.emissiveColor=B.Color3.FromHexString('#4a6b20');
 const sky=B.MeshBuilder.CreateSphere('PR overcast sky',{diameter:420,segments:16},scene);
 const skyTex=new B.DynamicTexture('PR overcast cloud deck',{width:512,height:256},scene,false),ctx=skyTex.getContext(),grad=ctx.createLinearGradient(0,0,0,256);
 grad.addColorStop(0,'#4b5963');grad.addColorStop(.34,'#64727a');grad.addColorStop(.7,'#7f8b8e');grad.addColorStop(1,'#9a9d98');ctx.fillStyle=grad;ctx.fillRect(0,0,512,256);
 let cloudSeed=77123;const cloudRandom=()=>{cloudSeed=(cloudSeed*1664525+1013904223)>>>0;return cloudSeed/4294967296;};
 for(let i=0;i<52;i++){const x=cloudRandom()*512,y=cloudRandom()*178,r=26+cloudRandom()*66;ctx.save();ctx.translate(x,y);ctx.scale(2.15,.62);const cloud=ctx.createRadialGradient(0,0,0,0,0,r);cloud.addColorStop(0,'rgba(232,238,239,.16)');cloud.addColorStop(.55,'rgba(186,198,202,.075)');cloud.addColorStop(1,'rgba(110,123,130,0)');ctx.fillStyle=cloud;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.restore();}
 skyTex.update(false);
 const skyMat=new B.StandardMaterial('PR overcast sky material',scene);skyMat.backFaceCulling=false;skyMat.disableLighting=true;skyMat.diffuseTexture=skyTex;skyMat.emissiveTexture=skyTex;skyMat.specularColor=B.Color3.Black();skyMat.disableDepthWrite=true;sky.material=skyMat;sky.infiniteDistance=true;sky.isPickable=false;
 const waterMat=new B.StandardMaterial('PR toxic water material',scene);waterMat.diffuseColor=B.Color3.FromHexString('#09251d');waterMat.emissiveColor=B.Color3.FromHexString('#041a13');waterMat.specularColor=B.Color3.FromHexString('#183f31');waterMat.alpha=1;materials.water=waterMat;
 const terrainTexture=new B.DynamicTexture('PR terrain microtexture',{width:512,height:512},scene,false);
 const textureContext=terrainTexture.getContext(),texturePixels=textureContext.createImageData(512,512);let textureSeed=918273;
 const random=()=>{textureSeed=(textureSeed*1664525+1013904223)>>>0;return textureSeed/4294967296;};
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=(y*512+x)*4,n=(random()-.5)*34+Math.sin(x*.043)*7+Math.cos(y*.037)*8+Math.sin((x+y)*.013)*9;texturePixels.data[i]=Math.max(0,Math.min(255,112+n));texturePixels.data[i+1]=Math.max(0,Math.min(255,118+n*.9));texturePixels.data[i+2]=Math.max(0,Math.min(255,88+n*.72));texturePixels.data[i+3]=255;}
 textureContext.putImageData(texturePixels,0,0);terrainTexture.update(false);terrainTexture.wrapU=B.Texture.WRAP_ADDRESSMODE;terrainTexture.wrapV=B.Texture.WRAP_ADDRESSMODE;terrainTexture.uScale=10;terrainTexture.vScale=10;terrainTexture.anisotropicFilteringLevel=4;materials.ground.albedoTexture=terrainTexture;
 const terrain=B.MeshBuilder.CreateGround('PR terrain',{width:176,height:148,subdivisions:110,updatable:true},scene);
 const pos=terrain.getVerticesData(B.VertexBuffer.PositionKind),idx=terrain.getIndices(),colors=new Float32Array(pos.length/3*4);
 const collectorApproachRects=[{minX:15.7,maxX:24.1,minZ:36.7,maxZ:45.2},{minX:36.7,maxX:45.2,minZ:15.7,maxZ:24.1}],terrainIndices=[];let collectorApproachCutTriangles=0;
 for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,cx=(pos[a]+pos[b]+pos[c])/3,cz=(pos[a+2]+pos[b+2]+pos[c+2])/3,cut=collectorApproachRects.some(r=>cx>=r.minX&&cx<=r.maxX&&cz>=r.minZ&&cz<=r.maxZ);if(cut)collectorApproachCutTriangles++;else terrainIndices.push(idx[i],idx[i+1],idx[i+2]);}
 terrain.setIndices(terrainIndices);
 for(let i=0,v=0;i<pos.length;i+=3,v++){
  const x=pos[i],z=pos[i+2],h=samplePoisonRiverHeight(x,z);pos[i+1]=h;
  const gx=samplePoisonRiverHeight(x+.5,z)-samplePoisonRiverHeight(x-.5,z),gz=samplePoisonRiverHeight(x,z+.5)-samplePoisonRiverHeight(x,z-.5),rock=clamp((Math.hypot(gx,gz)-.12)*2.6);
  const noise=.78+.22*(.5+.5*Math.sin(x*.31+z*.17)*Math.cos(z*.27-x*.19))+.08*Math.sin((x-z)*.61);
  const lowBase=Math.abs(x)>55?[.075,.135,.075]:[.12,.165,.095],elevationBlend=smooth((h-6.0)/2.4),highland=[.205,.205,.16],base=[lerp(lowBase[0],highland[0],elevationBlend),lerp(lowBase[1],highland[1],elevationBlend),lerp(lowBase[2],highland[2],elevationBlend)],stone=[.23,.225,.19];
  colors[v*4]=lerp(base[0],stone[0],rock)*noise;colors[v*4+1]=lerp(base[1],stone[1],rock)*noise;colors[v*4+2]=lerp(base[2],stone[2],rock)*noise;colors[v*4+3]=1;
 }
 terrain.updateVerticesData(B.VertexBuffer.PositionKind,pos);const normals=new Float32Array(pos.length);B.VertexData.ComputeNormals(pos,terrain.getIndices(),normals);terrain.setVerticesData(B.VertexBuffer.NormalKind,normals,true);terrain.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);
 terrain.material=materials.ground;terrain.material.useVertexColors=true;terrain.material.albedoColor=B.Color3.White();terrain.checkCollisions=false;terrain.receiveShadows=true;terrain.metadata={role:'continuous-heightfield',heightfield:{width:176,depth:148,segments:110,minX:-88,maxX:88,minZ:-74,maxZ:74},collectorApproachCutTriangles,collectorApproachRects};
 const makeStrip=(name,rows,material,metadata={})=>{const positions=[],indices=[];for(const r of rows)positions.push(r[0],r[1],r[2],r[3],r[4],r[5]);for(let i=1;i<rows.length;i++){const a=i*2-2,b=i*2-1,c=i*2,d=i*2+1;indices.push(a,c,b,b,c,d);}const mesh=new B.Mesh(name,scene),normals=[];B.VertexData.ComputeNormals(positions,indices,normals);const data=new B.VertexData();data.positions=positions;data.indices=indices;data.normals=normals;data.applyToMesh(mesh,true);mesh.material=material;mesh.checkCollisions=false;mesh.isPickable=false;mesh.metadata=metadata;mesh.receiveShadows=true;return mesh;};
 // A gently meandering water ribbon replaces the old rectangular water plane and concrete retaining walls.
 const riverCenter=along=>1.9*Math.sin(along*.052)+.8*Math.sin(along*.137),riverHalfWidth=along=>8.6+.95*Math.sin(along*.083)+.55*Math.cos(along*.19),riverRows=[];
 for(let along=-62;along<=62.001;along+=1.25){const center=riverCenter(along),half=riverHalfWidth(along),a=poisonRiverChannelToLocal(center-half,along),b=poisonRiverChannelToLocal(center+half,along);riverRows.push([a.x,.05,a.z,b.x,.05,b.z]);}
 const water=makeStrip('PR toxic river',riverRows,materials.water,{role:'natural-meandering-river',centerlineAmplitude:2.7,widthVariation:3.0,waterSurface:.05,axis:'southwest-northeast'});
 water.material.transparencyMode=B.Material.MATERIAL_OPAQUE;water.material.backFaceCulling=false;
 for(const side of [-1,1]){const bankRows=[];for(let along=-62;along<=62.001;along+=1.25){const center=riverCenter(along),half=riverHalfWidth(along),inner=poisonRiverChannelToLocal(center+side*(half-.25),along),outer=poisonRiverChannelToLocal(center+side*(half+4.2),along);bankRows.push([inner.x,samplePoisonRiverHeight(inner.x,inner.z)+.06,inner.z,outer.x,samplePoisonRiverHeight(outer.x,outer.z)+.06,outer.z]);}makeStrip('PR natural gravel river bank '+side,bankRows,materials.shore,{role:'sloped-natural-river-bank',side,axis:'southwest-northeast'});}
 // Natural hill stream is a narrow winding ribbon that follows the channel cut into the heightfield.
 const hillX=-58,hillZ=-20,hillRows=[];
 for(let z=hillZ-17;z<=hillZ+17.001;z+=.85){const center=hillX+3.3*Math.sin((z-hillZ)*.1)+.85*Math.sin((z-hillZ)*.23),half=1.05+.16*Math.sin((z-hillZ)*.17);hillRows.push([center-half,samplePoisonRiverHeight(center-half,z)+.1,z,center+half,samplePoisonRiverHeight(center+half,z)+.1,z]);}
 const stream=makeStrip('PR hilltop toxic stream',hillRows,materials.water,{channelCarvedIntoTerrain:true,role:'natural-hill-stream',width:2.1,meandering:true});
 const channelRelief=samplePoisonRiverHeight(hillX+15,hillZ)-samplePoisonRiverHeight(hillX,hillZ);stream.metadata.channelRelief=channelRelief;
 const hillRocks=B.MeshBuilder.CreateSphere('PR hill shoulder boulder instances',{diameter:1,segments:5},scene);hillRocks.material=materials.shore;hillRocks.position.y=-1000;hillRocks.computeWorldMatrix(true);const rockMatrices=[];let rockSeed=73021;const rockRand=()=>{rockSeed=(rockSeed*1664525+1013904223)>>>0;return rockSeed/4294967296;};
 for(let i=0;i<36;i++){const z=hillZ-16+rockRand()*32,side=i%2?1:-1,center=hillX+3.3*Math.sin((z-hillZ)*.1)+.85*Math.sin((z-hillZ)*.23),x=center+side*(2.7+rockRand()*1.8),y=samplePoisonRiverHeight(x,z),sx=.65+rockRand()*.75,sy=.34+rockRand()*.52,sz=.55+rockRand()*.75;rockMatrices.push(...B.Matrix.Compose(new B.Vector3(sx,sy,sz),B.Quaternion.RotationYawPitchRoll(rockRand()*Math.PI*2,0,0),new B.Vector3(x,y+sy*.42+1000,z)).m);}
 hillRocks.thinInstanceSetBuffer('matrix',new Float32Array(rockMatrices),16,true);hillRocks.metadata={instanceCount:36,role:'natural-hill-stream-shoulder-rocks'};
 const path=(name,points,width,material)=>{const ps=[],is=[];for(let i=0;i<points.length;i++){const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],p=points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;for(const s of [-1,1]){const x=p[0]-dz/l*width*.5*s,z=p[1]+dx/l*width*.5*s;ps.push(x,samplePoisonRiverHeight(x,z)+.04,z);}if(i){const q=i*2;is.push(q-2,q,q-1,q-1,q,q+1);}}const mesh=new B.Mesh(name,scene),n=[];B.VertexData.ComputeNormals(ps,is,n);const vd=new B.VertexData();vd.positions=ps;vd.indices=is;vd.normals=n;vd.applyToMesh(mesh,true);mesh.material=material;mesh.checkCollisions=false;mesh.isPickable=true;return mesh;};
 const hillBankPoints=side=>Array.from({length:13},(_,i)=>{const z=hillZ-17+i*(34/12);return[hillX+3.3*Math.sin((z-hillZ)*.1)+.85*Math.sin((z-hillZ)*.23)+side*9.5,z];});
 path('PR hill stream west gravel bank',hillBankPoints(-1),1.8,materials.gravel);
 path('PR hill stream east gravel bank',hillBankPoints(1),1.8,materials.gravel);
 path('PR west bank access road',[[-22,68],[-30,55],[-36,44],[-42,35]],4.2,materials.gravel);
 path('PR east bank access road',[[22,-68],[30,-55],[36,-44],[42,-35]],4.2,materials.gravel);
 // Four authored tactical lanes: Long crosses to the opposite objective; Short stays on its bank.
 const lane=POISON_RIVER_SPEC.tacticalLanes;
 for(const item of lane.long)path('PR lane Long '+item.id,item.points,3.8,materials.gravel);
 for(const item of lane.short)path('PR lane Short '+item.id,item.points,3.2,materials.gravel);
 // Bridge route.
 const channelBox=(name,cross,y,along,w,h,d,material,collide=false)=>{const p=poisonRiverChannelToLocal(cross,along),m=box(name,p.x,y,p.z,w,h,d,material,collide);m.rotation.y=Math.PI/4;return m;};
 const channelRamp=(name,c1,y1,c2,y2,along,width,thickness,material)=>{const a=poisonRiverChannelToLocal(c1,along),b=poisonRiverChannelToLocal(c2,along),m=ramp(name,c1,y1,c2,y2,along,width,thickness,material);m.position.x=(a.x+b.x)/2;m.position.z=(a.z+b.z)/2;m.rotation.y=Math.PI/4;return m;};
 const bridgeY=1.2;channelBox('PR left bridge deck',0,.8,-44,19.2,.4,5.6,materials.steel,true);
 channelRamp('PR bridge west approach ramp',-17.2,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(-17.2,-44))),-9.6,bridgeY,-44,5.6,.28,materials.steel);
 channelRamp('PR bridge east approach ramp',9.6,bridgeY,17.2,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(17.2,-44))),-44,5.6,.28,materials.steel);
 for(const along of [-46.55,-41.45])channelBox('PR left bridge rail',0,1.2,along,19.2,.65,.16,materials.yellow,true);
 for(const cross of [-7,7])for(const along of [-47.2,-40.8])channelBox('PR bridge pier',cross,-2.35,along,.85,3.15,1,materials.concrete,true);
 // Dry concrete collector: a covered, traversable passage, never an underwater collector.
 const tz=43,floor=1.2,roofY=3.8,width=5.6,collectorClearHeight=2.6;
 channelRamp('PR collector west approach ramp',-20.8,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(-20.8,tz))),-9,floor,tz,8.8,.3,materials.concrete);
 channelBox('PR right collector floor',0,floor-.28,tz,18,.28,width,materials.concrete,true);
 channelRamp('PR collector east approach ramp',9,floor,20.8,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(20.8,tz))),tz,8.8,.3,materials.concrete);
 for(const along of [tz-width/2,tz+width/2]){const w=channelBox('PR collector side wall',0,floor,along,18.2,collectorClearHeight,.48,materials.concrete,true);w.metadata={role:'sealed-concrete-collector-wall'};}
 const roof=channelBox('PR right collector shell',0,roofY,tz,18.2,.3,width+.48,materials.concrete,true);roof.metadata={sealedInterior:true,clearHeight:collectorClearHeight,crossing:'dry-concrete-collector',dry:true,approximateHumanHeightRatio:1.5,axis:'diagonal'};
 for(const cross of [-9.05,9.05]){for(const side of [-1,1])channelBox('PR collector portal jamb',cross,floor,tz+side*2.58,.55,collectorClearHeight,.55,materials.concrete,true);channelBox('PR collector portal lintel',cross,roofY,tz,.55,.55,5.7,materials.concrete,true);}
 for(const cross of [-6,-3,0,3,6]){channelBox('PR collector ceiling light housing',cross,-.48,tz,.72,.12,.72,materials.steel);channelBox('PR collector ceiling light',cross,-.55,tz,.48,.035,.48,materials.yellow);}
 // Fixed four-container zig-zag crossing in the diagonal channel frame.
 const jumps=LOCAL_JUMPS;
 for(let i=0;i<jumps.length;i++){const p=jumps[i],cube=channelBox(i===0?'PR container jump stack':'PR jump cube '+(i+1),p.x,.05,p.z,3.6,1.4,3.6,materials.plastic,true);cube.metadata={crossing:'mid-container-jump',platformId:i+1,walkTop:1.45,stationary:true,materialClass:'moulded-plastic',fixedPosition:true};for(const side of [-1,1])channelBox('PR jump cube '+(i+1)+' corner brace '+side,p.x+side*1.55,.12,p.z+side*1.55,.12,1.48,.12,materials.yellow);}
 channelBox('PR jump launch west',-9,.08,0,1.2,.16,4.8,materials.yellow);
 channelBox('PR jump landing east',9,.05,0,2.4,1.4,4.8,materials.gravel,true);
 channelRamp('PR jump west bank approach ramp',-15,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(-15,0))),-9.8,.12,0,4.8,.22,materials.gravel);channelRamp('PR jump east bank approach ramp',9.8,.12,15,samplePoisonRiverHeight(...Object.values(poisonRiverChannelToLocal(15,0))),0,4.8,.22,materials.gravel);
 // Real elevated AWP nests with enclosed firing rooms and slit openings.
 const sniper=(side,x,z,base,metal)=>{
  const label=side+' sniper perch',top=base+.5;
  ramp('PR '+label+' access ramp',x-14,samplePoisonRiverHeight(x-14,z),x-5.2,base+.5,z,3.8,.32,materials.concrete);
  box('PR '+label+' platform',x,base,z,9.2,.5,9.2,materials.concrete,true);
  for(const s of [-1,1]){
   box('PR '+label+' support '+s,x+s*3.8,top,z-3.8,.55,3.1,.55,materials.concrete,true);
   box('PR '+label+' side wall rear '+s,x+s*4.35,top,z-2.85,.48,3.1,3.5,metal,true);
   box('PR '+label+' side wall front '+s,x+s*4.35,top,z+2.85,.48,3.1,3.5,metal,true);
   box('PR '+label+' access doorway lintel '+s,x+s*4.35,top+2.45,z,.48,.65,2.2,metal,true);
  }
  box('PR '+label+' rear wall',x,top,z-4.35,9.2,3.1,.48,metal,true);
  box('PR '+label+' firing wall left',x-2.7,top,z+4.35,3.8,3.1,.48,metal,true);
  box('PR '+label+' firing wall right',x+2.7,top,z+4.35,3.8,3.1,.48,metal,true);
  box('PR '+label+' firing slit lintel',x,top+2.35,z+4.35,1.6,.75,.48,metal,true);
  box('PR '+label+' firing sill',x,top,z+4.35,1.6,1.35,.48,materials.concrete,true);
  box('PR '+label+' partial roof',x,top+3.1,z-2.15,9.2,.38,4.7,materials.roof);
  box('PR '+label+' firing bench',x,top+.82,z+1.8,3.2,.18,1,materials.steel,true);
  box('PR '+label+' parapet',x,top,z+4.8,9.2,.95,.45,materials.concrete,true);
 };
 sniper('west',-28,-12,7.9,materials.steel);sniper('east',28,13,3.6,materials.rust);
 // A and B objective compounds.
 ground('PR laboratory apron',-42,35,18,14,materials.concrete,5.22);building('PR laboratory main',-42,35,17,13,6.2,materials.lab,false,5.2);
 for(const x of [-46.5,-37.5])box('PR laboratory interior bench',x,5.2,34,4.2,.92,1.25,materials.steel,true);
 box('PR laboratory analysis island',-42,5.2,30.5,3.6,1,1.4,materials.concrete,true);
 for(const [x,z] of [[-53,28],[-53,35],[-53,42],[-29,29],[-29,38]]){const y=samplePoisonRiverHeight(x,z);cylinder('PR laboratory chemical tank',x,y,z,2.8,4.5,materials.steel,16);}
 ground('PR server lowland',42,-35,18,14,materials.concreteDark,-1.33);building('PR server room main',42,-35,17,13,5.2,materials.server,false,-1.35);
 for(let i=0;i<6;i++){const x=36+(i%3)*3.1,z=-38+Math.floor(i/3)*5.1;box('PR server rack',x,-1.35,z,1.05,3.5,1.2,materials.server,true);}
 // Worker housing, abandoned structures and service yard.
 building('PR ruined building west',-78,-48,14,12,5.6,materials.brick,true,samplePoisonRiverHeight(-78,-48));
 building('PR intact building east',49,27,15,13,7,materials.plaster,false,samplePoisonRiverHeight(49,27));
 building('PR ruined pump house east',48,-3,12,10,5.4,materials.concreteDark,true,samplePoisonRiverHeight(48,-3));

 const vanY=samplePoisonRiverHeight(25,-19);
 box('PR Gazelle service truck cargo body',25,vanY+.35,-19,5.4,2.7,3.1,materials.truck);
 box('PR Gazelle service truck cab',25,vanY+.35,-22.2,2.5,2.35,2.7,materials.truck);
 for(const x of [23.2,26.8])for(const z of [-23,-17.2]){const w=B.MeshBuilder.CreateCylinder('PR Gazelle wheel',{diameter:.88,height:.4,tessellation:12},scene);w.position.set(x,vanY+.44,z);w.rotation.z=Math.PI/2;w.material=materials.black;}
 for(const [x,z] of [[-22,-28],[-25,-24],[22,27],[26,30]]){const y=samplePoisonRiverHeight(x,z);cylinder('PR industrial drum',x,y,z,1.1,1.35,materials.rust,12);}
 // Two 96-tree forests, with shared instanced meshes and trunk collision proxies.
 const treePlacements=[];
 const trees=(label,cx,count,spreadX,spreadZ,seed)=>{let state=seed>>>0;const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
  const trunk=B.MeshBuilder.CreateCylinder('PR forest '+label+' trunk instances',{diameter:1,height:1,tessellation:8},scene);trunk.material=materials.bark;trunk.isPickable=false;trunk.position.y=-1000;trunk.computeWorldMatrix(true);
  const canopy=B.MeshBuilder.CreateCylinder('PR forest '+label+' canopy instances',{height:1,diameterTop:.08,diameterBottom:1,tessellation:mobile?7:9},scene);canopy.material=materials.grass;canopy.isPickable=false;canopy.position.y=-1000;canopy.computeWorldMatrix(true);
  const tm=[],cm=[];
  for(let i=0;i<count;i++){const x=cx+(rand()-.5)*spreadX,z=(rand()-.5)*spreadZ,y=samplePoisonRiverHeight(x,z),th=3.2+rand()*2.1,d=.34+rand()*.18,yaw=rand()*Math.PI*2;
   tm.push(...B.Matrix.Compose(new B.Vector3(d,th,d),B.Quaternion.RotationYawPitchRoll(yaw,0,0),new B.Vector3(x,y+th/2+1000,z)).m);
   for(const l of [{d:3.1,h:2.1,o:1.05},{d:2.45,h:1.85,o:2},{d:1.65,h:1.5,o:2.85}])cm.push(...B.Matrix.Compose(new B.Vector3(l.d,l.h,l.d),B.Quaternion.RotationYawPitchRoll(rand()*Math.PI*2,0,0),new B.Vector3(x,y+th+l.o+1000,z)).m);
   const c=cylinder('PR forest trunk collider '+label+' '+(i+1),x,y,z,d,th,materials.collider,8);c.visibility=0;c.isPickable=false;c.checkCollisions=true;treePlacements.push({label,x,z,y,th});
  }
  trunk.thinInstanceSetBuffer('matrix',new Float32Array(tm),16,true);canopy.thinInstanceSetBuffer('matrix',new Float32Array(cm),16,true);
  trunk.metadata={instanceCount:count,sharedGeometry:true,sourceOffsetY:-1000};canopy.metadata={instanceCount:count*3,sharedGeometry:true,sourceOffsetY:-1000};
 };
 trees('west',-69,96,24,116,1337);trees('east',69,96,24,116,7331);
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiverTreePlacements=treePlacements;
 // Spawn groups and tactical route markers.
 const spawns=[{team:'T',x:-22,z:-68,material:materials.rust},{team:'CT',x:22,z:68,material:materials.lab}],offsets=[[0,0],[-3.2,-2.2],[3.2,-2.2],[-3.2,2.2],[3.2,2.2]];
 for(const s of spawns){for(const side of [-1,1]){const x=s.x+side*5.7,y=samplePoisonRiverHeight(x,s.z);box('PR '+s.team+' base barricade',x,y,s.z,.45,1.7,7.6,materials.steel,true);}
  for(let i=0;i<offsets.length;i++){const [dx,dz]=offsets[i],x=s.x+dx,z=s.z+dz,y=samplePoisonRiverHeight(x,z),m=B.MeshBuilder.CreateCylinder('PR '+s.team+' spawn marker '+(i+1),{diameter:.8,height:.12,tessellation:16},scene);m.position.set(x,y+.11,z);m.material=materials.yellow;m.metadata={team:s.team,spawnIndex:i+1,groundHeight:y};}
 }
 const route=[['PR route T to bridge',-7,.7,-51],['PR route bridge to A',-15,samplePoisonRiverHeight(-15,20)+.5,20],['PR route T to collector',7,.7,-50],['PR route collector to B',17,samplePoisonRiverHeight(17,20)+.5,20],['PR route MID jump',0,6.2,0]];
 for(const [name,x,y,z] of route){const m=B.MeshBuilder.CreateSphere(name,{diameter:.35,segments:6},scene);m.position.set(x,y,z);m.material=materials.yellow;}
 scene.metadata=scene.metadata||{};
 scene.metadata.poisonRiverTacticalLanes=POISON_RIVER_SPEC.tacticalLanes;
 const meshes=scene.meshes.slice(start);if(shadowGen){for(const mesh of meshes){const shadowRelevant=/^(PR (left bridge|bridge |right collector|collector |laboratory|server|west sniper|east sniper|ruined|intact|forest .* instances|hill shoulder boulder instances|container))/.test(mesh.name);if(shadowRelevant&&mesh.visibility!==0&&mesh.isVisible!==false)shadowGen.addShadowCaster(mesh);if(mesh.receiveShadows!==false)mesh.receiveShadows=true;}}const root=new B.TransformNode('PR diagonal map root',scene);
 for(const mesh of meshes)mesh.parent=root;
 root.rotation.y=POISON_RIVER_SPEC.mapRotationDegrees*Math.PI/180;root.metadata={coordinateFrame:POISON_RIVER_SPEC.coordinateFrame,localToWorld:'worldX=localZ;worldZ=-localX'};root.computeWorldMatrix(true);for(const mesh of meshes)mesh.computeWorldMatrix(true);
 scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=mobile?.0012:.001;scene.fogColor=B.Color3.FromHexString('#78858a');scene.fogEnabled=true;
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiver=POISON_RIVER_SPEC;scene.metadata.poisonRiverOrientation={axis:'diagonal-southwest-northeast',rotationDegrees:POISON_RIVER_SPEC.mapRotationDegrees,root:'PR diagonal map root',localToWorld:'worldX=localZ;worldZ=-localX',channelFrame:'local cross=(x-z)/sqrt(2); along=(x+z)/sqrt(2)',worldAnchors:POISON_RIVER_SPEC.objectives,worldSpawns:POISON_RIVER_SPEC.spawnAnchors};
 return{...validatePoisonRiverLayout(scene),mapId:POISON_RIVER_SPEC.id,terrainBands:{northHigh:5.2,southLow:-1.35,riverBed:-2.35},forests:{north:96,south:96,total:192,instanced:true},crossings:POISON_RIVER_SPEC.crossings.map(x=>x.id),objectives:['A laboratory','B server room'],prototype:false,runtimeIntegrated:true};
}
