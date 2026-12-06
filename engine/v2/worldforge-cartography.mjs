// SOLO WorldForge cartography systems: relief, authored structures, terrain layers and navigation QA.
import { seededRandom } from './worldforge-pipeline.mjs';

const finite = Number.isFinite;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a,b,x) => { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };

export const CARTOGRAPHY_VERSION = 1;
export const WATER_PRESETS = Object.freeze({
  toxic:{albedo:[.55,.67,.08],emissive:[.12,.16,.015],alpha:.78},
  river:{albedo:[.10,.32,.42],emissive:[.015,.045,.065],alpha:.72},
  swamp:{albedo:[.18,.31,.17],emissive:[.025,.055,.018],alpha:.82}
});
export function buildWaterRibbonLayout({start,end,width=8,y=0,preset='river'}={}){
 if(!start||!end||![start.x,start.z,end.x,end.z,width,y].every(finite)||width<1||!WATER_PRESETS[preset])throw new RangeError('Invalid water ribbon dimensions or preset.');
 const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);if(length<2)throw new RangeError('Water ribbon must be at least 2 metres long.');
 return {kind:'water',start:{...start},end:{...end},width,y,length,yaw:Math.atan2(dx,dz),center:{x:(start.x+end.x)/2,z:(start.z+end.z)/2},preset};
}
export function createWaterRibbonMesh(B,scene,layout){
 const root=new B.TransformNode('WorldForge water ribbon',scene),mesh=B.MeshBuilder.CreateGround('WorldForge water surface',{width:layout.width,height:layout.length,subdivisions:1},scene),palette=WATER_PRESETS[layout.preset];
 const material=new B.PBRMaterial('WorldForge '+layout.preset+' water',scene);material.albedoColor=new B.Color3(...palette.albedo);material.emissiveColor=new B.Color3(...palette.emissive);material.metallic=.22;material.roughness=.12;material.alpha=palette.alpha;material.transparencyMode=B.PBRMaterial.PBRMATERIAL_ALPHABLEND;material.backFaceCulling=false;
 mesh.material=material;mesh.position.set(layout.center.x,layout.y,layout.center.z);mesh.rotation.y=layout.yaw;mesh.parent=root;mesh.isPickable=true;mesh.checkCollisions=false;mesh.receiveShadows=false;mesh.metadata={worldForgeStructure:{kind:'water',preset:layout.preset,width:layout.width,length:layout.length}};
 root.metadata={worldForgeStructure:{kind:'water',...layout}};return {root,meshes:[mesh],layout};
}
export const SKY_PRESETS = Object.freeze({
  clear:{horizon:[.62,.40,.27],zenith:[.035,.085,.19],sun:[1,.64,.35],sunDirection:[-.52,.24,.82]},
  overcast:{horizon:[.38,.43,.47],zenith:[.09,.14,.20],sun:[.68,.70,.72],sunDirection:[-.45,.30,.84]},
  dusk:{horizon:[.78,.30,.16],zenith:[.035,.065,.16],sun:[1,.48,.22],sunDirection:[-.62,.18,.76]},
  storm:{horizon:[.22,.25,.29],zenith:[.012,.022,.045],sun:[.40,.43,.47],sunDirection:[-.40,.36,.84]}
});
export function resolveSkyPalette(preset='overcast'){
 const value=SKY_PRESETS[preset];if(!value)throw new RangeError('Unknown sky preset: '+preset);
 return {preset,...value,horizon:[...value.horizon],zenith:[...value.zenith],sun:[...value.sun],sunDirection:[...value.sunDirection]};
}


