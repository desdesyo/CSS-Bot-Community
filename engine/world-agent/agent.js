import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';
import { poisonRiverHeightAt as poisonHeight, POISON_RIVER_WAA_SPEC } from './poison-river-spec.mjs';

const $=id=>document.getElementById(id),canvas=$('view');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9aabb0);scene.fog=new THREE.Fog(0x9aabb0,65,180);
const camera=new THREE.PerspectiveCamera(55,1,.1,400);camera.position.set(24,22,28);
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.shadowMap.enabled=false;renderer.outputColorSpace=THREE.SRGBColorSpace;
const controls=new OrbitControls(camera,canvas);controls.target.set(0,0,0);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=5;controls.maxDistance=110;
scene.add(new THREE.HemisphereLight(0xdde9ed,0x4c5146,2));
const sun=new THREE.DirectionalLight(0xffe2b4,2.1);sun.position.set(-25,40,20);scene.add(sun);
const mats={
 grass:new THREE.MeshStandardMaterial({color:0x52654a,roughness:1}),asphalt:new THREE.MeshStandardMaterial({color:0x303638,roughness:.95}),
 sand:new THREE.MeshStandardMaterial({color:0xb9a078,roughness:1}),mud:new THREE.MeshStandardMaterial({color:0x514337,roughness:1}),
 water:new THREE.MeshStandardMaterial({color:0x426b79,roughness:.24,metalness:.12}),concrete:new THREE.MeshStandardMaterial({color:0x777b77,roughness:.95}),
 brick:new THREE.MeshStandardMaterial({color:0x795344,roughness:.92}),roof:new THREE.MeshStandardMaterial({color:0x353b3d,roughness:.9}),
 glass:new THREE.MeshStandardMaterial({color:0x78969a,roughness:.25,metalness:.2}),wood:new THREE.MeshStandardMaterial({color:0x594536,roughness:1}),
 metal:new THREE.MeshStandardMaterial({color:0x596266,metalness:.72,roughness:.42}),dark:new THREE.MeshStandardMaterial({color:0x252a2a,roughness:.85})
};
const world=new THREE.Group();scene.add(world);const objects=[];const colliders=[];let grassTestGeometry=null,grassTestMaterial=null;let selected=null,mode='select',paintMode=false,terrain=null,terrainGeo=null,terrainHeights=null;
let terrainWidth=100,terrainDepth=100;const SEG=80;let grid=null,cloudGroup=null,terrainMat=null;
function buildTerrain(width=terrainWidth,depth=terrainDepth,segmentsX=SEG,segmentsZ=SEG,heightFn=null){
 terrainWidth=width;terrainDepth=depth;
 terrainGeo=new THREE.PlaneGeometry(width,depth,segmentsX,segmentsZ);terrainGeo.rotateX(-Math.PI/2);
 const pos=terrainGeo.attributes.position,colors=[];
 terrainHeights=new Float32Array(pos.count);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),y=heightFn?heightFn(x,z):0;pos.setY(i,y);terrainHeights[i]=y;
  const variation=.93+.06*Math.sin(x*.17)*Math.cos(z*.13);
  const c=new THREE.Color(y<-1?0x46574f:y<.35?0x566b4c:y<2.5?0x697552:0x7b7969);
  if(Math.abs(x)<14)c.lerp(new THREE.Color(0x48544f),.22);
  c.multiplyScalar(variation);colors.push(c.r,c.g,c.b);
 }
 terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));terrainGeo.computeVertexNormals();
 terrainMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1});
 terrain=new THREE.Mesh(terrainGeo,terrainMat);terrain.receiveShadow=false;terrain.userData.kind='terrain';terrain.userData.dimensions=[width,depth];world.add(terrain);
}
buildTerrain();
grid=new THREE.GridHelper(terrainWidth,40,0x63746d,0x52625c);grid.position.y=.015;world.add(grid);
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let drag=false,lastX=0,lastY=0, fps=0,frames=0,lastStats=performance.now();
function register(group,kind,collider=true){
 group.userData.kind=kind;group.userData.selectable=true;world.add(group);objects.push(group);
 if(collider){
  group.updateMatrixWorld(true);
  group.traverse(child=>{
   if(!child.isMesh||!child.geometry||child.userData.noCollider===true)return;
   const box=new THREE.Box3().setFromObject(child);
   if(!box.isEmpty())colliders.push({object:group,mesh:child,box});
  });
 }
 return group;
}
function mesh(geo,mat,x,y,z,parent){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;}
function box(parent,x,y,z,w,h,d,mat){return mesh(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);}
function makeBuilding(x=0,z=0,levels=1){const g=new THREE.Group();g.position.set(x,0,z);const w=7+Math.random()*4,d=6+Math.random()*3,h=3.2*levels;
box(g,0,h/2,0,w,h,d,mats.brick);box(g,0,h+.18,0,w+.35,.35,d+.35,mats.roof);
for(let y=1.2;y<h-0.3;y+=2.1)for(let side of [-1,1])for(let xx=-w/2+1;xx<w/2-0.5;xx+=2.2){box(g,xx,y,side*(d/2+.012),.85,1.05,.04,mats.glass);}
box(g,0,1, d/2+.04,1.1,2,.12,mats.wood);
return register(g,'building');}
function makeTree(x=0,z=0){const g=new THREE.Group();g.position.set(x,0,z);mesh(TREE_TRUNK,mats.wood,0,1.25,0,g);mesh(TREE_CROWN,mats.foliage,0,3.3,0,g);return register(g,'tree');}
const TREE_TRUNK=new THREE.CylinderGeometry(.18,.28,2.5,6);
const TREE_CROWN=new THREE.IcosahedronGeometry(1.45,0);
mats.foliage=new THREE.MeshStandardMaterial({color:0x526b43,roughness:1});
const dummy=new THREE.Object3D();
const FOREST_CELL_SIZE=32;
const TREE_TRUNK_LOD1=new THREE.CylinderGeometry(.2,.28,2.5,4);
const TREE_CROWN_LOD1=new THREE.ConeGeometry(1.42,2.65,5);
const TREE_LOD2=new THREE.ConeGeometry(1.55,4.3,5);
function makeTreeChunk(positions,cx,cz,heightFn=null){
 const count=positions.length,group=new THREE.Group();
 group.userData.kind='forest-batch';group.userData.selectable=false;group.userData.instances=positions.map(p=>({x:p.x,z:p.z,s:p.s||p.scale||1,rot:p.rot||p.rotation||0}));
 const high=new THREE.Group();
 const trunks=new THREE.InstancedMesh(TREE_TRUNK,mats.wood,count),crowns=new THREE.InstancedMesh(TREE_CROWN,mats.foliage,count);
 const mid=new THREE.Group();
 const trunksMid=new THREE.InstancedMesh(TREE_TRUNK_LOD1,mats.wood,count),crownsMid=new THREE.InstancedMesh(TREE_CROWN_LOD1,mats.foliage,count);
 const low=new THREE.Group();
 const silhouettes=new THREE.InstancedMesh(TREE_LOD2,mats.foliage,count);
 for(let i=0;i<count;i++){
  const p=group.userData.instances[i],scale=p.s,baseY=heightFn?heightFn(p.x,p.z):0;
  dummy.position.set(p.x,baseY+1.25*scale,p.z);dummy.rotation.set(0,p.rot,0);dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);trunksMid.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,baseY+2.7*scale,p.z);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,baseY+3.15*scale,p.z);dummy.updateMatrix();crownsMid.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,baseY+2.15*scale,p.z);dummy.updateMatrix();silhouettes.setMatrixAt(i,dummy.matrix);
  const rad=.34*scale;
  colliders.push({object:group,instanceId:i,box:new THREE.Box3(new THREE.Vector3(p.x-rad,baseY,p.z-rad),new THREE.Vector3(p.x+rad,baseY+4.8*scale,p.z+rad))});
 }
 for(const m of [trunks,crowns,trunksMid,crownsMid,silhouettes]){m.instanceMatrix.needsUpdate=true;m.castShadow=false;m.receiveShadow=false;m.frustumCulled=true;}
 high.add(trunks,crowns);mid.add(trunksMid,crownsMid);low.add(silhouettes);
 high.userData.level=0;mid.userData.level=1;low.userData.level=2;
 group.add(high,mid,low);mid.visible=false;low.visible=false;
 group.userData.lodLevels=[high,mid,low];group.userData.lodLevel=-1;
 const centerX=cx*FOREST_CELL_SIZE+FOREST_CELL_SIZE/2,centerZ=cz*FOREST_CELL_SIZE+FOREST_CELL_SIZE/2;
 const centerY=(heightFn?heightFn(centerX,centerZ):0)+2;
 group.userData.chunkCenter=new THREE.Vector3(centerX,centerY,centerZ);
 group.userData.bounds=new THREE.Sphere(group.userData.chunkCenter.clone(),24);
 group.userData.chunkCoord=[cx,cz];
 world.add(group);objects.push(group);return group;
}
function makeTreeBatch(count,positions=null,heightFn=null){
 const cells=new Map();
 for(let i=0;i<count;i++){
  const p=positions?.[i]||{x:randomEdge(),z:randomEdge(),s:.8+Math.random()*.5,rot:Math.random()*Math.PI*2};
  const cx=Math.floor(p.x/FOREST_CELL_SIZE),cz=Math.floor(p.z/FOREST_CELL_SIZE),key=cx+','+cz;
  if(!cells.has(key))cells.set(key,{cx,cz,items:[]});
  cells.get(key).items.push(p);
 }
 for(const cell of cells.values())makeTreeChunk(cell.items,cell.cx,cell.cz,heightFn);
}
function buildPoisonRiverForest(){
 let seed=728341;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const positions=[];
 for(const [minX,maxX,count] of [[-82,-62,64],[62,82,64]]){
  for(let i=0;i<count;i++){
   const x=minX+rand()*(maxX-minX),z=-54+rand()*108;
   positions.push({x,z,s:.82+rand()*.42,rot:rand()*Math.PI*2});
  }
 }
 makeTreeBatch(positions.length,positions,poisonHeight);
 return positions.length;
}
function updateForestLOD(){
 for(const group of objects){
  if(group.userData.kind!=='forest-batch')continue;
  const distance=camera.position.distanceTo(group.userData.chunkCenter);
  const current=group.userData.lodLevel;let level=current;
  if(current<0)level=distance<55?0:distance<110?1:2;
  else if(current===0&&distance>60)level=distance<120?1:2;
  else if(current===1){if(distance<50)level=0;else if(distance>120)level=2;}
  else if(current===2&&distance<100)level=distance<50?0:1;
  if(level===current)continue;
  group.userData.lodLevels.forEach((node,i)=>node.visible=i===level);
  group.userData.lodLevel=level;
 }
}
function makeBoot(x=0,z=0){const g=new THREE.Group();g.position.set(x,.06,z);const sole=box(g,0,.12,0,1.35,.22,.58,mats.dark);const upper=mesh(new THREE.IcosahedronGeometry(.48,1),mats.wood,-.12,.48,-.04,g);upper.scale.set(1.2,.85,.75);const shaft=box(g,-.34,.66,-.03,.48,.82,.5,mats.wood);shaft.rotation.z=-.12;for(let i=0;i<4;i++)box(g,-.34,.48+i*.12,.235,.2,.025,.018,mats.metal);return register(g,'boot');}
function makeBarrel(x=0,z=0){const g=new THREE.Group();g.position.set(x,0,z);mesh(new THREE.CylinderGeometry(.48,.48,1.25,12),mats.metal,0,.63,0,g);for(let y of [.22,1.02])mesh(new THREE.TorusGeometry(.49,.035,5,12),mats.dark,0,y,0,g);return register(g,'barrel');}
function makeLamp(x=0,z=0){const g=new THREE.Group();g.position.set(x,0,z);mesh(new THREE.CylinderGeometry(.07,.1,5,7),mats.dark,0,2.5,0,g);box(g,.55,4.8,0,1.2,.1,.12,mats.metal);mesh(new THREE.SphereGeometry(.19,8,6),new THREE.MeshBasicMaterial({color:0xffd58b}),1.02,4.65,0,g);return register(g,'lamp');}
function makeRoad(x=0,z=0){const g=new THREE.Group();g.position.set(x,.025,z);box(g,0,0,0,22,.05,6,mats.asphalt);for(let i=-9;i<10;i+=4)box(g,i,.04,0,1.5,.012,.09,mats.sand);return register(g,'road',false);}
function randomEdge(){return (Math.random()-.5)*60;}
function add(kind,x=randomEdge(),z=randomEdge()){if(kind==='building')return makeBuilding(x,z,Math.random()<.35?2:1);if(kind==='tree')return makeTree(x,z);if(kind==='boot')return makeBoot(x,z);if(kind==='barrel')return makeBarrel(x,z);if(kind==='lamp')return makeLamp(x,z);if(kind==='road')return makeRoad(x,z);}
function mapBox(group,x,y,z,w,h,d,material){return box(group,x,y,z,w,h,d,material);}
function mapRamp(group,x1,y1,x2,y2,z,width,thickness,material){
 const dx=x2-x1,dy=y2-y1,length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
 const ramp=new THREE.Mesh(new THREE.BoxGeometry(length,thickness,width),material);
 ramp.position.set((x1+x2)/2,(y1+y2)/2-thickness/2,z);ramp.rotation.z=angle;group.add(ramp);return ramp;
}
function mapRampWall(group,x1,y1,x2,y2,z,height,thickness,material){
 const dx=x2-x1,dy=y2-y1,length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
 const wall=new THREE.Mesh(new THREE.BoxGeometry(length,height,thickness),material);
 wall.position.set((x1+x2)/2,(y1+y2)/2+height/2,z);wall.rotation.z=angle;group.add(wall);return wall;
}
function addMapObject(name,kind,build,collider=true){
 const g=new THREE.Group();g.name=name;g.userData.label=name;build(g);register(g,kind,collider);g.name=name;return g;
}
function addSpawnSet(team,xCenter,z,color){
 const xs=[-7,-3.5,0,3.5,7];
 for(let i=0;i<xs.length;i++){
  const x=xCenter+xs[i],groundY=poisonHeight(x,z);
  addMapObject('PR '+team+' spawn '+(i+1),'spawn',g=>{
   const marker=new THREE.Mesh(new THREE.CylinderGeometry(.42,.52,.14,8),new THREE.MeshStandardMaterial({color,roughness:.75}));
   marker.position.set(x,groundY+.12,z);g.add(marker);
   const stem=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.9,6),marker.material);stem.position.set(x,groundY+.62,z);g.add(stem);
  },false);
 }
}
function makeMapBuilding(name,x,z,w,d,h,material,baseY=0,ruined=false){
 return addMapObject(name,'building',g=>{
  const wall=.35,doorW=2.1,doorH=2.3,sideW=(w-doorW)/2;
  // A real shell: four separate walls, a continuous floor and a deliberate open doorway.
  mapBox(g,x,baseY+.12,z,w,.24,d,mats.concrete);
  mapBox(g,x,baseY+h/2,z-d/2,w,h,wall,material);
  mapBox(g,x-w/2+wall/2,baseY+h/2,z,wall,h,d,material);
  if(!ruined)mapBox(g,x+w/2-wall/2,baseY+h/2,z,wall,h,d,material);
  else{
   mapBox(g,x+w/2-wall/2,baseY+h*.34,z-d*.28,wall,h*.68,d*.2,mats.concrete);
   mapBox(g,x+w/2-wall/2,baseY+h*.72,z+d*.3,wall,h*.55,d*.18,mats.concrete);
  }
  mapBox(g,x-(doorW+sideW)/2,baseY+h/2,z+d/2,sideW,h,wall,material);
  mapBox(g,x+(doorW+sideW)/2,baseY+h/2,z+d/2,sideW,h,wall,material);
  mapBox(g,x,baseY+doorH+(h-doorH)/2,z+d/2,doorW,h-doorH,wall,material);
  // Door jambs and header frame the opening but do not fill it.
  mapBox(g,x-doorW/2,baseY+doorH/2,z+d/2+.06,.14,doorH,.16,mats.wood);
  mapBox(g,x+doorW/2,baseY+doorH/2,z+d/2+.06,.14,doorH,.16,mats.wood);
  mapBox(g,x,baseY+doorH+.08,z+d/2+.06,doorW+.14,.16,.16,mats.wood);
  if(!ruined)mapBox(g,x,baseY+h+.16,z,w+.5,.32,d+.5,mats.roof);
  else mapBox(g,x-w*.22,baseY+h+.16,z,w*.52,.32,d+.5,mats.roof);
  for(const wx of [x-w*.25,x+w*.25]){
   mapBox(g,wx,baseY+h*.58,z+d/2+.04,1.25,1.05,.08,mats.glass);
  }
 });
}
function makeGrassGeometry(){
 const g=new THREE.BufferGeometry(),v=[
  -.10,0,0, .10,0,0, 0,.72,0,
  0,0,-.10, 0,0,.10, 0,.62,0,
  -.08,0,-.08, .08,0,.08, .02,.55,-.02
 ];
 g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex([0,1,2,3,4,5,6,7,8]);g.computeVertexNormals();return g;
}
function buildGrassBatches(count=1600){
 for(const o of [...objects])if(o.userData.kind==='grass-batch'){world.remove(o);const i=objects.indexOf(o);if(i>=0)objects.splice(i,1);}
 if(!grassTestGeometry)grassTestGeometry=makeGrassGeometry();if(!grassTestMaterial)grassTestMaterial=new THREE.MeshStandardMaterial({color:0x667a48,roughness:1,side:THREE.DoubleSide});const geo=grassTestGeometry,mat=grassTestMaterial;
 let seed=91357;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const cells=new Map();
 let placed=0;for(let attempt=0;attempt<count*4&&placed<count;attempt++){
  const x=-86+rand()*172,z=-64+rand()*128;
  if(Math.abs(x)<10.5)continue;
  if(Math.hypot(x+42,z-34)<13||Math.hypot(x-42,z+34)<13)continue;
  if(Math.abs(z+59)<7||Math.abs(z-59)<7)continue;
  const cx=Math.floor((x+88)/32),cz=Math.floor((z+66)/32),key=cx+','+cz;
  if(!cells.has(key))cells.set(key,{cx,cz,items:[]});
  cells.get(key).items.push({x,z,scale:.65+rand()*.7,rot:rand()*Math.PI*2});placed++;
 }
 for(const cell of cells.values()){
  const g=new THREE.Group();g.userData.kind='grass-batch';g.userData.instances=cell.items;
  const im=new THREE.InstancedMesh(geo,mat,cell.items.length);
  for(let i=0;i<cell.items.length;i++){
   const p=cell.items[i];dummy.position.set(p.x,poisonHeight(p.x,p.z)+.035,p.z);dummy.rotation.set(0,p.rot,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);
  }
  im.instanceMatrix.needsUpdate=true;im.castShadow=false;im.receiveShadow=false;g.add(im);g.userData.chunkCoord=[cell.cx,cell.cz];g.userData.chunkCenter=new THREE.Vector3(-88+cell.cx*32+16,0,-66+cell.cz*32+16);g.userData.bounds=new THREE.Sphere(g.userData.chunkCenter.clone().add(new THREE.Vector3(0,1,0)),24);world.add(g);objects.push(g);
 }
 geo.computeBoundingSphere();
 window.__WAA_REPEAT_TEST__={requested:count,created:[...objects].filter(o=>o.userData.kind==='grass-batch').reduce((n,o)=>n+o.userData.instances.length,0),cells:[...objects].filter(o=>o.userData.kind==='grass-batch').length,geometry:'shared grass tuft',drawCallStrategy:'one instanced mesh per occupied 32m cell'};
}
function buildPoisonRiverTest(grassCount=1600){
 clearWorld();
 if(terrain){world.remove(terrain);terrain.geometry.dispose();terrain.material.dispose();terrain=null;}
 if(grid){world.remove(grid);grid.geometry.dispose();grid.material.dispose();grid=null;}
 if(cloudGroup){scene.remove(cloudGroup);cloudGroup=null;}
 buildTerrain(POISON_RIVER_WAA_SPEC.bounds.width,POISON_RIVER_WAA_SPEC.bounds.depth,132,99,poisonHeight);
 grid=new THREE.GridHelper(176,44,0x596963,0x53625a);grid.position.y=-2.65;world.add(grid);
 // Two objectives are placed first on the sculpted banks.
 makeMapBuilding('PR A laboratory blockout',-42,35,17,13,6.2,mats.concrete,5.2,false);
 for(const [x,z] of [[-53,28],[-53,35],[-53,42],[-29,29],[-29,38]]){
  const groundY=poisonHeight(x,z);
  addMapObject('PR A chemical tank','tank',g=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,4.5,10),mats.metal);m.position.set(x,groundY+2.25,z);g.add(m);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.58,.58,.22,10),mats.yellow);cap.position.set(x,groundY+4.61,z);g.add(cap);});
 }
 makeMapBuilding('PR B server room blockout',42,-35,17,13,5.2,mats.dark,-1.35,false);
 for(let i=0;i<6;i++)addMapObject('PR B server rack '+(i+1),'server-rack',g=>mapBox(g,36+(i%3)*3.1,.4,-38+Math.floor(i/3)*5.1,1.05,3.5,1.2,mats.metal));
 const vanBase=poisonHeight(25,-22);
 addMapObject('PR B Gazelle service van','vehicle',g=>{mapBox(g,25,vanBase+1.35,-19,5.4,2.7,3.1,mats.concrete);mapBox(g,25,vanBase+1.895,-22.2,2.5,2.35,2.7,mats.metal);for(const x of [23.2,26.8])for(const z of [-23,-17.2]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.44,.44,.34,10),mats.dark);w.rotation.z=Math.PI/2;w.position.set(x,vanBase+.44,z);g.add(w);}});
 addSpawnSet('T',POISON_RIVER_WAA_SPEC.spawns.T.x,POISON_RIVER_WAA_SPEC.spawns.T.z,0xc56d4e);addSpawnSet('CT',POISON_RIVER_WAA_SPEC.spawns.CT.x,POISON_RIVER_WAA_SPEC.spawns.CT.z,0x6b91c5);
 // River channel, toxic water surface and banks.
 addMapObject('PR toxic river','water',g=>{const water=new THREE.Mesh(new THREE.PlaneGeometry(17.2,124,1,24),new THREE.MeshStandardMaterial({color:0x347b70,roughness:.22,metalness:.08,transparent:true,opacity:.86,side:THREE.DoubleSide}));water.rotation.x=-Math.PI/2;water.position.set(0,.05,0);g.add(water);},false);
 for(const x of [-9.4,9.4])addMapObject('PR river retaining bank','retaining-wall',g=>mapBox(g,x,-1.0,0,.65,2.7,124,mats.concrete));
 // Left bridge, right submerged tunnel and the central container crossing.
 addMapObject('PR left bridge crossing','bridge',g=>{
  const deckTop=.54,westX=-18,eastX=18,westY=poisonHeight(westX,-44),eastY=poisonHeight(eastX,-44);
  mapBox(g,0,.30,-44,19.2,.48,5.6,mats.metal);
  mapRamp(g,westX,westY,-9.6,deckTop,-44,5.6,.2,mats.concrete);
  mapRamp(g,9.6,deckTop,eastX,eastY,-44,5.6,.2,mats.concrete);
  for(const z of [-46.55,-41.45])mapBox(g,0,.87,z,19.2,.66,.16,mats.yellow);
  for(const x of [-7,7])for(const z of [-46,-42])mapBox(g,x,-.7,z,.38,2.5,.38,mats.metal);
 });
 addMapObject('PR right underwater tunnel','tunnel',g=>{
  const floorY=-2.45,portalWest=-30,portalEast=30,innerWest=-9.6,innerEast=9.6;
  const westY=poisonHeight(portalWest,43),eastY=poisonHeight(portalEast,43);
  mapBox(g,0,floorY-.125,43,19.2,.25,5.2,mats.concrete);
  for(const z of [40.45,45.55])mapBox(g,0,-1.4875,z,19.2,1.925,.38,mats.concrete);
  mapBox(g,0,-.425,43,19.2,.2,5.2,mats.concrete);
  // Long, sloped cut-and-cover approaches meet the actual terrain at both portals.
  mapRamp(g,portalWest,westY,innerWest,floorY,43,4.8,.22,mats.concrete);
  mapRamp(g,innerEast,floorY,portalEast,eastY,43,4.8,.22,mats.concrete);
  for(const z of [40.35,45.65]){
   mapRampWall(g,portalWest,westY,innerWest,floorY,z,2.4,.3,mats.concrete);
   mapRampWall(g,innerEast,floorY,portalEast,eastY,z,2.4,.3,mats.concrete);
  }
  for(const x of [-7,0,7])mapBox(g,x,-.72,43,.7,.12,.12,mats.yellow);
  for(const x of [innerWest,innerEast])mapBox(g,x,-1.1,43,.18,2.5,5.2,mats.yellow);
 });
 addMapObject('PR MID container jump','container-crossing',g=>{mapBox(g,-4.8,1.75,0,5.2,2.8,5.5,mats.rust);mapBox(g,0,4.6,0,5.2,2.8,5.5,mats.metal);mapBox(g,4.8,1.75,0,5.2,2.8,5.5,mats.rust);});
 makeMapBuilding('PR west ruined building',-48,-28,14,12,7.5,mats.brick,poisonHeight(-48,-28),true);
 makeMapBuilding('PR east intact building',49,27,15,13,7,mats.concrete,poisonHeight(49,27),false);
 makeMapBuilding('PR east ruined pump house',48,-3,12,10,5.4,mats.dark,poisonHeight(48,-3),true);
 makeMapBuilding('PR west intact guard house',-48,5,12,10,5.2,mats.brick,poisonHeight(-48,5),false);
 addMapObject('PR west high sniper perch','sniper-perch',g=>{
  const deckBottom=4.3;
  mapBox(g,-15,4.55,-12,7.5,.5,8,mats.concrete);mapBox(g,-15,5.35,-12,5.8,1.1,5.8,mats.metal);
  for(const dx of [-3,3])for(const dz of [-3,3]){const x=-15+dx,z=-12+dz,base=poisonHeight(x,z),height=deckBottom-base;mapBox(g,x,base+height/2,z,.42,height,.42,mats.metal);}
  mapRamp(g,-30,poisonHeight(-30,-12),-18.75,deckBottom,-12,2.6,.2,mats.concrete);
 });
 addMapObject('PR east low sniper perch','sniper-perch',g=>{
  const deckBottom=2.6;
  mapBox(g,15,2.85,13,7.5,.5,8,mats.concrete);mapBox(g,15,3.65,13,5.8,1.1,5.8,mats.rust);
  for(const dx of [-3,3])for(const dz of [-3,3]){const x=15+dx,z=13+dz,base=poisonHeight(x,z),height=deckBottom-base;mapBox(g,x,base+height/2,z,.42,height,.42,mats.metal);}
  mapRamp(g,25,poisonHeight(25,13),18.75,deckBottom,13,2.6,.2,mats.concrete);
 });
 for(const [x,z] of [[-22,-28],[-25,-24],[22,27],[26,30]]){const groundY=poisonHeight(x,z);addMapObject('PR industrial barrel','barrel',g=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,1.25,10),mats.rust);c.position.set(x,groundY+.625,z);g.add(c);});}
 for(const side of [-1,1])for(let z=-54;z<=54;z+=12){const groundY=poisonHeight(side*24,z);addMapObject('PR utility conduit','pipe',g=>{mapBox(g,side*24,groundY+.35,z,.18,.25,12,mats.metal);mapBox(g,side*24,groundY+.05,z,.5,.1,.5,mats.rust);},false);}
 // Forest perimeter uses shared instanced trees, terrain-following transforms and trunk-only collision hulls.
 const forestCount=buildPoisonRiverForest();
 // Repeated grass tuft stress test: same geometry/material, spatially chunked GPU instances.
 buildGrassBatches(grassCount);
 // Overcast sky stays beyond the playable footprint so clouds frame, rather than cover, the map.
 scene.background=new THREE.Color(0x7f8d91);scene.fog=new THREE.Fog(0x7f8d91,115,270);
 const hemi=scene.children.find(o=>o.isHemisphereLight);if(hemi){hemi.color.setHex(0xd2d9d9);hemi.groundColor.setHex(0x46534a);hemi.intensity=1.15;}
 if(sun){sun.color.setHex(0xffdfbd);sun.intensity=.72;sun.position.set(-35,65,24);}
 cloudGroup=new THREE.Group();const cloudGeo=new THREE.SphereGeometry(1,8,6),cloudMat=new THREE.MeshStandardMaterial({color:0xd0d6d4,roughness:1,transparent:true,opacity:.34,depthWrite:false});
 const cloud=new THREE.InstancedMesh(cloudGeo,cloudMat,22);
 for(let i=0;i<22;i++){const a=i*2.399,x=Math.cos(a)*220,z=Math.sin(a)*180;dummy.position.set(x,68+(i%4)*3,z);dummy.scale.set(17+(i%3)*5,1.8+(i%2),8+(i%4)*2);dummy.rotation.set(0,a*.12,0);dummy.updateMatrix();cloud.setMatrixAt(i,dummy.matrix);}
 cloud.instanceMatrix.needsUpdate=true;cloud.renderOrder=2;cloudGroup.add(cloud);const sunDisk=new THREE.Mesh(new THREE.SphereGeometry(3.2,10,8),new THREE.MeshBasicMaterial({color:0xf2dfbd,transparent:true,opacity:.18,depthWrite:false}));sunDisk.position.set(-190,82,-210);cloudGroup.add(sunDisk);scene.add(cloudGroup);
 camera.position.set(125,112,142);controls.target.set(0,0,0);controls.maxDistance=280;controls.update();
 window.__WAA_PREVIEW__={camera,controls,renderer,scene,world,get colliderCount(){return colliders.length;},get objectCount(){return objects.length;}};
 window.__WAA_POISON_RIVER__={...POISON_RIVER_WAA_SPEC,terrain:{...POISON_RIVER_WAA_SPEC.terrain,segments:[132,99]},forestCount,grassCount:window.__WAA_REPEAT_TEST__.created,repeatTest:window.__WAA_REPEAT_TEST__,status:'GENERATED_PREVIEW_NOT_RUNTIME_INTEGRATED'};
 $('status').textContent='POISON RIVER: рельеф, A/B, T/CT, лес, река, мост, тоннель, облачность и трава созданы. Деревьев: '+forestCount+' · повторяемых объектов: '+window.__WAA_REPEAT_TEST__.created+'.';
 refreshReport();
}

