/** Instanced conifer woodland for the active Poison River Stage 1 runtime. */
import * as L from './poison-river-layout.mjs';


const TREE_COUNT_DESKTOP=460,TREE_COUNT_MOBILE=320;
const SHRUB_COUNT_DESKTOP=160,SHRUB_COUNT_MOBILE=110;
const ROCK_COUNT_DESKTOP=80,ROCK_COUNT_MOBILE=50;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const random=(seed)=>{let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};};

function pointToRectDistance(x,z,cx,z0,z1){
  const dz=z<z0?z0-z:z>z1?z-z1:0;
  return Math.hypot(x-cx,dz);
}
function crossingClearance(x,z){
  for(const crossing of Object.values(L.CROSSINGS)){
    const cx=L.planToWorld(crossing.u,1000).x;
    if(pointToRectDistance(x,z,cx,crossing.z0,crossing.z1)<11)return false;
  }
  return true;
}
function treeSiteAllowed(x,z){
  if(x< -84||x>84||z< -158||z>158)return false;
  if(['T','CT'].some(n=>L.zoneDistance(n,x,z)<21))return false;
  if(['A','B'].some(n=>L.zoneDistance(n,x,z)<23))return false;
  if(L.trailDistance(x,z)<4.8)return false;
  if(x<L.RIVER.endX&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x)+9)return false;
  if(L.sourceStreamDistance(x,z)<5)return false;
  if(L.inTunnelCut(x,z))return false;
  if(!crossingClearance(x,z))return false;
  if(L.mountainHeight(x,z)>12)return false;
  return true;
}
function woodlandBand(x,z,r){
  const edge=Math.min(84-Math.abs(x),158-Math.abs(z));
  const edgeWood=edge<28;
  const sideWood=x< -43||x>49;
  const endWood=Math.abs(z)>72;
  return edgeWood||sideWood||endWood||r()<.18;
}

/** Pure deterministic placement plan; authored routes/objective clearances are preserved. */
export function planStage1Forest({mobile=false,seed=0x51f15e}={}){
  const rng=random(seed),treeCount=mobile?TREE_COUNT_MOBILE:TREE_COUNT_DESKTOP;
  const shrubCount=mobile?SHRUB_COUNT_MOBILE:SHRUB_COUNT_DESKTOP;
  const rockCount=mobile?ROCK_COUNT_MOBILE:ROCK_COUNT_DESKTOP;
  const trees=[];
  for(let tries=0;tries<60000&&trees.length<treeCount;tries++){
    const x=-84+rng()*168,z=-158+rng()*316;
    if(!woodlandBand(x,z,rng)||!treeSiteAllowed(x,z))continue;
    if(trees.some(p=>Math.hypot(p.x-x,p.z-z)<5.0))continue;
    trees.push({x,z,y:L.renderTerrainHeight(x,z),scale:.68+rng()*.48,yaw:rng()*Math.PI*2});
  }
  if(trees.length!==treeCount)throw new Error('Poison River forest placement failed: '+trees.length+'/'+treeCount+' conifers');
  const shrubs=[];
  for(let tries=0;tries<30000&&shrubs.length<shrubCount;tries++){
    const anchor=trees[Math.floor(rng()*trees.length)],a=rng()*Math.PI*2,d=2.8+rng()*4.6;
    const x=anchor.x+Math.cos(a)*d,z=anchor.z+Math.sin(a)*d;
    if(!treeSiteAllowed(x,z)||shrubs.some(p=>Math.hypot(p.x-x,p.z-z)<2.2))continue;
    shrubs.push({x,z,y:L.renderTerrainHeight(x,z),scale:.72+rng()*.62,yaw:rng()*Math.PI*2});
  }
  if(shrubs.length!==shrubCount)throw new Error('Poison River understory placement failed: '+shrubs.length+'/'+shrubCount+' shrub clusters');
  const rocks=[];
  for(let tries=0;tries<40000&&rocks.length<rockCount;tries++){
    const x=-84+rng()*168,z=-158+rng()*316;
    if(!woodlandBand(x,z,rng)||!treeSiteAllowed(x,z)||L.trailDistance(x,z)<7.5)continue;
    if(trees.some(p=>Math.hypot(p.x-x,p.z-z)<2.4))continue;
    if(rocks.some(p=>Math.hypot(p.x-x,p.z-z)<3.2))continue;
    rocks.push({x,z,y:L.renderTerrainHeight(x,z),scale:.55+rng()*1.05,yaw:rng()*Math.PI*2,pitch:(rng()-.5)*.32,roll:(rng()-.5)*.32,material:rocks.length%3});
  }
  if(rocks.length!==rockCount)throw new Error('Poison River rock placement failed: '+rocks.length+'/'+rockCount+' rocks');
  return{seed,trees,shrubs,rocks,treeCount,shrubCount,rockCount,style:'dense-layered-spruce',instanced:true};
}