export function applyTerrainProfile(samples, config, features = []) {
  const {segmentsX,segmentsZ,width,depth,minHeight=0,maxHeight=24}=config||{};
  if(!samples||samples.length!==(segmentsX+1)*(segmentsZ+1)||![segmentsX,segmentsZ,width,depth,minHeight,maxHeight].every(finite)||width<=0||depth<=0||maxHeight<=minHeight) throw new RangeError('Invalid terrain profile input.');
  const out=Array.from(samples,v=>clamp(Number(v),0,1));
  for(const feature of features){
    const types=['valley','ridge','plateau','pit','berm','trench','channel','ridge-line'];
    if(!feature||!types.includes(feature.type)||![feature.x,feature.z,feature.radius,feature.strength].every(finite)||feature.radius<=0)throw new TypeError('Invalid terrain feature.');
    const linear=feature.type==='channel'||feature.type==='ridge-line',endX=linear&&finite(feature.endX)?feature.endX:feature.x,endZ=linear&&finite(feature.endZ)?feature.endZ:feature.z,dx=endX-feature.x,dz=endZ-feature.z,len2=dx*dx+dz*dz;
    const radius=feature.radius,strength=clamp(feature.strength,-1,1);
    for(let z=0;z<=segmentsZ;z++)for(let x=0;x<=segmentsX;x++){
      const wx=(x/segmentsX-.5)*width,wz=(z/segmentsZ-.5)*depth;
      let distance;
      if(linear){const t=clamp(((wx-feature.x)*dx+(wz-feature.z)*dz)/(len2||1),0,1);distance=Math.hypot(wx-(feature.x+t*dx),wz-(feature.z+t*dz));}
      else distance=Math.hypot(wx-feature.x,wz-feature.z);
      const d=distance/radius;if(d>=1.8)continue;
      const falloff=Math.exp(-4.5*d*d);let delta=0;
      if(feature.type==='channel')delta=-Math.abs(strength)*(1-smoothstep(.48,1,d));
      else if(feature.type==='valley'||feature.type==='pit'||feature.type==='trench')delta=-Math.abs(strength)*falloff;
      else if(feature.type==='ridge'||feature.type==='berm'||feature.type==='ridge-line')delta=Math.abs(strength)*falloff;
      else delta=Math.abs(strength)*(1-smoothstep(.55,1,d))*falloff;
      const i=z*(segmentsX+1)+x;out[i]=clamp(out[i]+delta,0,1);
    }
  }
  return out;
}
export function buildTerrainLayerColors(positions, normals, {grass=[.20,.29,.16],soil=[.34,.25,.16],rock=[.39,.40,.38],snow=[.72,.75,.76],rockSlope=.62,highAltitude=.84}={}) {
  if(!Array.isArray(positions)||positions.length%3||!Array.isArray(normals)||normals.length!==positions.length) throw new TypeError('Terrain positions and normals must be matching XYZ arrays.');
  const colors=[];
  for(let i=0;i<positions.length;i+=3){
    const slope=1-clamp(Math.abs(normals[i+1]||0),0,1),height=clamp((positions[i+1]||0)/40,0,1);
    const rockMix=smoothstep(rockSlope-.12,rockSlope+.12,slope),snowMix=smoothstep(highAltitude,1,height);
    const soilMix=(1-rockMix)*smoothstep(.18,.34,height);
    const base=grass.map((v,k)=>v*(1-rockMix-soilMix)+soil[k]*soilMix+rock[k]*rockMix);
    for(let k=0;k<3;k++)colors.push(clamp(base[k]*(1-snowMix)+snow[k]*snowMix,0,1));
    colors.push(1);
  }
  return colors;
}

