/** Instanced conifer woodland for the active Poison River Stage 1 runtime. */
import * as L from './poison-river-layout.mjs';
import { buildSweepGeometry } from './worldforge-reference-modeler.mjs';

const TREE_COUNT_DESKTOP=280,TREE_COUNT_MOBILE=220;
const SHRUB_COUNT_DESKTOP=90,SHRUB_COUNT_MOBILE=60;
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
  const trees=[];
  for(let tries=0;tries<60000&&trees.length<treeCount;tries++){
    const x=-84+rng()*168,z=-158+rng()*316;
    if(!woodlandBand(x,z,rng)||!treeSiteAllowed(x,z))continue;
    if(trees.some(p=>Math.hypot(p.x-x,p.z-z)<5.8))continue;
    trees.push({x,z,y:L.renderTerrainHeight(x,z),scale:.68+rng()*.48,yaw:rng()*Math.PI*2});
  }
  if(trees.length!==treeCount)throw new Error('Poison River forest placement failed: '+trees.length+'/'+treeCount+' conifers');
  const shrubs=[];
  for(let tries=0;tries<30000&&shrubs.length<shrubCount;tries++){
    const anchor=trees[Math.floor(rng()*trees.length)],a=rng()*Math.PI*2,d=2.8+rng()*4.6;
    const x=anchor.x+Math.cos(a)*d,z=anchor.z+Math.sin(a)*d;
    if(!treeSiteAllowed(x,z)||shrubs.some(p=>Math.hypot(p.x-x,p.z-z)<2.4))continue;
    shrubs.push({x,z,y:L.renderTerrainHeight(x,z),scale:.72+rng()*.62,yaw:rng()*Math.PI*2});
  }
  if(shrubs.length!==shrubCount)throw new Error('Poison River understory placement failed: '+shrubs.length+'/'+shrubCount+' shrub clusters');
  return{seed,trees,shrubs,treeCount,shrubCount,style:'layered-conifer-boughs',instanced:true};
}

function meshFrom(B,scene,name,geometry,material){
  const mesh=new B.Mesh(name,scene),data=new B.VertexData(),normals=[];
  B.VertexData.ComputeNormals(geometry.positions,geometry.indices,normals);
  data.positions=geometry.positions;data.indices=geometry.indices;data.normals=normals;
  data.applyToMesh(mesh,true);mesh.material=material;mesh.checkCollisions=false;mesh.isPickable=false;
  return mesh;
}
function needleSpray(center,dx,dz,phase=0){
  const positions=[],indices=[],sx=-dz,sz=dx;
  for(let i=0;i<10;i++){
    const a=i/10*Math.PI*2+phase,spread=Math.cos(a),lift=Math.sin(a),len=.46+(i%3)*.12;
    const vx=dx*.72+sx*spread*.42,vz=dz*.72+sz*spread*.42,vy=-.12+lift*.32;
    const tip={x:center.x+vx*len,y:center.y+vy*len,z:center.z+vz*len};
    const wx=sx*.048+lift*.012,wy=.018,wz=sz*.048-spread*.012,b=positions.length/3;
    positions.push(center.x-wx,center.y-wy,center.z-wz,center.x+wx,center.y+wy,center.z+wz,tip.x,tip.y,tip.z);
    indices.push(b,b+1,b+2,b+2,b+1,b);
  }
  return{positions,indices};
}
function material(B,scene,name,hex,roughness=.94){
  const m=new B.PBRMaterial(name,scene);m.albedoColor=B.Color3.FromHexString(hex);m.roughness=roughness;m.metallic=0;return m;
}
function createTreeTemplates(B,scene){
  const bark=material(B,scene,'PR forest bark','#49362a');
  const foliage=material(B,scene,'PR forest conifer needles','#294332');
  const foliageDark=material(B,scene,'PR forest dark conifer needles','#1c3028');
  const trunkGeo=buildSweepGeometry({points:[{x:0,y:0,z:0},{x:-.08,y:2,z:.03},{x:.04,y:4.6,z:-.04},{x:.16,y:7.4,z:0},{x:.12,y:8.8,z:-.02}],radius:.29,radialSegments:9,curveSegments:5,maxTriangles:1800});
  const trunk=meshFrom(B,scene,'PR forest instanced conifer trunk',trunkGeo,bark);
  const woody=[],needles=[],needlesDark=[];
  for(let tier=0;tier<7;tier++){
    const h=1.05+tier*.91,rad=3.5-tier*.48;
    for(let branchIndex=0;branchIndex<6;branchIndex++){
      const a=branchIndex*Math.PI/3+tier*.31,dx=Math.cos(a),dz=Math.sin(a),dark=(tier+branchIndex)%3===0,target=dark?needlesDark:needles;
      const points=[{x:0,y:h,z:0},{x:dx*rad*.34,y:h+.18,z:dz*rad*.34},{x:dx*rad*.72,y:h-.08,z:dz*rad*.72},{x:dx*rad,y:h-.48,z:dz*rad}];
      const bough=buildSweepGeometry({points,radius:.105,radialSegments:5,curveSegments:3,maxTriangles:96});
      target.push(meshFrom(B,scene,'PR forest conifer bough source',bough,dark?foliageDark:foliage));
      for(const t of [.24,.48,.72]){
        const center={x:dx*rad*t,y:h+.16*t-.28*t*t,z:dz*rad*t},spray=needleSpray(center,dx,dz,a+t);
        target.push(meshFrom(B,scene,'PR forest needle spray source',spray,dark?foliageDark:foliage));
      }
      if(branchIndex%2===0){
        const twig=buildSweepGeometry({points:[{x:dx*rad*.42,y:h+.02,z:dz*rad*.42},{x:dx*rad*.68-dz*.18,y:h+.12,z:dz*rad*.68+dx*.18},{x:dx*rad*.9-dz*.28,y:h-.2,z:dz*rad*.9+dx*.28}],radius:.046,radialSegments:4,curveSegments:2,maxTriangles:48});
        target.push(meshFrom(B,scene,'PR forest secondary twig source',twig,dark?foliageDark:foliage));
      }
      if(branchIndex%3===0){
        const wood=buildSweepGeometry({points:[{x:0,y:h-.12,z:0},{x:dx*rad*.48,y:h+.02,z:dz*rad*.48},{x:dx*rad*.78,y:h-.25,z:dz*rad*.78}],radius:.072,radialSegments:4,curveSegments:2,maxTriangles:48});
        woody.push(meshFrom(B,scene,'PR forest woody limb source',wood,bark));
      }
    }
  }
  const merge=(parts,name,mat)=>{const mesh=B.Mesh.MergeMeshes(parts,true,true,undefined,false,true);if(!mesh)throw new Error('Could not merge '+name);mesh.name=name;mesh.material=mat;mesh.checkCollisions=false;mesh.isPickable=false;return mesh;};
  foliage.backFaceCulling=false;foliageDark.backFaceCulling=false;
  const branches=merge(woody,'PR forest instanced woody limbs',bark);
  const leaves=merge(needles,'PR forest instanced layered conifer boughs',foliage);
  const leavesDark=merge(needlesDark,'PR forest instanced dark conifer boughs',foliageDark);
  return{trunk,branches,leaves,leavesDark};
}
function matrices(B,points){
  const out=[];
  for(const p of points){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0),s=new B.Vector3(p.scale,p.scale,p.scale),v=new B.Vector3(p.x,p.y,p.z);
    out.push(...B.Matrix.Compose(s,q,v).m);
  }
  return new Float32Array(out);
}
function createShrubTemplates(B,scene){
  const mats=[material(B,scene,'PR understory green','#3a5135'),material(B,scene,'PR understory shadow','#263c2d'),material(B,scene,'PR understory moss','#536344')];
  return mats.map((m,i)=>{const mesh=B.MeshBuilder.CreateSphere('PR forest understory shrub '+i,{segments:8,diameter:2},scene);mesh.material=m;mesh.checkCollisions=false;mesh.isPickable=false;return mesh;});
}