function material(B,scene,name,hex){
  const m=new B.StandardMaterial(name,scene);
  m.diffuseColor=B.Color3.FromHexString(hex);
  m.specularColor=new B.Color3(.025,.025,.025);
  m.backFaceCulling=false;
  return m;
}
function createTreeTemplates(B,scene){
  const bark=material(B,scene,'PR forest bark','#39291f');
  const foliage=material(B,scene,'PR forest layered spruce','#21452d');
  const foliageDark=material(B,scene,'PR forest spruce shadow','#173523');
  const trunk=B.MeshBuilder.CreateCylinder('PR forest instanced conifer trunk',{height:7.8,diameterTop:.16,diameterBottom:.46,tessellation:8,subdivisions:1},scene);
  trunk.position.y=3.9;trunk.material=bark;trunk.checkCollisions=false;trunk.isPickable=false;
  const green=[],dark=[];
  for(let tier=0;tier<7;tier++){
    const bottom=4.1-tier*.49,height=2.35;
    const core=B.MeshBuilder.CreateCylinder('PR forest spruce dense bough core '+tier,{height,diameterTop:.025,diameterBottom:bottom,tessellation:9,subdivisions:1},scene);
    core.position.y=1.08+tier*.88;
    core.rotation.y=tier*.29+(tier%2)*.13;
    core.bakeCurrentTransformIntoVertices();
    const target=(tier===0||tier===3||tier===6)?dark:green;
    target.push(core);
    const branchCount=12,radius=bottom*.62,drop=.88-tier*.05;
    for(let branch=0;branch<branchCount;branch++){
      const angle=(branch/branchCount)*Math.PI*2+tier*.21;
      const dx=Math.cos(angle)*radius,dz=Math.sin(angle)*radius,dy=-drop;
      const length=Math.hypot(dx,dy,dz),yaw=Math.atan2(dx,dz),pitch=Math.acos(dy/length);
      const bough=B.MeshBuilder.CreateCylinder('PR forest spruce drooping bough '+tier+' '+branch,{height:length,diameterTop:.035,diameterBottom:.24-tier*.014,tessellation:5,subdivisions:1},scene);
      bough.position.set(dx*.5,core.position.y+dy*.5,dz*.5);
      bough.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(yaw,pitch,0);
      bough.bakeCurrentTransformIntoVertices();
      target.push(bough);
    }
  }
  const leader=B.MeshBuilder.CreateCylinder('PR forest spruce terminal leader',{height:1.55,diameterTop:.015,diameterBottom:.72,tessellation:8,subdivisions:1},scene);
  leader.position.y=7.72;leader.bakeCurrentTransformIntoVertices();green.push(leader);
  const merge=(parts,name,mat)=>{
    const mesh=B.Mesh.MergeMeshes(parts,true,true,undefined,false,true);
    if(!mesh)throw new Error('Could not merge '+name);
    mesh.name=name;mesh.material=mat;mesh.checkCollisions=false;mesh.isPickable=false;return mesh;
  };
  const leaves=merge(green,'PR forest instanced layered conifer canopy',foliage);
  const leavesDark=merge(dark,'PR forest instanced dark layered boughs',foliageDark);
  return{trunk,leaves,leavesDark};
}
function matrices(B,points){
  const out=[];
  for(const p of points){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0),s=new B.Vector3(p.scale,p.scale,p.scale),v=new B.Vector3(p.x,p.y,p.z);
    out.push(...B.Matrix.Compose(s,q,v).m);
  }
  return new Float32Array(out);
}
function createRockTemplates(B,scene){
  const specs=[['granite','#777a73'],['dark slate','#505958'],['moss stone','#666f4d']];
  return specs.map(([name,color])=>{
    const mesh=B.MeshBuilder.CreateIcoSphere('PR forest rock '+name,{radius:1,subdivisions:1,flat:true},scene);
    mesh.material=material(B,scene,'PR forest rock material '+name,color);
    mesh.isPickable=false;mesh.checkCollisions=false;return mesh;
  });
}
function createShrubTemplates(B,scene){
  const mats=[material(B,scene,'PR understory green','#3a5135'),material(B,scene,'PR understory shadow','#263c2d'),material(B,scene,'PR understory moss','#536344')];
  return mats.map((m,i)=>{const mesh=B.MeshBuilder.CreateSphere('PR forest understory shrub '+i,{segments:8,diameter:2},scene);mesh.material=m;mesh.checkCollisions=false;mesh.isPickable=false;return mesh;});
}