export function buildBridgeLayout({start,end,width=5,deckY=2,deckThickness=.38,railHeight=1.05,supportSpacing=8,style='truss'}={}) {
  if(!start||!end||![start.x,start.z,end.x,end.z,width,deckY,deckThickness,railHeight,supportSpacing].every(finite)||width<2||deckThickness<=0||supportSpacing<2||!['truss','suspension','arch'].includes(style)) throw new RangeError('Invalid bridge dimensions or style.');
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);if(length<4)throw new RangeError('Bridge span must be at least 4 metres.');
  const yaw=Math.atan2(dx,dz),midX=(start.x+end.x)/2,midZ=(start.z+end.z)/2,beams=[],cables=[];
  beams.push({kind:'deck',x:midX,z:midZ,y:deckY-deckThickness/2,length,width,height:deckThickness,yaw});
  for(const side of [-1,1]){
    const ox=Math.cos(yaw)*side*width/2,oz=-Math.sin(yaw)*side*width/2;
    beams.push({kind:'girder',x:midX+ox,z:midZ+oz,y:deckY-.12,length,width:.34,height:.48,yaw});
    beams.push({kind:'rail',x:midX+ox,z:midZ+oz,y:deckY+railHeight,length,width:.14,height:.14,yaw});
    const count=Math.max(2,Math.ceil(length/2.2));for(let i=0;i<=count;i++){const t=i/count;beams.push({kind:'post',x:start.x+dx*t+ox,z:start.z+dz*t+oz,y:deckY+railHeight/2,length:.14,width:.14,height:railHeight,yaw});}
  }
  if(style==='truss'){
    for(const side of [-1,1]){const ox=Math.cos(yaw)*side*(width/2-.22),oz=-Math.sin(yaw)*side*(width/2-.22),bays=Math.max(2,Math.ceil(length/4));
      for(let i=0;i<bays;i++){const t0=i/bays,t1=(i+1)/bays;cables.push({kind:'truss-diagonal',radius:.11,points:[{x:start.x+dx*t0+ox,y:deckY+.12,z:start.z+dz*t0+oz},{x:start.x+dx*t1+ox,y:deckY+railHeight,z:start.z+dz*t1+oz}]});cables.push({kind:'truss-diagonal',radius:.11,points:[{x:start.x+dx*t0+ox,y:deckY+railHeight,z:start.z+dz*t0+oz},{x:start.x+dx*t1+ox,y:deckY+.12,z:start.z+dz*t1+oz}]});}
    }
  }else if(style==='suspension'){
    const towerHeight=railHeight+4;for(const t of [.18,.82]){const x=start.x+dx*t,z=start.z+dz*t;beams.push({kind:'tower',x,z,y:deckY+towerHeight/2,length:.72,width:.72,height:towerHeight,yaw});}
    for(const side of [-1,1]){const ox=Math.cos(yaw)*side*(width/2-.25),oz=-Math.sin(yaw)*side*(width/2-.25),points=[];for(let i=0;i<=20;i++){const t=i/20;points.push({x:start.x+dx*t+ox,y:deckY+railHeight+1.4+Math.sin(Math.PI*t)*2.1,z:start.z+dz*t+oz});}cables.push({kind:'main-cable',radius:.12,points});for(let i=1;i<20;i++){const p=points[i];cables.push({kind:'hanger',radius:.055,points:[{x:p.x,y:deckY+railHeight,z:p.z},p]});}}
  }else{
    for(const side of [-1,1]){const ox=Math.cos(yaw)*side*(width/2-.32),oz=-Math.sin(yaw)*side*(width/2-.32),points=[];for(let i=0;i<=24;i++){const t=i/24;points.push({x:start.x+dx*t+ox,y:deckY+4.6*4*t*(1-t),z:start.z+dz*t+oz});}cables.push({kind:'arch-rib',radius:.24,points});for(let i=2;i<23;i+=2){const p=points[i];cables.push({kind:'arch-hanger',radius:.07,points:[{x:p.x,y:deckY+.1,z:p.z},p]});}}
  }
  const piers=Math.max(0,Math.floor(length/supportSpacing)-1);for(let i=1;i<=piers;i++){const t=i/(piers+1);beams.push({kind:'pier',x:start.x+dx*t,z:start.z+dz*t,y:deckY/2,length:.9,width:1.1,height:deckY,yaw});}
  return {kind:'bridge',style,start:{...start},end:{...end},length,width,deckY,yaw,beams,cables,walkSurface:{minY:deckY-deckThickness,maxY:deckY}};
}
export function buildArchCollectorGeometry({start,end,centerY=0,innerRadius=2.1,wallThickness=.32,longitudinalSegments=24,archSegments=20}={}) {
  if(!start||!end||![start.x,start.z,end.x,end.z,centerY,innerRadius,wallThickness,longitudinalSegments,archSegments].every(finite)||innerRadius<.8||wallThickness<.12||longitudinalSegments<2||archSegments<6) throw new RangeError('Invalid collector geometry.');
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
  if(length<4)throw new RangeError('Collector must have a usable passage length.');
  const axis={x:dx/length,z:dz/length},side={x:-axis.z,z:axis.x},outerRadius=innerRadius+wallThickness;
  const positions=[],uvs=[],indices=[];
  const rings=longitudinalSegments+1,arc=archSegments+1;
  for(const radius of [outerRadius,innerRadius]){
    const base=positions.length/3;
    for(let i=0;i<rings;i++){
      const t=i/longitudinalSegments,cx=start.x+dx*t,cz=start.z+dz*t;
      for(let j=0;j<arc;j++){
        const a=Math.PI*j/archSegments;
        positions.push(cx+side.x*Math.cos(a)*radius,centerY+Math.sin(a)*radius,cz+side.z*Math.cos(a)*radius);
        uvs.push(t,j/archSegments);
      }
    }
    for(let i=0;i<longitudinalSegments;i++)for(let j=0;j<archSegments;j++){
      const a=base+i*arc+j,b=a+arc,c=a+1,d=b+1;
      if(radius===outerRadius)indices.push(a,b,c,c,b,d);else indices.push(a,c,b,c,d,b);
    }
  }
  const floor=[start.x-side.x*innerRadius,centerY-.08,start.z-side.z*innerRadius,
    start.x+side.x*innerRadius,centerY-.08,start.z+side.z*innerRadius,
    end.x+side.x*innerRadius,centerY-.08,end.z+side.z*innerRadius,
    end.x-side.x*innerRadius,centerY-.08,end.z-side.z*innerRadius];
  const floorOffset=positions.length/3;
  for(let i=0;i<floor.length;i+=3){positions.push(floor[i],floor[i+1],floor[i+2]);uvs.push((i/3)%2,Math.floor(i/3)/2);}
  indices.push(floorOffset,floorOffset+1,floorOffset+2,floorOffset,floorOffset+2,floorOffset+3);
  return {kind:'arch-collector',positions,uvs,indices,length,innerRadius,outerRadius,clearWidth:innerRadius*2,clearHeight:innerRadius,centerY,axis,side,entry:{x:start.x,z:start.z},exit:{x:end.x,z:end.z},floorY:centerY-.08,triangleCount:indices.length/3};
}