export function buildStage1Forest(B,scene,mobile=false){
  const plan=planStage1Forest({mobile}),templates=createTreeTemplates(B,scene),treeBuffer=matrices(B,plan.trees);
  for(const mesh of Object.values(templates)){mesh.thinInstanceSetBuffer('matrix',treeBuffer,16,true);mesh.isVisible=true;mesh.isPickable=false;mesh.checkCollisions=false;mesh.metadata={soloStage1Forest:{kind:'layered-conifer-instance',count:plan.treeCount,seed:plan.seed}};}
  const shrubs=createShrubTemplates(B,scene),lobes=[[],[],[]],offsets=[[0,.34,0],[.58,.26,.2],[-.48,.22,-.32]];
  for(const p of plan.shrubs){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0);
    for(let k=0;k<3;k++){
      const off=new B.Vector3(offsets[k][0]*p.scale,offsets[k][1]*p.scale,offsets[k][2]*p.scale);off.rotateByQuaternionToRef(q,off);
      const pos=new B.Vector3(p.x+off.x,p.y+off.y,p.z+off.z),sc=new B.Vector3(p.scale*(k===0?1:.72),p.scale*(k===0?.62:.5),p.scale*(k===0?.92:.7));
      lobes[k].push(...B.Matrix.Compose(sc,q,pos).m);
    }
  }
  shrubs.forEach((mesh,k)=>{mesh.thinInstanceSetBuffer('matrix',new Float32Array(lobes[k]),16,true);mesh.isVisible=true;mesh.metadata={soloStage1Forest:{kind:'understory-shrub-lobes',clusters:plan.shrubCount}};});
  scene.metadata=scene.metadata||{};
  scene.metadata.poisonRiverStage1Forest={treeCount:plan.treeCount,shrubCount:plan.shrubCount,style:plan.style,instanced:true,seed:plan.seed,clearOfAuthoredRoutes:true,colliders:false,sampleTrees:plan.trees.slice(0,8).map(({x,y,z,scale})=>({x,y,z,scale}))};
  return scene.metadata.poisonRiverStage1Forest;
}