export function buildStage1Forest(B,scene,mobile=false){
  const plan=planStage1Forest({mobile}),templates=createTreeTemplates(B,scene),treeBuffer=matrices(B,plan.trees);
  for(const mesh of Object.values(templates)){mesh.thinInstanceSetBuffer('matrix',treeBuffer,16,true);mesh.thinInstanceRefreshBoundingInfo?.();mesh.isVisible=true;mesh.isPickable=false;mesh.checkCollisions=false;mesh.metadata={soloStage1Forest:{kind:'layered-conifer-instance',count:plan.treeCount,seed:plan.seed}};}
  const shrubs=createShrubTemplates(B,scene),lobes=[[],[],[]],offsets=[[0,.34,0],[.58,.26,.2],[-.48,.22,-.32]];
  for(const p of plan.shrubs){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0);
    for(let k=0;k<3;k++){
      const off=new B.Vector3(offsets[k][0]*p.scale,offsets[k][1]*p.scale,offsets[k][2]*p.scale);off.rotateByQuaternionToRef(q,off);
      const pos=new B.Vector3(p.x+off.x,p.y+off.y,p.z+off.z),sc=new B.Vector3(p.scale*(k===0?1:.72),p.scale*(k===0?.62:.5),p.scale*(k===0?.92:.7));
      lobes[k].push(...B.Matrix.Compose(sc,q,pos).m);
    }
  }
  shrubs.forEach((mesh,k)=>{mesh.thinInstanceSetBuffer('matrix',new Float32Array(lobes[k]),16,true);mesh.thinInstanceRefreshBoundingInfo?.();mesh.isVisible=true;mesh.metadata={soloStage1Forest:{kind:'understory-shrub-lobes',clusters:plan.shrubCount}};});
  const rockTemplates=createRockTemplates(B,scene),rockMatrices=[[],[],[]];
  for(const p of plan.rocks){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,p.pitch,p.roll);
    const scale=new B.Vector3(p.scale*1.35,p.scale*.78,p.scale*1.08),position=new B.Vector3(p.x,p.y+p.scale*.48,p.z);
    rockMatrices[p.material].push(...B.Matrix.Compose(scale,q,position).m);
  }
  rockTemplates.forEach((mesh,k)=>{mesh.thinInstanceSetBuffer('matrix',new Float32Array(rockMatrices[k]),16,true);mesh.thinInstanceRefreshBoundingInfo?.();mesh.isVisible=true;mesh.metadata={soloStage1Forest:{kind:'low-poly-rock-instances',count:rockMatrices[k].length/16}};});
  const rockColliders=[];
  plan.rocks.forEach((p,i)=>{
    const collider=B.MeshBuilder.CreateBox('PR forest rock collider '+i,{width:p.scale*2.15,height:p.scale*1.05,depth:p.scale*1.75},scene);
    collider.position.set(p.x,p.y+p.scale*.42,p.z);collider.visibility=0;collider.isVisible=false;collider.checkCollisions=true;collider.isPickable=true;collider.metadata={soloStage1RockCollider:true,rockIndex:i};rockColliders.push(collider);
  });
  const treeColliders=[];
  plan.trees.forEach((p,i)=>{const collider=B.MeshBuilder.CreateCylinder('PR forest tree collider '+i,{height:p.scale*6.2,diameter:p.scale*.62,tessellation:6},scene);collider.position.set(p.x,p.y+p.scale*3.1,p.z);collider.visibility=0;collider.isVisible=false;collider.checkCollisions=true;collider.isPickable=false;collider.metadata={soloStage1ForestCollider:true,treeIndex:i};treeColliders.push(collider);});
  scene.metadata=scene.metadata||{};
  scene.metadata.poisonRiverStage1Forest={treeCount:plan.treeCount,shrubCount:plan.shrubCount,rockCount:plan.rockCount,style:'dense-layered-spruce',instanced:true,rocksInstanced:true,seed:plan.seed,clearOfAuthoredRoutes:true,colliders:true,colliderCount:treeColliders.length,rockColliderCount:rockColliders.length,sampleTrees:plan.trees.slice(0,8).map(({x,y,z,scale})=>({x,y,z,scale})),sampleRocks:plan.rocks.slice(0,8).map(({x,y,z,scale})=>({x,y,z,scale}))};
  return scene.metadata.poisonRiverStage1Forest;
}