export function buildNavigationSurface({minX,maxX,minZ,maxZ,cellSize=1.5,groundHeightAt=()=>0,maxSlopeDegrees=38,blockedAt=()=>false}={}) {
  if(![minX,maxX,minZ,maxZ,cellSize,maxSlopeDegrees].every(finite)||maxX<=minX||maxZ<=minZ||cellSize<=0||maxSlopeDegrees<=0||maxSlopeDegrees>=89)throw new RangeError('Invalid navigation surface bounds.');
  const width=Math.ceil((maxX-minX)/cellSize),height=Math.ceil((maxZ-minZ)/cellSize),walkable=new Uint8Array(width*height),cost=new Float32Array(width*height);
  const rise=cellSize*.5,maxRise=Math.tan(maxSlopeDegrees*Math.PI/180);
  let walkableCount=0;
  for(let z=0;z<height;z++)for(let x=0;x<width;x++){
    const wx=minX+(x+.5)*cellSize,wz=minZ+(z+.5)*cellSize,y=groundHeightAt(wx,wz);
    const dx=(groundHeightAt(wx+rise,wz)-groundHeightAt(wx-rise,wz))/(2*rise),dz=(groundHeightAt(wx,wz+rise)-groundHeightAt(wx,wz-rise))/(2*rise);
    const slope=Math.hypot(dx,dz),i=z*width+x,blocked=blockedAt(wx,wz,y);
    if(finite(y)&&slope<=maxRise&&!blocked){walkable[i]=1;cost[i]=1+slope*2;walkableCount++;}
    else cost[i]=Infinity;
  }
  return {kind:'solo-nav-surface-v1',minX,minZ,maxX,maxZ,width,height,cellSize,walkable,cost,walkableCount,blockedCount:width*height-walkableCount};
}

export const NATURAL_SCATTER_PROFILES=Object.freeze({
 grass:{distribution:'clustered',scaleRange:[.55,1.25],maxSlopeDegrees:48,minSpacing:.35,clusterRadius:4},
 'forest-litter':{distribution:'clustered',scaleRange:[.65,1.3],maxSlopeDegrees:42,minSpacing:.12,clusterRadius:3},
 stone:{distribution:'clustered',scaleRange:[.65,1.85],maxSlopeDegrees:62,minSpacing:1.4,clusterRadius:5},
 root:{distribution:'edge',scaleRange:[.7,1.45],maxSlopeDegrees:52,minSpacing:.65,clusterRadius:5},
 branch:{distribution:'clustered',scaleRange:[.6,1.5],maxSlopeDegrees:58,minSpacing:.45,clusterRadius:4},
 moss:{distribution:'clustered',scaleRange:[.45,1.5],maxSlopeDegrees:25,minSpacing:.18,clusterRadius:3},
 lichen:{distribution:'clustered',scaleRange:[.4,1.15],maxSlopeDegrees:72,minSpacing:.08,clusterRadius:2},
 'small-vegetation':{distribution:'clustered',scaleRange:[.5,1.3],maxSlopeDegrees:38,minSpacing:.5,clusterRadius:4},
 erosion:{distribution:'edge',scaleRange:[.8,1.2],maxSlopeDegrees:82,minSpacing:2,clusterRadius:8},
 trail:{distribution:'edge',scaleRange:[.8,1.2],maxSlopeDegrees:22,minSpacing:2.2,clusterRadius:10},
 rubble:{distribution:'clustered',scaleRange:[.5,1.65],maxSlopeDegrees:62,minSpacing:.55,clusterRadius:4},
 other:{distribution:'uniform',scaleRange:[.82,1.18],maxSlopeDegrees:32,minSpacing:0,clusterRadius:8}
});