function generate(prompt){clearWorld();const p=prompt.toLowerCase();let n=0;
if(/город|улиц|район|промышлен|деревн|посёл|двор|дом/.test(p)){for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){if(Math.random()>.16)add('building',i*15+randomEdge()*.12,j*17+randomEdge()*.12);n++;}for(let i=-2;i<=2;i++)add('road',i*15,0);}
if(/лес|дерев|сос|ель/.test(p)){const match=p.match(/(\d{1,4})\s*(?:дерев|сос|ёл|ел)/i);const count=Math.max(1,Math.min(5000,match?Number(match[1]):300));makeTreeBatch(count);}
if(/сапог|сопог|ботин/.test(p))add('boot',2,2);
if(/бочк|баррел/.test(p))for(let i=0;i<5;i++)add('barrel',randomEdge()*.35,randomEdge()*.35);
if(/фонар|ноч|переул/.test(p))for(let i=0;i<8;i++)add('lamp',randomEdge()*.65,randomEdge()*.65);
if(/вода|луж|мокр|дожд/.test(p)){const pool=mesh(new THREE.CircleGeometry(4,24),mats.water,-5,.035,3,world);pool.rotation.x=-Math.PI/2;pool.userData.kind='water';}
if(/пес|карьер|пустын/.test(p))terrain.material=mats.sand;else if(/гряз|болот/.test(p))terrain.material=mats.mud;else terrain.material=mats.grass;
$('status').textContent='Генерация завершена: '+objects.length+' объектов. Выбери объект или продолжай редактирование.';refreshReport();}
function clearWorld(){for(const o of [...objects]){world.remove(o);disposeGroup(o);}objects.length=0;colliders.length=0;selected=null;window.__WAA_POISON_RIVER__=null;window.__WAA_REPEAT_TEST__=null;if(cloudGroup){cloudGroup.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});scene.remove(cloudGroup);cloudGroup=null;}for(const o of [...world.children])if(o.userData.kind==='water'){world.remove(o);o.geometry.dispose();}}
function disposeGroup(g){g.traverse(o=>{if(o.geometry&&![TREE_TRUNK,TREE_CROWN,TREE_TRUNK_LOD1,TREE_CROWN_LOD1,TREE_LOD2,grassTestGeometry].includes(o.geometry))o.geometry.dispose();});}
function setMode(m){mode=m;for(const id of ['select','move','delete'])$(id).classList.toggle('active',id===(m==='select'?'select':m==='move'?'move':'delete'));}
function pick(ev){const r=canvas.getBoundingClientRect();pointer.x=(ev.clientX-r.left)/r.width*2-1;pointer.y=-(ev.clientY-r.top)/r.height*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(world.children,true);return hits[0]||null;}
function rootOf(o){while(o&&o.parent!==world)o=o.parent;return o;}
function select(o){if(selected)selected.traverse(m=>{if(m.material&&m.material.emissive)m.material.emissive.setHex(0);});selected=o;if(o)o.traverse(m=>{if(m.material&&m.material.emissive)m.material.emissive.setHex(0x302010);});}
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=Math.hypot(e.clientX-lastX,e.clientY-lastY);drag=false;if(moved>5)return;const hit=pick(e);if(paintMode){if(hit&&hit.object===terrain)sculpt(hit.point,e.shiftKey?-1:1);return;}if(mode==='delete'&&selected){world.remove(selected);const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);for(let k=colliders.length-1;k>=0;k--)if(colliders[k].object===selected)colliders.splice(k,1);disposeGroup(selected);select(null);refreshReport();return;}if(hit){const root=rootOf(hit.object);if(root?.userData.kind==='forest-batch'&&Number.isInteger(hit.instanceId)){const p=root.userData.instances[hit.instanceId];$('status').textContent='Экземпляр дерева #'+(hit.instanceId+1)+' · координаты '+p.x.toFixed(1)+', '+p.z.toFixed(1)+' · ячейка '+root.userData.chunkCoord.join(', ');}else if(root?.userData.selectable)select(root);else if(hit.object===terrain&&mode==='move'&&selected){selected.position.x=hit.point.x;selected.position.z=hit.point.z;updateCollider(selected);}}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;if(e.buttons===1&&!paintMode){controls.rotateLeft(dx*.004);controls.rotateUp(dy*.004);}});
function updateCollider(o){o.updateMatrixWorld(true);for(const c of colliders)if(c.object===o&&!Number.isInteger(c.instanceId))c.box.setFromObject(c.mesh||o);}
function sculpt(point,sign){const pos=terrainGeo.attributes.position;const radius=5;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),dist=Math.hypot(x-point.x,z-point.z);if(dist<radius){const idx=i;const fall=(1-dist/radius);pos.setY(idx,pos.getY(idx)+sign*.22*fall);}}pos.needsUpdate=true;terrainGeo.computeVertexNormals();terrainGeo.computeBoundingSphere();}
$('paint').onclick=()=>{paintMode=!paintMode;$('paint').classList.toggle('active',paintMode);$('status').textContent=paintMode?'Кисть включена: клик — поднять, Shift+клик — опустить':'Кисть выключена';};
$('flatten').onclick=()=>{const pos=terrainGeo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,0);pos.needsUpdate=true;terrainHeights.fill(0);terrainGeo.computeVertexNormals();terrainGeo.computeBoundingSphere();};
$('material').onchange=e=>{terrain.material=mats[e.target.value];};
$('generate').onclick=()=>generate($('prompt').value);
$('poisonRiver').onclick=()=>buildPoisonRiverTest(Number($('repeatCount').value)||1600);
$('repeatTest').onclick=()=>{if(!window.__WAA_POISON_RIVER__)buildPoisonRiverTest(Number($('repeatCount').value)||1600);else{buildGrassBatches(Number($('repeatCount').value)||1600);window.__WAA_POISON_RIVER__.grassCount=Number($('repeatCount').value)||1600;window.__WAA_POISON_RIVER__.repeatTest=window.__WAA_REPEAT_TEST__;refreshReport();$('status').textContent='Тест повторения: '+window.__WAA_REPEAT_TEST__.created+' экземпляров в '+window.__WAA_REPEAT_TEST__.cells+' пространственных ячейках.';}};
$('clear').onclick=()=>{clearWorld();$('status').textContent='Сцена очищена';refreshReport();};
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const o=add(b.dataset.add,0,0);select(o);refreshReport();});
$('select').onclick=()=>setMode('select');$('move').onclick=()=>setMode('move');$('delete').onclick=()=>setMode('delete');
$('export').onclick=()=>{const data={version:3,map:window.__WAA_POISON_RIVER__||null,terrain:{width:terrainWidth,depth:terrainDepth,positions:Array.from(terrainGeo.attributes.position.array)},terrainMaterial:$('material').value,objects:objects.map(o=>(o.userData.instances?({name:o.name,kind:o.userData.kind,instances:o.userData.instances,chunkCoord:o.userData.chunkCoord}):({name:o.name,kind:o.userData.kind,position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray()})))};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='world-scene.json';a.click();URL.revokeObjectURL(a.href);};
$('import').onclick=()=>$('file').click();$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(data.map?.id==='poison-river'){buildPoisonRiverTest(data.map.grassCount||1600);if(data.terrain?.positions?.length===terrainGeo.attributes.position.array.length){terrainGeo.attributes.position.array.set(data.terrain.positions);terrainGeo.attributes.position.needsUpdate=true;terrainGeo.computeVertexNormals();terrainGeo.computeBoundingSphere();}for(const item of data.objects||[]){const o=objects.find(candidate=>candidate.name&&candidate.name===item.name);if(o&&item.position){o.position.fromArray(item.position);o.rotation.fromArray(item.rotation||[0,0,0]);o.scale.fromArray(item.scale||[1,1,1]);updateCollider(o);}}refreshReport();$('status').textContent='POISON RIVER восстановлена из JSON';return;}clearWorld();terrain.material=mats[data.terrainMaterial]||mats.grass;for(const item of data.objects||[]){if(item.kind==='forest-batch'){makeTreeBatch((item.instances||[]).length,item.instances);continue;}if(item.kind==='grass-batch'){buildGrassBatches((item.instances||[]).length);continue;}const o=add(item.kind,0,0);if(o){o.position.fromArray(item.position||[0,0,0]);o.rotation.fromArray(item.rotation||[0,0,0]);o.scale.fromArray(item.scale||[1,1,1]);updateCollider(o);}}refreshReport();$('status').textContent='Сцена импортирована';}catch(err){$('status').textContent='Ошибка JSON: '+err.message;}};
$('maps').onclick=()=>{const q=$('reference').value.trim()||$('prompt').value.trim();if(!q){$('status').textContent='Сначала введи адрес или описание места';return;}window.open('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q),'_blank','noopener');};
const frameTimes=[];let visibleForestInstances=0,totalForestInstances=0,visibleGrassInstances=0,totalGrassInstances=0,visibleGrassCells=0;const forestFrustum=new THREE.Frustum(),forestProjection=new THREE.Matrix4();
function refreshReport(){const c=renderer.info.render;const instances=objects.reduce((n,o)=>n+(o.userData.kind==='forest-batch'?o.userData.instances?.length||0:0),0);const repeated=objects.filter(o=>o.userData.kind==='grass-batch').reduce((n,o)=>n+(o.userData.instances?.length||0),0);$('report').textContent='Групп сцены: '+objects.length+' · деревьев: '+instances+' · травяных экземпляров: '+repeated+' · ячеек: '+objects.filter(o=>o.userData.kind==='forest-batch'||o.userData.kind==='grass-batch').length+' · коллайдеров: '+colliders.length+' · draw calls: '+c.calls;}
let prev=performance.now();function loop(now){requestAnimationFrame(loop);const dt=now-prev;prev=now;frameTimes.push(dt);if(frameTimes.length>180)frameTimes.shift();frames++;controls.update();updateForestLOD();renderer.render(scene,camera);if(now-lastStats>1000){fps=Math.round(frames*1000/(now-lastStats));frames=0;lastStats=now;const sorted=[...frameTimes].sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]||0;totalForestInstances=0;visibleForestInstances=0;totalGrassInstances=0;visibleGrassInstances=0;visibleGrassCells=0;camera.updateMatrixWorld();forestProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);forestFrustum.setFromProjectionMatrix(forestProjection);for(const o of objects){if(o.userData.kind==='forest-batch'){const n=o.userData.instances.length;totalForestInstances+=n;if(o.userData.lodLevel>=0&&forestFrustum.intersectsSphere(o.userData.bounds))visibleForestInstances+=n;}else if(o.userData.kind==='grass-batch'){const n=o.userData.instances.length;totalGrassInstances+=n;if(forestFrustum.intersectsSphere(o.userData.bounds)){visibleGrassInstances+=n;visibleGrassCells++;}}}const i=renderer.info.render;$('stats').innerHTML='FPS: '+fps+'<br>Кадр p50/p95: '+at(.5).toFixed(1)+' / '+at(.95).toFixed(1)+' мс<br>Draw calls: '+i.calls+'<br>Triangles: '+i.triangles.toLocaleString()+'<br>Трава в кадре: '+visibleGrassInstances+' / '+totalGrassInstances+' · ячеек: '+visibleGrassCells;refreshReport();}}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}new ResizeObserver(resize).observe(canvas);resize();requestAnimationFrame(loop);
window.addEventListener('keydown',e=>{if(e.key==='Escape'){select(null);paintMode=false;$('paint').classList.remove('active');}});
refreshReport();
window.__WAA_EDITOR_READY__=true;
