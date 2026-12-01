import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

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
const world=new THREE.Group();scene.add(world);const objects=[];const colliders=[];let selected=null,mode='select',paintMode=false,terrain=null,terrainGeo=null,terrainHeights=null;
const SIZE=100,SEG=80;
function buildTerrain(){terrainGeo=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);terrainGeo.rotateX(-Math.PI/2);terrainHeights=new Float32Array(terrainGeo.attributes.position.count);terrainGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(terrainGeo.attributes.position.array),3));terrain=new THREE.Mesh(terrainGeo,mats.grass);terrain.receiveShadow=false;terrain.userData.kind='terrain';world.add(terrain);terrainGeo.computeVertexNormals();}
buildTerrain();
const grid=new THREE.GridHelper(SIZE,40,0x63746d,0x52625c);grid.position.y=.015;world.add(grid);
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();let drag=false,lastX=0,lastY=0, fps=0,frames=0,lastStats=performance.now();
function register(group,kind,collider=true){group.userData.kind=kind;group.userData.selectable=true;world.add(group);objects.push(group);if(collider){const box=new THREE.Box3().setFromObject(group);colliders.push({object:group,box});}return group;}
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
function makeTreeChunk(positions,cx,cz){
 const count=positions.length,group=new THREE.Group();
 group.userData.kind='forest-batch';group.userData.selectable=false;group.userData.instances=positions.map(p=>({x:p.x,z:p.z,s:p.s||p.scale||1,rot:p.rot||p.rotation||0}));
 const high=new THREE.Group();
 const trunks=new THREE.InstancedMesh(TREE_TRUNK,mats.wood,count),crowns=new THREE.InstancedMesh(TREE_CROWN,mats.foliage,count);
 const mid=new THREE.Group();
 const trunksMid=new THREE.InstancedMesh(TREE_TRUNK_LOD1,mats.wood,count),crownsMid=new THREE.InstancedMesh(TREE_CROWN_LOD1,mats.foliage,count);
 const low=new THREE.Group();
 const silhouettes=new THREE.InstancedMesh(TREE_LOD2,mats.foliage,count);
 for(let i=0;i<count;i++){
  const p=group.userData.instances[i],scale=p.s;
  dummy.position.set(p.x,1.25*scale,p.z);dummy.rotation.set(0,p.rot,0);dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);trunksMid.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,2.7*scale,p.z);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,3.15*scale,p.z);dummy.updateMatrix();crownsMid.setMatrixAt(i,dummy.matrix);
  dummy.position.set(p.x,2.15*scale,p.z);dummy.updateMatrix();silhouettes.setMatrixAt(i,dummy.matrix);
  const rad=.34*scale;
  colliders.push({object:group,instanceId:i,box:new THREE.Box3(new THREE.Vector3(p.x-rad,0,p.z-rad),new THREE.Vector3(p.x+rad,4.8*scale,p.z+rad))});
 }
 for(const m of [trunks,crowns,trunksMid,crownsMid,silhouettes]){m.instanceMatrix.needsUpdate=true;m.castShadow=false;m.receiveShadow=false;m.frustumCulled=true;}
 high.add(trunks,crowns);mid.add(trunksMid,crownsMid);low.add(silhouettes);
 high.userData.level=0;mid.userData.level=1;low.userData.level=2;
 group.add(high,mid,low);mid.visible=false;low.visible=false;
 group.userData.lodLevels=[high,mid,low];group.userData.lodLevel=-1;
 group.userData.chunkCenter=new THREE.Vector3(cx*FOREST_CELL_SIZE+FOREST_CELL_SIZE/2,0,cz*FOREST_CELL_SIZE+FOREST_CELL_SIZE/2);
 group.userData.bounds=new THREE.Sphere(group.userData.chunkCenter.clone().add(new THREE.Vector3(0,2,0)),24);
 group.userData.chunkCoord=[cx,cz];
 world.add(group);objects.push(group);return group;
}
function makeTreeBatch(count,positions=null){
 const cells=new Map();
 for(let i=0;i<count;i++){
  const p=positions?.[i]||{x:randomEdge(),z:randomEdge(),s:.8+Math.random()*.5,rot:Math.random()*Math.PI*2};
  const cx=Math.floor(p.x/FOREST_CELL_SIZE),cz=Math.floor(p.z/FOREST_CELL_SIZE),key=cx+','+cz;
  if(!cells.has(key))cells.set(key,{cx,cz,items:[]});
  cells.get(key).items.push(p);
 }
 for(const cell of cells.values())makeTreeChunk(cell.items,cell.cx,cell.cz);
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
function generate(prompt){clearWorld();const p=prompt.toLowerCase();let n=0;
if(/город|улиц|район|промышлен|деревн|посёл|двор|дом/.test(p)){for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){if(Math.random()>.16)add('building',i*15+randomEdge()*.12,j*17+randomEdge()*.12);n++;}for(let i=-2;i<=2;i++)add('road',i*15,0);}
if(/лес|дерев|сос|ель/.test(p)){const match=p.match(/(\d{1,4})\s*(?:дерев|сос|ёл|ел)/i);const count=Math.max(1,Math.min(5000,match?Number(match[1]):300));makeTreeBatch(count);}
if(/сапог|сопог|ботин/.test(p))add('boot',2,2);
if(/бочк|баррел/.test(p))for(let i=0;i<5;i++)add('barrel',randomEdge()*.35,randomEdge()*.35);
if(/фонар|ноч|переул/.test(p))for(let i=0;i<8;i++)add('lamp',randomEdge()*.65,randomEdge()*.65);
if(/вода|луж|мокр|дожд/.test(p)){const pool=mesh(new THREE.CircleGeometry(4,24),mats.water,-5,.035,3,world);pool.rotation.x=-Math.PI/2;pool.userData.kind='water';}
if(/пес|карьер|пустын/.test(p))terrain.material=mats.sand;else if(/гряз|болот/.test(p))terrain.material=mats.mud;else terrain.material=mats.grass;
$('status').textContent='Генерация завершена: '+objects.length+' объектов. Выбери объект или продолжай редактирование.';refreshReport();}
function clearWorld(){for(const o of [...objects]){world.remove(o);disposeGroup(o);}objects.length=0;colliders.length=0;selected=null;for(const o of [...world.children])if(o.userData.kind==='water'){world.remove(o);o.geometry.dispose();}}
function disposeGroup(g){g.traverse(o=>{if(o.geometry&&![TREE_TRUNK,TREE_CROWN,TREE_TRUNK_LOD1,TREE_CROWN_LOD1,TREE_LOD2].includes(o.geometry))o.geometry.dispose();});}
function setMode(m){mode=m;for(const id of ['select','move','delete'])$(id).classList.toggle('active',id===(m==='select'?'select':m==='move'?'move':'delete'));}
function pick(ev){const r=canvas.getBoundingClientRect();pointer.x=(ev.clientX-r.left)/r.width*2-1;pointer.y=-(ev.clientY-r.top)/r.height*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(world.children,true);return hits[0]||null;}
function rootOf(o){while(o&&o.parent!==world)o=o.parent;return o;}
function select(o){if(selected)selected.traverse(m=>{if(m.material&&m.material.emissive)m.material.emissive.setHex(0);});selected=o;if(o)o.traverse(m=>{if(m.material&&m.material.emissive)m.material.emissive.setHex(0x302010);});}
canvas.addEventListener('pointerdown',e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=Math.hypot(e.clientX-lastX,e.clientY-lastY);drag=false;if(moved>5)return;const hit=pick(e);if(paintMode){if(hit&&hit.object===terrain)sculpt(hit.point,e.shiftKey?-1:1);return;}if(mode==='delete'&&selected){world.remove(selected);const i=objects.indexOf(selected);if(i>=0)objects.splice(i,1);for(let k=colliders.length-1;k>=0;k--)if(colliders[k].object===selected)colliders.splice(k,1);disposeGroup(selected);select(null);refreshReport();return;}if(hit){const root=rootOf(hit.object);if(root?.userData.kind==='forest-batch'&&Number.isInteger(hit.instanceId)){const p=root.userData.instances[hit.instanceId];$('status').textContent='Экземпляр дерева #'+(hit.instanceId+1)+' · координаты '+p.x.toFixed(1)+', '+p.z.toFixed(1)+' · ячейка '+root.userData.chunkCoord.join(', ');}else if(root?.userData.selectable)select(root);else if(hit.object===terrain&&mode==='move'&&selected){selected.position.x=hit.point.x;selected.position.z=hit.point.z;updateCollider(selected);}}});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;if(e.buttons===1&&!paintMode){controls.rotateLeft(dx*.004);controls.rotateUp(dy*.004);}});
function updateCollider(o){for(const c of colliders)if(c.object===o&&!Number.isInteger(c.instanceId))c.box.setFromObject(o);}
function sculpt(point,sign){const pos=terrainGeo.attributes.position;const radius=5;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i),dist=Math.hypot(x-point.x,z-point.z);if(dist<radius){const idx=i;const fall=(1-dist/radius);pos.setY(idx,pos.getY(idx)+sign*.22*fall);}}pos.needsUpdate=true;terrainGeo.computeVertexNormals();}
$('paint').onclick=()=>{paintMode=!paintMode;$('paint').classList.toggle('active',paintMode);$('status').textContent=paintMode?'Кисть включена: клик — поднять, Shift+клик — опустить':'Кисть выключена';};
$('flatten').onclick=()=>{const pos=terrainGeo.attributes.position;for(let i=0;i<pos.count;i++)pos.setY(i,0);pos.needsUpdate=true;terrainGeo.computeVertexNormals();};
$('material').onchange=e=>{terrain.material=mats[e.target.value];};
$('generate').onclick=()=>generate($('prompt').value);
$('clear').onclick=()=>{clearWorld();$('status').textContent='Сцена очищена';refreshReport();};
document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const o=add(b.dataset.add,0,0);select(o);refreshReport();});
$('select').onclick=()=>setMode('select');$('move').onclick=()=>setMode('move');$('delete').onclick=()=>setMode('delete');
$('export').onclick=()=>{const data={version:2,terrainMaterial:$('material').value,objects:objects.map(o=>o.userData.kind==='forest-batch'?({kind:'forest-batch',instances:o.userData.instances}):({kind:o.userData.kind,position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray()}))};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='world-scene.json';a.click();URL.revokeObjectURL(a.href);};
$('import').onclick=()=>$('file').click();$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());clearWorld();terrain.material=mats[data.terrainMaterial]||mats.grass;for(const item of data.objects||[]){if(item.kind==='forest-batch'){makeTreeBatch((item.instances||[]).length,item.instances);continue;}const o=add(item.kind,0,0);if(o){o.position.fromArray(item.position||[0,0,0]);o.rotation.fromArray(item.rotation||[0,0,0]);o.scale.fromArray(item.scale||[1,1,1]);updateCollider(o);}}refreshReport();$('status').textContent='Сцена импортирована';}catch(err){$('status').textContent='Ошибка JSON: '+err.message;}};
$('maps').onclick=()=>{const q=$('reference').value.trim()||$('prompt').value.trim();if(!q){$('status').textContent='Сначала введи адрес или описание места';return;}window.open('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q),'_blank','noopener');};
const frameTimes=[];let visibleForestInstances=0,totalForestInstances=0;const forestFrustum=new THREE.Frustum(),forestProjection=new THREE.Matrix4();
function refreshReport(){const c=renderer.info.render;const instances=objects.reduce((n,o)=>n+(o.userData.instances?.length||0),0);$('report').textContent='Групп сцены: '+objects.length+' · деревьев: '+instances+' · ячеек леса: '+objects.filter(o=>o.userData.kind==='forest-batch').length+' · коллайдеров: '+colliders.length+' · draw calls: '+c.calls;}
let prev=performance.now();function loop(now){requestAnimationFrame(loop);const dt=now-prev;prev=now;frameTimes.push(dt);if(frameTimes.length>180)frameTimes.shift();frames++;controls.update();updateForestLOD();renderer.render(scene,camera);if(now-lastStats>1000){fps=Math.round(frames*1000/(now-lastStats));frames=0;lastStats=now;const sorted=[...frameTimes].sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]||0;totalForestInstances=0;visibleForestInstances=0;camera.updateMatrixWorld();forestProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);forestFrustum.setFromProjectionMatrix(forestProjection);for(const o of objects)if(o.userData.kind==='forest-batch'){const n=o.userData.instances.length;totalForestInstances+=n;if(o.userData.lodLevel>=0&&forestFrustum.intersectsSphere(o.userData.bounds))visibleForestInstances+=n;}const i=renderer.info.render;$('stats').innerHTML='FPS: '+fps+'<br>Кадр p50/p95: '+at(.5).toFixed(1)+' / '+at(.95).toFixed(1)+' мс<br>Draw calls: '+i.calls+'<br>Triangles: '+i.triangles.toLocaleString()+'<br>Деревья: '+visibleForestInstances+' / '+totalForestInstances+' в ячейках в кадре';refreshReport();}}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}new ResizeObserver(resize).observe(canvas);resize();requestAnimationFrame(loop);
window.addEventListener('keydown',e=>{if(e.key==='Escape'){select(null);paintMode=false;$('paint').classList.remove('active');}});
refreshReport();