export function scatterAuthoredBiome({sourceMesh=null,sourceMeshes=null,count=100,density=1,bounds,seed=1,sampleHeight=()=>0,sampleSlope=null,maxSlopeDegrees=90,excludeZones=[],scaleRange=[.82,1.18],minSpacing=0,distribution='category',clusterCount=6,clusterRadius=8,manualPlacements=[],categoryProfiles=NATURAL_SCATTER_PROFILES}={}) {
  const sources=Array.isArray(sourceMeshes)?sourceMeshes:(sourceMesh?[sourceMesh]:[]);
  if(!sources.length||sources.some(mesh=>!mesh?.createInstance))throw new TypeError('Biome scatter requires authored instancable source meshes; procedural placeholders are not accepted.');
  if(!Number.isInteger(count)||count<0||!finite(density)||density<=0||count*density>5000||!bounds||![bounds.minX,bounds.maxX,bounds.minZ,bounds.maxZ].every(finite)||bounds.maxX<=bounds.minX||bounds.maxZ<=bounds.minZ)throw new RangeError('Invalid biome scatter bounds or density.');
  if(!Array.isArray(scaleRange)||scaleRange.length!==2||!scaleRange.every(finite)||scaleRange[0]<=0||scaleRange[1]<scaleRange[0]||!finite(minSpacing)||minSpacing<0||!finite(maxSlopeDegrees)||maxSlopeDegrees<0||maxSlopeDegrees>90)throw new RangeError('Invalid biome scale, spacing or slope controls.');
  if(!['category','uniform','clustered','edge'].includes(distribution)||!Number.isInteger(clusterCount)||clusterCount<1||!finite(clusterRadius)||clusterRadius<=0||!Array.isArray(manualPlacements))throw new TypeError('Invalid biome distribution settings.');
  const random=seededRandom(seed),out=[],targetCount=Math.round(count*density),clustersByCategory=new Map();
  const inside=(x,z)=>x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ;
  const excluded=(x,z)=>excludeZones.some(r=>Math.hypot(x-r.x,z-r.z)<r.radius);
  const sample=(x,z)=>{const y=sampleHeight(x,z),slope=sampleSlope?sampleSlope(x,z):Math.atan(Math.hypot(sampleHeight(x+.5,z)-sampleHeight(x-.5,z),sampleHeight(x,z+.5)-sampleHeight(x,z-.5)))*180/Math.PI;return {y,slope};};
  const profileFor=index=>{const category=sources[index].metadata?.worldForgeCategory||sources[index].metadata?.naturalCategory||'other';return {category,...(categoryProfiles[category]||categoryProfiles.other||{})};};
  for(let i=0,attempts=0;i<targetCount&&attempts<targetCount*48+96;attempts++){
    const sourceIndex=Math.floor(random()*sources.length),profile=profileFor(sourceIndex);
    const placementDistribution=distribution==='category'?(profile.distribution||'uniform'):distribution;
    const placementScaleRange=distribution==='category'&&profile.scaleRange?profile.scaleRange:scaleRange;
    const placementSpacing=distribution==='category'&&finite(profile.minSpacing)?profile.minSpacing:minSpacing;
    const placementClusterRadius=distribution==='category'&&finite(profile.clusterRadius)?profile.clusterRadius:clusterRadius;
    const placementMaxSlope=distribution==='category'&&finite(profile.maxSlopeDegrees)?Math.min(maxSlopeDegrees,profile.maxSlopeDegrees):maxSlopeDegrees;
    let x,z,clusterId=null;
    if(placementDistribution==='clustered'){
      if(!clustersByCategory.has(profile.category))clustersByCategory.set(profile.category,Array.from({length:clusterCount},()=>({x:bounds.minX+random()*(bounds.maxX-bounds.minX),z:bounds.minZ+random()*(bounds.maxZ-bounds.minZ)})));
      const clusters=clustersByCategory.get(profile.category);clusterId=Math.floor(random()*clusters.length);const center=clusters[clusterId],angle=random()*Math.PI*2,radius=Math.sqrt(-2*Math.log(Math.max(1e-8,random())))*placementClusterRadius*.45;x=center.x+Math.cos(angle)*radius;z=center.z+Math.sin(angle)*radius;
    }else if(placementDistribution==='edge'){
      const edge=Math.floor(random()*4),t=random();x=edge===0?bounds.minX:edge===1?bounds.maxX:bounds.minX+t*(bounds.maxX-bounds.minX);z=edge===2?bounds.minZ:edge===3?bounds.maxZ:bounds.minZ+t*(bounds.maxZ-bounds.minZ);
    }else{x=bounds.minX+random()*(bounds.maxX-bounds.minX);z=bounds.minZ+random()*(bounds.maxZ-bounds.minZ);}
    if(!inside(x,z)||excluded(x,z))continue;
    if(placementSpacing>0&&out.some(p=>p.category===profile.category&&Math.hypot(x-p.x,z-p.z)<placementSpacing))continue;
    const {y,slope}=sample(x,z);if(!finite(y)||!finite(slope)||slope>placementMaxSlope)continue;
    out.push({x,y,z,rotationY:random()*Math.PI*2,scale:placementScaleRange[0]+random()*(placementScaleRange[1]-placementScaleRange[0]),sourceIndex,category:profile.category,variationSeed:Math.floor(random()*0x7fffffff),clusterId,distribution:placementDistribution,manual:false});i++;
  }
  for(const item of manualPlacements){
    if(!item||!finite(item.x)||!finite(item.z)||!inside(item.x,item.z))throw new RangeError('Manual biome placement must be inside the terrain bounds.');
    if(excluded(item.x,item.z)&&item.force!==true)throw new Error('Manual biome placement intersects an exclusion zone; set force=true only for an intentional override.');
    const {y}=sample(item.x,item.z),sourceIndex=Number.isInteger(item.sourceIndex)?item.sourceIndex:0;
    if(sourceIndex<0||sourceIndex>=sources.length)throw new RangeError('Manual biome placement sourceIndex is out of range.');
    const profile=profileFor(sourceIndex),manualScale=finite(item.scale)?item.scale:(profile.scaleRange?.[0]??scaleRange[0]);
    out.push({x:item.x,y:finite(item.y)?item.y:y,z:item.z,rotationY:finite(item.rotationY)?item.rotationY:0,scale:manualScale,sourceIndex,category:profile.category,variationSeed:Math.floor(random()*0x7fffffff),clusterId:null,distribution:'manual',manual:true});
  }
  return out;
}

