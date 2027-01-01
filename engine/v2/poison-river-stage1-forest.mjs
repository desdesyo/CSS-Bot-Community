/** Instanced mixed autumn woodland for the active Poison River Stage 1 runtime. */
/** Stable spatial cells keep each thin-instance bounding box local for Babylon frustum culling. */
export function partitionPointsByCell(points,cellSize=48){
  if(!Number.isFinite(cellSize)||cellSize<=0)throw new RangeError('cellSize must be positive');
  const cells=new Map();
  for(const point of points){
    const x=Math.floor(point.x/cellSize),z=Math.floor(point.z/cellSize),key=x+','+z;
    if(!cells.has(key))cells.set(key,{key,x,z,points:[]});
    cells.get(key).points.push(point);
  }
  return [...cells.values()].sort((a,b)=>a.x-b.x||a.z-b.z);
}
/** Refresh instance-derived bounds after each chunk is populated and before the map root is frozen. */
export function refreshSpatialInstanceBounds(mesh){
  mesh.thinInstanceRefreshBoundingInfo?.(true);
  mesh.computeWorldMatrix?.(true);
  return mesh;
}
/** Reuse one template geometry/material and create one thin-instance batch per spatial cell. */
export function applySpatialThinInstances(template,points,matrixForPoints,kind,cellSize=48){
  const cells=partitionPointsByCell(points,cellSize);
  if(!cells.length){template.isVisible=false;return{cells:0,instances:0};}
  // Clones share one geometry, and Babylon keeps thin-instance buffers on the geometry: without
  // a private copy every cell draws the last cell's matrices and the rest of the forest vanishes.
  // All clones are detached before the first buffer is written.
  const meshes=cells.map((cell,index)=>{
    if(index===0)return template;
    const mesh=template.clone(template.name+' cell '+cell.key,template.parent,false);
    if(!mesh)throw new Error('Could not clone spatial instance template '+template.name);
    mesh.makeGeometryUnique();
    return mesh;
  });
  cells.forEach((cell,index)=>{
    const mesh=meshes[index];
    mesh.thinInstanceSetBuffer('matrix',matrixForPoints(cell.points),16,true);
    refreshSpatialInstanceBounds(mesh);
    mesh.isVisible=true;mesh.isPickable=false;mesh.checkCollisions=false;
    mesh.metadata={...(template.metadata||{}),soloSpatialInstances:{kind,cell:cell.key,cellSize,count:cell.points.length}};
  });
  return{cells:cells.length,instances:points.length};
}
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
  if(['T','CT'].some(n=>L.zoneDistance(n,x,z)<14))return false;
  if(['A','B'].some(n=>L.zoneDistance(n,x,z)<16))return false;
  if(L.trailDistance(x,z)<4.8)return false;
  if(x<L.RIVER.endX&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x)+9)return false;
  if(L.sourceStreamDistance(x,z)<5)return false;
  if(L.inTunnelCut(x,z))return false;
  if(!crossingClearance(x,z))return false;
  if(L.mountainHeight(x,z)>12)return false;
  return true;
}
export const TREE_SPECIES=Object.freeze(['spruce','pine','birch','aspen','maple','oak','linden']);
/** Породы растут куртинами: выбор по участку 14 м с редкими примесями; генератор расстановки не сдвигается. */
export function speciesAt(x,z,index){
  if(index%3===0)return'spruce';
  const n=Math.sin(Math.floor(x/14)*91.7+Math.floor(z/14)*47.3)*43758.5453,patch=n-Math.floor(n);
  return TREE_SPECIES[(Math.floor(patch*TREE_SPECIES.length)+(index%7===0?1:0))%TREE_SPECIES.length];
}
function woodlandBand(x,z,r){
  const edge=Math.min(84-Math.abs(x),158-Math.abs(z));
  const edgeWood=edge<20;
  const sideWood=x< -58||x>60;
  const endWood=Math.abs(z)>118;
  return edgeWood||sideWood||endWood||r()<.07;
}