export function auditCartography({metrics={},budgets={},assets=[],structures=[],terrain=null}={}) {
  const issues=[];
  if(!terrain)issues.push({severity:'critical',code:'terrain-missing',message:'Не создан рельеф карты.'});
  for(const [key,limit] of Object.entries(budgets))if(finite(limit)&&finite(metrics[key])&&metrics[key]>limit)issues.push({severity:'critical',code:'budget-'+key,message:key+' '+metrics[key]+' / '+limit});
  for(const asset of assets)if(!asset||!asset.license||!(asset.provenance==='authored'||(asset.author&&asset.source)))issues.push({severity:'warning',code:'asset-provenance',message:'У ассета отсутствует подтверждённое авторство, источник или лицензия.'});
  if(structures.some(s=>s.kind==='bridge'&&!s.walkSurface))issues.push({severity:'critical',code:'bridge-walk-surface',message:'У моста отсутствует игровая поверхность.'});
  if(structures.some(s=>s.kind==='arch-collector'&&(!s.clearWidth||!s.clearHeight)))issues.push({severity:'critical',code:'collector-clearance',message:'Недостаточный просвет коллектора.'});
  return {passed:!issues.some(x=>x.severity==='critical'),issues};
}

export function createBridgeMeshes(B,scene,layout,{deckMaterial,steelMaterial,concreteMaterial}={}) {
  const root=new B.TransformNode('WorldForge bridge assembly',scene),created=[];
  for(const beam of layout.beams){
    const mesh=B.MeshBuilder.CreateBox('bridge-'+beam.kind,{width:beam.width,height:beam.height,depth:beam.length},scene);
    mesh.position.set(beam.x,beam.y,beam.z);mesh.rotation.y=beam.yaw;
    mesh.material=beam.kind==='deck'?deckMaterial:beam.kind==='pier'?concreteMaterial:steelMaterial;
    mesh.checkCollisions=['deck','pier'].includes(beam.kind);mesh.receiveShadows=true;mesh.parent=root;created.push(mesh);
  }
  for(const cable of layout.cables||[]){const path=cable.points.map(p=>new B.Vector3(p.x,p.y,p.z));const mesh=B.MeshBuilder.CreateTube('bridge-'+cable.kind,{path,radius:cable.radius,tessellation:6,cap:B.Mesh.NO_CAP},scene);mesh.material=cable.kind==='arch-rib'?concreteMaterial:steelMaterial;mesh.parent=root;mesh.isPickable=true;mesh.checkCollisions=false;mesh.receiveShadows=true;created.push(mesh);}
  root.metadata={worldForgeStructure:{kind:'bridge',style:layout.style,length:layout.length,width:layout.width,deckY:layout.deckY}};
  return {root,meshes:created,walkSurface:layout.walkSurface,layout};
}

export function createArchCollectorMesh(B,scene,geometry,material) {
  const mesh=new B.Mesh('WorldForge arch collector',scene),data=new B.VertexData();
  data.positions=geometry.positions;data.indices=geometry.indices;data.uvs=geometry.uvs;data.normals=[];
  B.VertexData.ComputeNormals(data.positions,data.indices,data.normals);data.applyToMesh(mesh,true);
  mesh.material=material;mesh.checkCollisions=true;mesh.isPickable=true;mesh.receiveShadows=true;
  mesh.metadata={worldForgeStructure:{kind:'arch-collector',clearWidth:geometry.clearWidth,clearHeight:geometry.clearHeight,length:geometry.length,entry:geometry.entry,exit:geometry.exit,floorY:geometry.floorY}};
  return {root:mesh,meshes:[mesh],geometry};
}

export function createAtmosphericSky(B,scene,{preset='overcast',diameter=1600,segments=32}={}){
  const palette=resolveSkyPalette(preset),root=new B.TransformNode('WorldForge atmospheric sky',scene);
  const sky=B.MeshBuilder.CreateSphere('WorldForge sky dome',{diameter,segments,sideOrientation:B.Mesh.BACKSIDE},scene);
  const positions=sky.getVerticesData(B.VertexBuffer.PositionKind),colors=[];
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2],length=Math.hypot(x,y,z)||1,ny=y/length;
    const t=smoothstep(-.06,.78,ny),sunDir=palette.sunDirection,dot=clamp((x/length)*sunDir[0]+ny*sunDir[1]+(z/length)*sunDir[2],-1,1),glow=Math.pow(Math.max(0,dot),42)*.72;
    for(let k=0;k<3;k++){const base=palette.horizon[k]*(1-t)+palette.zenith[k]*t;colors.push(clamp(base*(1-glow)+palette.sun[k]*glow,0,1));}
    colors.push(1);
  }
  sky.setVerticesData(B.VertexBuffer.ColorKind,colors,true,4);
  const material=new B.StandardMaterial('WorldForge atmospheric sky material',scene);
  material.disableLighting=true;material.backFaceCulling=false;material.useVertexColors=true;material.useVertexAlpha=false;material.fogEnabled=false;
  sky.material=material;sky.metadata={worldForge:{referenceOnly:true}};sky.parent=root;sky.infiniteDistance=true;sky.isPickable=false;sky.checkCollisions=false;sky.alwaysSelectAsActiveMesh=true;
  const direction=new B.Vector3(...palette.sunDirection).normalize(),sun=B.MeshBuilder.CreateSphere('WorldForge sky sun glow',{diameter:14,segments:12},scene);
  const sunMat=new B.StandardMaterial('WorldForge sky sun material',scene);sunMat.disableLighting=true;sunMat.emissiveColor=new B.Color3(...palette.sun);sunMat.backFaceCulling=false;
  sun.material=sunMat;sun.metadata={worldForge:{referenceOnly:true}};sun.position=direction.scale(diameter*.43);sun.parent=root;sun.isPickable=false;sun.infiniteDistance=true;
  root.metadata={worldForgeSky:{preset,diameter,segments}};return {root,meshes:[sky,sun],preset,palette};
}


/**
 * Geometry gate for every GLB entering the cartographer.
 * It checks real imported mesh buffers and world bounds before the asset is
 * accepted into the map scene. Warnings remain visible; unsafe geometry blocks placement.
 */