/** Pure AABB blockers for trunks; avoids allocating hundreds of invisible Babylon meshes. */
export function planTreeCollisionBoxes(trees){
  return trees.map((p,i)=>{const half=p.scale*.62/2,height=p.scale*6.2;return{name:'PR forest tree collider '+i,minX:p.x-half,maxX:p.x+half,minY:p.y,maxY:p.y+height,minZ:p.z-half,maxZ:p.z+half};});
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
    if(trees.some(p=>Math.hypot(p.x-x,p.z-z)<4.2))continue;
    trees.push({x,z,y:L.renderTerrainHeight(x,z),scale:.68+rng()*.48,yaw:rng()*Math.PI*2,species:speciesAt(x,z,trees.length)});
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
    rocks.push({x,z,y:L.renderTerrainHeight(x,z),scale:.75+rng()*1.15,yaw:rng()*Math.PI*2,pitch:(rng()-.5)*.32,roll:(rng()-.5)*.32,material:rocks.length%3});
  }
  if(rocks.length!==rockCount)throw new Error('Poison River rock placement failed: '+rocks.length+'/'+rockCount+' rocks');
  return{seed,trees,shrubs,rocks,treeCount,shrubCount,rockCount,style:'mixed-autumn-forest',instanced:true};
}

function material(B,scene,name,hex){
  const m=new B.StandardMaterial(name,scene);
  m.diffuseColor=B.Color3.FromHexString(hex);
  m.specularColor=new B.Color3(.025,.025,.025);
  m.backFaceCulling=false;
  return m;
}
function solidMaterial(B,scene,name,hex){
  const m=material(B,scene,name,hex);
  m.backFaceCulling=true;
  return m;
}
const SPRUCE_SIDES=16;
/** Alternating long drooping and short rim points turn a smooth cone into a needled bough tier. */
export function spruceRimPoint(x,z){
  const step=Math.round(Math.atan2(z,x)/(Math.PI*2)*SPRUCE_SIDES);
  return((step%2)+2)%2===0?{reach:1.3,droop:.34}:{reach:.72,droop:-.12};
}
function jagSpruceTier(B,mesh,height){
  const positions=mesh.getVerticesData?.(B.VertexBuffer.PositionKind);
  if(!positions)return;
  for(let i=0;i<positions.length;i+=3){
    if(positions[i+1]>-height*.49)continue;
    const{reach,droop}=spruceRimPoint(positions[i],positions[i+2]);
    positions[i]*=reach;positions[i+2]*=reach;positions[i+1]-=droop;
  }
  const normals=[];
  B.VertexData.ComputeNormals(positions,mesh.getIndices(),normals);
  mesh.updateVerticesData(B.VertexBuffer.PositionKind,positions);
  mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals);
}
function createTreeTemplates(B,scene){
  const bark=solidMaterial(B,scene,'PR forest bark','#39291f');
  const foliage=material(B,scene,'PR forest layered spruce','#21452d');
  const foliageDark=material(B,scene,'PR forest spruce shadow','#173523');
  const trunk=B.MeshBuilder.CreateCylinder('PR forest instanced conifer trunk',{height:7.8,diameterTop:.16,diameterBottom:.46,tessellation:8,subdivisions:1},scene);
  trunk.position.y=3.9;trunk.bakeCurrentTransformIntoVertices();trunk.material=bark;trunk.checkCollisions=false;trunk.isPickable=false;
  const green=[],dark=[];
  for(let tier=0;tier<7;tier++){
    const bottom=4.1-tier*.49,height=2.35;
    const bough=B.MeshBuilder.CreateCylinder('PR forest spruce bough tier '+tier,{height,diameterTop:.025,diameterBottom:bottom,tessellation:SPRUCE_SIDES,subdivisions:1,cap:B.Mesh.NO_CAP,updatable:true},scene);
    jagSpruceTier(B,bough,height);
    bough.position.y=1.08+tier*.88;
    bough.rotation.y=tier*.29+(tier%2)*.13;
    bough.bakeCurrentTransformIntoVertices();
    (tier===0||tier===3||tier===6?dark:green).push(bough);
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
/** Листва: вырезная текстура, нарисованная в браузере; без DOM (тесты) — сплошные пластины. */
export function leafTexture(B,scene){
  if(!B.DynamicTexture||typeof document==='undefined')return null;
  const t=new B.DynamicTexture('PR autumn leaf cluster',{width:256,height:256},scene,true),g=t.getContext(),R=random(9127);
  g.clearRect(0,0,256,256);g.fillStyle='rgba(185,185,185,.02)';g.fillRect(0,0,256,256); // прозрачный, но не чёрный фон: без тёмной каймы
  for(let i=0;i<260;i++){
    const a=R()*Math.PI*2,d=Math.sqrt(R())*112,l=9+R()*9,v=Math.round(150+R()*105);
    g.save();g.translate(128+Math.cos(a)*d,128+Math.sin(a)*d);g.rotate(R()*6.3);g.fillStyle=`rgb(${v},${v},${v})`;
    g.beginPath();g.ellipse(0,0,l,l*.55,0,0,7);g.fill();g.restore();
  }
  t.update();t.hasAlpha=true;return t;
}
export function leafMaterial(B,scene,name,hex,texture){
  const m=material(B,scene,name,hex);
  if(texture){m.diffuseTexture=texture;m.useAlphaFromDiffuseTexture=false;m.transparencyMode=B.Material?.MATERIAL_ALPHATEST??1;}
  m.twoSidedLighting=true;m.emissiveColor=m.diffuseColor.scale(.24);
  return m;
}
/** Крона: пластины с листвой по объёму эллипсоида, одна геометрия на породу. */
export function leafCloud(B,scene,name,{cards,size,cx=0,cy,rx,ry,rz=rx,seed},mat){
  const R=random(seed),parts=[];
  for(let i=0;i<cards;i++){
    const a=R()*Math.PI*2,u=R()*2-1,r=Math.cbrt(.2+.8*R()),h=Math.sqrt(1-u*u);
    const card=B.MeshBuilder.CreatePlane(name+' card '+i,{size:size*(.75+R()*.5)},scene);
    card.position.set(cx+Math.cos(a)*h*r*rx,cy+u*r*ry,Math.sin(a)*h*r*rz);
    card.rotation.set((R()-.5)*1.9,R()*Math.PI*2,(R()-.5)*1.2);
    card.bakeCurrentTransformIntoVertices();parts.push(card);
  }
  const mesh=B.Mesh.MergeMeshes(parts,true,true,undefined,false,false);
  if(!mesh)throw new Error('Could not merge '+name);
  mesh.name=name;mesh.material=mat;mesh.checkCollisions=false;mesh.isPickable=false;return mesh;
}
const BROADLEAF={
  pine:{trunk:'#6e4632',height:8.2,girth:.52,leaf:'#2f5136',cards:72,size:1.65,cy:7.6,rx:2.3,ry:1.9},
  birch:{trunk:'#d8d6cc',height:6.4,girth:.3,leaf:'#e0b22c',cards:60,size:1.45,cy:5.8,rx:1.75,ry:2.6},
  aspen:{trunk:'#8d9481',height:6.6,girth:.34,leaf:'#d98a24',cards:56,size:1.45,cy:6.1,rx:1.65,ry:2.3},
  maple:{trunk:'#4a3629',height:4.8,girth:.46,leaf:'#b8381c',cards:74,size:1.7,cy:5.1,rx:2.6,ry:2.2},
  oak:{trunk:'#43342a',height:4.4,girth:.62,leaf:'#a5661f',cards:76,size:1.8,cy:4.9,rx:2.9,ry:2.1},
  linden:{trunk:'#4d3d30',height:4.9,girth:.48,leaf:'#c99a1e',cards:68,size:1.7,cy:5.3,rx:2.3,ry:2.4},
};
/** Boughs leaving the upper trunk; open cylinders keep them at ten triangles each. */
function createLimbs(B,scene,name,s,seed){
  const R=random(seed),count=name==='pine'?6:5;
  return Array.from({length:count},(_,k)=>{
    const angle=k/count*Math.PI*2+R()*.6,from=s.height*(.62+.34*k/count),reach=s.rx*(.55+R()*.25),rise=name==='birch'||name==='aspen'?reach*.9:reach*.45;
    const dx=Math.cos(angle)*reach,dz=Math.sin(angle)*reach,length=Math.hypot(dx,rise,dz);
    const limb=B.MeshBuilder.CreateCylinder('PR forest '+name+' limb '+k,{height:length,diameterTop:.03,diameterBottom:s.girth*.34,tessellation:5,cap:B.Mesh.NO_CAP},scene);
    limb.position.set(dx*.5,from+rise*.5,dz*.5);
    limb.rotationQuaternion=B.Quaternion.RotationYawPitchRoll(Math.atan2(dx,dz),Math.acos(rise/length),0);
    limb.bakeCurrentTransformIntoVertices();
    return limb;
  });
}
/** Birch bark: pale trunk with short dark lenticels; without a DOM the flat colour stays. */
function birchTexture(B,scene){
  if(!B.DynamicTexture||typeof document==='undefined')return null;
  const t=new B.DynamicTexture('PR birch bark',{width:128,height:256},scene,true),g=t.getContext(),R=random(4411);
  g.fillStyle='#d9d7cd';g.fillRect(0,0,128,256);
  for(let i=0;i<90;i++){g.fillStyle=R()<.75?'#3d3b36':'#9d9a90';g.fillRect(R()*128,R()*256,7+R()*30,1.5+R()*4);}
  t.update();return t;
}
function createBroadleafTemplates(B,scene,texture){
  return Object.fromEntries(Object.entries(BROADLEAF).map(([name,s],i)=>{
    const trunk=B.MeshBuilder.CreateCylinder('PR forest instanced '+name+' trunk',{height:s.height,diameterTop:s.girth*.42,diameterBottom:s.girth,tessellation:8},scene);
    trunk.position.y=s.height/2;trunk.bakeCurrentTransformIntoVertices();
    const limbs=createLimbs(B,scene,name,s,911+i*37),wood=B.Mesh.MergeMeshes([trunk,...limbs],true,true);
    if(!wood)throw new Error('Could not merge '+name+' trunk');
    wood.name='PR forest instanced '+name+' trunk';wood.isPickable=false;wood.checkCollisions=false;
    wood.material=solidMaterial(B,scene,'PR forest '+name+' bark',s.trunk);
    if(name==='birch'){const bands=birchTexture(B,scene);if(bands){wood.material.diffuseColor=new B.Color3(1,1,1);wood.material.diffuseTexture=bands;}}
    const crown=leafCloud(B,scene,'PR forest instanced '+name+' canopy',{...s,seed:311+i*53},leafMaterial(B,scene,'PR forest '+name+' autumn leaves',s.leaf,texture));
    return[name,[wood,crown]];
  }));
}
function matrices(B,points){
  const out=[];
  for(const p of points){
    const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0),s=new B.Vector3(p.scale,p.scale,p.scale),v=new B.Vector3(p.x,p.y,p.z);
    out.push(...B.Matrix.Compose(s,q,v).m);
  }
  return new Float32Array(out);
}
/** Radial factor depends only on direction, so duplicated flat-shading vertices stay welded. */
export function rockRadius(x,y,z,seed){
  const n=Math.sin(Math.round(x*50)*12.9898+Math.round(y*50)*78.233+Math.round(z*50)*37.719+seed)*43758.5453;
  return .82+(n-Math.floor(n))*.3;
}
function roughenRock(B,mesh,seed){
  const positions=mesh.getVerticesData?.(B.VertexBuffer.PositionKind);
  if(!positions)return;
  for(let i=0;i<positions.length;i+=3){
    const k=rockRadius(positions[i],positions[i+1],positions[i+2],seed);
    positions[i]*=k;positions[i+1]*=k;positions[i+2]*=k;
  }
  const normals=[];
  B.VertexData.ComputeNormals(positions,mesh.getIndices(),normals);
  mesh.updateVerticesData(B.VertexBuffer.PositionKind,positions);
  mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals);
}
function createRockTemplates(B,scene){
  const specs=[['granite','#777a73'],['dark slate','#505958'],['moss stone','#666f4d']];
  return specs.map(([name,color])=>{
    const mesh=B.MeshBuilder.CreateIcoSphere('PR forest rock '+name,{radius:1,subdivisions:2,flat:true,updatable:true},scene);
    roughenRock(B,mesh,name.length);
    mesh.material=solidMaterial(B,scene,'PR forest rock material '+name,color);
    mesh.isPickable=false;mesh.checkCollisions=false;return mesh;
  });
}
function createShrubTemplates(B,scene,texture){
  return['#5d6b30','#a8481f','#b48a24'].map((hex,i)=>leafCloud(B,scene,'PR forest understory shrub '+i,{cards:16,size:1.05,cy:.25,rx:.85,ry:.55,seed:71+i},leafMaterial(B,scene,'PR understory autumn '+i,hex,texture)));
}