export function auditAuthoredAssetGeometry({meshes=[],maxTriangles=120000,maxVertices=100000}={}) {
 const issues=[];
 if(!Array.isArray(meshes)||!meshes.length)issues.push({severity:'critical',code:'mesh-missing',message:'GLB не содержит мешей.'});
 let vertices=0,triangles=0,degenerateTriangles=0,missingNormals=0;
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(let meshIndex=0;meshIndex<(Array.isArray(meshes)?meshes.length:0);meshIndex++){
  const mesh=meshes[meshIndex];
  if(!mesh||mesh.isDisposed?.()){issues.push({severity:'critical',code:'mesh-disposed',message:'Меш '+meshIndex+' уже удалён.'});continue;}
  const vertexCount=Number(mesh.getTotalVertices?.()||0),indices=mesh.getIndices?.()||null;
  const positions=mesh.getVerticesData?.('position')||null,normals=mesh.getVerticesData?.('normal')||null;
  const indexCount=indices?.length??Number(mesh.getTotalIndices?.()||0);
  vertices+=vertexCount;triangles+=Math.floor(indexCount/3);
  if(vertexCount<3||!positions||positions.length<vertexCount*3){
   issues.push({severity:'critical',code:'vertex-buffer',message:'Меш '+(mesh.name||meshIndex)+' не имеет корректного буфера вершин.'});
   continue;
  }
  if(!normals||normals.length<vertexCount*3)missingNormals++;
  let finitePositions=true;
  for(let i=0;i<vertexCount;i++){
   const x=Number(positions[i*3]),y=Number(positions[i*3+1]),z=Number(positions[i*3+2]);
   if(![x,y,z].every(finite)){finitePositions=false;break;}
   bounds.min[0]=Math.min(bounds.min[0],x);bounds.min[1]=Math.min(bounds.min[1],y);bounds.min[2]=Math.min(bounds.min[2],z);
   bounds.max[0]=Math.max(bounds.max[0],x);bounds.max[1]=Math.max(bounds.max[1],y);bounds.max[2]=Math.max(bounds.max[2],z);
  }
  if(!finitePositions)issues.push({severity:'critical',code:'non-finite-vertex',message:'Меш '+(mesh.name||meshIndex)+' содержит NaN или бесконечные координаты.'});
  if(indices&&finitePositions){
   for(let i=0;i+2<indices.length;i+=3){
    const ia=indices[i]*3,ib=indices[i+1]*3,ic=indices[i+2]*3;
    if(ia+2>=positions.length||ib+2>=positions.length||ic+2>=positions.length){degenerateTriangles++;continue;}
    const abx=positions[ib]-positions[ia],aby=positions[ib+1]-positions[ia+1],abz=positions[ib+2]-positions[ia+2];
    const acx=positions[ic]-positions[ia],acy=positions[ic+1]-positions[ia+1],acz=positions[ic+2]-positions[ia+2];
    const cx=aby*acz-abz*acy,cy=abz*acx-abx*acz,cz=abx*acy-aby*acx;
    if(cx*cx+cy*cy+cz*cz<1e-16)degenerateTriangles++;
   }
  }
  if(!mesh.material)issues.push({severity:'warning',code:'material-missing',message:'У меша '+(mesh.name||meshIndex)+' не назначен материал.'});
 }
 if(vertices>maxVertices)issues.push({severity:'critical',code:'vertex-budget',message:'Слишком много вершин: '+vertices+' / '+maxVertices+'.'});
 if(triangles>maxTriangles)issues.push({severity:'critical',code:'triangle-budget',message:'Слишком много треугольников: '+triangles+' / '+maxTriangles+'.'});
 if(degenerateTriangles>Math.max(2,Math.floor(triangles*.002)))issues.push({severity:'critical',code:'degenerate-triangles',message:'В геометрии слишком много вырожденных треугольников: '+degenerateTriangles+'.'});
 const size=bounds.min.every(finite)&&bounds.max.every(finite)?bounds.max.map((v,i)=>v-bounds.min[i]):[0,0,0];
 if(size.some(v=>!finite(v)||v<=1e-5))issues.push({severity:'critical',code:'invalid-bounds',message:'Модель имеет нулевой или некорректный габарит.'});
 if(missingNormals)issues.push({severity:'warning',code:'missing-normals',message:'У '+missingNormals+' мешей отсутствуют нормали; проверь освещение и экспорт.'});
 if(triangles>30000)issues.push({severity:'warning',code:'high-triangle-count',message:'Модель тяжёлая для мобильной карты; требуется LOD или оптимизация.'});
 return {passed:!issues.some(issue=>issue.severity==='critical'),issues,metrics:{vertices,triangles,degenerateTriangles,meshCount:Array.isArray(meshes)?meshes.length:0,size}};
}