export function buildStage1Forest(B,scene,mobile=false){
  const plan=planStage1Forest({mobile}),texture=leafTexture(B,scene),species={spruce:Object.values(createTreeTemplates(B,scene)),...createBroadleafTemplates(B,scene,texture)},speciesCounts={};
  const chunkStats={treeCells:0,shrubCells:0,rockCells:0},forestCellSize=mobile?72:48;
  for(const [name,meshes] of Object.entries(species)){
    const points=plan.trees.filter(p=>p.species===name);speciesCounts[name]=points.length;
    for(const mesh of meshes){
      mesh.metadata={soloStage1Forest:{kind:'autumn-tree-instance',species:name,seed:plan.seed}};
      const stats=applySpatialThinInstances(mesh,points,group=>matrices(B,group),'autumn-tree-'+name,forestCellSize);
      chunkStats.treeCells+=stats.cells;
    }
  }
  const shrubs=createShrubTemplates(B,scene,texture),offsets=[[0,.34,0],[.58,.26,.2],[-.48,.22,-.32]];
  const shrubPoints=plan.shrubs;
  shrubs.forEach((mesh,k)=>{
    const matricesForCell=group=>{
      const out=[];
      for(const p of group){
        const q=B.Quaternion.RotationYawPitchRoll(p.yaw,0,0);
        const off=new B.Vector3(offsets[k][0]*p.scale,offsets[k][1]*p.scale,offsets[k][2]*p.scale);off.rotateByQuaternionToRef(q,off);
        const pos=new B.Vector3(p.x+off.x,p.y+off.y,p.z+off.z),sc=new B.Vector3(p.scale*(k===0?1:.72),p.scale*(k===0?.62:.5),p.scale*(k===0?.92:.7));
        out.push(...B.Matrix.Compose(sc,q,pos).m);
      }
      return new Float32Array(out);
    };
    mesh.metadata={soloStage1Forest:{kind:'understory-shrub-lobes',clusters:plan.shrubCount}};
    chunkStats.shrubCells+=applySpatialThinInstances(mesh,shrubPoints,matricesForCell,'understory-shrub-'+k,forestCellSize).cells;
  });
  const rockTemplates=createRockTemplates(B,scene);
  rockTemplates.forEach((mesh,k)=>{
    const points=plan.rocks.filter(p=>p.material===k);
    mesh.metadata={soloStage1Forest:{kind:'low-poly-rock-instances'}};
    chunkStats.rockCells+=applySpatialThinInstances(mesh,points,group=>{
      const out=[];
      for(const p of group){
        const q=B.Quaternion.RotationYawPitchRoll(p.yaw,p.pitch,p.roll);
        const scale=new B.Vector3(p.scale*1.35,p.scale*.78,p.scale*1.08),position=new B.Vector3(p.x,p.y+p.scale*.48,p.z);
        out.push(...B.Matrix.Compose(scale,q,position).m);
      }
      return new Float32Array(out);
    },'low-poly-rock-'+k,forestCellSize).cells;
  });
  const rockColliders=[];
  plan.rocks.forEach((p,i)=>{
    const collider=B.MeshBuilder.CreateBox('PR forest rock collider '+i,{width:p.scale*2.15,height:p.scale*1.05,depth:p.scale*1.75},scene);
    collider.position.set(p.x,p.y+p.scale*.42,p.z);collider.visibility=0;collider.isVisible=false;collider.checkCollisions=true;collider.isPickable=true;collider.metadata={soloStage1RockCollider:true,rockIndex:i};rockColliders.push(collider);
  });
  // Keep the 320 trunk blockers as lightweight AABBs instead of 320 invisible Babylon meshes.
  const treeCollisionBoxes=planTreeCollisionBoxes(plan.trees);
  scene.metadata=scene.metadata||{};
  const renderAudit=scene.meshes.filter(mesh=>mesh.metadata?.soloSpatialInstances).map(mesh=>({name:mesh.name,kind:mesh.metadata.soloSpatialInstances.kind,visible:mesh.isVisible&&mesh.visibility>0,instances:mesh.thinInstanceCount||0,vertices:mesh.getTotalVertices?.()||0,bounds:!!mesh.getBoundingInfo?.()}));
  const rankedTreeSamples=plan.trees.map((p,i)=>({p,neighbors:plan.trees.reduce((n,q,j)=>n+(i!==j&&Math.hypot(p.x-q.x,p.z-q.z)<18?1:0),0)})).sort((a,b)=>b.neighbors-a.neighbors).slice(0,8).map(({p})=>({x:p.x,y:p.y,z:p.z,scale:p.scale}));
  const rankedRockSamples=plan.rocks.map(p=>({p,neighbors:plan.trees.reduce((n,q)=>n+(Math.hypot(p.x-q.x,p.z-q.z)<18?1:0),0)})).sort((a,b)=>b.neighbors-a.neighbors).slice(0,8).map(({p})=>({x:p.x,y:p.y,z:p.z,scale:p.scale}));
  const renderTotals={treeInstances:renderAudit.filter(m=>m.kind.startsWith('autumn-tree-')).reduce((n,m)=>n+m.instances,0),shrubInstances:renderAudit.filter(m=>m.kind.startsWith('understory-shrub-')).reduce((n,m)=>n+m.instances,0),rockInstances:renderAudit.filter(m=>m.kind.startsWith('low-poly-rock-')).reduce((n,m)=>n+m.instances,0),visibleMeshes:renderAudit.filter(m=>m.visible&&m.instances>0&&m.vertices>0&&m.bounds).length};
  scene.metadata.poisonRiverStage1Forest={treeCount:plan.treeCount,shrubCount:plan.shrubCount,rockCount:plan.rockCount,placementClearance:{spawn:14,site:16,trail:4.8,river:9,sourceStream:5},woodlandDistribution:{edgeBand:20,sideBoundary:58,endBoundary:118,randomScatter:.07,minTreeSpacing:4.2,rockScaleMin:.75,rockScaleRange:1.15},style:'mixed-autumn-forest',speciesCounts,instanced:true,rocksInstanced:true,seed:plan.seed,clearOfAuthoredRoutes:true,spatialCulling:{cellSize:forestCellSize,...chunkStats,boundsRefreshed:true},renderAudit,renderTotals,colliders:true,colliderCount:treeCollisionBoxes.length,treeCollisionBoxes,rockColliderCount:rockColliders.length,sampleTrees:rankedTreeSamples,sampleRocks:rankedRockSamples};
  return scene.metadata.poisonRiverStage1Forest;
}
