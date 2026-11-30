const $ = (id) => document.getElementById(id);
const canvas = $('renderCanvas');
window.__SOLO_ENGINE_HEALTH__={state:'booting',startedAt:Date.now(),frames:0,lastFrameAt:0,error:null};
const mobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const REQUESTED_SCENE_INDEX_MODE=new URLSearchParams(location.search).get('sceneIndex')||'baseline';
const WG2_SCENE_INDEX_MODE='baseline'; // Octree returned 0 active meshes on Redmi 12; disabled pending visible-scene proof.
let sceneInstrumentation=null,engineInstrumentation=null;
import { adaptiveScale, moveToward, createTeamRoster, cameraRelativeMovement, moveWithAabbCollisions, findSafePlayerSpawn, findPathAStar, TEAM_SPAWNS, BOMB_SITE, aimCandidateScore, getPlayerSpawn, advancePatrolIndex, selectNextLivingBot, configureBotVisuals, buildNavigationGrid, buildCollisionSpatialIndex, queryCollisionSpatialIndex } from './engine-core.mjs?v=wg2-mobile-render-recovery-20261129-r18';
import { loadHumanBotAssets, createHumanBot, animateHumanBot, stopHumanBot } from './human-bots.mjs?v=20261129-glb-fallback3';
import { createWeaponViewmodel } from './weapon-viewmodel.mjs?v=20261129-mobile-shader-lite-r18';
import { buildIssueLogAttachment } from './gameplay-log-session.mjs';
import { buildMapSnapshotGrid, validateMapSnapshotPoints, getMapSnapshotZoneBounds, selectMapSnapshotCameraPosition, chooseMapSnapshotDirection, MAP_SNAPSHOT_DIRECTIONS, MAP_SNAPSHOT_DIRECTIONS_8, measureRayAabbDistance, uploadReportFile } from './map-report-pipeline.mjs?v=wg2-camera-visual-acceptance-20261129-r4';
import { buildWG2Map } from './wg2-map.mjs?v=wg2-mobile-clearcoat-off-20261129-r18';
import { createAudioEngine } from './audio/audio-engine.mjs?v=solo-audio-r1';
const audioEngine=createAudioEngine({config:{enabled:true,maxVoices:16,maxCacheBytes:8*1024*1024,categoryLimits:{weapon:6,movement:4,environment:2,combat:4}}});
audioEngine.registerMany([
  {id:'rifle-shot',url:'./audio/assets/weapons/rifle_556.mp3',category:'weapon',volume:.82,priority:100,maxDistance:48,dedupeMs:55},
  {id:'pistol-shot',url:'./audio/assets/weapons/pistol_9mm.mp3',category:'weapon',volume:.78,priority:100,maxDistance:42,dedupeMs:90},
  {id:'ak-shot',url:'./audio/assets/weapons/rifle_762.mp3',category:'weapon',volume:.84,priority:100,maxDistance:48,dedupeMs:55},
  {id:'smg-shot',url:'./audio/assets/weapons/smg_9mm.mp3',category:'weapon',volume:.80,priority:100,maxDistance:44,dedupeMs:55}
]);
const GAME_AUDIO_ASSETS=['rifle-shot','pistol-shot','ak-shot','smg-shot'];
const loadedGameAudio=new Set();
let gameAudioLoading=false;
async function initializeGameAudio(){
  if(gameAudioLoading||MAP_EDIT_MODE||GAME_AUDIO_ASSETS.every(id=>loadedGameAudio.has(id)))return;
  gameAudioLoading=true;
  try{
    const unlocked=await audioEngine.unlock();
    if(!unlocked)return;
    const loaded=await audioEngine.preloadMany(GAME_AUDIO_ASSETS);
    for(const item of loaded)if(item.ok)loadedGameAudio.add(item.id);
    window.__SOLO_AUDIO_DIAGNOSTICS__={...audioEngine.getDiagnostics(),assets:loaded};
    gameLogEvent('audio-initialized',{ready:loadedGameAudio.size,expected:GAME_AUDIO_ASSETS.length,assets:loaded});
  }catch(error){
    gameLogEvent('audio-initialize-error',{message:String(error?.message||error).slice(0,180)});
  }finally{gameAudioLoading=false;}
}
const MAP_EDIT_MODE=new URLSearchParams(location.search).get('mode')==='edit'; // Explicit ?mode=edit: no bot assets, entities, movement or AI.
const BOT_SYSTEM_ENABLED=false; // Fully disable bot assets, entities, movement, AI, combat and spectator takeover.
const state = { started:false, paused:false, playerTeam:'CT', hp:100, ammo:30, reserve:90, fps:0, scale:mobile?.9:1, frameSamples:[], performanceSamples:[], performanceTrimAt:0, lastP95:0, sampleAt:performance.now(), aiAccumulator:0, simTime:0, bots:[], keys:new Set(), joy:{x:0,y:0}, look:{x:0,y:0}, lastShot:0, lastHud:0, firing:false, reloading:false, playerDead:false, kills:0, roundTime:180, projectiles:[], weaponSlot:'rifle', weaponAmmo:{rifle:30,pistol:12,ak:30,smg:32}, weaponReserve:{rifle:90,pistol:48,ak:90,smg:128}, lastMove:null, lastMoveWasBlocked:false, lastRenderMs:0, lastUpdateMs:0, aimTargetId:null, fireStick:{x:0,y:0}, gamepadMove:{x:0,y:0}, gamepadLook:{x:0,y:0}, gamepadButtons:[], gamepadIndex:null, gamepadId:null, gamepadFire:false, playerHitbox:null, spawnProtectedUntil:0, minimapAt:0, lookSensitivity:1, roundNumber:1, roundEnding:false, roundEndAt:0, spectatorBotId:null };
const status = $('loadState'), startButton = $('start'), overlay = $('overlay');
const loadMonitor=$('loadMonitor'),loadFill=$('loadFill'),loadDetail=$('loadDetail');
let loadStartedAt=performance.now(),loadLastProgressAt=loadStartedAt,loadProgressValue=2,loadHeartbeat=null;
function setLoadProgress(message,percent=loadProgressValue,detail=''){
  loadLastProgressAt=performance.now();loadProgressValue=Math.max(loadProgressValue,Math.min(96,percent));
  if(status&&message)status.textContent=message;
  if(loadFill)loadFill.style.width=loadProgressValue+'%';
  if(loadDetail)loadDetail.textContent=detail||message||'Загрузка…';
  if(loadMonitor)loadMonitor.dataset.state='working';
}
function stopLoadMonitor(stateName='ready'){
  if(loadHeartbeat!==null){clearInterval(loadHeartbeat);loadHeartbeat=null;}
  if(loadMonitor)loadMonitor.dataset.state=stateName;
  if(stateName==='ready'){loadProgressValue=100;if(loadFill)loadFill.style.width='100%';if(loadDetail)loadDetail.textContent='Готово · район построен, движок отвечает.';}
}
function startLoadMonitor(){
  loadStartedAt=loadLastProgressAt=performance.now();loadProgressValue=2;
  setLoadProgress('Запуск графического ядра…',2,'Проверка WebGL и подготовка сцены…');
  loadHeartbeat=setInterval(()=>{
    const now=performance.now(),elapsed=Math.floor((now-loadStartedAt)/1000),stalled=Math.floor((now-loadLastProgressAt)/1000);
    if(stalled>=20){if(loadMonitor)loadMonitor.dataset.state='stalled';if(loadDetail)loadDetail.textContent='⚠ Нет нового этапа '+stalled+' с · возможно зависание. Общее время: '+elapsed+' с. Не закрывай страницу пока проверка продолжается.';}
    else if(loadDetail)loadDetail.textContent=(loadDetail.textContent.split(' · ')[0])+' · прошло '+elapsed+' с';
  },1000);
}

function mat(name, color, roughness=0.8, metallic=0) {
  const tint=BABYLON.Color3.FromHexString(color);
  const m = new BABYLON.PBRMaterial(name, scene);
  m.albedoColor=tint; m.roughness=mobile?Math.max(.28,roughness):roughness; m.metallic=metallic;
  m.environmentIntensity=mobile?.8:1.05; m.directIntensity=1.05;
  if(!mobile&&m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.12;m.clearCoat.roughness=.32;}
  return m;
}
const renderPixelRatio=1;
function applyRenderScale(){if(engine)engine.setHardwareScalingLevel(1/(state.scale*renderPixelRatio));}
let engine, scene, camera, shadowGen, enemyMaterial, allyMaterial, humanBotAssets, botWeaponMaterials;
let viewportSyncInstalled=false,viewportSyncRaf=0,viewportResizeObserver=null,lastViewportMismatch='',orientationSettleToken=0;
function getCanvasLayoutSize(){
 const rect=canvas.getBoundingClientRect();
 return {width:Math.max(1,rect.width||canvas.clientWidth||window.innerWidth||1),height:Math.max(1,rect.height||canvas.clientHeight||window.innerHeight||1)};
}
function syncEngineViewport(reason='resize'){
 if(!engine||!canvas)return;
 const before=getCanvasLayoutSize();
 if(before.width<2||before.height<2)return;
 engine.resize();applyRenderScale();
 const layout=getCanvasLayoutSize();
 const renderWidth=Math.max(1,engine.getRenderWidth()),renderHeight=Math.max(1,engine.getRenderHeight());
 const cssAspect=layout.width/layout.height,renderAspect=renderWidth/renderHeight,delta=Math.abs(renderAspect-cssAspect);
 const viewport={cssWidth:+layout.width.toFixed(1),cssHeight:+layout.height.toFixed(1),cssAspect:+cssAspect.toFixed(4),renderWidth,renderHeight,renderAspect:+renderAspect.toFixed(4),visualViewport:window.visualViewport?{width:+window.visualViewport.width.toFixed(1),height:+window.visualViewport.height.toFixed(1),scale:window.visualViewport.scale}:null,orientation:screen.orientation?.type||null,reason};
 if(window.__SOLO_ENGINE_HEALTH__)Object.assign(window.__SOLO_ENGINE_HEALTH__,{viewport,canvasWidth:canvas.width,canvasHeight:canvas.height});
 if(delta>.035){const signature=[Math.round(layout.width),Math.round(layout.height),renderWidth,renderHeight].join('x');if(signature!==lastViewportMismatch){lastViewportMismatch=signature;gameLogEvent('render-viewport-aspect-mismatch',{...viewport,delta:+delta.toFixed(4)});}}else lastViewportMismatch='';
}
function scheduleEngineViewportSync(reason='resize'){
 if(!engine)return;if(viewportSyncRaf)cancelAnimationFrame(viewportSyncRaf);
 viewportSyncRaf=requestAnimationFrame(()=>{viewportSyncRaf=0;syncEngineViewport(reason);});
}
function settleEngineViewportAfterRotation(reason='orientation-settled'){
 if(!engine)return;
 const token=++orientationSettleToken;
 let previous='',stableFrames=0,frames=0;
 const poll=()=>{
  if(token!==orientationSettleToken||!engine)return;
  const size=getCanvasLayoutSize();
  const signature=Math.round(size.width)+'x'+Math.round(size.height);
  stableFrames=signature===previous?stableFrames+1:0;previous=signature;frames++;
  const wantsLandscape=matchMedia('(orientation: landscape)').matches;
  const orientationMatches=wantsLandscape?(size.width>size.height):(size.height>=size.width);
  if((frames>=3&&stableFrames>=2&&orientationMatches)||frames>=120){
   syncEngineViewport(reason+(orientationMatches?'-stable':'-timeout'));
   gameLogEvent('orientation-viewport-settled',{...size,frames,stableFrames,orientationMatches,orientation:screen.orientation?.type||null});
   return;
  }
  requestAnimationFrame(poll);
 };
 requestAnimationFrame(poll);
}
function installEngineViewportSync(){
 if(viewportSyncInstalled)return;viewportSyncInstalled=true;
 const onOrientation=()=>{scheduleEngineViewportSync('orientation-event');settleEngineViewportAfterRotation('orientation-change');};
 window.addEventListener('resize',()=>{scheduleEngineViewportSync('window-resize');settleEngineViewportAfterRotation('window-resize-settled');},{passive:true});
 window.addEventListener('orientationchange',onOrientation,{passive:true});
 screen.orientation?.addEventListener?.('change',onOrientation);
 window.visualViewport?.addEventListener?.('resize',()=>{scheduleEngineViewportSync('visual-viewport-resize');settleEngineViewportAfterRotation('visual-viewport-settled');},{passive:true});
 document.addEventListener('fullscreenchange',()=>{scheduleEngineViewportSync('fullscreen-change');settleEngineViewportAfterRotation('fullscreen-settled');});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){scheduleEngineViewportSync('visibility-restored');settleEngineViewportAfterRotation('visibility-restored-settled');}});
 window.addEventListener('pageshow',()=>{scheduleEngineViewportSync('pageshow');settleEngineViewportAfterRotation('pageshow-settled');},{passive:true});
 if(typeof ResizeObserver!=='undefined'){viewportResizeObserver=new ResizeObserver(()=>scheduleEngineViewportSync('canvas-resize-observer'));viewportResizeObserver.observe(canvas);viewportResizeObserver.observe(document.documentElement);}
 scheduleEngineViewportSync('viewport-sync-installed');
}let weaponGeometryRoot, rifleRoot, pistolRoot, knifeRoot, collisionBoxes=[], collisionIndex=null, navigationGrid=null, playerSpawn=getPlayerSpawn('CT'), projectileMaterial;
const MAP_EDITOR_STORAGE_KEY='solo_wg2_map_editor_v1';
const mapEditorObjects=[];
let mapEditorPickPlane=null,mapEditorPlaceArmed=false,mapEditorSequence=0;
const mapEditorMaterials=new Map();
const MANUAL_CAMERA_STORAGE_KEY='solo_wg2_manual_camera_layout_v1';
const manualCameraSlots=Array(30).fill(null);
const cameraZoneMeshes=[];
let selectedManualCameraId=1;
function box(name, x,y,z, sx,sy,sz, material, cast=true, collide=true) {
  const m = BABYLON.MeshBuilder.CreateBox(name,{width:sx,height:sy,depth:sz},scene);
  m.position.set(x,y,z); m.material=material; m.receiveShadows=!mobile; m.checkCollisions=!!collide; m.isPickable=!!collide;
  if(cast && !mobile) shadowGen.addShadowCaster(m);
  return m;
}

function mapEditorMaterial(key,color,roughness=.78,metallic=0,emissive=null){
  if(mapEditorMaterials.has(key))return mapEditorMaterials.get(key);
  const material=new BABYLON.PBRMaterial('WG2 editor '+key,scene);
  material.albedoColor=BABYLON.Color3.FromHexString(color);material.roughness=roughness;material.metallic=metallic;
  material.environmentIntensity=mobile?.65:.9;material.directIntensity=1;
  if(emissive){material.emissiveColor=BABYLON.Color3.FromHexString(emissive);material.emissiveIntensity=1.25;}
  mapEditorMaterials.set(key,material);return material;
}
function mapEditorBox(root,name,x,y,z,w,h,d,material){
  const mesh=BABYLON.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
  mesh.parent=root;mesh.position.set(x,y,z);mesh.material=material;mesh.isPickable=false;mesh.checkCollisions=false;mesh.receiveShadows=true;
  if(!mobile&&shadowGen)shadowGen.addShadowCaster(mesh);
  return mesh;
}
function createMapEditorObject(record){
  const {id,type,x,z,rotation=0}=record;
  if(!['wall','door','lamp','bench','puddle'].includes(type)||![x,z,rotation].every(Number.isFinite))return null;
  const root=new BABYLON.TransformNode('WG2 editor object '+id,scene);root.position.set(x,0,z);root.rotation.y=rotation;
  const brick=mapEditorMaterial('brick','#59646b',.84),wood=mapEditorMaterial('timber','#4b4035',.82),iron=mapEditorMaterial('iron','#303b42',.48,.72),glass=mapEditorMaterial('glass','#253d49',.18,.24),lamp=mapEditorMaterial('lamp','#ffcb83',.24,.05,'#ff9c45'),water=mapEditorMaterial('water','#38576a',.055,.02);
  let collider=null;
  if(type==='wall'){
    mapEditorBox(root,'editor wall panel',0,1.4,0,2.8,2.8,.28,brick);
    mapEditorBox(root,'editor wall coping',0,2.83,0,2.95,.12,.38,iron);
    collider={name:'editor wall '+id,editorId:id,minX:x-1.4,maxX:x+1.4,minY:0,maxY:2.8,minZ:z-.14,maxZ:z+.14};
  }else if(type==='door'){
    mapEditorBox(root,'editor door left jamb',-.68,1.2,0,.16,2.4,.32,brick);
    mapEditorBox(root,'editor door right jamb',.68,1.2,0,.16,2.4,.32,brick);
    mapEditorBox(root,'editor door lintel',0,2.34,0,1.52,.18,.34,iron);
    mapEditorBox(root,'editor recessed door leaf',0,1.08,.035,1.16,2.12,.13,wood);
    mapEditorBox(root,'editor door inset',0,1.18,.112,.78,1.32,.018,brick);
    const knob=BABYLON.MeshBuilder.CreateSphere('editor door handle',{diameter:.09,segments:10},scene);knob.parent=root;knob.position.set(.45,1.05,.13);knob.material=iron;knob.isPickable=false;
    collider={name:'editor door '+id,editorId:id,minX:x-.58,maxX:x+.58,minY:0,maxY:2.2,minZ:z-.09,maxZ:z+.09};
  }else if(type==='lamp'){
    const pole=BABYLON.MeshBuilder.CreateCylinder('editor lamp pole',{height:3.4,diameter:.12,tessellation:10},scene);pole.parent=root;pole.position.y=1.7;pole.material=iron;pole.isPickable=false;
    const base=BABYLON.MeshBuilder.CreateCylinder('editor lamp base',{height:.18,diameter:.38,tessellation:12},scene);base.parent=root;base.position.y=.09;base.material=iron;base.isPickable=false;
    mapEditorBox(root,'editor lamp arm',.38,3.25,0,.78,.08,.09,iron);
    const bulb=BABYLON.MeshBuilder.CreateSphere('editor warm lamp diffuser',{diameter:.32,segments:12},scene);bulb.parent=root;bulb.position.set(.72,3.1,0);bulb.material=lamp;bulb.isPickable=false;
    const shade=BABYLON.MeshBuilder.CreateCylinder('editor lamp shade',{height:.14,diameter:.48,tessellation:12},scene);shade.parent=root;shade.position.set(.72,3.28,0);shade.material=iron;shade.isPickable=false;
  }else if(type==='bench'){
    for(let i=0;i<5;i++)mapEditorBox(root,'editor bench seat slat',0,.54,-.24+i*.12,1.8,.075,.075,wood);
    for(let i=0;i<3;i++)mapEditorBox(root,'editor bench back slat',0,.79+i*.2,.28,1.8,.075,.075,wood);
    for(const side of [-.68,.68]){
      mapEditorBox(root,'editor bench leg',side,.28,0,.1,.56,.1,iron);
      mapEditorBox(root,'editor bench back support',side,.77,.24,.075,.9,.075,iron);
      mapEditorBox(root,'editor bench arm',side,.91,.02,.12,.08,.48,iron);
    }
  }else if(type==='puddle'){
    const disc=BABYLON.MeshBuilder.CreateDisc('editor natural broken shoreline water patch',{radius:1,tessellation:64},scene);
    const vertices=disc.getVerticesData(BABYLON.VertexBuffer.PositionKind);
    if(vertices)for(let i=0;i<vertices.length;i+=3){const x=vertices[i],y=vertices[i+1],r=Math.hypot(x,y);if(r>.001){const a=Math.atan2(y,x),edge=1+.19*Math.sin(a*2+.8)+.105*Math.sin(a*5+1.7)+.065*Math.cos(a*9-.4)+.035*Math.sin(a*13+2.1);vertices[i]*=edge;vertices[i+1]*=edge;}}
    if(vertices)disc.updateVerticesData(BABYLON.VertexBuffer.PositionKind,vertices);
    disc.parent=root;disc.position.y=.045;disc.rotation.x=Math.PI/2;disc.scaling.set(1.65,1.02,1);disc.material=water;disc.isPickable=false;
  }
  const object={id,type,x,z,rotation,root,collider};
  if(collider){collisionBoxes.push(collider);collisionIndex=buildCollisionSpatialIndex(collisionBoxes,8);}
  return object;
}
function persistMapEditorObjects(){
  try{localStorage.setItem(MAP_EDITOR_STORAGE_KEY,JSON.stringify(mapEditorObjects.map(({id,type,x,z,rotation})=>({id,type,x,z,rotation}))));setMapEditorStatus('Сохранено локально: '+mapEditorObjects.length+' объектов.','success');}
  catch(error){setMapEditorStatus('Не удалось сохранить: '+String(error?.message||error),'error');}
}
function setMapEditorStatus(message,state='info'){
  const el=$('mapEditorStatus');if(el){el.textContent=message;el.dataset.state=state;}
}
function setManualCameraStatus(message,stateName='info'){
  const el=$('cameraPlacementStatus');
  if(el){el.textContent=message;el.dataset.state=stateName;}
}
function persistManualCameraSlots(){
  try{
    const payload=manualCameraSlots.map((slot,index)=>slot?{id:index+1,...slot}:null);
    localStorage.setItem(MANUAL_CAMERA_STORAGE_KEY,JSON.stringify({format:1,map:'WG 2.0',slots:payload}));
    drawMinimap();
    return true;
  }catch(error){
    setManualCameraStatus('Не удалось сохранить камеры в этом браузере: '+String(error?.message||error),'error');
    return false;
  }
}
function restoreManualCameraSlots(){
  let data=null;
  try{data=JSON.parse(localStorage.getItem(MANUAL_CAMERA_STORAGE_KEY)||'null');}catch{}
  const slots=Array.isArray(data)?data:(Array.isArray(data?.slots)?data.slots:[]);
  for(const item of slots){
    const id=Number(item?.id);
    if(!Number.isInteger(id)||id<1||id>30)continue;
    if(item.skipped){manualCameraSlots[id-1]={skipped:true};continue;}
    if(![item.x,item.y,item.z,item.yaw,item.pitch].every(Number.isFinite))continue;
    manualCameraSlots[id-1]={x:item.x,y:item.y,z:item.z,yaw:item.yaw,pitch:item.pitch,updatedAt:item.updatedAt||null};
  }
  const select=$('cameraPlacementSelect');
  if(select)select.value=String(selectedManualCameraId);
}
function createAdvisoryCameraZones(){
  const material=new BABYLON.StandardMaterial('WG2 advisory camera zones',scene);
  material.diffuseColor=new BABYLON.Color3(.12,.95,.28);
  material.emissiveColor=new BABYLON.Color3(.08,.55,.12);
  material.alpha=mobile?.48:.34;
  material.disableLighting=true;
  const points=buildMapSnapshotGrid({minX:-51,maxX:51,minZ:-40,maxZ:40});
  for(const point of points){
    const ring=BABYLON.MeshBuilder.CreateTorus('Advisory camera area '+point.index,{diameter:3.6,thickness:.11,tessellation:24},scene);
    ring.position.set(point.x,.095,point.z);
    ring.rotation.x=Math.PI/2;
    ring.material=material;
    ring.isPickable=false;
    ring.checkCollisions=false;
    cameraZoneMeshes.push(ring);
  }
}
function updateManualCameraSelection(){
  const select=$('cameraPlacementSelect');
  if(select)select.value=String(selectedManualCameraId);
  const numberButton=$('cameraPlaceHere');
  if(numberButton)numberButton.textContent=String(selectedManualCameraId).padStart(2,'0');
  const slot=manualCameraSlots[selectedManualCameraId-1];
  if(slot?.skipped)setManualCameraStatus('Камера №'+selectedManualCameraId+' пропущена. Это не ошибка; её можно настроить позже.','info');
  else if(slot)setManualCameraStatus('Камера №'+selectedManualCameraId+' установлена. Можно перейти к ней или заменить текущим положением.','success');
  else setManualCameraStatus('Камера №'+selectedManualCameraId+' ещё не установлена. Выбери любое удобное место и направление.','info');
  drawMinimap();
}
function saveCurrentManualCamera(){
  if(!camera)return;
  const id=selectedManualCameraId;
  manualCameraSlots[id-1]={x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3),yaw:+camera.rotation.y.toFixed(4),pitch:+camera.rotation.x.toFixed(4),updatedAt:new Date().toISOString()};
  if(!persistManualCameraSlots())return;
  setManualCameraStatus('Камера №'+id+' сохранена. Нажми эту же кнопку ещё раз после перемещения, чтобы заменить точку и направление.','success');
  updateManualCameraSelection();
}
function skipManualCamera(){
  const id=selectedManualCameraId;
  manualCameraSlots[id-1]={skipped:true};
  if(!persistManualCameraSlots())return;
  setManualCameraStatus('Камера №'+id+' пропущена. Никакой проверки или требования устанавливать её нет.','info');
  const next=manualCameraSlots.findIndex((slot,index)=>index>=id&&slot===null);
  if(next>=0){selectedManualCameraId=next+1;updateManualCameraSelection();}
}
function goToManualCamera(){
  const slot=manualCameraSlots[selectedManualCameraId-1];
  if(!slot||slot.skipped){setManualCameraStatus('Для камеры №'+selectedManualCameraId+' пока нет сохранённой точки.','warning');return;}
  camera.position.set(slot.x,slot.y,slot.z);
  camera.rotation.set(slot.pitch,slot.yaw,0);
  if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));
  setManualCameraStatus('Перешли к камере №'+selectedManualCameraId+'. Её положение можно изменить и сохранить заново.','success');
}
function exportManualCameraSlots(){
  const payload={format:1,map:'WG 2.0',createdAt:new Date().toISOString(),slots:manualCameraSlots.map((slot,index)=>slot?{id:index+1,...slot}:null)};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=url;anchor.download='wg2-manual-cameras-30.json';document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
  setManualCameraStatus('Экспортирована конфигурация всех 30 номеров.','success');
}
function restoreMapEditorObjects(){
  let stored=[];try{stored=JSON.parse(localStorage.getItem(MAP_EDITOR_STORAGE_KEY)||'[]');}catch{}
  if(!Array.isArray(stored))return;
  for(const item of stored.slice(0,100)){
    if(!item||!Number.isFinite(item.x)||!Number.isFinite(item.z)||Math.abs(item.x)>52||Math.abs(item.z)>44)continue;
    const record={id:String(item.id||'restored-'+(++mapEditorSequence)),type:item.type,x:item.x,z:item.z,rotation:Number.isFinite(item.rotation)?item.rotation:0};
    const object=createMapEditorObject(record);if(object)mapEditorObjects.push(object);
  }
  setMapEditorStatus('Загружено из локального проекта: '+mapEditorObjects.length+' объектов.');
}
function undoMapEditorObject(){
  const object=mapEditorObjects.pop();if(!object){setMapEditorStatus('Отменять нечего.','warning');return;}
  object.root.dispose();
  if(object.collider){collisionBoxes=collisionBoxes.filter(box=>box.editorId!==object.id);collisionIndex=buildCollisionSpatialIndex(collisionBoxes,8);}
  persistMapEditorObjects();setMapEditorStatus('Удалён последний объект: '+object.type+'.','success');
}
function exportMapEditorObjects(){
  const payload={format:1,map:'WG 2.0',createdAt:new Date().toISOString(),objects:mapEditorObjects.map(({id,type,x,z,rotation})=>({id,type,x,z,rotation}))};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='wg2-map-editor-objects.json';document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
  setMapEditorStatus('Экспортировано '+payload.objects.length+' объектов в JSON.','success');
}
function initMapEditor(){
  if(!MAP_EDIT_MODE)return;
  mapEditorPickPlane=BABYLON.MeshBuilder.CreateGround('WG2 editor invisible placement plane',{width:108,height:90,subdivisions:1},scene);
  mapEditorPickPlane.position.y=.006;const invisible=new BABYLON.StandardMaterial('WG2 editor invisible pick material',scene);invisible.diffuseColor=new BABYLON.Color3(0,0,0);invisible.alpha=.001;invisible.disableDepthWrite=true;invisible.backFaceCulling=false;mapEditorPickPlane.material=invisible;mapEditorPickPlane.visibility=.001;mapEditorPickPlane.isPickable=true;mapEditorPickPlane.checkCollisions=false;
  restoreMapEditorObjects();
  restoreManualCameraSlots();
  createAdvisoryCameraZones();
  const cameraSelect=$('cameraPlacementSelect');
  if(cameraSelect){
    cameraSelect.innerHTML=Array.from({length:30},(_,i)=>'<option value="'+(i+1)+'">КАМЕРА №'+(i+1)+'</option>').join('');
    cameraSelect.value=String(selectedManualCameraId);
    cameraSelect.addEventListener('change',()=>{selectedManualCameraId=Math.max(1,Math.min(30,Number(cameraSelect.value)||1));updateManualCameraSelection();});
  }
  $('cameraPlaceHere').addEventListener('click',saveCurrentManualCamera);
  $('cameraStepLeft').addEventListener('click',()=>{selectedManualCameraId=Math.max(1,selectedManualCameraId-1);updateManualCameraSelection();});
  $('cameraStepRight').addEventListener('click',()=>{selectedManualCameraId=Math.min(30,selectedManualCameraId+1);updateManualCameraSelection();});
  $('cameraToolbarToggle').addEventListener('click',()=>{
    const controls=$('cameraToolbarControls'),expanded=$('cameraToolbarToggle').getAttribute('aria-expanded')==='true';
    controls.hidden=expanded;$('cameraToolbarToggle').setAttribute('aria-expanded',String(!expanded));
    setManualCameraStatus(expanded?'Панель расстановки камер скрыта.':'Выбрана камера №'+selectedManualCameraId+'. Стрелками меняй номер, центральной кнопкой сохраняй или заменяй точку.','info');
  });
  $('cameraSkip').addEventListener('click',skipManualCamera);
  $('cameraGoTo').addEventListener('click',goToManualCamera);
  $('cameraExport').addEventListener('click',exportManualCameraSlots);
  const mini=$('minimap');
  mini?.addEventListener('pointerdown',event=>{
    if(!MAP_EDIT_MODE)return;
    const rect=mini.getBoundingClientRect(),mx=(event.clientX-rect.left)*mini.width/Math.max(1,rect.width),my=(event.clientY-rect.top)*mini.height/Math.max(1,rect.height);
    const scale=(mini.width-16)/112,px=x=>8+(x+56)*scale,py=z=>8+(z+46)*scale;
    let nearest=null,distance=Infinity;
    manualCameraSlots.forEach((slot,index)=>{if(!slot||slot.skipped)return;const d=Math.hypot(px(slot.x)-mx,py(slot.z)-my);if(d<distance){distance=d;nearest=index+1;}});
    if(nearest&&distance<=12){event.preventDefault();event.stopPropagation();selectedManualCameraId=nearest;updateManualCameraSelection();}
  });
  updateManualCameraSelection();
  $('mapEditorPlace').addEventListener('click',()=>{mapEditorPlaceArmed=true;setMapEditorStatus('Коснись свободного места на земле, чтобы поставить выбранный объект.','working');});
  $('mapEditorUndo').addEventListener('click',undoMapEditorObject);
  $('mapEditorSave').addEventListener('click',persistMapEditorObjects);
  $('mapEditorExport').addEventListener('click',exportMapEditorObjects);
  canvas.addEventListener('pointerdown',event=>{
    if(!mapEditorPlaceArmed||event.button!==0)return;
    event.preventDefault();event.stopImmediatePropagation();
    const rect=canvas.getBoundingClientRect(),px=(event.clientX-rect.left)*engine.getRenderWidth()/Math.max(1,rect.width),py=(event.clientY-rect.top)*engine.getRenderHeight()/Math.max(1,rect.height),pick=scene.pick(px,py,mesh=>mesh===mapEditorPickPlane);
    mapEditorPlaceArmed=false;
    if(!pick?.hit||!pick.pickedPoint){setMapEditorStatus('Не удалось выбрать поверхность. Попробуй на открытом участке.','warning');return;}
    const point=pick.pickedPoint;
    if(!hasBotLineOfSight(camera.position,point)){setMapEditorStatus('Объект нельзя поставить сквозь здание. Выбери видимый участок.','warning');return;}
    const x=Math.max(-51,Math.min(51,Math.round(point.x*4)/4)),z=Math.max(-43,Math.min(43,Math.round(point.z*4)/4));
    const type=$('mapEditorTool').value,id='edit-'+Date.now().toString(36)+'-'+(++mapEditorSequence);
    const object=createMapEditorObject({id,type,x,z,rotation:0});
    if(!object){setMapEditorStatus('Неизвестный тип объекта.','error');return;}
    mapEditorObjects.push(object);persistMapEditorObjects();setMapEditorStatus('Поставлено: '+type+' · X '+x+' · Z '+z+'.','success');
  },true);
}

function buildMap() {
  const asphalt=mat('district asphalt','#343c3b',.96),road=mat('road worn tar','#252d2d',.98),sidewalk=mat('aged sidewalk','#777b73',.92),brick=mat('weathered brick','#75665a',.92),plaster=mat('aged plaster','#aaa18d',.94),concrete=mat('site concrete','#777c78',.9),metal=mat('industrial steel','#343d3d',.52,.58),roof=mat('roof tar','#3c4240',.96),glass=mat('dark window glass','#263b40',.28,.25),yellow=mat('site safety yellow','#d2ad4d',.55,.18),white=mat('road paint','#c8c6b5',.75);
  const mapMeshStart=scene.meshes.length;
  const ground=BABYLON.MeshBuilder.CreateGround('district-ground',{width:112,height:92,subdivisions:1},scene);ground.material=asphalt;ground.receiveShadows=!mobile;
  // Every overlay has a deliberate height. The old shared Y=.012 made road, rail bed,
  // sidewalks and site aprons coplanar; overlapping depth buffers caused floor flicker.
  const groundPatch=(name,x,z,w,d,m,elevation=.025)=>{const p=BABYLON.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions:1},scene);p.position.set(x,elevation,z);p.material=m;p.receiveShadows=!mobile;return p;};
  groundPatch('main asphalt avenue',0,0,17,88,road,.025);
  groundPatch('west side street',-23,0,8,84,road,.035);groundPatch('east side street',23,0,8,84,road,.035);
  for(const x of [-12,12,-29,29])groundPatch('concrete pavement',x,0,2.2,86,sidewalk,.045);
  box('north perimeter wall',0,2.8,-45,112,5.6,.9,concrete);box('south perimeter wall',0,2.8,45,112,5.6,.9,concrete);
  box('west perimeter wall',-55.5,2.8,0,.9,5.6,90,concrete);box('east perimeter wall',55.5,2.8,0,.9,5.6,90,concrete);
  const wall=(name,x,y,z,w,h,d,m=brick,collide=true)=>box(name,x,y,z,w,h,d,m,true,collide);
  const building=(name,cx,cz,w,d,m,door='inward')=>{
    const h=4.4,t=.65,y=h/2;
    wall(name+' north wall',cx,y,cz-d/2,w,h,t,m);
    wall(name+' south wall',cx,y,cz+d/2,w,h,t,m);
    if(door==='inward'&&cx<0){
      wall(name+' west wall',cx-w/2,y,cz,t,h,d,m);
      const segment=(d-3.4)/2,offset=(d+3.4)/4;
      wall(name+' east jamb north',cx+w/2,y,cz-offset,t,h,segment,m);
      wall(name+' east jamb south',cx+w/2,y,cz+offset,t,h,segment,m);
    }else if(door==='inward'&&cx>0){
      wall(name+' east wall',cx+w/2,y,cz,t,h,d,m);
      const segment=(d-3.4)/2,offset=(d+3.4)/4;
      wall(name+' west jamb north',cx-w/2,y,cz-offset,t,h,segment,m);
      wall(name+' west jamb south',cx-w/2,y,cz+offset,t,h,segment,m);
    }else{
      wall(name+' west wall',cx-w/2,y,cz,t,h,d,m);
      wall(name+' east wall',cx+w/2,y,cz,t,h,d,m);
    }
    box(name+' flat roof',cx,4.55,cz,w+.5,.3,d+.5,roof,false,false);
    for(const side of [-1,1]){
      const wx=cx+side*(w/2+.012);
      box(name+' window lintel',wx,2.85,cz-3, .12,.12,2.8,plaster,false,false);
      box(name+' window glass',wx,2.1,cz-3,.04,1.25,2.1,glass,false,false);
    }
    const faceX=cx<0?cx+w/2+.08:cx-w/2-.08,faceSign=cx<0?1:-1;
    // Street-facing entrance, framed windows and service equipment make each block
    // read as a lived-in building rather than a single primitive obstacle.
    for(const offset of [-2.05,2.05])box(name+' entrance pillar',faceX,1.3,cz+offset,.2,2.6,.2,plaster,false,false);
    box(name+' entrance lintel',faceX,2.62,cz,.2,.2,4.3,plaster,false,false);
    for(const offset of [-4.7,4.7]){
      box(name+' street window frame',faceX,2.55,cz+offset,.14,1.75,2.25,metal,false,false);
      box(name+' street window glass',faceX+faceSign*.08,2.55,cz+offset,.035,1.42,1.92,glass,false,false);
      box(name+' window sill',faceX+faceSign*.12,1.62,cz+offset,.28,.12,2.4,plaster,false,false);
    }
    for(const side of [-1,1]){
      const facadeZ=cz+side*(d/2+.08);
      for(const offset of [-w*.24,w*.24]){
        box(name+' front window frame',cx+offset,2.55,facadeZ,2.5,1.65,.14,metal,false,false);
        box(name+' front window glass',cx+offset,2.55,facadeZ+side*.08,2.12,1.3,.035,glass,false,false);
      }
    }
    box(name+' facade sign',faceX+faceSign*.1,3.55,cz, .16,.48,4.8,metal,false,false);
    box(name+' rooftop ventilation unit',cx-3,4.95,cz-2,2.2,.55,1.5,metal,false,false);
    box(name+' rooftop exhaust stack',cx+4,5.05,cz+3,.55,.9,.55,concrete,false,false);
    box(name+' exterior drainpipe',cx+w/2+.08,2.1,cz+d/2-.8,.12,4.2,.12,metal,false,false);
  };
  // A compact industrial-residential district. Buildings form real blocks and alleys,
  // while the broad central avenue and cross streets remain traversable.
  building('west depot',-28,-24,17,14,brick);
  building('east workshop',28,-24,17,14,plaster);
  building('west apartments',-29,-3,16,16,plaster);
  building('east warehouse',29,-3,16,16,brick);
  building('west loading block',-28,17,17,13,brick);
  building('east service block',28,17,17,13,plaster);
  // Side-lane walls, low barriers and stacked cargo create multiple covered approaches.
  for(const [x,z,w,d] of [[-15,-14,1,9],[15,-14,1,9],[-15,8,1,8],[15,8,1,8],[-39,-10,8,1],[39,-10,8,1],[-39,12,8,1],[39,12,8,1]])wall('alley retaining wall',x,1.15,z,w,2.3,d,concrete);
  const cargo=(x,z,w=3,d=2,h=2)=>{box('cargo container',x,h/2,z,w,h,d,metal);box('container roof lip',x,h+.05,z,w+.12,.1,d+.12,yellow,false,false);};
  cargo(-10,-25,3,5,2.4);cargo(10,-9,3,5,2.4);cargo(-10,7,3,4,2.1);cargo(10,15,3,4,2.1);
  // Bombsite A: open industrial loading yard close to the CT landing zone.
  groundPatch('bombsite concrete apron',0,23,25,18,concrete,.055);
  for(const [x,z,w,d] of [[-12,14,.25,18],[12,14,.25,18],[-12,32,.25,18],[12,32,.25,18]])box('bombsite painted boundary',x,.085,z,w,.035,d,yellow,false,false);
  for(const [x,z] of [[-8,20],[8,27]])cargo(x,z,3,5,2.5);
  box('bombsite plant platform',0,.12,23,4,.22,3,yellow,false,false);
  box('bombsite site marker',0,.085,23,7,.035,.18,white,false,false);
  // CT cover positions defend the yard without sealing its entrances.
  for(const [x,z,w,d] of [[-8,34,4,1.1],[8,34,4,1.1],[-14,23,1.1,4],[14,23,1.1,4]])box('site concrete cover',x,.65,z,w,1.3,d,concrete);
  // Distinct faction landing aprons. T is deliberately far from A; CT is staged beside it.
  const tMark=mat('T landing paint','#8d493d',.78),ctMark=mat('CT landing paint','#496b86',.78);
  groundPatch('T landing apron',0,-36,22,9,tMark,.065);
  groundPatch('CT landing apron',0,34,22,8,ctMark,.065);
  for(const x of [-10,10]){
    box('T landing boundary',x,.09,-36,.16,.04,8,yellow,false,false);
    box('CT landing boundary',x,.09,34,.16,.04,7,yellow,false,false);
  }
  box('T landing sign',0,2.5,-42,5,1.1,.18,tMark,false,false);
  box('CT landing sign',0,2.5,42,5,1.1,.18,ctMark,false,false);
  // NORTH DOCKS: freight rails, container gantry and fortified faction deployment compounds.
  groundPatch('freight rail bed',0,-4,8,58,road,.075);
  for(const x of [-2.8,2.8])box('freight rail steel',x,.125,-4,.16,.09,58,metal,false,false);
  for(let z=-31;z<=23;z+=4)box('rail sleeper',0,.105,z,6.2,.07,.28,roof,false,false);
  for(const x of [-20,20]){
    box('gantry crane left leg',x-2.2,4.4,-5,.55,8.8,.55,metal,false,false);
    box('gantry crane right leg',x+2.2,4.4,-5,.55,8.8,.55,metal,false,false);
    box('gantry crane crossbeam',x,8.9,-5,5.1,.55,.65,yellow,false,false);
    box('gantry crane diagonal brace',x,6.2,-5,4.6,.22,.24,metal,false,false).rotation.z=.55;
    box('gantry crane hoist cable',x,7,-5,.08,3.1,.08,metal,false,false);
    box('gantry crane hook',x,5.35,-5,.55,.22,.35,yellow,false,false);
  }
  cargo(0,-5,5.5,7,2.8);
  for(const sign of [-1,1]){
    const center=sign*35;
    for(const x of [-11.5,11.5])box((sign<0?'T':'CT')+' safe-zone side barricade',x,1.35,center,1.0,2.7,12,concrete,true,true);
    box((sign<0?'T':'CT')+' safe-zone rear barricade',0,1.35,sign*41.5,23,2.7,1,concrete,true,true);
    box((sign<0?'T':'CT')+' safe-zone gate west',-7.75,1.35,sign*29,7.5,2.7,1,concrete,true,true);
    box((sign<0?'T':'CT')+' safe-zone gate east',7.75,1.35,sign*29,7.5,2.7,1,concrete,true,true);
    for(const x of [-9,9])box((sign<0?'T':'CT')+' base floodlight',x,3.4,center, .18,6.8,.18,yellow,false,false);
    box((sign<0?'T':'CT')+' base overhead sign',0,3.3,sign*40,8,.55,.22,metal,false,false);
  }
  // Road markings, drains, lamps and roof equipment give the district scale.
  for(const z of [-31,-19,-7,5,17,29,39])box('broken lane marking',0,.08,z,.14,.035,3.2,yellow,false,false);
  for(const x of [-18,18])for(const z of [-26,0,28]){
    const pole=box('streetlight pole',x,3,z,.12,6,.12,metal,false,false);
    box('streetlight head',x,6,z,.8,.16,.35,yellow,false,false);
    if(!mobile){const light=new BABYLON.PointLight('streetlight glow',new BABYLON.Vector3(x,5.7,z),scene);light.diffuse=new BABYLON.Color3(.82,.74,.56);light.intensity=.22;light.range=11;}
  }
  for(const [x,z] of [[-47,-36],[47,-36],[-47,36],[47,36]])box('utility cabinet',x,.8,z,2,1.6,1.4,metal);
  // Static level geometry never moves: freeze transforms once to avoid recomputing
  // hundreds of world matrices on every mobile frame.
  const mapMeshes=scene.meshes.slice(mapMeshStart),frozenMaterials=new Set();
  for(const mesh of mapMeshes){mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();if(mesh.material&&!frozenMaterials.has(mesh.material)){frozenMaterials.add(mesh.material);mesh.material.freeze();}}
}
function makeBot(id, team, x,z, waypoints) {
  const root=new BABYLON.TransformNode('bot-'+id,scene);
  const human=createHumanBot(BABYLON,scene,shadowGen,root,team,id,humanBotAssets,mobile||!BOT_VISUALS_ENABLED);
  root.position.set(x,human.floorOffset,z);
  const weapons=createBotWeapon(root,id,team);
  configureBotVisuals(root.getChildMeshes(false),[human.body,human.head],BOT_VISUALS_ENABLED);
  state.bots.push({id,team,root,body:human.body,head:human.head,rig:human.rig,weapons,rifle:weapons.rifle,activeWeapon:'rifle',rightHand:human.rig.rightHand,ammo:30,reserve:90,pistolAmmo:12,pistolReserve:36,reloadUntil:0,meleeUntil:0,weaponKick:0,fireAt:0,deadAt:0,spawn:{x,z},floorOffset:human.floorOffset,faction:z<0?'T':'CT',waypoints,baseWaypoints:waypoints.map(p=>p.slice()),index:0,speed:team==='enemy'?2.05:1.9,phase:id*.73,health:100,alive:true,navPath:[],navIndex:0,navGoal:null,repathAt:0,target:null,combatState:'patrol',combatStrafeAt:0,combatSide:id%2?1:-1,routeCompleted:false,stuckSince:0,lastProgressX:x,lastProgressZ:z,lastProgressAt:performance.now(),pathFailures:0});
  return root;
}
function buildBots() {
  // In map-edit mode the roster is completely absent: no models, entities or AI.
  if(!BOT_SYSTEM_ENABLED){state.bots.length=0;return;}
  // The player takes the sixth landing slot; eleven AI soldiers fill the rest.
  // T attackers advance through the central avenue and side alleys to the bombsite.
  // CT defenders deploy beside the site and patrol its approaches.
  const tRoutes=[
    [[-3,-35],[-6,-27],[-7,-18],[-4,-9],[-2,2],[-1,14],[BOMB_SITE.x,BOMB_SITE.z]],
    [[3,-37],[7,-29],[8,-20],[5,-10],[3,1],[2,13],[BOMB_SITE.x,BOMB_SITE.z]],
    [[-6,-35],[-13,-29],[-16,-20],[-13,-10],[-8,1],[-5,13],[-2,21]],
    [[6,-37],[13,-29],[16,-20],[13,-10],[8,1],[5,13],[2,21]],
    [[0,-40],[0,-31],[1,-21],[0,-11],[0,0],[0,12],[BOMB_SITE.x,BOMB_SITE.z]],
    [[-2,-36],[-2,-26],[2,-17],[7,-8],[7,3],[4,14],[1,22]]
  ];
  // CT allies deploy outside the biosecure south wall, then enter through
  // the aligned outer airlock and server-chamber portal.
  const ctRoutes=[
    [[-8,38],[-5,36],[-2.8,34],[-1.2,32],[-1.2,27],[-1.2,23]],
    [[-4,38],[-2.8,36],[-1.9,34],[-.6,32],[-.6,27],[-.6,23]],
    [[0,39],[0,36],[0,34],[0,32],[0,27],[0,23]],
    [[4,38],[2.8,36],[1.9,34],[.6,32],[.6,27],[.6,23]],
    [[8,38],[5,36],[2.8,34],[1.2,32],[1.2,27],[1.2,23]],
    [[0,38],[0,36],[0,34],[0,32],[0,27],[0,23]]
  ];
  const roster=createTeamRoster(state.playerTeam);
  for(const [id,team,x,z] of roster){
    const faction=team==='ally'?state.playerTeam:(state.playerTeam==='CT'?'T':'CT');
    const routeSet=faction==='T'?tRoutes:ctRoutes;
    makeBot(id,team,x,z,routeSet[(id-1)%routeSet.length]);
  }
  // All allied bots remain ordinary combatants; no developer/observer bot role exists.
}
let weaponRoot, muzzleFlash, weaponViewmodel;
function installWeaponButtons(){
  const bar=$('weaponBar');
  if(!bar||bar.dataset.extended==='true')return;
  const template=bar.querySelector('[data-weapon]');
  if(!template)return;
  const extras=[
    ['ak','AK-47'],['smg','SMG'],['knife-karambit','KARAMBIT'],['knife-bayonet','BAYONET']
  ];
  for(const [slot,label] of extras){
    const button=template.cloneNode(true);
    button.dataset.weapon=slot;button.textContent=label;button.setAttribute('aria-label',label);
    button.classList.remove('selected');button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>selectWeapon(slot,'weapon-bar'));
    bar.append(button);
  }
  for(const button of bar.querySelectorAll('[data-weapon]')){
    if(button.dataset.weapon==='ak'||button.dataset.weapon==='smg'||button.dataset.weapon.startsWith('knife-'))continue;
    button.addEventListener('click',()=>selectWeapon(button.dataset.weapon,'weapon-bar'));
  }
  bar.dataset.extended='true';
}
function buildPlayerWeapon(){
  weaponViewmodel=createWeaponViewmodel(BABYLON,scene,camera,mobile);
  weaponRoot=weaponViewmodel.root;
  muzzleFlash=weaponViewmodel.muzzleFlash;
  rifleRoot=weaponViewmodel.rifle;
  pistolRoot=weaponViewmodel.pistol;
  knifeRoot=weaponViewmodel.knife;
  installWeaponButtons();
  selectWeapon('rifle');
}
function selectWeapon(slot,source='unknown'){
  const previous=state.weaponSlot;
  const allowed=['rifle','pistol','ak','smg','knife','knife-karambit','knife-bayonet'];
  if(!allowed.includes(slot)){gameLogEvent('weapon-select-rejected',{requested:slot,source,hasWeaponRoot:!!weaponRoot});return false;}
  state.weaponSlot=slot;
  for(const button of document.querySelectorAll('#weaponBar [data-weapon]')){
    const active=button.dataset.weapon===slot;
    button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));
  }
  const melee=slot.startsWith('knife-')||slot==='knife';
  const names={rifle:'M4 CARBINE',pistol:'9MM PISTOL',ak:'AK-47',smg:'SMG',knife:'COMBAT KNIFE','knife-karambit':'KARAMBIT','knife-bayonet':'BAYONET'};
  $('ammo').textContent=melee?'MELEE':state.weaponAmmo[slot]+' / '+state.weaponReserve[slot];
  $('weaponName').textContent=names[slot];
  try{weaponViewmodel?.select(slot);}
  catch(error){gameLogEvent('weapon-viewmodel-error',{slot,message:String(error?.message||error)});console.error('Weapon viewmodel switch failed',error);}
  gameLogEvent('weapon-select',{from:previous,to:slot,source,changed:previous!==slot,confirmed:state.weaponSlot===slot});
  return true;
}
function createBotWeapon(root,id,team){
  if(!botWeaponMaterials){
    botWeaponMaterials={
      body:mat('bot rifle polymer','#202725',.56,.08),
      metal:mat('bot rifle steel','#555d59',.38,.62),
      grip:mat('bot rifle grip','#151b19',.9,0),
      pistol:mat('bot pistol polymer','#252d2a',.52,.12),
      knife:mat('bot knife steel','#69716d',.3,.72)
    };
  }
  const build=(name,offset)=>{const holder=new BABYLON.TransformNode(name+'-'+id,scene);holder.parent=root;holder.position.copyFrom(offset);return holder;};
  const make=(parent,name,pos,size,material)=>{
    const m=BABYLON.MeshBuilder.CreateBox(name+'-'+id,{width:size[0],height:size[1],depth:size[2]},scene);
    m.parent=parent;m.position.set(...pos);m.material=material;m.isPickable=false;m.receiveShadows=true;return m;
  };
  const rifle=build('bot-rifle',{x:.22,y:1.24,z:.20});
  make(rifle,'bot rifle receiver',[0,0,0],[.105,.09,.27],botWeaponMaterials.body);
  make(rifle,'bot rifle handguard',[0,.005,.25],[.085,.075,.28],botWeaponMaterials.body);
  make(rifle,'bot rifle barrel',[0,.015,.48],[.035,.035,.24],botWeaponMaterials.metal);
  make(rifle,'bot rifle muzzle',[0,.015,.61],[.045,.045,.055],botWeaponMaterials.grip);
  make(rifle,'bot rifle stock',[0,0,-.22],[.09,.085,.22],botWeaponMaterials.body);
  make(rifle,'bot rifle magazine',[0,-.13,.02],[.075,.18,.09],botWeaponMaterials.metal);
  make(rifle,'bot rifle grip',[0,-.105,-.045],[.07,.16,.075],botWeaponMaterials.grip);
  make(rifle,'bot rifle optic',[0,.075,.015],[.065,.055,.09],botWeaponMaterials.grip);
  const pistol=build('bot-pistol',{x:.19,y:1.22,z:.23});
  make(pistol,'bot pistol slide',[0,.015,.06],[.075,.07,.25],botWeaponMaterials.metal);
  make(pistol,'bot pistol frame',[0,-.04,.10],[.07,.07,.17],botWeaponMaterials.body);
  make(pistol,'bot pistol grip',[0,-.12,.16],[.065,.15,.08],botWeaponMaterials.grip);
  make(pistol,'bot pistol magazine',[0,-.13,.12],[.045,.12,.045],botWeaponMaterials.metal);
  const knife=build('bot-knife',{x:.16,y:1.18,z:.20});
  make(knife,'bot knife handle',[0,0,.08],[.045,.045,.16],botWeaponMaterials.grip);
  make(knife,'bot knife guard',[0,.025,-.005],[.095,.018,.025],botWeaponMaterials.metal);
  make(knife,'bot knife blade',[0,.025,-.16],[.045,.018,.27],botWeaponMaterials.knife);
  pistol.setEnabled(false);knife.setEnabled(false);
  return {rifle,pistol,knife};
}
function setPlayerTeam(team) {
  if(state.started || (team!=='CT' && team!=='T')) return;
  state.playerTeam=team;
  playerSpawn=getPlayerSpawn(team);
  for(const bot of state.bots) bot.root.dispose();
  state.bots.length=0;
  buildBots();
  $('team').textContent='TEAM '+team;
  $('selectCT').classList.toggle('selected',team==='CT');
  $('selectT').classList.toggle('selected',team==='T');
}
function hasBotLineOfSight(origin,target){
  const minX=Math.min(origin.x,target.x),maxX=Math.max(origin.x,target.x),minZ=Math.min(origin.z,target.z),maxZ=Math.max(origin.z,target.z);
  const blockers=queryCollisionSpatialIndex(collisionIndex,minX-.08,maxX+.08,minZ-.08,maxZ+.08);
  const dx=target.x-origin.x,dz=target.z-origin.z,dy=target.y-origin.y;
  for(const box of blockers){
    if(box.maxY<=Math.min(origin.y,target.y)+.04||box.minY>=Math.max(origin.y,target.y)-.04)continue;
    let enter=0,leave=1,valid=true;
    for(const [p,d,min,max] of [[origin.x,dx,box.minX,box.maxX],[origin.z,dz,box.minZ,box.maxZ]]){
      if(Math.abs(d)<1e-7){if(p<min||p>max){valid=false;break;}}
      else{let a=(min-p)/d,b=(max-p)/d;if(a>b)[a,b]=[b,a];enter=Math.max(enter,a);leave=Math.min(leave,b);if(enter>leave){valid=false;break;}}
    }
    if(!valid||leave<.035||enter>.965)continue;
    const t=Math.max(0,Math.min(1,(enter+leave)*.5)),y=origin.y+dy*t;
    if(y>box.minY+.08&&y<box.maxY-.08)return false;
  }
  return true;
}
function aliveAllies(){return state.bots.filter(bot=>bot.team==='ally'&&bot.alive);}
function setSpectatorTarget(bot){
  if(!bot?.alive)return false;
  state.spectatorBotId=bot.id;$('spectatorHud').hidden=false;$('weaponBar').style.display='none';
  $('spectatorLabel').textContent='НАБЛЮДЕНИЕ · СОЮЗНИК #'+bot.id;
  gameLogEvent('spectator-target-changed',{botId:bot.id});return true;
}
function cycleSpectator(direction=1){
  const next=selectNextLivingBot(aliveAllies(),state.spectatorBotId,direction);
  if(!next){endRound(false,'TEAM ELIMINATED');return false;}
  return setSpectatorTarget(next);
}
function handlePlayerDeath(source='unknown'){
  if(state.playerDead||state.roundEnding)return;
  state.playerDead=true;state.hp=0;state.firing=false;state.reloading=false;state.keys.clear();state.joy.x=state.joy.y=0;weaponRoot?.setEnabled(false);
  $('health').textContent='DEAD';gameLogEvent('player-died',{source,position:{x:+camera.position.x.toFixed(2),z:+camera.position.z.toFixed(2)},livingAllies:aliveAllies().length});
  if(aliveAllies().length)cycleSpectator(1);else endRound(false,'TEAM ELIMINATED');
}
function updateSpectatorCamera(){
  if(!state.playerDead||state.roundEnding)return;
  let bot=state.bots.find(candidate=>candidate.id===state.spectatorBotId&&candidate.alive);
  if(!bot){const next=selectNextLivingBot(aliveAllies(),state.spectatorBotId,1);if(!next){endRound(false,'TEAM ELIMINATED');return;}setSpectatorTarget(next);bot=next;}
  const yaw=bot.root.rotation.y;
  // Keep the first-person spectator eye just ahead of the soldier's face mesh;
  // placing it at the head's origin caused the camera to render inside the face.
  camera.position.set(bot.root.position.x+Math.sin(yaw)*.26,bot.root.position.y+1.58,bot.root.position.z+Math.cos(yaw)*.26);
  camera.rotation.x=0;camera.rotation.y=yaw;camera.rotation.z=0;
}
function updateBotAI() {
  const now=performance.now();
  for(const bot of state.bots) {
    if(!bot.alive)continue;
    if(bot.reloadUntil&&now>=bot.reloadUntil){
      if(bot.activeWeapon==='rifle'){const n=Math.min(30-bot.ammo,bot.reserve);bot.ammo+=n;bot.reserve-=n;}
      else if(bot.activeWeapon==='pistol'){const n=Math.min(12-bot.pistolAmmo,bot.pistolReserve);bot.pistolAmmo+=n;bot.pistolReserve-=n;}
      bot.reloadUntil=0;
    }
    const candidates=[];
    if(bot.team==='ally'&&now<state.spawnProtectedUntil){bot.target=null;bot.combatState='guard';bot.navPath=[];bot.navGoal=null;continue;}
    if(bot.team==='enemy'&&!state.playerDead&&now>=state.spawnProtectedUntil&&state.bots.filter(other=>other!==bot&&other.team==='enemy'&&other.alive&&other.target?.kind==='player').length<2)candidates.push({kind:'player',position:camera.position});
    for(const other of state.bots)if(other.alive&&other.team!==bot.team)candidates.push({kind:'bot',bot:other,position:other.root.position});
    candidates.sort((a,b)=>BABYLON.Vector3.Distance(bot.root.position,a.position)-BABYLON.Vector3.Distance(bot.root.position,b.position));
    let chosen=null,chosenDistance=Infinity;
    for(const candidate of candidates){
      const origin=bot.root.position.add(new BABYLON.Vector3(0,1.48,0));
      const aim=candidate.kind==='player'?candidate.position.add(new BABYLON.Vector3(0,-.25,0)):candidate.position.add(new BABYLON.Vector3(0,1.28,0));
      const delta=aim.subtract(origin),distance=delta.length();
      if(distance<1.25||distance>40)continue;
      const visible=hasBotLineOfSight(origin,aim);
      if(visible){chosen=candidate;chosenDistance=distance;break;}
    }
    bot.target=chosen;
    if(chosen){
      bot.fieldExploreGoal=null;
      bot.combatState='engage';
      const target=chosen.position;
      // Bots now choose a real loadout: knife at contact range, pistol when rifle ammo is exhausted.
      if(chosenDistance<2.15){bot.activeWeapon='knife';bot.meleeUntil=bot.meleeUntil||0;}
      else if(bot.ammo<=0&&bot.reserve<=0)bot.activeWeapon='pistol';
      else if(bot.activeWeapon==='knife'&&chosenDistance>3.2)bot.activeWeapon=bot.ammo>0?'rifle':'pistol';
      const weapon=bot.weapons;
      weapon.rifle.setEnabled(bot.activeWeapon==='rifle');
      weapon.pistol.setEnabled(bot.activeWeapon==='pistol');
      weapon.knife.setEnabled(bot.activeWeapon==='knife');
      if(chosenDistance>13){
        const away=Math.atan2(bot.root.position.x-target.x,bot.root.position.z-target.z);
        const goal={x:target.x+Math.sin(away)*8.5,z:target.z+Math.cos(away)*8.5};
        if(!bot.navGoal||Math.hypot(bot.navGoal.x-goal.x,bot.navGoal.z-goal.z)>2||now>bot.repathAt){
          bot.navPath=findPathAStar(bot.root.position,goal,navigationGrid,.38,1.5);bot.navIndex=0;bot.navGoal=goal;bot.repathAt=now+1800;
        }
      }else{
        bot.combatState='fire';
        if(now>bot.combatStrafeAt){
          const dx=bot.root.position.x-target.x,dz=bot.root.position.z-target.z,dist=Math.max(.01,Math.hypot(dx,dz));
          const side=bot.combatSide||1;
          const goal=chosenDistance<5.2
            ?{x:bot.root.position.x+dx/dist*3.2,z:bot.root.position.z+dz/dist*3.2}
            :{x:bot.root.position.x+(dz/dist)*side*3.2,z:bot.root.position.z-(dx/dist)*side*3.2};
          bot.navPath=findPathAStar(bot.root.position,goal,navigationGrid,.38,1.5);bot.navIndex=0;bot.navGoal=goal;bot.combatStrafeAt=now+2200+Math.random()*1300;bot.combatSide=-side;bot.repathAt=now+2200;
        }
      }
      if(bot.activeWeapon==='rifle'&&bot.ammo===0&&bot.reserve>0&&!bot.reloadUntil)bot.reloadUntil=now+1450;
      if(bot.activeWeapon==='pistol'&&bot.pistolAmmo===0&&bot.pistolReserve>0&&!bot.reloadUntil)bot.reloadUntil=now+1250;
      if(now>=bot.fireAt&&chosenDistance<38&&!bot.reloadUntil){
        if(bot.activeWeapon==='knife'){
          if(chosenDistance<2.15&&now>bot.meleeUntil){
            bot.meleeUntil=now+850;
            if(chosen.kind==='player'){const previousHp=state.hp;state.hp=Math.max(0,state.hp-28);gameLogEvent('player-damaged',{sourceBot:bot.id,weapon:'knife',damage:28,previousHp,remainingHp:state.hp});$('health').textContent='HP '+state.hp;if(state.hp===0)handlePlayerDeath('knife');}
            else if(chosen.bot?.alive)damageBot(chosen.bot,45,false);
          }
          bot.fireAt=now+180;
        }else{
          const isPistol=bot.activeWeapon==='pistol';
          const magazine=isPistol?'pistolAmmo':'ammo';
          if(bot[magazine]<=0){
            if(isPistol&&bot.pistolReserve<=0){bot.activeWeapon='knife';}
            else if(!isPistol&&bot.reserve<=0){bot.activeWeapon='pistol';}
          }else{
            bot[magazine]--;
            bot.fireAt=now+(isPistol?1250:1450)+Math.random()*(isPistol?450:550);
            const origin=bot.root.position.add(new BABYLON.Vector3(0,1.48,0));
            const aim=chosen.kind==='player'?target.add(new BABYLON.Vector3(0,-.12,0)):target.add(new BABYLON.Vector3(0,1.28,0));
            const direction=aim.subtract(origin).normalize();
            const spread=isPistol?.105:.082;
            direction.x+=(Math.random()-.5)*spread;direction.y+=(Math.random()-.5)*spread*.7;direction.z+=(Math.random()-.5)*spread;direction.normalize();
            spawnProjectile(origin.add(direction.scale(.42)),direction,bot.team,isPistol?36:42,bot.id,isPistol?12:9);
            gameLogEvent('bot-shot',{id:bot.id,team:bot.team,target:chosen.kind==='player'?'player':chosen.bot?.id||null,weapon:bot.activeWeapon,distance:+chosenDistance.toFixed(2),ammo:bot[magazine]});
            bot.weaponKick=Math.min(.16,bot.weaponKick+(isPistol?.09:.055));
          }
        }
      }
    }else{
      bot.combatState='patrol';bot.target=null;
      bot.activeWeapon=bot.ammo>0?'rifle':bot.pistolAmmo>0?'pistol':'knife';
      bot.weapons.rifle.setEnabled(bot.activeWeapon==='rifle');
      bot.weapons.pistol.setEnabled(bot.activeWeapon==='pistol');
      bot.weapons.knife.setEnabled(bot.activeWeapon==='knife');
      const wp=bot.waypoints[bot.index]||bot.waypoints[0];
       if(Math.hypot(wp[0]-bot.root.position.x,wp[1]-bot.root.position.z)<1.1){
         if(bot.index<bot.waypoints.length-1)bot.index++;
         else if(bot.faction==='T'&&!bot.routeCompleted){bot.routeCompleted=true;bot.waypoints=[[-4,20],[-4,26],[4,26],[4,20]];bot.index=0;gameLogEvent('bot-route-phase',{id:bot.id,phase:'site-hold'});}
         else bot.index=advancePatrolIndex(bot.index,bot.waypoints.length);
         bot.navPath=[];bot.navGoal=null;bot.repathAt=0;
       }
      const goal={x:wp[0],z:wp[1]};if(!bot.navGoal||Math.hypot(bot.navGoal.x-goal.x,bot.navGoal.z-goal.z)>.1||now>bot.repathAt){bot.navPath=findPathAStar(bot.root.position,goal,navigationGrid,.38,1.5);bot.navIndex=0;bot.navGoal=goal;bot.repathAt=now+2500;}
    }
  }
}
function updateBotMotion(dt) {
  for(const bot of state.bots) {
    if(!bot.alive){
      if(bot.deadAt){
        const t=Math.min(1,(performance.now()-bot.deadAt)/520);
        bot.root.rotation.x=bot.deathStartX+t*1.28;bot.root.position.y=-.12*t;
        if(t>=1)bot.deadAt=0;
      }
      continue;
    }
    let goal=null;
    if(bot.navPath?.length&&bot.navIndex<bot.navPath.length){
      goal=bot.navPath[bot.navIndex];
      if(Math.hypot(goal.x-bot.root.position.x,goal.z-bot.root.position.z)<.55)bot.navIndex++;
      if(bot.navIndex>=bot.navPath.length){bot.navPath=[];bot.navGoal=null;bot.repathAt=0;goal=null;}
    }
    if(!goal&&bot.combatState==='patrol'){
      const wp=bot.waypoints[bot.index];goal={x:wp[0],z:wp[1]};
    }
    if(goal){
      const dx=goal.x-bot.root.position.x,dz=goal.z-bot.root.position.z,dist=Math.hypot(dx,dz);
      const next=moveToward({x:bot.root.position.x,z:bot.root.position.z},goal,bot.combatState==='patrol'?bot.speed:bot.speed*1.12,dt);
      // Spread soldiers across distinct authored lanes and apply gentle local separation
      // so teammates do not occupy the same waypoint or oscillate against one another.
      let avoidX=0,avoidZ=0;
      for(const other of state.bots){
        if(other===bot||!other.alive)continue;
        let sx=bot.root.position.x-other.root.position.x,sz=bot.root.position.z-other.root.position.z;
        let separation=Math.hypot(sx,sz);
        if(separation<1.8){
          if(separation<.001){const angle=(bot.id-other.id)*2.399;sx=Math.cos(angle);sz=Math.sin(angle);separation=1;}
          const strength=(1.8-separation)/1.8;
          avoidX+=sx/separation*strength;avoidZ+=sz/separation*strength;
        }
      }
      const avoidLength=Math.hypot(avoidX,avoidZ);
      const steer=avoidLength>.001?Math.min(2.2,avoidLength*2.1)*dt:0;
      const startX=bot.root.position.x,startZ=bot.root.position.z;
      const baseMoveX=next.x-startX,baseMoveZ=next.z-startZ;
      const moveX=baseMoveX+(avoidX/Math.max(.001,avoidLength))*steer;
      const moveZ=baseMoveZ+(avoidZ/Math.max(.001,avoidLength))*steer;
      // Try the separation steer first, then retry the clean route step if the
      // avoidance vector would push a soldier into a wall or doorway frame.
      let resolved=moveWithAabbCollisions({x:startX,y:1.72,z:startZ},{x:moveX,z:moveZ},collisionBoxes,.38,1.72,.07,collisionIndex);
      if((resolved.blockedX||resolved.blockedZ)&&avoidLength>.001){
        const direct=moveWithAabbCollisions({x:startX,y:1.72,z:startZ},{x:baseMoveX,z:baseMoveZ},collisionBoxes,.38,1.72,.07,collisionIndex);
        const steeredDistance=Math.hypot(resolved.x-startX,resolved.z-startZ);
        const directDistance=Math.hypot(direct.x-startX,direct.z-startZ);
        if(directDistance>steeredDistance+1e-4)resolved=direct;
      }
      const actualMove=Math.hypot(resolved.x-startX,resolved.z-startZ);
      bot.root.position.x=resolved.x;bot.root.position.z=resolved.z;
      if((resolved.blockedX||resolved.blockedZ)&&dist>.8){
        if(!bot.blockedLogged)gameLogEvent('bot-path-blocked',{id:bot.id,team:bot.team,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)},goal,blockedX:resolved.blockedX,blockedZ:resolved.blockedZ});
        bot.blockedLogged=true;bot.navPath=[];bot.navGoal=null;bot.repathAt=0;bot.pathFailures=(bot.pathFailures||0)+1;
      }else bot.blockedLogged=false;
      const progress=Math.hypot(bot.root.position.x-(bot.lastProgressX??bot.root.position.x),bot.root.position.z-(bot.lastProgressZ??bot.root.position.z));
      if(progress>.18){bot.lastProgressX=bot.root.position.x;bot.lastProgressZ=bot.root.position.z;bot.lastProgressAt=performance.now();bot.stuckSince=0;bot.pathFailures=0;}
      else if(dist>1.05&&performance.now()-(bot.lastProgressAt||0)>1450){
        if(!bot.stuckSince||performance.now()-bot.stuckSince>1200){
          bot.stuckSince=performance.now();bot.lastProgressAt=performance.now();bot.pathFailures=(bot.pathFailures||0)+1;
          gameLogEvent('bot-stuck-recovery',{id:bot.id,team:bot.team,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)},goal,failures:bot.pathFailures});
          bot.navPath=[];bot.navGoal=null;bot.repathAt=0;
          if(bot.pathFailures>=2&&bot.combatState==='patrol'){bot.index=advancePatrolIndex(bot.index,bot.waypoints.length);bot.pathFailures=0;}
          else if(bot.combatState!=='patrol')bot.combatSide=-(bot.combatSide||1);
        }
      }
      animateHumanBot(bot.rig,actualMove>.02,bot.speed>2.7&&actualMove>.02);
    }else animateHumanBot(bot.rig,false,false);
    let lookAt=null;
    if(bot.target?.kind==='player')lookAt=bot.target.position;
    else if(bot.target?.bot)lookAt=bot.target.bot.root.position;
    else if(goal)lookAt=new BABYLON.Vector3(goal.x,0,goal.z);
    if(lookAt){
      const yaw=Math.atan2(lookAt.x-bot.root.position.x,lookAt.z-bot.root.position.z);
      const delta=Math.atan2(Math.sin(yaw-bot.root.rotation.y),Math.cos(yaw-bot.root.rotation.y));
      bot.root.rotation.y+=delta*Math.min(1,dt*6);
      bot.root.rotation.y=Math.atan2(Math.sin(bot.root.rotation.y),Math.cos(bot.root.rotation.y));
    }
    const held=bot.weapons?.[bot.activeWeapon||'rifle'];
    if(bot.rightHand&&held&&(!mobile||now>=(bot.handSyncAt||0))){
      bot.handSyncAt=now+(mobile?55:30);
      bot.root.computeWorldMatrix(true);bot.rightHand.computeWorldMatrix(true);
      const inverse=bot.root.getWorldMatrix().clone().invert();
      const local=BABYLON.Vector3.TransformCoordinates(bot.rightHand.getAbsolutePosition(),inverse);
      held.position.set(local.x+.02,local.y-.025,local.z+.05);
      bot.weaponKick=Math.max(0,(bot.weaponKick||0)-dt*.8);
      held.rotation.x=-bot.weaponKick;
      if(bot.rig.rightHand){bot.rig.rightHand.rotation.x=bot.activeWeapon==='knife'?-0.22:-0.12;bot.rig.rightHand.rotation.z=bot.activeWeapon==='knife'?.08:0;}
      if(bot.rig.leftHand){bot.rig.leftHand.rotation.x=bot.activeWeapon==='knife'?.08:-.28;bot.rig.leftHand.rotation.z=bot.activeWeapon==='knife'?-.12:.16;}
    }
    
    bot.phase+=dt*7;
  }
}
function spawnProjectile(origin,direction,ownerTeam,speed,ownerId=null,damage=34) {
  if(!projectileMaterial){
    projectileMaterial=new BABYLON.StandardMaterial('shared-projectile-material',scene);
    projectileMaterial.diffuseColor=new BABYLON.Color3(.95,.78,.38);
    projectileMaterial.emissiveColor=new BABYLON.Color3(.8,.48,.12);
  }
  const mesh=BABYLON.MeshBuilder.CreateSphere('combat-projectile',{diameter:.055,segments:6},scene);
  mesh.material=projectileMaterial;mesh.position.copyFrom(origin);mesh.isPickable=false;
  state.projectiles.push({mesh,velocity:direction.scale(speed),life:1.7,ownerTeam,ownerId,damage,gravity:ownerId==='player'?0:(speed<60?1.35:9.81)});
}
function killBot(bot,credit=false) {
  if(!bot||!bot.alive)return;
  gameLogEvent('bot-killed',{id:bot.id,team:bot.team,credited:credit,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)}});
  bot.health=0;bot.alive=false;bot.deadAt=performance.now();bot.deathStartX=bot.root.rotation.x;
  bot.body.isPickable=false;bot.head.isPickable=false;bot.combatState='dead';bot.target=null;bot.navPath=[];
  stopHumanBot(bot.rig);if(credit){state.kills++;$('kills').textContent='KILLS '+state.kills}
  if(state.playerDead&&bot.team==='ally'&&bot.id===state.spectatorBotId)cycleSpectator(1);
  if(state.playerDead&&bot.team==='ally'&&!aliveAllies().length)endRound(false,'TEAM ELIMINATED');
  if(bot.team==='enemy'&&state.bots.filter(other=>other.team==='enemy'&&other.alive).length===0)endRound(true,'ALL ENEMIES ELIMINATED');
}
function damageBot(bot,damage,credit=false) {
  if(!bot?.alive)return;
  const previousHp=bot.health;
  bot.health=Math.max(0,bot.health-Math.max(0,damage));
  gameLogEvent('bot-damaged',{id:bot.id,team:bot.team,damage:+Math.max(0,damage).toFixed(1),previousHp,remainingHp:bot.health,credited:credit});
  if(bot.health===0)killBot(bot,credit);
}
function resolvePlayerHitscan(slot) {
  // Resolve the shot against the same center-screen direction the player is aiming.
  // The visible projectile remains a tracer; hit registration no longer depends on
  // a fast projectile crossing a thin collider between mobile frames.
  const ray=camera.getForwardRay(120);
  const hit=scene.pickWithRay(ray,m=>{
    if(!m||!m.isEnabled()||!m.isPickable)return false;
    const n=m.name.toLowerCase();
    return n.startsWith('body-')||n.startsWith('head-')||n.includes('wall')||n.includes('crate')||n.includes('cover')||n.includes('barrier')||n.includes('beam')||n==='ground';
  });
  if(!hit?.hit||!hit.pickedMesh){
    gameLogEvent('shot-miss',{slot,range:120});
    return;
  }
  const mesh=hit.pickedMesh;
  const bot=state.bots.find(b=>mesh===b.body||mesh===b.head||mesh.parent===b.root);
  if(bot?.alive&&bot.team==='enemy'){
    const headshot=mesh.name.startsWith('head-');
    const damage=headshot?85:34;
    damageBot(bot,damage,true);
    gameLogEvent('shot-hit',{slot,target:bot.id,damage,headshot,distance:+hit.distance.toFixed(2),remainingHp:bot.health});
    return;
  }
  gameLogEvent('shot-blocked',{slot,mesh:mesh.name,distance:+hit.distance.toFixed(2)});
}
function updateBulletPhysics(dt) {
  for(let i=state.projectiles.length-1;i>=0;i--) {
    const p=state.projectiles[i];p.life-=dt;p.velocity.y-=(p.gravity??9.81)*dt;
    const from=p.mesh.position.clone(),to=from.add(p.velocity.scale(dt)),segment=to.subtract(p.mesh.position),distance=segment.length();
    let hit=null;
    if(distance>.0001){
      const ray=new BABYLON.Ray(p.mesh.position.clone(),segment.scale(1/distance),distance);
      hit=scene.pickWithRay(ray,m=>{
        if(!m||!m.isEnabled()||!m.isPickable)return false;
        const n=m.name.toLowerCase();
        return (p.ownerId==null||(!n.startsWith('body-'+p.ownerId)&&!n.startsWith('head-'+p.ownerId)))&&(n.startsWith('body-')||n.startsWith('head-')||n==='player-hitbox'||n.includes('wall')||n.includes('crate')||n.includes('cover')||n.includes('barrier')||n.includes('beam')||n==='ground');
      });
    }
    if(hit?.hit&&hit.pickedMesh){
      const bot=state.bots.find(b=>hit.pickedMesh.parent===b.root);
      if(bot&&bot.alive&&bot.team!==p.ownerTeam&&p.damage>0)damageBot(bot,hit.pickedMesh.name.startsWith('head-')?Math.max(85,p.damage*2):p.damage,p.ownerId==='player');
      if(hit.pickedMesh.name==='player-hitbox'&&p.ownerTeam==='enemy'&&performance.now()>=state.spawnProtectedUntil){
        const damage=p.damage?Math.max(2,Math.round(p.damage*.22)):6,previousHp=state.hp;state.hp=Math.max(0,state.hp-damage);gameLogEvent('player-damaged',{sourceBot:p.ownerId,weapon:'projectile',damage,previousHp,remainingHp:state.hp});$('health').textContent='HP '+state.hp;
        if(state.hp===0)handlePlayerDeath('projectile');
      }
      p.life=0;
    }else{
      p.mesh.position.copyFrom(to);
      if(p.mesh.position.y<.12)p.life=0;
    }
    if(p.life<=0){p.mesh.dispose();state.projectiles.splice(i,1);}
  }
}
function fire() {
  if(MAP_EDIT_MODE)return;
  const now=performance.now();if(!state.started||state.playerDead||state.reloading){gameLogEvent('fire-blocked',{source:state.fireInputSource||'loop',started:state.started,playerDead:state.playerDead,reloading:state.reloading,slot:state.weaponSlot});return;}
  const slot=state.weaponSlot,melee=slot.startsWith('knife');
  const profiles={
    rifle:{rate:105,sound:'rifle-shot',speed:125},
    ak:{rate:115,sound:'ak-shot',speed:128},
    smg:{rate:72,sound:'smg-shot',speed:118},
    pistol:{rate:240,sound:'pistol-shot',speed:105}
  };
  if(now-state.lastShot<(profiles[slot]?.rate||520))return;
  if(melee){
    if(!weaponViewmodel?.fire())return;
    state.lastShot=now;gameLogEvent('melee-swing-start',{source:state.fireInputSource||'loop',slot,range:2.8});return;
  }
  const profile=profiles[slot];
  if(!profile)return;
  if(state.weaponAmmo[slot]<=0){if(state.weaponReserve[slot]>0)reload();return;}
  state.lastShot=now;state.weaponAmmo[slot]--;
  if(loadedGameAudio.has(profile.sound))audioEngine.play(profile.sound);
  gameLogEvent('shot-fired',{source:state.fireInputSource||'loop',slot,ammo:state.weaponAmmo[slot],yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3)});
  const ray=camera.getForwardRay(1);
  const muzzleNode=weaponViewmodel?.getMuzzleFlash?.(slot)|| (slot==='pistol'?weaponViewmodel?.pistolFlash:weaponViewmodel?.muzzleFlash);
  const origin=muzzleNode?.getAbsolutePosition().clone()||camera.position.add(ray.direction.scale(.7));
  resolvePlayerHitscan(slot);
  spawnProjectile(origin,ray.direction,'ally',profile.speed,'player',0);
  weaponViewmodel?.fire();
  $('ammo').textContent=state.weaponAmmo[slot]+' / '+state.weaponReserve[slot];
}
function resolvePlayerMeleeImpact(){
  if(!weaponViewmodel?.consumeMeleeHit())return;
  const ray=camera.getForwardRay(2.8);
  const hit=scene.pickWithRay(ray,m=>m&&m.isEnabled()&&m.isPickable&&(m.name.startsWith('body-')||m.name.startsWith('head-')));
  if(hit?.hit&&hit.pickedMesh){
    const bot=state.bots.find(b=>hit.pickedMesh.parent===b.root);
    if(bot&&bot.team==='enemy'&&bot.alive){damageBot(bot,100,true);gameLogEvent('melee-hit',{target:bot.id,distance:hit.distance});return;}
  }
  gameLogEvent('melee-miss',{range:2.1});
}
function reload(){
  if(MAP_EDIT_MODE)return;
  const slot=state.weaponSlot,melee=slot.startsWith('knife');
  const capacities={rifle:30,pistol:12,ak:30,smg:32},max=capacities[slot];
  if(!state.started||state.reloading||melee||!max||state.weaponAmmo[slot]===max||state.weaponReserve[slot]===0||state.playerDead)return;
  state.reloading=true;weaponViewmodel?.beginReload(slot==='pistol'?1.05:1.45);$('reload').disabled=true;$('reload').textContent='RELOADING…';
  window.setTimeout(()=>{
    if(!state.started){state.reloading=false;weaponViewmodel?.completeReload();$('reload').disabled=false;$('reload').textContent='RELOAD · R';return;}
    const n=Math.min(max-state.weaponAmmo[slot],state.weaponReserve[slot]);
    state.weaponAmmo[slot]+=n;state.weaponReserve[slot]-=n;state.reloading=false;weaponViewmodel?.completeReload();
    $('ammo').textContent=state.weaponAmmo[slot]+' / '+state.weaponReserve[slot];$('reload').disabled=false;$('reload').textContent='RELOAD · R';
  },slot==='pistol'?1050:1450);
}
function initInput() {
  window.addEventListener('keydown',e=>{if(state.playerDead&&(e.code==='KeyQ'||e.code==='KeyE')){cycleSpectator(e.code==='KeyE'?1:-1);return;}state.keys.add(e.code);if(e.code==='KeyR')reload();if(e.code==='KeyF')toggleFullscreen();if(e.code==='Digit1')selectWeapon('rifle','keyboard');if(e.code==='Digit2')selectWeapon('pistol','keyboard');if(e.code==='Digit3')selectWeapon('ak','keyboard');if(e.code==='Digit4')selectWeapon('smg','keyboard');if(e.code==='Digit5')selectWeapon('knife','keyboard');if(e.code==='Digit6')selectWeapon('knife-karambit','keyboard');if(e.code==='Digit7')selectWeapon('knife-bayonet','keyboard');});
  window.addEventListener('keyup',e=>state.keys.delete(e.code));
  canvas.addEventListener('click',()=>{if(!mobile&&state.started)canvas.requestPointerLock?.()});
  window.addEventListener('mousemove',e=>{if(!state.playerDead&&document.pointerLockElement===canvas){camera.rotation.y+=e.movementX*.0022*state.lookSensitivity;camera.rotation.x=Math.max(-1.35,Math.min(1.35,camera.rotation.x+e.movementY*.0022*state.lookSensitivity))}});
  // Desktop firing is canvas-only. Mobile taps must never synthesize a shot; the FIRE pointer control owns touch shooting.
  canvas.addEventListener('mousedown',e=>{if(!mobile&&e.button===0&&state.started){state.fireInputSource='desktop-mousedown';state.firing=true;fire()}});
  window.addEventListener('mouseup',e=>{if(e.button===0)state.firing=false});
  window.addEventListener('blur',()=>{state.keys.clear();state.firing=false});
  const stick=$('stick'),nub=$('nub');let stickId=null,origin=null,lastStickTrace=0;
  stick.addEventListener('pointerdown',e=>{stickId=e.pointerId;origin={x:e.clientX,y:e.clientY};stick.setPointerCapture(e.pointerId)});
  stick.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;const dx=e.clientX-origin.x,dy=e.clientY-origin.y,len=Math.max(1,Math.hypot(dx,dy)),k=Math.min(1,48/len);state.joy.x=dx/48*k;state.joy.y=dy/48*k;nub.style.transform='translate('+state.joy.x*38+'px,'+state.joy.y*38+'px)';const now=performance.now();if(now-lastStickTrace>120){lastStickTrace=now;gameLogEvent('movement-stick',{pointerType:e.pointerType,pointerId:e.pointerId,dx:+dx.toFixed(1),dy:+dy.toFixed(1),axisX:+state.joy.x.toFixed(2),axisY:+state.joy.y.toFixed(2)})}});
  const reset=()=>{stickId=null;state.joy.x=state.joy.y=0;nub.style.transform=''};
  stick.addEventListener('pointerup',reset);stick.addEventListener('pointercancel',reset);
  const look=$('look');let lookId=null,last=null,lastLookTrace=0;
  look.addEventListener('pointerdown',e=>{lookId=e.pointerId;last={x:e.clientX,y:e.clientY};look.setPointerCapture(e.pointerId)});
  look.addEventListener('pointermove',e=>{if(state.playerDead||e.pointerId!==lookId)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};camera.rotation.y+=dx*.0095*state.lookSensitivity;camera.rotation.x=Math.max(-1.3,Math.min(1.3,camera.rotation.x+dy*.0095*state.lookSensitivity));const now=performance.now();if(now-lastLookTrace>120){lastLookTrace=now;gameLogEvent('look-swipe',{pointerType:e.pointerType,pointerId:e.pointerId,dx:+dx.toFixed(1),dy:+dy.toFixed(1),yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3),sensitivity:state.lookSensitivity})}});
  const stopLook=()=>{lookId=null};look.addEventListener('pointerup',stopLook);look.addEventListener('pointercancel',stopLook);
  const fireButton=$('fire'),fireNub=$('fireNub');let fireId=null,fireLast=null;
  fireButton.addEventListener('pointerdown',e=>{
    e.preventDefault();fireId=e.pointerId;fireButton.setPointerCapture(e.pointerId);
    const r=fireButton.getBoundingClientRect();fireLast={x:e.clientX,y:e.clientY};
    state.fireInputSource='touch-fire-pointerdown';gameLogEvent('fire-control-down',{pointerType:e.pointerType,pointerId:e.pointerId,x:e.clientX,y:e.clientY});state.firing=true;fireButton.classList.add('active');fire();
  });
  fireButton.addEventListener('pointermove',e=>{
    if(e.pointerId!==fireId||!fireLast)return;
    const dx=e.clientX-fireLast.x,dy=e.clientY-fireLast.y;fireLast={x:e.clientX,y:e.clientY};
    const r=fireButton.getBoundingClientRect(),ox=e.clientX-(r.left+r.width/2),oy=e.clientY-(r.top+r.height/2);
    const len=Math.hypot(ox,oy),k=Math.min(1,38/Math.max(1,len));
    state.fireStick.x=ox/38*k;state.fireStick.y=oy/38*k;
    fireNub.style.transform='translate('+state.fireStick.x*30+'px,'+state.fireStick.y*30+'px)';
    if(!state.playerDead&&(Math.abs(dx)>.75||Math.abs(dy)>.75)){camera.rotation.y+=dx*.0095*state.lookSensitivity;camera.rotation.x=Math.max(-1.3,Math.min(1.3,camera.rotation.x+dy*.0095*state.lookSensitivity));}
  });
  const stopFire=e=>{
    if(e&&fireId!==null&&e.pointerId!==fireId)return;
    gameLogEvent('fire-control-up',{pointerId:fireId});fireId=null;fireLast=null;state.firing=false;state.fireInputSource='';state.fireStick.x=state.fireStick.y=0;
    fireNub.style.transform='';fireButton.classList.remove('active');
  };
  fireButton.addEventListener('pointerup',stopFire);fireButton.addEventListener('pointercancel',stopFire);
  $('reload').addEventListener('click',reload);
  $('spectatorPrev').addEventListener('click',()=>cycleSpectator(-1));$('spectatorNext').addEventListener('click',()=>cycleSpectator(1));
  // Bind each weapon button directly. Document-level capture listeners were unreliable
  // on some Android browsers when the look/fire touch surfaces overlapped the HUD.
  const weaponBar=$('weaponBar');
  weaponBar.style.pointerEvents='auto';
  weaponBar.style.zIndex='30';
  for(const button of weaponBar.querySelectorAll('[data-weapon]')){
    button.style.pointerEvents='auto';
    button.style.touchAction='manipulation';
    button.setAttribute('aria-pressed',String(button.dataset.weapon===state.weaponSlot));
    const chooseWeapon=e=>{
      e.preventDefault();
      e.stopPropagation();
      const slot=button.dataset.weapon;
      gameLogEvent('weapon-button-activated',{slot,pointerType:e.pointerType||'click',eventType:e.type});
      selectWeapon(slot,'direct-'+e.type);
    };
    button.addEventListener('pointerdown',chooseWeapon,{passive:false});
    button.addEventListener('click',chooseWeapon);
  }
  $('fullScreen').addEventListener('click',toggleFullscreen);
  $('logsQuick').addEventListener('click',handleGameplayLogs);
  $('issueQuick').addEventListener('click',submitIssueReport);
  $('mapOverviewQuick').addEventListener('click',submitMapOverviewReport);
  $('pause').addEventListener('click',()=>{
    if(!state.started)return;
    state.started=false;state.paused=true;state.firing=false;if(MAP_EDIT_MODE)$('mapEditorPanel').hidden=true;
    gameLogEvent('game-paused',{weapon:state.weaponSlot,position:{x:camera.position.x,z:camera.position.z}});
    overlay.style.display='flex';status.textContent='ПАУЗА';showMenuTab('play');
    startButton.textContent='ПРОДОЛЖИТЬ';startButton.disabled=false;
  });

}
function updateAimAssist(dt) {
  const forward=camera.getForwardRay(1).direction.normalize();
  const maxAngle=mobile?.40:.28;
  let best=null,bestScore=Infinity,bestTarget=null;
  for(const bot of state.bots){
    if(!bot.alive||bot.team!=='enemy')continue;
    // Aim at upper torso, not the head center: less vertical snapping on mobile.
    const target=bot.root.position.add(new BABYLON.Vector3(0,1.22,0));
    const delta=target.subtract(camera.position),distance=delta.length();
    if(distance>36||distance<.5)continue;
    const direction=delta.scale(1/distance);
    const dot=Math.max(-1,Math.min(1,BABYLON.Vector3.Dot(forward,direction)));
    const angle=Math.acos(dot);
    if(angle>maxAngle)continue;
    const ray=new BABYLON.Ray(camera.position,direction,distance);
    const hit=scene.pickWithRay(ray,m=>m&&m.isPickable&&m.name!=='player-hitbox');
    if(hit?.hit&&hit.pickedMesh.parent!==bot.root)continue;
    const score=aimCandidateScore(angle,distance);
    if(score<bestScore){best=bot;bestScore=score;bestTarget=target;}
  }
  state.aimTargetId=best?.id??null;
  if(!best||!state.started)return;
  const dx=bestTarget.x-camera.position.x,dz=bestTarget.z-camera.position.z,dy=bestTarget.y-camera.position.y;
  const yaw=Math.atan2(dx,dz),pitch=-Math.atan2(dy,Math.hypot(dx,dz));
  const yawDelta=Math.atan2(Math.sin(yaw-camera.rotation.y),Math.cos(yaw-camera.rotation.y));
  const strength=(state.firing ? 0.19 : 0.075)*Math.min(1,dt*60);
  camera.rotation.y+=yawDelta*strength;
  camera.rotation.x+=(pitch-camera.rotation.x)*strength;
}
function cameraForwardOnMap(){
  const direction=camera.getDirection(BABYLON.Axis.Z);
  const length=Math.hypot(direction.x,direction.z);
  return length>1e-5?{x:direction.x/length,z:direction.z/length}:{x:Math.sin(camera.rotation.y),z:Math.cos(camera.rotation.y)};
}
function drawMinimap(){
  const canvas=$('minimap'),ctx=canvas?.getContext('2d');if(!ctx||!scene)return;
  const size=canvas.width,pad=8,spanX=112,spanZ=92,scale=(size-pad*2)/spanX;
  const px=x=>pad+(x+56)*scale,py=z=>pad+(z+46)*scale;
  ctx.clearRect(0,0,size,size);ctx.fillStyle='#101a20e8';ctx.fillRect(0,0,size,size);
  ctx.strokeStyle='#8b9a91';ctx.lineWidth=1;ctx.strokeRect(pad,pad,spanX*scale,spanZ*scale);
  ctx.fillStyle='#071b2c';ctx.fillRect(px(-53),py(-4.8),106*scale,9.6*scale);ctx.fillStyle='#5b6670';for(const bx of [-20,20])ctx.fillRect(px(bx-4),py(-7.5),8*scale,15*scale);ctx.strokeStyle='#ffffff18';ctx.beginPath();ctx.moveTo(px(0),pad);ctx.lineTo(px(0),size-pad);ctx.moveTo(pad,py(0));ctx.lineTo(size-pad,py(0));ctx.stroke();
  // Collision silhouettes give the player an actual top-down map, not just radar dots.
  ctx.fillStyle='#9aa69b55';
  for(const b of collisionBoxes){const x=px(b.minX),y=py(b.minZ),w=Math.max(1,(b.maxX-b.minX)*scale),h=Math.max(1,(b.maxZ-b.minZ)*scale);ctx.fillRect(x,y,w,h);}
  ctx.strokeStyle='#45d4df';ctx.lineWidth=1.4;ctx.strokeRect(px(-11.5),py(13),23*scale,22*scale);ctx.fillStyle='#45d4df';ctx.fillStyle='#e6b44f';ctx.fillRect(px(-1.8),py(22.2),3.6*scale,3.6*scale);
  ctx.fillStyle='#a75c4d';ctx.fillRect(px(-11),py(-41),22*scale,1.5*scale);
  ctx.fillStyle='#527b9c';ctx.fillRect(px(-11),py(33),22*scale,1.5*scale);
  for(const bot of state.bots){if(!bot.alive)continue;ctx.beginPath();ctx.fillStyle=bot.team==='ally'?'#73b9e8':'#ed7468';ctx.arc(px(bot.root.position.x),py(bot.root.position.z),2.7,0,Math.PI*2);ctx.fill();}
  // Advisory circles are suggestions only; actual camera points are independent.
  if(MAP_EDIT_MODE){
    const zonePoints=buildMapSnapshotGrid({minX:-51,maxX:51,minZ:-40,maxZ:40});
    for(const point of zonePoints){
      ctx.beginPath();ctx.strokeStyle='#78e889aa';ctx.lineWidth=1.2;
      ctx.arc(px(point.x),py(point.z),4.2,0,Math.PI*2);ctx.stroke();
    }
  }
  for(let index=0;index<manualCameraSlots.length;index++){
    const slot=manualCameraSlots[index];if(!slot||slot.skipped)continue;
    const sx=px(slot.x),sy=py(slot.z);
    ctx.beginPath();ctx.fillStyle='#18f078';ctx.strokeStyle='#062b19';ctx.lineWidth=1.4;
    ctx.arc(sx,sy,4.1,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#eaffef';ctx.font='bold 7px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(String(index+1),sx,sy-.1);
    if(index+1===selectedManualCameraId){ctx.beginPath();ctx.strokeStyle='#f6ff9b';ctx.lineWidth=1.4;ctx.arc(sx,sy,6.5,0,Math.PI*2);ctx.stroke();}
  }
  const x=px(camera.position.x),y=py(camera.position.z),forward=cameraForwardOnMap();
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(forward.x,-forward.z));ctx.fillStyle='#fff';ctx.strokeStyle='#101820';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4.5,5);ctx.lineTo(0,3);ctx.lineTo(-4.5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function gamepadAxis(value){
 const n=Math.abs(value||0);if(n<.16)return 0;
 return Math.sign(value)*Math.min(1,(n-.16)/.84);
}
function setGamepadHudActive(active){
 document.body.classList.toggle('gamepad-connected',!!active);
 const hint=$('gamepadHint');if(hint)hint.hidden=!active;
}
function pollGamepadInput(dt){
 if(typeof navigator.getGamepads!=='function')return;
 const pads=Array.from(navigator.getGamepads()||[]).filter(p=>p&&p.connected);
 let pad=state.gamepadIndex===null?pads[0]:pads.find(p=>p.index===state.gamepadIndex)||pads[0];
 if(!pad){
  if(state.gamepadIndex!==null)gameLogEvent('gamepad-input-lost',{index:state.gamepadIndex,id:state.gamepadId});
  state.gamepadIndex=null;state.gamepadId=null;state.gamepadMove.x=state.gamepadMove.y=0;state.gamepadLook.x=state.gamepadLook.y=0;state.gamepadFire=false;
  if(state.firing&&state.fireInputSource==='gamepad-trigger'){state.firing=false;state.fireInputSource='';}
  state.gamepadButtons=[];setGamepadHudActive(false);return;
 }
 if(state.gamepadIndex!==pad.index){state.gamepadIndex=pad.index;state.gamepadId=pad.id;setGamepadHudActive(true);gameLogEvent('gamepad-input-active',{index:pad.index,id:pad.id,mapping:pad.mapping,axes:pad.axes?.length||0,buttons:pad.buttons?.length||0});}
 const axes=pad.axes||[],buttons=pad.buttons||[];
 const read=(index)=>gamepadAxis(axes[index]||0);
 state.gamepadMove.x=read(0);state.gamepadMove.y=read(1);
 state.gamepadLook.x=read(2);state.gamepadLook.y=read(3);
 if(!state.playerDead&&state.started){
  const lookScale=dt*2.7*state.lookSensitivity;
  camera.rotation.y+=state.gamepadLook.x*lookScale;
  camera.rotation.x=Math.max(-1.3,Math.min(1.3,camera.rotation.x+state.gamepadLook.y*lookScale));
 }
 const down=(index)=>!!buttons[index]&&(!!buttons[index].pressed||(buttons[index].value||0)>.5);
 const was=(index)=>!!state.gamepadButtons[index];
 const rising=(index)=>down(index)&&!was(index);
 if(state.started&&!state.playerDead){
  const trigger=!!buttons[7]&&(buttons[7].value||0)>.35;
  if(trigger&&!state.gamepadFire){state.fireInputSource='gamepad-trigger';state.firing=true;fire();}
  if(!trigger&&state.gamepadFire&&state.fireInputSource==='gamepad-trigger'){state.firing=false;state.fireInputSource='';}
  state.gamepadFire=trigger;
  if(rising(2))reload();
  if(rising(0))selectWeapon('rifle','gamepad-a');
  if(rising(1))selectWeapon('pistol','gamepad-b');
  if(rising(3))selectWeapon('knife','gamepad-y');
  if(rising(4)||rising(5))state.keys.add('ShiftLeft');else if(!down(4)&&!down(5))state.keys.delete('ShiftLeft');
 }
 state.gamepadButtons=buttons.map(b=>!!b&&(!!b.pressed||(b.value||0)>.5));
}
function updatePlayer(dt) {
  if(state.playerDead||!state.started)return;
  const forward=(state.keys.has('KeyW')?1:0)-(state.keys.has('KeyS')?1:0)-state.joy.y-state.gamepadMove.y;
  const strafe=(state.keys.has('KeyD')?1:0)-(state.keys.has('KeyA')?1:0)+state.joy.x+state.gamepadMove.x;
  const len=Math.hypot(forward,strafe)||1, speed=(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight')?6.3:4.6)*dt;
  // Use the camera's actual world-space forward vector for movement and the map arrow.
  const forwardDirection=cameraForwardOnMap(),rightDirection={x:forwardDirection.z,z:-forwardDirection.x};
  const movement={x:(forwardDirection.x*forward+rightDirection.x*strafe)/len,z:(forwardDirection.z*forward+rightDirection.z*strafe)/len};
  const before={x:camera.position.x,z:camera.position.z};
  const resolved=moveWithAabbCollisions(camera.position,{x:movement.x*speed,z:movement.z*speed},collisionBoxes,.36,1.72,.10,collisionIndex);
  camera.position.x=resolved.x;camera.position.z=resolved.z;
  state.lastMove={requested:{x:+(movement.x*speed).toFixed(4),z:+(movement.z*speed).toFixed(4)},actual:{x:+(camera.position.x-before.x).toFixed(4),z:+(camera.position.z-before.z).toFixed(4)},blockedX:resolved.blockedX,blockedZ:resolved.blockedZ,blockedBy:resolved.blockedBy};
  if((resolved.blockedX||resolved.blockedZ)&&!state.lastMoveWasBlocked)gameLogEvent('player-collision',state.lastMove);
  state.lastMoveWasBlocked=!!(resolved.blockedX||resolved.blockedZ);
  camera.position.x=Math.max(-53,Math.min(53,camera.position.x));camera.position.z=Math.max(-42,Math.min(42,camera.position.z));
  if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));
}
async function restoreFullscreenLandscapeAfterReport(){
  if(!mobile)return;
  try{
    if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
      await document.documentElement.requestFullscreen({navigationUI:'hide'});
    }
    if(document.fullscreenElement&&screen.orientation?.lock){
      try{await screen.orientation.lock('landscape');gameLogEvent('report-orientation-restored',{orientation:screen.orientation.type||'landscape'});}
      catch(error){gameLogEvent('report-orientation-restore-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
    }
    if(engine)scheduleEngineViewportSync('report-fullscreen-restored');
    refreshViewportAfterRotation();
    const button=$('fullScreen');
    if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Выйти из полного экрана':'Полноэкранный режим');}
    gameLogEvent('report-fullscreen-restored',{active:!!document.fullscreenElement,orientation:screen.orientation?.type||null});
  }catch(error){
    gameLogEvent('report-fullscreen-restore-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,160)});
    const button=$('fullScreen');
    if(button)button.title='Браузер заблокировал автоматический возврат. Нажми эту кнопку один раз.';
    const status=$('mapOverviewStatus');
    if(status){status.textContent='Отчёт отправлен. Нажми ⛶, чтобы вернуть полный экран.';status.dataset.state='warning';}
  }
}
async function toggleFullscreen(){
  try{
    if(!document.fullscreenElement){
      const request=document.documentElement.requestFullscreen?.({navigationUI:'hide'});
      if(request)await request;
    }else if(document.exitFullscreen){
      await document.exitFullscreen();
    }
    if(document.fullscreenElement&&screen.orientation?.lock){
      try{await screen.orientation.lock('landscape');gameLogEvent('orientation-locked',{orientation:screen.orientation.type||'landscape'});}
      catch(error){gameLogEvent('orientation-lock-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
    }else{try{screen.orientation?.unlock?.();}catch(error){}}
    if(engine)scheduleEngineViewportSync('fullscreen-toggle');
    const button=$('fullScreen');
    if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Выйти из полного экрана':'Полноэкранный режим');}
    gameLogEvent('fullscreen-changed',{active:!!document.fullscreenElement,orientation:screen.orientation?.type||null});
  }catch(error){
    gameLogEvent('fullscreen-error',{name:error?.name||'Error',message:String(error?.message||error).slice(0,180)});
  }
}
function refreshViewportAfterRotation(){
  if(!engine)return;
  syncEngineViewport('explicit-refresh');
  gameLogEvent('screen-orientation-changed',{orientation:screen.orientation?.type||null,width:canvas.clientWidth,height:canvas.clientHeight});
}
function endRound(won,reason='ROUND COMPLETE'){
  if(state.roundEnding)return;
  state.roundEnding=true;state.roundEndAt=performance.now()+5200;state.playerDead=true;state.started=false;state.paused=false;state.firing=false;state.reloading=false;
  $('spectatorHud').hidden=true;$('weaponBar').style.display='none';
  const winnerTeam=won?state.playerTeam:(state.playerTeam==='CT'?'T':'CT');
  $('roundWinner').textContent=winnerTeam==='CT'?'COUNTER-TERRORISTS WIN':'TERRORISTS WIN';
  $('roundWinner').dataset.winner=winnerTeam;
  $('roundReason').textContent=reason==='TIME EXPIRED'?'ВРЕМЯ РАУНДА ИСТЕКЛО':reason==='TEAM ELIMINATED'?'КОМАНДА УНИЧТОЖЕНА':reason==='ALL ENEMIES ELIMINATED'?'ВСЕ ПРОТИВНИКИ УСТРАНЕНЫ':reason;
  $('roundCountdown').textContent='СЛЕДУЮЩИЙ РАУНД ЧЕРЕЗ 5';
  $('roundEnd').hidden=false;
  gameLogEvent('round-ended',{winner:winnerTeam,playerTeam:state.playerTeam,won,reason,round:state.roundNumber,kills:state.kills});
  startButton.disabled=true;
}
function start() {
  // The Start button is a trusted gesture: unlock Web Audio here, never at boot.
  if(!MAP_EDIT_MODE)void initializeGameAudio();
  // A real tap on START is the only reliable browser permission for fullscreen.
  // Request it synchronously inside this gesture; never try to force it on page load.
  if(mobile&&!document.fullscreenElement&&document.documentElement.requestFullscreen){
    try{const fullscreenRequest=document.documentElement.requestFullscreen({navigationUI:'hide'});fullscreenRequest?.then(async()=>{if(screen.orientation?.lock){try{await screen.orientation.lock('landscape');gameLogEvent('orientation-locked',{orientation:screen.orientation.type||'landscape'});}catch(error){gameLogEvent('orientation-lock-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}}refreshViewportAfterRotation();gameLogEvent('fullscreen-auto-start',{active:true,orientation:screen.orientation?.type||null});}).catch(error=>gameLogEvent('fullscreen-auto-start-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)}));}
    catch(error){gameLogEvent('fullscreen-auto-start-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
  }
  const resuming=state.paused&&!state.playerDead;
  state.roundEnding=false;$('roundEnd').hidden=true;
  if(state.playerDead){
    state.hp=100;state.weaponAmmo={rifle:30,pistol:12,ak:30,smg:32};state.weaponReserve={rifle:90,pistol:48,ak:90,smg:128};state.kills=0;state.roundTime=180;state.simTime=0;state.aiAccumulator=0;state.playerDead=false;state.reloading=false;state.spectatorBotId=null;weaponRoot?.setEnabled(true);$('spectatorHud').hidden=true;$('weaponBar').style.display='';for(const p of state.projectiles)p.mesh.dispose();state.projectiles.length=0;
    for(const bot of state.bots){bot.health=100;bot.ammo=30;bot.reserve=90;bot.pistolAmmo=12;bot.pistolReserve=36;bot.reloadUntil=0;bot.fireAt=0;bot.meleeUntil=0;bot.target=null;bot.alive=true;bot.root.setEnabled(true);bot.waypoints=bot.baseWaypoints.map(p=>p.slice());bot.routeCompleted=false;bot.index=0;bot.deadAt=0;bot.root.position.set(bot.spawn.x,bot.floorOffset,bot.spawn.z);bot.root.rotation.set(0,0,0);bot.body.isPickable=true;bot.head.isPickable=true;bot.navPath=[];bot.navIndex=0;bot.navGoal=null;bot.repathAt=0;bot.combatState='patrol';bot.stuckSince=0;bot.lastProgressX=bot.spawn.x;bot.lastProgressZ=bot.spawn.z;bot.lastProgressAt=performance.now();bot.pathFailures=0;}
    $('health').textContent='HP 100';$('ammo').textContent=state.weaponSlot==='knife'?'MELEE':state.weaponAmmo[state.weaponSlot]+' / '+state.weaponReserve[state.weaponSlot];$('round').textContent=MAP_EDIT_MODE?'РЕДАКТОР':'ROUND '+String(state.roundNumber).padStart(2,'0');$('kills').textContent=MAP_EDIT_MODE?'':'KILLS 0';$('timer').textContent=MAP_EDIT_MODE?'БЕЗ РАУНДА':'03:00';
    status.textContent='Графическое ядро готово. Запусти тестовую сцену.';startButton.textContent='ЗАПУСК';
  }
  if(!resuming){state.spawnProtectedUntil=performance.now()+10000;for(const bot of state.bots.filter(b=>b.team==='ally'&&b.alive)){bot.combatState='guard';bot.target=null;bot.navPath=[];bot.navGoal=null;bot.fieldExploreGoal=null;}applyLearnedRoutesToBots();}
  state.paused=false;state.started=true;if(window.__SOLO_ENGINE_HEALTH__){window.__SOLO_ENGINE_HEALTH__.gameStarted=true;window.__SOLO_ENGINE_HEALTH__.gameStartedAt=Date.now();}if(MAP_EDIT_MODE)$('mapEditorPanel').hidden=false;overlay.style.display='none';
  // Diagnostics are player-controlled from the LOGS button.
  if(!resuming){camera.position.set(playerSpawn.x,1.72,playerSpawn.z);camera.rotation.set(0,state.playerTeam==='CT'?Math.PI:0,0);if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));gameLogEvent('player-spawn',{team:state.playerTeam,x:playerSpawn.x,z:playerSpawn.z,protectedMs:10000,alliesGuarding:true});}
  else gameLogEvent('game-resumed',{weapon:state.weaponSlot,position:{x:camera.position.x,z:camera.position.z}});
  if(!mobile)canvas.requestPointerLock?.();
}

const GAME_LOG_KEY='solo_engine_v2_gameplay_logs_v1';
const GAME_LOG_BRANCH='main';
const GAME_LOG_LIMIT=1200;
const GAME_LOG_EVENT_LIMIT=1200;
const GAME_FIELD_ATLAS_KEY='solo_engine_v2_field_atlas_v1';
const FIELD_MAP_ID='wet-ground-street-panorama-v2';
const FIELD_CELL_SIZE=3;
let fieldAtlas={mapId:FIELD_MAP_ID,visitedCells:{},unreachableCells:[],activeRoute:[],routes:[],coverSamples:[],lastPersistAt:0};
let fieldWalkableCells=null,fieldExploreLastPlan=0;
try{const atlas=JSON.parse(localStorage.getItem(GAME_FIELD_ATLAS_KEY)||'null');if(atlas?.mapId===FIELD_MAP_ID){fieldAtlas={...fieldAtlas,...atlas};fieldAtlas.visitedCells=fieldAtlas.visitedCells||{};fieldAtlas.unreachableCells=Array.isArray(fieldAtlas.unreachableCells)?fieldAtlas.unreachableCells:[];fieldAtlas.activeRoute=Array.isArray(fieldAtlas.activeRoute)?fieldAtlas.activeRoute.slice(-700):[];fieldAtlas.routes=Array.isArray(fieldAtlas.routes)?fieldAtlas.routes.slice(-30):[];fieldAtlas.coverSamples=Array.isArray(fieldAtlas.coverSamples)?fieldAtlas.coverSamples.slice(-350):[];fieldAtlas.lastPersistAt=0;}}catch(e){}
const gameLogPageId=globalThis.crypto?.randomUUID?.()||('page-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
let mapAuditCapturing=false;
let gameLogRecording=false,gameLogUploading=false,gameLogRecords=[],gameLogEvents=[],gameLogFrameMs=[],gameLogRenderMs=[],gameLogStartedAt=0,gameLogSession=null,gameLogLastSample=0,gameLogLastPersist=0;
const issueEventRing=[],issueRuntimeErrors=[],issuePerformanceRing=[];
let issuePerformanceLastSample=0;
let inputTraceInstalled=false;
let gameLogPerf={frames:0,hitches50:0,hitches100:0,hitches250:0,maxFrameMs:0,maxRenderMs:0};
let gameLogDbPromise=null,gameLogPersistPending=false,gameLogPersistAgain=false,gameLogRestoring=false;
function persistFieldAtlas(force=false){const now=performance.now();if(gameLogRecording){fieldAtlas.persistPending=true;return;}if(!force&&now-fieldAtlas.lastPersistAt<7000)return;fieldAtlas.lastPersistAt=now;fieldAtlas.persistPending=false;try{localStorage.setItem(GAME_FIELD_ATLAS_KEY,JSON.stringify({...fieldAtlas,activeRoute:fieldAtlas.activeRoute.slice(-700),routes:fieldAtlas.routes.slice(-30),coverSamples:fieldAtlas.coverSamples.slice(-350)}))}catch(e){console.warn('Field atlas save failed',e);}}
function fieldCellAt(x,z){const ix=Math.max(0,Math.min(35,Math.floor((x+53)/FIELD_CELL_SIZE))),iz=Math.max(0,Math.min(27,Math.floor((z+42)/FIELD_CELL_SIZE)));return {ix,iz,key:ix+','+iz,x:-53+(ix+.5)*FIELD_CELL_SIZE,z:-42+(iz+.5)*FIELD_CELL_SIZE};}
function fieldPointWalkable(x,z,radius=.52){for(const c of collisionBoxes){if(c.maxY<=.04||c.minY>=1.68)continue;const nx=Math.max(c.minX,Math.min(x,c.maxX)),nz=Math.max(c.minZ,Math.min(z,c.maxZ));const dx=x-nx,dz=z-nz;if(dx*dx+dz*dz<radius*radius)return false;}return true;}
function buildFieldWalkableCells(){if(fieldWalkableCells)return fieldWalkableCells;fieldWalkableCells=[];for(let ix=0;ix<36;ix++)for(let iz=0;iz<28;iz++){const x=-53+(ix+.5)*FIELD_CELL_SIZE,z=-42+(iz+.5)*FIELD_CELL_SIZE;if(fieldPointWalkable(x,z))fieldWalkableCells.push({ix,iz,key:ix+','+iz,x,z});}return fieldWalkableCells;}
function fieldCoverageStats(){const walkable=buildFieldWalkableCells(),visited=walkable.filter(c=>fieldAtlas.visitedCells[c.key]).length;return {walkableCells:walkable.length,visitedCells:visited,unreachableCells:fieldAtlas.unreachableCells.length,percent:walkable.length?+(visited/walkable.length*100).toFixed(1):0,routeCount:fieldAtlas.routes.length,routePoints:fieldAtlas.routes.reduce((n,r)=>n+(r.points?.length||0),0),coverSamples:fieldAtlas.coverSamples.length};}
function chooseFieldExploreGoal(bot,now){
 if(bot.fieldExploreGoal&&!fieldAtlas.visitedCells[bot.fieldExploreGoal.key]&&now<(bot.fieldExploreUntil||0)){bot.combatState='explore';if(!bot.navPath?.length){const path=findPathAStar(bot.root.position,{x:bot.fieldExploreGoal.x,z:bot.fieldExploreGoal.z},navigationGrid,.38,1.5);bot.navPath=path;bot.navIndex=0;bot.navGoal={x:bot.fieldExploreGoal.x,z:bot.fieldExploreGoal.z};}return bot.fieldExploreGoal;}
 if(now-fieldExploreLastPlan<1600)return bot.fieldExploreGoal||null;
 fieldExploreLastPlan=now;const visited=fieldAtlas.visitedCells,unreachable=new Set(fieldAtlas.unreachableCells),here=bot.root.position;
 const candidates=buildFieldWalkableCells().filter(c=>!visited[c.key]&&!unreachable.has(c.key));candidates.sort((a,b)=>Math.hypot(a.x-here.x,a.z-here.z)-Math.hypot(b.x-here.x,b.z-here.z));
 for(const cell of candidates.slice(0,12).sort(()=>Math.random()-.5)){const distance=Math.hypot(cell.x-here.x,cell.z-here.z),path=findPathAStar(here,{x:cell.x,z:cell.z},navigationGrid,.38,1.5);if(path.length===1&&distance>1.8){fieldAtlas.unreachableCells.push(cell.key);if(fieldAtlas.unreachableCells.length>1200)fieldAtlas.unreachableCells.shift();continue;}bot.combatState='explore';bot.fieldExploreGoal=cell;bot.fieldExploreUntil=now+18000;bot.navPath=path;bot.navIndex=0;bot.navGoal={x:cell.x,z:cell.z};bot.repathAt=now+18000;gameLogEvent('field-exploration-target',{botId:bot.id,cell:cell.key,x:cell.x,z:cell.z,pathNodes:path.length});return cell;}
 bot.combatState='exploration-review';bot.fieldExploreGoal=null;gameLogEvent('field-exploration-frontier-empty',{coverage:fieldCoverageStats()});persistFieldAtlas(true);return null;
}
function recordFieldDeveloperPosition(bot,now){
 if(!gameLogRecording||!state.started||!bot?.alive)return;const p=bot.root.position,cell=fieldCellAt(p.x,p.z),firstVisit=!fieldAtlas.visitedCells[cell.key];
 if(firstVisit){fieldAtlas.visitedCells[cell.key]={x:+p.x.toFixed(2),z:+p.z.toFixed(2),round:Math.floor(state.simTime/180)+1,at:new Date().toISOString()};gameLogEvent('field-map-cell-visited',{cell:cell.key,x:cell.x,z:cell.z,coverage:fieldCoverageStats()});}
 const last=fieldAtlas.activeRoute[fieldAtlas.activeRoute.length-1];if(!last||Math.hypot(p.x-last.x,p.z-last.z)>=.78||now-last.ms>2600){fieldAtlas.activeRoute.push({x:+p.x.toFixed(2),z:+p.z.toFixed(2),yaw:+bot.root.rotation.y.toFixed(3),ms:Math.round(now),state:bot.combatState,round:Math.floor(state.simTime/180)+1});if(fieldAtlas.activeRoute.length>700)fieldAtlas.activeRoute.shift();}
 if(now-(bot.fieldLastCoverScan||0)>1100){bot.fieldLastCoverScan=now;let nearest=null,nearestDistance=Infinity;for(const c of collisionBoxes){if(c.maxY<=.04||c.minY>=1.68)continue;const dx=Math.max(c.minX-p.x,0,p.x-c.maxX),dz=Math.max(c.minZ-p.z,0,p.z-c.maxZ),d=Math.hypot(dx,dz);if(d<nearestDistance){nearestDistance=d;nearest=c;}}if(nearest&&nearestDistance<2.25&&(bot.target||bot.combatState==='fire'||bot.blockedLogged)){let occluded=false,occlusionMesh=null;if(bot.target){const targetBot=bot.target.kind==='bot'?bot.target.bot:null,target=bot.target.kind==='player'?camera.position:targetBot?.root.position;if(target){const targetOrigin=new BABYLON.Vector3(target.x,1.35,target.z),aim=new BABYLON.Vector3(p.x,1.1,p.z),delta=aim.subtract(targetOrigin),length=delta.length(),direction=delta.normalizeToNew(),origin=targetOrigin.add(direction.scale(.72)),ray=new BABYLON.Ray(origin,direction,Math.max(.01,length-.72)),hit=scene.pickWithRay(ray,m=>m&&m.isPickable&&m.name!=='player-hitbox'&&!m.name.startsWith('body-'+bot.id)&&!m.name.startsWith('head-'+bot.id)&&(!targetBot||(!m.name.startsWith('body-'+targetBot.id)&&!m.name.startsWith('head-'+targetBot.id))));occluded=!!hit?.hit;occlusionMesh=hit?.pickedMesh?.name||null;}}const duplicate=fieldAtlas.coverSamples.some(c=>c.obstacle===nearest.name&&Math.hypot(c.x-p.x,c.z-p.z)<1.35);if(!duplicate){fieldAtlas.coverSamples.push({x:+p.x.toFixed(2),z:+p.z.toFixed(2),obstacle:nearest.name,distance:+nearestDistance.toFixed(2),occluded,occlusionMesh,combatState:bot.combatState,round:Math.floor(state.simTime/180)+1});if(fieldAtlas.coverSamples.length>350)fieldAtlas.coverSamples.shift();gameLogEvent('field-cover-observed',{obstacle:nearest.name,distance:+nearestDistance.toFixed(2),occluded});}}}
 if(firstVisit||!last||Math.hypot(p.x-last.x,p.z-last.z)>=.78)persistFieldAtlas();
}
function recordFieldPlayerPosition(now){
 if(!gameLogRecording||!state.started||!camera)return;
 const p=camera.position,cell=fieldCellAt(p.x,p.z),firstVisit=!fieldAtlas.visitedCells[cell.key];
 if(firstVisit){
  fieldAtlas.visitedCells[cell.key]={x:+p.x.toFixed(2),z:+p.z.toFixed(2),round:Math.floor(state.simTime/180)+1,at:new Date().toISOString(),source:'manual-player'};
  gameLogEvent('field-map-cell-visited',{cell:cell.key,x:cell.x,z:cell.z,source:'manual-player',coverage:fieldCoverageStats()});
 }
 const last=fieldAtlas.activeRoute[fieldAtlas.activeRoute.length-1],moved=!last||Math.hypot(p.x-last.x,p.z-last.z)>=.78;
 if(moved||!last||now-last.ms>2600){
  fieldAtlas.activeRoute.push({x:+p.x.toFixed(2),z:+p.z.toFixed(2),yaw:+camera.rotation.y.toFixed(3),ms:Math.round(now),state:'manual-player',round:Math.floor(state.simTime/180)+1});
  if(fieldAtlas.activeRoute.length>700)fieldAtlas.activeRoute.shift();
 }
 if(firstVisit||moved)persistFieldAtlas();
}
function finalizeFieldRoute(){const points=fieldAtlas.activeRoute.slice();if(points.length>=4){fieldAtlas.routes.push({id:'route-'+Date.now().toString(36),mapId:FIELD_MAP_ID,team:state.playerTeam,round:Math.floor(state.simTime/180)+1,points:points.slice(-350)});if(fieldAtlas.routes.length>30)fieldAtlas.routes.shift();gameLogEvent('field-route-saved',{points:points.length,routes:fieldAtlas.routes.length});}fieldAtlas.activeRoute=[];persistFieldAtlas(true);}
function applyLearnedRoutesToBots(){const routes=fieldAtlas.routes.filter(r=>r.mapId===FIELD_MAP_ID&&r.points?.length>=8);if(!routes.length)return;for(const bot of state.bots){const route=routes[Math.floor(Math.random()*routes.length)],points=route.points;let nearest=0,best=Infinity;for(let i=0;i<points.length;i++){const d=Math.hypot(points[i].x-bot.root.position.x,points[i].z-bot.root.position.z);if(d<best){best=d;nearest=i;}}const reverse=bot.faction!==route.team?nearest>0:Math.random()<.35,seq=reverse?points.slice(0,nearest+1).reverse():points.slice(nearest),selected=seq.filter((p,i)=>i===0||Math.hypot(p.x-seq[i-1].x,p.z-seq[i-1].z)>.45);if(selected.length>=4){bot.waypoints=selected.slice(0,100).map(p=>[p.x,p.z]);bot.index=0;bot.navPath=[];bot.navGoal=null;bot.learnedRouteId=route.id;gameLogEvent('ai-learned-route-assigned',{botId:bot.id,routeId:route.id,points:bot.waypoints.length,reverse});}}}
function appendBoundedLog(array,value,limit,trimBatch=32){array.push(value);if(array.length>limit+trimBatch)array.splice(0,array.length-limit);}
function openGameLogDb(){
 if(gameLogDbPromise)return gameLogDbPromise;
 gameLogDbPromise=new Promise(resolve=>{
  if(!('indexedDB' in window)){resolve(null);return;}
  let request;try{request=indexedDB.open('solo-wet-ground-diagnostics',1)}catch(e){resolve(null);return}
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('sessions'))db.createObjectStore('sessions',{keyPath:'id'});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>resolve(null);
  request.onblocked=()=>resolve(null);
 });
 return gameLogDbPromise;
}
async function persistGameLog(){
 if(gameLogPersistPending){gameLogPersistAgain=true;return;}
 gameLogPersistPending=true;
 try{
  const db=await openGameLogDb();if(!db)return;
  const snapshot={id:'active',records:gameLogRecords.slice(),events:gameLogEvents.slice(),frameMs:gameLogFrameMs.slice(),renderMs:gameLogRenderMs.slice(),performance:{...gameLogPerf},startedAt:gameLogStartedAt,session:gameLogSession,savedAt:Date.now()};
  await new Promise((resolve,reject)=>{const tx=db.transaction('sessions','readwrite');tx.objectStore('sessions').put(snapshot);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));});
 }catch(e){console.warn('Async gameplay log persistence failed',e)}
 finally{gameLogPersistPending=false;if(gameLogPersistAgain){gameLogPersistAgain=false;void persistGameLog()}}
}
async function restoreGameplayLog(){
 if(gameLogRestoring||gameLogRecording)return;gameLogRestoring=true;
 try{
  const db=await openGameLogDb();if(!db)return;
  const saved=await new Promise((resolve,reject)=>{const tx=db.transaction('sessions','readonly'),request=tx.objectStore('sessions').get('active');request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error);});
  if(saved&&!gameLogRecording){gameLogRecords=Array.isArray(saved.records)?saved.records.slice(-GAME_LOG_LIMIT):[];gameLogEvents=Array.isArray(saved.events)?saved.events.slice(-GAME_LOG_EVENT_LIMIT):[];gameLogFrameMs=Array.isArray(saved.frameMs)?saved.frameMs.slice(-240):[];gameLogRenderMs=Array.isArray(saved.renderMs)?saved.renderMs.slice(-240):[];gameLogPerf={...gameLogPerf,...(saved.performance||{})};gameLogStartedAt=saved.startedAt||0;gameLogSession=saved.session||null;}
 }catch(e){console.warn('Gameplay log restore failed',e)}
 finally{gameLogRestoring=false;updateLogStatus()}
}
async function clearPersistedGameLog(){
 try{const db=await openGameLogDb();if(!db)return;await new Promise((resolve,reject)=>{const tx=db.transaction('sessions','readwrite');tx.objectStore('sessions').delete('active');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}catch(e){console.warn('Could not clear uploaded log snapshot',e)}
}
function gameLogEvent(type,detail={}){
 const event={t:Math.round(performance.now()),wall:new Date().toISOString(),type,detail};
 appendBoundedLog(issueEventRing,event,120);
 if(!gameLogRecording)return;
 appendBoundedLog(gameLogEvents,event,GAME_LOG_EVENT_LIMIT);
}
function captureGameplayLog(dt,now){
 if(mapAuditCapturing)return; // Render-target capture time is never counted as gameplay FPS.
 const ms=Math.max(0,dt*1000),renderMs=Math.max(0,state.lastRenderMs||0);
 if(now-issuePerformanceLastSample>=1000){issuePerformanceLastSample=now;appendBoundedLog(issuePerformanceRing,{wall:new Date().toISOString(),frameMs:+ms.toFixed(2),renderMs:+renderMs.toFixed(2),updateMs:+(state.lastUpdateMs||0).toFixed(2),fps:state.fps,scale:state.scale,playing:state.started,activeMeshes:scene?.getActiveMeshes?.().length??null,totalMeshes:scene?.meshes?.length??null,drawCalls:sceneInstrumentation?.drawCallsCounter?.current??null,sceneFrameMs:sceneInstrumentation?.frameTimeCounter?.current??null,sceneRenderMs:sceneInstrumentation?.renderTimeCounter?.current??null,activeMeshEvaluationMs:sceneInstrumentation?.activeMeshesEvaluationTimeCounter?.current??null,renderTargetsMs:sceneInstrumentation?.renderTargetsRenderTimeCounter?.current??null,particlesRenderMs:sceneInstrumentation?.particlesRenderTimeCounter?.current??null,gpuFrameTimeMs:((engineInstrumentation?.gpuFrameTimeCounter?.current||0)>0?engineInstrumentation.gpuFrameTimeCounter.current:null),renderPixelRatio,hardwareScaling:engine?.getHardwareScalingLevel?.()??null,renderWidth:engine?.getRenderWidth?.()??null,renderHeight:engine?.getRenderHeight?.()??null,dpr:window.devicePixelRatio||1,targetFrameMs:mobile?25:16.7,canvas:{width:canvas.width,height:canvas.height}},90);}
 if(!gameLogRecording)return;
 gameLogPerf.frames++;
 if(ms>50)gameLogPerf.hitches50++;if(ms>100)gameLogPerf.hitches100++;if(ms>250)gameLogPerf.hitches250++;
 gameLogPerf.maxFrameMs=Math.max(gameLogPerf.maxFrameMs,ms);gameLogPerf.maxRenderMs=Math.max(gameLogPerf.maxRenderMs,renderMs);
 appendBoundedLog(gameLogFrameMs,+ms.toFixed(2),240);
 appendBoundedLog(gameLogRenderMs,+renderMs.toFixed(2),240);
 if(now-gameLogLastSample<1500)return;gameLogLastSample=now;
 const bots=state.bots.map(b=>({id:b.id,team:b.team,alive:b.alive,hp:b.health,x:+b.root.position.x.toFixed(2),y:+b.root.position.y.toFixed(2),z:+b.root.position.z.toFixed(2),rotation:+b.root.rotation.y.toFixed(3),waypoint:b.index}));
 appendBoundedLog(gameLogRecords,{t:Math.round(now-gameLogStartedAt),wall:new Date().toISOString(),playing:state.started,player:{x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3),yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3),hp:state.hp,dead:state.playerDead},weapon:{slot:state.weaponSlot,ammo:state.weaponAmmo[state.weaponSlot],reserve:state.weaponReserve[state.weaponSlot],reloading:state.reloading,firing:state.firing},round:{time:+state.roundTime.toFixed(2),kills:state.kills},bots,projectiles:state.projectiles.length,renderer:{fps:state.fps,scale:state.scale,renderPixelRatio,hardwareScaling:engine.getHardwareScalingLevel(),renderWidth:engine.getRenderWidth(),renderHeight:engine.getRenderHeight(),targetFrameMs:mobile?25:16.7,renderMs:+renderMs.toFixed(2),updateMs:+(state.lastUpdateMs||0).toFixed(2),sceneRenderMs:sceneInstrumentation?.renderTimeCounter?.current??null,activeMeshEvaluationMs:sceneInstrumentation?.activeMeshesEvaluationTimeCounter?.current??null,renderTargetsMs:sceneInstrumentation?.renderTargetsRenderTimeCounter?.current??null,particlesRenderMs:sceneInstrumentation?.particlesRenderTimeCounter?.current??null,drawCalls:sceneInstrumentation?.drawCallsCounter?.current??null,gpuFrameTimeMs:((engineInstrumentation?.gpuFrameTimeCounter?.current||0)>0?engineInstrumentation.gpuFrameTimeCounter.current:null),canvas:{width:canvas.width,height:canvas.height},activeMeshes:scene.getActiveMeshes().length,totalMeshes:scene.meshes.length,mapStats:window.__SOLO_MAP_STATS__||null},ai:{bots:state.bots.map(b=>({id:b.id,team:b.team,state:b.combatState,target:b.target?.kind==='bot'?b.target.bot.id:b.target?.kind||null,navNodes:b.navPath.length-b.navIndex})),aimTargetId:state.aimTargetId},movement:state.lastMove,frameMs:+ms.toFixed(2)},GAME_LOG_LIMIT);
 if(now-gameLogLastPersist>10000){gameLogLastPersist=now;void persistGameLog();updateLogStatus()}
}
function installInputDiagnostics(){
 if(inputTraceInstalled)return;inputTraceInstalled=true;
 const watched='#fire,#look,#stick,#weaponBar [data-weapon],#renderCanvas,#reload';
 for(const type of ['pointerdown','pointerup','pointercancel','click','mousedown','mouseup','touchstart','touchend'])document.addEventListener(type,e=>{
  const target=e.target?.closest?.(watched);if(!target)return;
  gameLogEvent('input-event',{type,target:target.id||target.dataset.weapon||target.tagName,pointerType:e.pointerType||null,pointerId:Number.isFinite(e.pointerId)?e.pointerId:null,button:Number.isFinite(e.button)?e.button:null,detail:e.detail??null,x:Number.isFinite(e.clientX)?Math.round(e.clientX):null,y:Number.isFinite(e.clientY)?Math.round(e.clientY):null,isTrusted:e.isTrusted,defaultPrevented:e.defaultPrevented,buttons:e.buttons??null});
 },true);
}
function startGameplayLog(){installInputDiagnostics();gameLogRecords=[];gameLogEvents=[];gameLogFrameMs=[];gameLogRenderMs=[];issuePerformanceRing.length=0;issuePerformanceLastSample=0;gameLogPerf={frames:0,hitches50:0,hitches100:0,hitches250:0,maxFrameMs:0,maxRenderMs:0};gameLogStartedAt=performance.now();gameLogSession={id:'v2-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),pageId:gameLogPageId,startedAtEpoch:Date.now()};gameLogLastSample=0;gameLogLastPersist=0;gameLogRecording=true;gameLogEvent('recording-start',{sessionId:gameLogSession.id,startedAt:new Date(gameLogSession.startedAtEpoch).toISOString(),userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},mobile});void persistGameLog();$('logsQuick').textContent='■ ЗАПИСЬ';$('logsQuick').title='Запись идёт';updateLogStatus();}
function encodeGameplayLog(value){const bytes=new TextEncoder().encode(value);let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary)}

function updateLogStatus(){
 const el=$('logsStatus');if(!el)return;
 const estimatedBytes=gameLogRecords.length*520+gameLogEvents.length*180+(gameLogFrameMs.length+gameLogRenderMs.length)*8;
 el.textContent=(gameLogRecording?'● ЗАПИСЬ ИДЁТ':'○ ЗАПИСЬ ОСТАНОВЛЕНА')+' · '+gameLogRecords.length+' срезов · '+gameLogEvents.length+' событий · ~'+Math.round(estimatedBytes/1024)+' КБ · '+gameLogPerf.frames+' кадров';
 const start=$('logsStart');if(start)start.textContent=gameLogRecording?'ОСТАНОВИТЬ ЗАПИСЬ':'НАЧАТЬ ЗАПИСЬ';
 const quick=$('logsQuick');if(quick){quick.textContent=gameLogRecording?'■ ЗАПИСЬ':'● ЛОГИ';quick.title=gameLogRecording?'Запись идёт':'Начать новую запись';}
}
// Keep the photo, gameplay and issue-report IDs aligned for every runtime acceptance upload.
function buildGameplayLogPayload(){
 return {app:'SOLO: Wet Ground',build:'2026-11-29-wg2-independent-audit-logger-r19',format:4,session:gameLogSession?.id||null,sessionMeta:gameLogSession,branch:GAME_LOG_BRANCH,createdAt:new Date().toISOString(),durationMs:gameLogSession?.pageId===gameLogPageId?Math.max(0,Date.now()-gameLogSession.startedAtEpoch):0,userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},performance:{...gameLogPerf,frameMs:gameLogFrameMs,renderMs:gameLogRenderMs,samples:issuePerformanceRing.slice(),audit:scene?collectPerformanceAudit():null,averageFrameMs:gameLogFrameMs.length?+(gameLogFrameMs.reduce((a,b)=>a+b,0)/gameLogFrameMs.length).toFixed(2):null,averageRenderMs:gameLogRenderMs.length?+(gameLogRenderMs.reduce((a,b)=>a+b,0)/gameLogRenderMs.length).toFixed(2):null},fieldAtlas:{...fieldAtlas,coverage:scene?fieldCoverageStats():null},events:gameLogEvents,records:gameLogRecords};
}
function downloadGameplayLog(){
 const payload=buildGameplayLogPayload(),blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='solo-wet-ground-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 updateLogStatus();
}
function savedGameplayToken(){try{return localStorage.getItem('solo_github_log_token')||''}catch(e){return ''}}
async function stopAndUploadGameplayLog(){
 if(gameLogUploading)return;
 gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});finalizeFieldRoute();gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();
 if(!gameLogRecords.length&&!gameLogEvents.length){$('logsQuick').textContent='● ЛОГИ';return}
 let token=savedGameplayToken();
 if(!token){token=prompt('Для отправки нужен Fine-grained GitHub token для desdesyo/CSS-Bot-Community с Contents: Read and write. Токен сохранится только в этом браузере.');if(!token){$('logsQuick').textContent='↻ ПОВТОРИТЬ ОТПРАВКУ';return}token=token.trim();if(!token)return;try{localStorage.setItem('solo_github_log_token',token)}catch(e){alert('Не удалось сохранить токен в браузере');return}}
 const stamp=new Date().toISOString().replace(/[:.]/g,'-'),session='v2-'+Date.now().toString(36),path='logs/logs/'+stamp+'-'+session+'-game-diagnostics.json';
 const payload=buildGameplayLogPayload();
 gameLogUploading=true;const btn=$('logsQuick');btn.disabled=true;btn.textContent='ОТПРАВКА…';
 try{
  const response=await fetch('https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents/'+path,{method:'PUT',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:JSON.stringify({message:'Add SOLO: Wet Ground gameplay diagnostics',content:encodeGameplayLog(JSON.stringify(payload)),branch:GAME_LOG_BRANCH})});
  const result=await response.json();if(!response.ok){if(response.status===401||response.status===403){try{localStorage.removeItem('solo_github_log_token')}catch(e){}throw new Error('GitHub отклонил токен или права ('+response.status+'). Токен удалён из браузера.')}throw new Error(result.message||('GitHub API HTTP '+response.status))}
  gameLogRecords=[];gameLogEvents=[];gameLogFrameMs=[];gameLogRenderMs=[];await clearPersistedGameLog();btn.textContent='● ЛОГИ';btn.title='Начать новую запись';updateLogStatus();alert('Логи успешно отправлены в GitHub: '+path);await restoreFullscreenLandscapeAfterReport();
 }catch(error){btn.textContent='↻ ПОВТОРИТЬ ОТПРАВКУ';btn.title='Логи сохранены локально; нажми для повтора';updateLogStatus();console.error('Gameplay log upload failed',error);alert('Не удалось отправить логи: '+error.message+'\nЗапись сохранена в браузере.')}
 finally{gameLogUploading=false;btn.disabled=false}
}

let issueReportBusy=false;
function collectRuntimeTextureAudit(){
 const inventory=scene.textures.map(t=>{
  const size=t.getSize?.()||{},url=String(t.url||t._texture?.url||t.name||'').slice(0,220);
  return {name:String(t.name||'').split('/').pop().slice(0,120),url,width:size.width||0,height:size.height||0,ready:!!t.isReady?.(),hasAlpha:!!t.hasAlpha};
 });
 const urls=new Map();
 for(const item of inventory)if(/^https?:/i.test(item.url))urls.set(item.url,(urls.get(item.url)||0)+1);
 const gpu=new Map();
 for(const texture of scene.textures){
  const internal=texture.getInternalTexture?.();
  if(!internal||gpu.has(internal))continue;
  const size=texture.getSize?.()||{};
  gpu.set(internal,Math.round((size.width||0)*(size.height||0)*4*(internal.generateMipMaps?1.34:1)));
 }
 return {count:inventory.length,gpuTextureCount:gpu.size,loaded:inventory.filter(t=>t.ready).length,notReady:inventory.filter(t=>!t.ready).map(t=>t.name),estimatedBytes:Array.from(gpu.values()).reduce((sum,n)=>sum+n,0),duplicateUrls:Array.from(urls.entries()).filter(([,count])=>count>1).map(([url,count])=>({url,count})),inventory,scannedPbrLoad:window.__SOLO_TEXTURE_AUDIT__||null};
}
function collectIssueSceneContext(){
 const hit=scene.pick(canvas.width/2,canvas.height/2,m=>m.isEnabled()&&m.isVisible&&m.name!=='player-hitbox'&&!m.isDescendantOf?.(camera));
 const picked=hit?.hit?hit.pickedMesh:null;
 const visibleMeshes=[];
 const meshBreakdown={viewmodel:0,soldierModels:0,botWeapons:0,world:0};
 for(const mesh of scene.meshes){
  if(!mesh||mesh.isDisposed?.())continue;
  if(mesh.isDescendantOf?.(camera))meshBreakdown.viewmodel++;
  else if(mesh.name?.startsWith('soldier-'))meshBreakdown.soldierModels++;
  else if(mesh.name?.startsWith('bot '))meshBreakdown.botWeapons++;
  else meshBreakdown.world++;
  if(!mesh||mesh===scene.activeCamera||!mesh.isEnabled()||!mesh.isVisible||mesh.visibility===0||mesh.name==='player-hitbox'||mesh.isDescendantOf?.(camera))continue;
  let p;try{p=mesh.getBoundingInfo().boundingSphere.centerWorld}catch(e){continue}
  const d=BABYLON.Vector3.Distance(camera.position,p);
  if(d<18)visibleMeshes.push({name:mesh.name,type:mesh.getClassName?.()||'Mesh',distance:+d.toFixed(2),position:{x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2)},visible:mesh.isVisible,visibility:mesh.visibility,material:mesh.material?.name||null,materialAlpha:mesh.material?.alpha??null,checkCollisions:!!mesh.checkCollisions,enabled:mesh.isEnabled()});
 }
 visibleMeshes.sort((a,b)=>a.distance-b.distance);
 const nearbyColliders=collisionBoxes.map(c=>{const dx=Math.max(c.minX-camera.position.x,0,camera.position.x-c.maxX),dz=Math.max(c.minZ-camera.position.z,0,camera.position.z-c.maxZ);return {c,d:Math.hypot(dx,dz)}}).filter(v=>v.d<18).sort((a,b)=>a.d-b.d).slice(0,24).map(({c,d})=>({name:c.name,distance:+d.toFixed(2),min:{x:+c.minX.toFixed(2),y:+c.minY.toFixed(2),z:+c.minZ.toFixed(2)},max:{x:+c.maxX.toFixed(2),y:+c.maxY.toFixed(2),z:+c.maxZ.toFixed(2)}}));
 const gamepads=typeof navigator.getGamepads==='function'?Array.from(navigator.getGamepads()||[]).filter(Boolean).map(p=>({id:p.id.slice(0,100),mapping:p.mapping,connected:p.connected,axes:Array.from(p.axes||[]).map(v=>+v.toFixed(2)),buttons:Array.from(p.buttons||[]).map((b,i)=>b.pressed||b.value>.05?{index:i,pressed:b.pressed,value:+b.value.toFixed(2)}:null).filter(Boolean)})):[];
 const caps=engine.getCaps?.()||{};
 return {collision:{system:'swept-aabb-circle',playerRadius:.36,playerHeight:1.72,colliderCount:collisionBoxes.length,nearbyColliderCount:nearbyColliders.length,lastMove:state.lastMove,colliders:nearbyColliders},camera:{position:{x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3)},rotation:{x:+camera.rotation.x.toFixed(4),y:+camera.rotation.y.toFixed(4),z:+camera.rotation.z.toFixed(4)},forward:cameraForwardOnMap(),fov:camera.fov,minZ:camera.minZ,maxZ:camera.maxZ},player:{hp:state.hp,dead:state.playerDead,weapon:state.weaponSlot},centerRay:{hit:!!hit?.hit,mesh:picked?.name||null,distance:hit?.distance??null,point:hit?.pickedPoint?{x:+hit.pickedPoint.x.toFixed(3),y:+hit.pickedPoint.y.toFixed(3),z:+hit.pickedPoint.z.toFixed(3)}:null},nearbyMeshes:visibleMeshes.slice(0,40),bots:state.bots.map(b=>({id:b.id,team:b.team,alive:b.alive,hp:b.health,position:{x:+b.root.position.x.toFixed(2),y:+b.root.position.y.toFixed(2),z:+b.root.position.z.toFixed(2)},state:b.combatState,target:b.target?.kind==='bot'?b.target.bot.id:b.target?.kind||null,navNodes:Math.max(0,(b.navPath?.length||0)-(b.navIndex||0)),goal:b.navGoal?{x:+b.navGoal.x.toFixed(2),z:+b.navGoal.z.toFixed(2)}:null,blocked:!!b.blockedLogged,stuckSince:b.stuckSince||0,pathFailures:b.pathFailures||0,weapon:b.activeWeapon})),input:{gamepad:{index:state.gamepadIndex,id:state.gamepadId,move:state.gamepadMove,look:state.gamepadLook,fire:state.gamepadFire,buttons:state.gamepadButtons},movement:{x:+(state.joy?.x||0).toFixed(2),y:+(state.joy?.y||0).toFixed(2)},look:{x:+(state.look?.x||0).toFixed(2),y:+(state.look?.y||0).toFixed(2)},fireStick:{x:+(state.fireStick?.x||0).toFixed(2),y:+(state.fireStick?.y||0).toFixed(2)},keys:Array.from(state.keys||[]),gamepads},runtime:{visibility:document.visibilityState,online:navigator.onLine,hardwareConcurrency:navigator.hardwareConcurrency||null,deviceMemory:navigator.deviceMemory||null,maxTouchPoints:navigator.maxTouchPoints||0,orientation:screen.orientation?.type||null,viewport:{width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio},engineCaps:{maxTextureSize:caps.maxTextureSize||null,maxCubemapTextureSize:caps.maxCubemapTextureSize||null,maxAnisotropy:caps.maxAnisotropy||null},textures:collectRuntimeTextureAudit()},fieldAtlas:fieldCoverageStats(),scene:{meshCount:scene.meshes.length,materialCount:scene.materials.length,activeCamera:scene.activeCamera?.name||null,mapStats:window.__SOLO_MAP_STATS__||null,meshBreakdown,activeMeshes:scene.getActiveMeshes?.().length??null,particleSystems:scene.particleSystems?.length??0,renderFps:Math.round(engine.getFps?.()||0),engine:{width:engine.getRenderWidth(),height:engine.getRenderHeight(),hardwareScaling:engine.getHardwareScalingLevel()},canvas:{width:canvas.width,height:canvas.height}}};
}
async function captureIssueScreenshot(){
 try{
  // Keep issue screenshots bounded on mobile GPUs; the previous full-resolution capture
  // was immediately followed by a second top-down render-target pass in the same report.
  const viewportWidth=Math.max(1,canvas.clientWidth),viewportHeight=Math.max(1,canvas.clientHeight);
  const captureScale=Math.min(1,960/viewportWidth,720/viewportHeight);
  const size={width:Math.max(320,Math.round(viewportWidth*captureScale)),height:Math.max(320,Math.round(viewportHeight*captureScale))};
  const tools=BABYLON.Tools;
  if(typeof tools.CreateScreenshotUsingRenderTargetAsync==='function'){
   const url=await tools.CreateScreenshotUsingRenderTargetAsync(engine,camera,size,'image/png');
   if(url&&url.startsWith('data:image/png;base64,')&&url.length>5000)return url.split(',')[1];
  }
  const fallback=canvas.toDataURL('image/png');if(fallback&&fallback.startsWith('data:image/png;base64,')&&fallback.length>5000)return fallback.split(',')[1];
 }catch(error){console.warn('Issue screenshot capture failed',error)}
 return null;
}
function getMapOverviewBounds(){
 // Report coverage must follow the actual player movement limits, never the 250 m decorative city apron.
 // Movement is clamped to X [-53,53] and Z [-42,42]; keep a 2 m safety inset for camera placement.
 return {minX:-51,maxX:51,minZ:-40,maxZ:40,maxY:32,source:'playable-movement-bounds',version:2};
}
async function renderWithoutSkyAtmosphere(render){
 const skyMeshes=scene.meshes.filter(mesh=>mesh&&!mesh.isDisposed?.()&&(mesh.infiniteDistance||/sky|atmosphere/i.test(mesh.name||'')));
 const previous=skyMeshes.map(mesh=>({mesh,visible:mesh.isVisible}));
 for(const item of previous)item.mesh.isVisible=false;
 try{return await render();}
 finally{for(const item of previous)if(!item.mesh.isDisposed?.())item.mesh.isVisible=item.visible;}
}
function collectMapVisualAudit(){
 const materials=new Map(),meshSamples=[],meshKinds={};
 const textureInfo=t=>t?{name:String(t.name||'').split('/').pop().slice(0,100),width:t.getSize?.().width||0,height:t.getSize?.().height||0,ready:!!t.isReady?.(),uScale:+(t.uScale??1).toFixed(3),vScale:+(t.vScale??1).toFixed(3)}:null;
 const materialInfo=m=>{
  if(!m)return null;
  const p={name:m.name||'unnamed',type:m.getClassName?.()||'Material',alpha:m.alpha??1};
  for(const key of ['albedoColor','diffuseColor','emissiveColor'])if(m[key])p[key]={r:+m[key].r.toFixed(3),g:+m[key].g.toFixed(3),b:+m[key].b.toFixed(3)};
  for(const key of ['roughness','metallic','microSurface'])if(Number.isFinite(m[key]))p[key]=+m[key].toFixed(3);
  const tex={};for(const key of ['albedoTexture','diffuseTexture','bumpTexture','normalTexture','metallicTexture','ambientTexture','emissiveTexture','reflectionTexture','opacityTexture'])if(m[key])tex[key]=textureInfo(m[key]);
  if(Object.keys(tex).length)p.textures=tex;
  return p;
 };
 for(const mesh of scene.meshes){
  const name=String(mesh?.name||'unnamed');
  if(!mesh||mesh.isDisposed?.()||mesh.isDescendantOf?.(camera)||mesh.name==='player-hitbox'||mesh.infiniteDistance||/^(?:body|head)-\d+$/i.test(name)||/sky|atmosphere|soldier-|bot-|weapon|projectile|viewmodel|rain impact|rainfall|puddle ripple/i.test(name))continue;
  const mat=mesh.material,matName=mat?.name||'no-material';
  meshKinds[name.replace(/[0-9]+/g,'#')]=(meshKinds[name.replace(/[0-9]+/g,'#')]||0)+1;
  const prev=materials.get(matName)||{count:0,example:materialInfo(mat)};
  prev.count++;materials.set(matName,prev);
  if(meshSamples.length<1800){
   let bounds=null;try{const b=mesh.getBoundingInfo().boundingBox;const e=b.extendSize, c=b.centerWorld;bounds={center:{x:+c.x.toFixed(2),y:+c.y.toFixed(2),z:+c.z.toFixed(2)},size:{x:+(e.x*2).toFixed(2),y:+(e.y*2).toFixed(2),z:+(e.z*2).toFixed(2)}}}catch{}
   meshSamples.push({name,type:mesh.getClassName?.()||'Mesh',enabled:mesh.isEnabled(),visible:mesh.isVisible,material:matName,bounds,vertices:mesh.getTotalVertices?.()||0,indices:mesh.getTotalIndices?.()||0});
  }
 }
 const textureInventory=scene.textures.map(t=>{const size=t.getSize?.()||{},url=String(t.url||t._texture?.url||t.name||'').slice(0,220),width=size.width||0,height=size.height||0;return {name:String(t.name||'').split('/').pop().slice(0,120),url,width,height,ready:!!t.isReady?.(),hasAlpha:!!t.hasAlpha,estimatedBytes:Math.round(width*height*4*(t.getInternalTexture?.()?.generateMipMaps?1.34:1))}});
 const duplicateTextureUrls=new Map();for(const item of textureInventory)if(/^https?:/i.test(item.url))duplicateTextureUrls.set(item.url,(duplicateTextureUrls.get(item.url)||0)+1);
 const resourceInventory=performance.getEntriesByType?.('resource')?.filter(r=>/\.(?:jpe?g|png|webp|hdr|glb)(?:\?|$)|babylon(?:\.loaders)?\.min\.js/i.test(r.name)).slice(-120).map(r=>({url:r.name.slice(0,240),durationMs:+r.duration.toFixed(1),transferBytes:r.transferSize||0,decodedBodyBytes:r.decodedBodySize||0}))||[];
 return {botMode:{mapAuthoring:MAP_EDIT_MODE,enabled:BOT_SYSTEM_ENABLED,activeBotCount:state.bots.length,botModelsLoaded:!!humanBotAssets,botAssetsLoadSkipped:!BOT_SYSTEM_ENABLED,botAIEnabled:BOT_SYSTEM_ENABLED,botVisualsEnabled:false,botMeshesRendered:false},mapStats:window.__SOLO_MAP_STATS__||null,textureAudit:{count:textureInventory.length,gpuTextureCount:new Set(scene.textures.map(t=>t.getInternalTexture?.()).filter(Boolean)).size,loaded:textureInventory.filter(t=>t.ready).length,notReady:textureInventory.filter(t=>!t.ready).map(t=>t.name),estimatedBytes:Array.from(new Set(scene.textures.map(t=>t.getInternalTexture?.()).filter(Boolean))).reduce((sum,t)=>{const width=t.width||t.baseWidth||0,height=t.height||t.baseHeight||0;return sum+Math.round(width*height*4*(t.generateMipMaps?1.34:1));},0),duplicateUrls:Array.from(duplicateTextureUrls.entries()).filter(([,count])=>count>1).map(([url,count])=>({url,count})),scannedPbrLoad:window.__SOLO_TEXTURE_AUDIT__||null,inventory:textureInventory},resourceAudit:{tracked:resourceInventory.length,requests:resourceInventory},surfaceAudit:window.__SOLO_MAP_STATS__?.surfaceAudit||null,scene:{meshCount:scene.meshes.length,materialCount:scene.materials.length,textureCount:scene.textures.length},materialUsage:Array.from(materials,([name,v])=>({name,count:v.count,properties:v.example})).sort((a,b)=>b.count-a.count),meshNameGroups:meshKinds,meshSamples,truncatedMeshes:Math.max(0,scene.meshes.length-meshSamples.length)};
}
function collectPerformanceAudit(){
 const samples=state.performanceSamples||[],sorted=samples.map(item=>item.ms).filter(Number.isFinite).sort((a,b)=>a-b);
 const percentile=p=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))]:null;
 const sum=sorted.reduce((total,value)=>total+value,0),first=samples[0]?.at,last=samples[samples.length-1]?.at;
 let activeMeshes=null;try{activeMeshes=scene.getActiveMeshes?.().length??null;}catch{}
 const sceneCounter=name=>{try{const value=sceneInstrumentation?.[name+'Counter']?.current;return Number.isFinite(value)?+value.toFixed(3):null;}catch{return null;}};
 let gpuFrameTimeMs=null;try{const value=engineInstrumentation?.gpuFrameTimeCounter?.current;gpuFrameTimeMs=Number.isFinite(value)&&value>0?+value.toFixed(3):null;}catch{}
 return {sampleCount:sorted.length,sampleWindowMs:Number.isFinite(first)&&Number.isFinite(last)?Math.max(0,last-first):0,
  averageFps:sum>0?+(1000/(sum/Math.max(1,sorted.length))).toFixed(2):null,frameTimeP50Ms:percentile(.50),frameTimeP95Ms:percentile(.95),frameTimeP99Ms:percentile(.99),
  onePercentLowFps:percentile(.99)>0?+(1000/percentile(.99)).toFixed(2):null,currentHudFps:state.fps,lastTwoSecondP95Ms:state.lastP95||null,renderScale:state.scale,
  devicePixelRatio:window.devicePixelRatio||1,viewport:{width:window.innerWidth,height:window.innerHeight},canvasCss:{width:canvas.clientWidth,height:canvas.clientHeight,aspectRatio:canvas.clientHeight?+(canvas.clientWidth/canvas.clientHeight).toFixed(4):null},renderTarget:{width:engine.getRenderWidth(),height:engine.getRenderHeight(),aspectRatio:engine.getRenderHeight()?+(engine.getRenderWidth()/engine.getRenderHeight()).toFixed(4):null},
  canvas:{width:canvas.width,height:canvas.height},hardwareScaling:engine.getHardwareScalingLevel?.()??null,activeMeshes,totalMeshes:scene.meshes.length,
  instrumentation:{renderCpuWallMs:+(state.lastRenderMs||0).toFixed(3),updateCpuWallMs:+(state.lastUpdateMs||0).toFixed(3),drawCalls:sceneCounter('drawCalls'),sceneFrameMs:sceneCounter('frameTime'),sceneRenderMs:sceneCounter('renderTime'),activeMeshEvaluationMs:sceneCounter('activeMeshesEvaluationTime'),renderTargetsMs:sceneCounter('renderTargetsRenderTime'),particlesRenderMs:sceneCounter('particlesRenderTime'),gpuFrameTimeMs,gpuTimerAvailable:gpuFrameTimeMs!==null,renderPixelRatio,targetFrameMs:mobile?25:16.7,antialias:!mobile,sceneIndexMode:WG2_SCENE_INDEX_MODE}};
}
let mapWalkSamples=[],mapWalkSampleAt=0;
function sampleBotWalkLocations(now){
 if(now-mapWalkSampleAt<2200)return;
 mapWalkSampleAt=now;
 for(const bot of state.bots){
  if(!bot.alive||!bot.root||bot.root.isDisposed?.())continue;
  const p=bot.root.position;
  mapWalkSamples.push({x:+p.x.toFixed(2),z:+p.z.toFixed(2),botId:bot.id,team:bot.team,t:Date.now(),source:'observed-bot-position'});
 }
 if(mapWalkSamples.length>900)mapWalkSamples=mapWalkSamples.slice(-900);
}
function readManualCameraLayoutForCapture(){
 let data=null;
 try{data=JSON.parse(localStorage.getItem(MANUAL_CAMERA_STORAGE_KEY)||'null');}catch{}
 const raw=Array.isArray(data)?data:(Array.isArray(data?.slots)?data.slots:[]);
 const slots=Array(30).fill(null);
 for(const item of raw){
  const id=Number(item?.id);if(!Number.isInteger(id)||id<1||id>30)continue;
  if(item.skipped){slots[id-1]={id,skipped:true};continue;}
  if([item.x,item.y,item.z,item.yaw,item.pitch].every(Number.isFinite))slots[id-1]={id,x:item.x,y:item.y,z:item.z,yaw:item.yaw,pitch:item.pitch,updatedAt:item.updatedAt||null};
 }
 return slots.some(Boolean)?slots:null;
}
function chooseMapSnapshotPoints(){
 const bounds=getMapOverviewBounds(),grid=buildMapSnapshotGrid(bounds,mapWalkSamples),manual=readManualCameraLayoutForCapture();
 if(!manual)return grid;
 return grid.map((point,index)=>{
  const slot=manual[index];
  return slot&&!slot.skipped?{...point,x:slot.x,z:slot.z,index:index+1,manualCamera:true}:{...point,index:index+1,manualSkipped:!!slot?.skipped};
 });
}
function isMapReportCaptureOccluder(mesh){
 let parent=mesh?.parent;
 while(parent){if(String(parent.name||'').startsWith('WG2 imported source '))return false;parent=parent.parent;}
 return true;
}
let mapReportOccluderCacheScene=null,mapReportOccluderCache=[];
function getMapReportOccluders(){
 if(mapReportOccluderCacheScene===scene)return mapReportOccluderCache;
 mapReportOccluderCacheScene=scene;mapReportOccluderCache=[];
 for(const mesh of scene.meshes){
  const name=String(mesh?.name||'');
  if(!mesh||mesh.isDisposed?.()||mesh.infiniteDistance||mesh.isDescendantOf?.(camera)||!isMapReportCaptureOccluder(mesh)||mesh.getTotalVertices?.()<=0||/ground|road|asphalt|sidewalk|pavement|floor|foundation|puddle|water|decal|rain|sky|atmosphere|reflection|ripple|weapon|viewmodel|soldier|bot|particle/i.test(name))continue;
  try{mesh.computeWorldMatrix(true);mapReportOccluderCache.push({mesh,bounds:mesh.getBoundingInfo().boundingBox});}catch{}
 }
 return mapReportOccluderCache;
}
let mapAuditYieldCount=0,mapAuditLastYieldAt=0,mapAuditMaxFrameGapMs=0,mapAuditFrameStalls=0;
const yieldMapAuditTurn=()=>{const now=performance.now(),gap=mapAuditLastYieldAt?now-mapAuditLastYieldAt:0;mapAuditLastYieldAt=now;mapAuditYieldCount++;mapAuditMaxFrameGapMs=Math.max(mapAuditMaxFrameGapMs,gap);if(gap>100)mapAuditFrameStalls++;return new Promise(resolve=>setTimeout(resolve,0));};
async function isMapReportCameraPositionClear(x,z){
 const eyeY=1.72,occluders=getMapReportOccluders();
 for(let itemIndex=0;itemIndex<occluders.length;itemIndex++){
  if(itemIndex>0&&itemIndex%12===0)await yieldMapAuditTurn();
  const item=occluders[itemIndex],mesh=item.mesh,box=item.bounds;
  if(mesh.isDisposed?.()||!mesh.isVisible||mesh.visibility===0)continue;
  const min=box.minimumWorld,max=box.maximumWorld;
  if(x<min.x-.08||x>max.x+.08||z<min.z-.08||z>max.z+.08||eyeY<min.y-.08||eyeY>max.y+.08)continue;
  let directionsHit=0;
  for(const direction of MAP_SNAPSHOT_DIRECTIONS){
   const ray=new BABYLON.Ray(new BABYLON.Vector3(x,eyeY,z),new BABYLON.Vector3(direction.x,0,direction.z),8);
   try{const hit=mesh.intersects(ray,false);if(hit?.hit&&Number.isFinite(hit.distance)&&hit.distance<8){directionsHit++;if(hit.distance<1.15)return false;}}catch{}
  }
  if(directionsHit===4)return false;
 }
 return true;
}
async function findMapReportCameraPosition(point,bounds,index){
 const zone=getMapSnapshotZoneBounds(point,bounds),margin=.72;
 const inside=(x,z)=>x>Math.max(bounds.minX+1,zone.minX+margin)&&x<Math.min(bounds.maxX-1,zone.maxX-margin)&&z>Math.max(bounds.minZ+1,zone.minZ+margin)&&z<Math.min(bounds.maxZ-1,zone.maxZ-margin);
 const candidates=[{x:point.x,z:point.z}];
 for(const radius of [2.5,5,7.5,10,11.5])for(let step=0;step<16;step++){const angle=step*Math.PI/8+index*.071;candidates.push({x:point.x+Math.cos(angle)*radius,z:point.z+Math.sin(angle)*radius});}
 const clear=[];
 for(let i=0;i<candidates.length;i++){const candidate=candidates[i];if(inside(candidate.x,candidate.z)&&await isMapReportCameraPositionClear(candidate.x,candidate.z))clear.push(candidate);if(i%8===7)await yieldMapAuditTurn();}
 return selectMapSnapshotCameraPosition(point,clear,bounds,11.5);
}
async function measureMapReportViewClearance(position,direction){
 const origin={x:position.x,y:1.72,z:position.z},ray=new BABYLON.Ray(new BABYLON.Vector3(origin.x,origin.y,origin.z),new BABYLON.Vector3(direction.x,0,direction.z),90);
 let nearest=90;const occluders=getMapReportOccluders();
 for(let itemIndex=0;itemIndex<occluders.length;itemIndex++){
  if(itemIndex>0&&itemIndex%16===0)await yieldMapAuditTurn();
  const item=occluders[itemIndex],mesh=item.mesh,box=item.bounds;
  if(mesh.isDisposed?.()||!mesh.isEnabled?.()||!mesh.isVisible||mesh.visibility===0)continue;
  const min=box.minimumWorld,max=box.maximumWorld;
  const broadDistance=measureRayAabbDistance(origin,{x:direction.x,y:0,z:direction.z},{minX:min.x,maxX:max.x,minY:min.y,maxY:max.y,minZ:min.z,maxZ:max.z},nearest);
  if(broadDistance===null||broadDistance>=nearest)continue;
  try{mesh.computeWorldMatrix(true);const hit=mesh.intersects(ray,false);if(hit?.hit&&Number.isFinite(hit.distance)&&hit.distance>.25)nearest=Math.min(nearest,hit.distance);}catch{}
 }
 return nearest;
}
async function measureMapReportViewConeClearance(position,direction){
 let nearest=90;
 for(const angle of [-.35,0,.35]){
  const co=Math.cos(angle),si=Math.sin(angle),rayDirection={x:direction.x*co+direction.z*si,z:direction.z*co-direction.x*si};
  nearest=Math.min(nearest,await measureMapReportViewClearance(position,rayDirection));
 }
 return nearest;
}
async function findMapReportCameraPose(point,bounds,index){
 const directions=MAP_SNAPSHOT_DIRECTIONS_8,preferred=(index*3+Math.floor(index/5))%directions.length,zone=getMapSnapshotZoneBounds(point,bounds),margin=.72;
 const inside=(x,z)=>x>Math.max(bounds.minX+1,zone.minX+margin)&&x<Math.min(bounds.maxX-1,zone.maxX-margin)&&z>Math.max(bounds.minZ+1,zone.minZ+margin)&&z<Math.min(bounds.maxZ-1,zone.maxZ-margin);
 const inspect=async position=>{
  if(!inside(position.x,position.z)||!await isMapReportCameraPositionClear(position.x,position.z))return null;
  const clearances=[];for(const direction of directions)clearances.push(await measureMapReportViewClearance(position,direction));
  const orientation=chooseMapSnapshotDirection(clearances,preferred,18,2.2);if(!orientation)return null;
  const viewConeClearanceMeters=await measureMapReportViewConeClearance(position,orientation.direction);if(viewConeClearanceMeters<10)return null;
  const offsetMeters=Math.hypot(position.x-point.x,position.z-point.z);
  return {position,direction:orientation.direction,clearanceMeters:orientation.forwardClearanceMeters,sideClearanceMeters:orientation.sideClearanceMeters,viewConeClearanceMeters,score:orientation.score-offsetMeters*.8,offsetMeters,positionClear:true,accepted:true};
 };
 const base=await inspect({x:point.x,z:point.z});let best=base,candidateIndex=0;
 for(const radius of [2.5,5,7.5,10,11.5])for(let step=0;step<16;step++){
  const angle=step*Math.PI/8+index*.071,pose=await inspect({x:point.x+Math.cos(angle)*radius,z:point.z+Math.sin(angle)*radius});
  if(pose&&(!best||pose.score>best.score))best=pose;
  if(++candidateIndex%2===0)await yieldMapAuditTurn();
 }
 if(best)return best;
 const fallback=await findMapReportCameraPosition(point,bounds,index);
 return {position:{x:fallback.x,z:fallback.z},direction:directions[preferred],clearanceMeters:0,sideClearanceMeters:0,score:-Infinity,offsetMeters:fallback.offsetMeters,positionClear:false,accepted:false,reason:fallback.reason||'no-safe-street-facing-pose-in-zone'};
}
async function captureMapAreaContactSheet(points,onProgress=()=>{}){
 const tileWidth=320,tileHeight=180,columns=5,rows=6,width=tileWidth*columns,height=tileHeight*rows;
 const bounds=getMapOverviewBounds(),manualSlots=readManualCameraLayoutForCapture(),manualMode=!!manualSlots;
 if(manualMode){
  const missing=manualSlots.map((slot,index)=>slot?null:index+1).filter(Boolean);
  if(missing.length)throw new Error('Сначала установи или пропусти номера камер: '+missing.map(n=>'№'+n).join(', ')+'. Зелёные круги не обязательны.');
  if(points.length!==30)throw new Error('Для ручной конфигурации требуется 30 пронумерованных слотов.');
 }else validateMapSnapshotPoints(points,bounds);
 const create=BABYLON.Tools?.CreateScreenshotUsingRenderTargetAsync;
 if(typeof create!=='function')throw new Error('Babylon render-target screenshot API unavailable');
 const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
 const ctx=sheet.getContext('2d');if(!ctx)throw new Error('Не удалось создать холст контактного листа');
 mapAuditYieldCount=0;mapAuditLastYieldAt=performance.now();mapAuditMaxFrameGapMs=0;mapAuditFrameStalls=0;
 const tiles=[],images=[],captureMetrics={startedAt:performance.now(),cameraPoseMs:0,screenshotMs:0,imageDecodeMs:0,yieldCount:0,frameStalls:0,maxFrameGapMs:0};
 for(let i=0;i<points.length;i++){
  const point=points[i],slot=manualMode?manualSlots[i]:null,col=i%columns,row=Math.floor(i/columns),x=col*tileWidth,y=row*tileHeight;
  if(manualMode&&slot.skipped){
   ctx.fillStyle='#111b20';ctx.fillRect(x,y,tileWidth,tileHeight);
   ctx.strokeStyle='#5d7868';ctx.lineWidth=1;ctx.strokeRect(x+5,y+5,tileWidth-10,tileHeight-10);
   ctx.fillStyle='#e7f2e9';ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText('#'+String(i+1).padStart(2,'0')+' · КАМЕРА ПРОПУЩЕНА',x+tileWidth/2,y+tileHeight/2);
   tiles.push({index:i+1,skipped:true,userSkipped:true,world:{x:+point.x.toFixed(2),z:+point.z.toFixed(2)},tile:{x,y,width:tileWidth,height:tileHeight},capture:'user-skipped-slot'});
   onProgress(i+1,points.length);
   await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
   continue;
  }
  let pose,position,dx,dz,pitch=0,yaw=0;
  if(manualMode){
   position={x:slot.x,y:slot.y,z:slot.z};yaw=slot.yaw;pitch=slot.pitch;
   dx=Math.sin(yaw);dz=Math.cos(yaw);
   pose={position,direction:{x:dx,z:dz},manualApproved:true,accepted:true,positionClear:null,clearanceMeters:null,sideClearanceMeters:null,viewConeClearanceMeters:null,offsetMeters:0};
  }else{
   const poseStarted=performance.now();pose=await findMapReportCameraPose(point,bounds,i);captureMetrics.cameraPoseMs+=performance.now()-poseStarted;
   if(!pose.positionClear||!pose.accepted||pose.clearanceMeters<18||pose.sideClearanceMeters<2.2||pose.viewConeClearanceMeters<10)throw new Error('Зона '+(i+1)+': безопасный уличный ракурс не найден внутри собственной ячейки; кадр не будет выдан как успешный.');
   position=pose.position;dx=pose.direction.x;dz=pose.direction.z;
  }
  const eyeY=manualMode?position.y:1.72;
  const origin=new BABYLON.Vector3(position.x,eyeY,position.z);
  const viewCamera=new BABYLON.FreeCamera('map-zone-capture-'+String(i+1).padStart(2,'0'),origin,scene);
  viewCamera.fov=.88;viewCamera.minZ=.12;viewCamera.maxZ=150;
  if(manualMode)viewCamera.rotation.set(pitch,yaw,0);
  else viewCamera.setTarget(origin.add(new BABYLON.Vector3(dx*28,-.15,dz*28)));
  viewCamera.computeWorldMatrix(true);
  scene.metadata=scene.metadata||{};scene.metadata.wg2CaptureCamera=viewCamera;
  let base64=null,lastError=null;
  try{
   for(let attempt=1;attempt<=3&&!base64;attempt++){
    let timer;
    try{
     const screenshotStarted=performance.now(),render=renderWithoutSkyAtmosphere(()=>create(engine,viewCamera,{width:960,height:540},'image/jpeg'));
     const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Камера №'+(i+1)+' превысила лимит 9 секунд')),9000);});
     const url=await Promise.race([render,timeout]);
     if(!url?.startsWith('data:image/jpeg;base64,')||url.length<12000)throw new Error('Пустой JPEG для камеры №'+(i+1));
     base64=url.split(',')[1];captureMetrics.screenshotMs+=performance.now()-screenshotStarted;
    }catch(error){lastError=error;if(attempt<3)await new Promise(resolve=>setTimeout(resolve,300*attempt));}
    finally{clearTimeout(timer);}
   }
   if(!base64)throw new Error('Не удалось снять камеру №'+(i+1)+' после 3 попыток: '+String(lastError?.message||lastError));
  }finally{if(scene.metadata)scene.metadata.wg2CaptureCamera=null;try{viewCamera.dispose()}catch{}}
  const decodeStarted=performance.now(),source=new Image();
  await new Promise((resolve,reject)=>{source.onload=resolve;source.onerror=()=>reject(new Error('Не удалось декодировать JPEG камеры №'+(i+1)));source.src='data:image/jpeg;base64,'+base64;});captureMetrics.imageDecodeMs+=performance.now()-decodeStarted;
  ctx.drawImage(source,x,y,tileWidth,tileHeight);
  ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect(x+5,y+5,120,22);
  ctx.fillStyle='#fff';ctx.font='bold 13px sans-serif';ctx.textAlign='left';ctx.textBaseline='alphabetic';
  ctx.fillText('#'+String(i+1).padStart(2,'0')+(manualMode?'  MANUAL VIEW':'  GROUND VIEW'),x+10,y+21);
  const image={index:i+1,base64,width:960,height:540,world:{x:+point.x.toFixed(2),z:+point.z.toFixed(2)},camera:{x:+position.x.toFixed(2),y:+eyeY.toFixed(2),z:+position.z.toFixed(2),direction:{x:+dx.toFixed(3),z:+dz.toFixed(3)},yaw:manualMode?+yaw.toFixed(4):null,pitch:manualMode?+pitch.toFixed(4):null,manual:manualMode,manualApproved:manualMode,clearanceMeters:manualMode?null:+pose.clearanceMeters.toFixed(1),sideClearanceMeters:manualMode?null:+pose.sideClearanceMeters.toFixed(1),viewConeClearanceMeters:manualMode?null:+pose.viewConeClearanceMeters.toFixed(1),offsetMeters:manualMode?null:+pose.offsetMeters.toFixed(2),positionClear:manualMode?null:!!pose.positionClear}};
  images.push(image);
  tiles.push({index:i+1,world:image.world,camera:image.camera,tile:{x,y,width:tileWidth,height:tileHeight},capture:manualMode?'user-approved-exact-camera-pose':'independent-ground-level-render-target'});
  onProgress(i+1,points.length);
  const frameYieldStarted=performance.now();await new Promise(resolve=>requestAnimationFrame(()=>resolve()));captureMetrics.yieldCount++;const frameGap=performance.now()-frameYieldStarted;captureMetrics.maxFrameGapMs=Math.max(captureMetrics.maxFrameGapMs,frameGap);if(frameGap>100)captureMetrics.frameStalls++;
 }
 captureMetrics.totalWallMs=performance.now()-captureMetrics.startedAt;captureMetrics.yieldCount+=mapAuditYieldCount;captureMetrics.frameStalls=mapAuditFrameStalls;captureMetrics.maxFrameGapMs=Math.max(captureMetrics.maxFrameGapMs,mapAuditMaxFrameGapMs);delete captureMetrics.startedAt;
 const data=sheet.toDataURL('image/jpeg',.88);
 if(!data.startsWith('data:image/jpeg;base64,')||data.length<10000)throw new Error('Контактный лист 30 камер пуст');
 const skipped=tiles.filter(tile=>tile.skipped).length;
 const cameraAudit=manualMode
  ?{total:30,configured:images.length,userSelected:images.length,skipped,manual:true,zoneValidation:'not-applied-user-selected-camera-positions-and-directions'}
  :{total:images.length,accepted:images.filter(image=>image.camera.positionClear&&image.camera.clearanceMeters>=18&&image.camera.sideClearanceMeters>=2.2&&image.camera.viewConeClearanceMeters>=10).length,positionClear:images.filter(image=>image.camera.positionClear).length,fallbackAtZoneOrigin:images.filter(image=>!image.camera.positionClear).length,invalidPoses:images.filter(image=>!image.camera.positionClear||image.camera.clearanceMeters<18||image.camera.sideClearanceMeters<2.2||image.camera.viewConeClearanceMeters<10).length,minForwardClearanceMeters:Math.min(...images.map(image=>image.camera.clearanceMeters)),minSideClearanceMeters:Math.min(...images.map(image=>image.camera.sideClearanceMeters)),minViewConeClearanceMeters:Math.min(...images.map(image=>image.camera.viewConeClearanceMeters)),maxOffsetMeters:Math.max(0,...images.map(image=>image.camera.offsetMeters)),manual:false};
 return {base64:data.split(',')[1],width,height,columns,rows,tileWidth,tileHeight,tiles,images,cameraAudit,captureMetrics,manualCameraLayout:manualMode,skippedSnapshots:skipped,method:manualMode?'30-numbered-user-positioned-camera-slots':'30-independent-ground-level-render-target-captures',cameraOrientation:manualMode?'exact-saved-user-yaw-and-pitch':'world-aabb-and-triangle-raycast-8-direction-zone-locked'};
}
async function captureBotCameraViews(maxViews=3){
 const candidates=state.bots.filter(bot=>bot?.alive&&bot.root&&!bot.root.isDisposed?.()&&bot.root.position);
 if(!candidates.length)return [];
 const selected=[];
 for(let i=0;i<Math.min(maxViews,candidates.length);i++){
  const index=Math.round(i*(candidates.length-1)/Math.max(1,Math.min(maxViews,candidates.length)-1));
  const bot=candidates[index];if(bot&&!selected.some(x=>x.id===bot.id))selected.push(bot);
 }
 const results=[];
 for(const bot of selected){
  const root=bot.root,pos=root.position,yaw=Number(root.rotation?.y)||0;
  const origin=new BABYLON.Vector3(pos.x,pos.y+1.55,pos.z);
  const forward=new BABYLON.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const viewCamera=new BABYLON.FreeCamera('bot-view-capture-'+bot.id,origin,scene);
  viewCamera.fov=0.95;viewCamera.minZ=.08;viewCamera.maxZ=110;
  viewCamera.setTarget(origin.add(forward.scale(12)).add(new BABYLON.Vector3(0,.05,0)));
  viewCamera.computeWorldMatrix(true);
  try{
   const render=renderWithoutSkyAtmosphere(()=>BABYLON.Tools.CreateScreenshotUsingRenderTargetAsync(engine,viewCamera,{width:640,height:360},'image/png'));
   let timer;const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Тайм-аут POV-снимка бота '+bot.id)),6000);});
   let url;try{url=await Promise.race([render,timeout]);}finally{clearTimeout(timer);}
   if(!url?.startsWith('data:image/png;base64,'))throw new Error('Пустой POV-снимок бота '+bot.id);
   results.push({botId:bot.id,team:bot.team,world:{x:+pos.x.toFixed(2),y:+pos.y.toFixed(2),z:+pos.z.toFixed(2)},yaw:+yaw.toFixed(3),width:640,height:360,base64:url.split(',')[1]});
  }catch(error){console.warn('Bot POV capture skipped; map report continues',error);try{gameLogEvent('bot-camera-capture-skipped',{botId:bot.id,reason:String(error?.message||error)});}catch{}}
  finally{try{viewCamera.dispose()}catch{}}
 }
 return results;
}
function setMapOverviewStatus(message,state='info'){
 const status=$('mapOverviewStatus');
 if(status){status.textContent=message;status.dataset.state=state;}
 const btn=$('mapOverviewQuick');
 if(btn)btn.setAttribute('aria-busy',state==='working'?'true':'false');
}
async function paintMapOverviewStatus(btn,label,message,state='working'){
 btn.textContent=label;setMapOverviewStatus(message,state);
 await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
}
async function verifyMapReportGitHubAccess(token){
 if(navigator.onLine===false)throw new Error('Нет подключения к сети. Снимки не запускались.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('https://api.github.com/repos/desdesyo/CSS-Bot-Community/branches/'+encodeURIComponent(GAME_LOG_BRANCH),{method:'GET',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'},signal:controller.signal});
  if(response.status===401||response.status===403){try{localStorage.removeItem('solo_github_log_token')}catch{}throw new Error('GitHub не подтвердил доступ к репозиторию/ветке. Токен недействителен или не имеет доступа.');}
  if(!response.ok)throw new Error('Проверка GitHub завершилась HTTP '+response.status+'. Снимки не запускались.');
  return true;
 }finally{clearTimeout(timer);}
}
async function submitMapOverviewReport(trigger='map'){
 const btn=$('mapOverviewQuick'),issueBtn=$('issueQuick');
 if(issueReportBusy){setMapOverviewStatus('Другой отчёт уже выполняется. Дождись завершения.','warning');return;}
 // Map capture and gameplay recording have independent lifecycles.
 issueReportBusy=true;
 if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true');}
 if(issueBtn){issueBtn.disabled=true;issueBtn.title='Отчёт 30 снимков формируется.';}
 let uploaded=[],token=savedGameplayToken();
 try{
  if(!token){token=prompt('Для отправки визуального отчёта нужен Fine-grained GitHub token для desdesyo/CSS-Bot-Community с Contents: Read and write.');if(!token)throw new Error('Отправка отменена: GitHub token не введён.');token=token.trim();if(!token)throw new Error('GitHub token пуст.');try{localStorage.setItem('solo_github_log_token',token)}catch{throw new Error('Не удалось сохранить GitHub token.');}}
  await paintMapOverviewStatus(btn,'ПРОВЕРКА GITHUB…','Проверяю права GitHub до начала съёмки…');
  await verifyMapReportGitHubAccess(token);
  await paintMapOverviewStatus(btn,'СЕТКА 5×6…','Этап 1/5: проверяю 30 независимых зон карты…');
  const manualLayout=readManualCameraLayoutForCapture(),manualMode=!!manualLayout;
  if(manualMode){
   const missing=manualLayout.map((slot,index)=>slot?null:index+1).filter(Boolean);
   if(missing.length)throw new Error('Сначала установи или пропусти номера камер: '+missing.map(n=>'№'+n).join(', ')+'. Зелёные круги не обязательны.');
  }
  const points=chooseMapSnapshotPoints();if(!manualMode)validateMapSnapshotPoints(points,getMapOverviewBounds());
  await paintMapOverviewStatus(btn,'СНИМКИ 0/30…',manualMode?'Этап 2/5: снимаю сохранённые вручную камеры. Пропущенные номера останутся пустыми.':'Этап 2/5: снимаю 30 отдельных кадров с высоты человеческого роста. Вид сверху исключён.');
  mapAuditCapturing=true;
  const mapReportStartedAt=performance.now();
  scene.render();
  const visible=scene.getActiveMeshes?.(),visibleList=visible?.data?.slice?.(0,visible.length)||[];
  const visibleWorldMeshes=visibleList.filter(mesh=>mesh&&mesh!==state.playerHitbox&&mesh.isEnabled?.()&&mesh.isVisible&&mesh.getTotalVertices?.()>0).length;
  if(visibleWorldMeshes<1)throw new Error('Отчёт отменён: карта не отрисовывает мировые объекты. Пустые кадры не будут отправлены.');
  const contactSheet=await captureMapAreaContactSheet(points,(done,total)=>{
   if(btn)btn.textContent='СНИМКИ '+done+'/'+total+'…';
   setMapOverviewStatus('Этап 2/5: отдельные ракурсы с уровня улицы — '+done+'/'+total+'.','working');
  });
  if(contactSheet.tiles.length!==30||contactSheet.images.length+contactSheet.skippedSnapshots!==30)throw new Error('Съёмка неполная: учтено '+(contactSheet.images.length+contactSheet.skippedSnapshots)+'/30 камер.');
  const mapReportWallMs=performance.now()-mapReportStartedAt;
  await paintMapOverviewStatus(btn,'АУДИТ СЦЕНЫ…','Этап 3/5: проверяю геометрию, материалы, текстуры и объекты…');
  const visualAudit=collectMapVisualAudit();
  const stamp=new Date().toISOString().replace(/[:.]/g,'-'),id='map-ground-report-'+Date.now().toString(36);
  const atlasPath='logs/30/'+stamp+'-'+id+'-ground-views.jpg',jsonPath='logs/30/'+stamp+'-'+id+'.json';
  const captureDiagnostics={...contactSheet.captureMetrics,mapReportWallMs:+mapReportWallMs.toFixed(2),captureExcludedFromGameplayRecording:true};
  const imageRecords=contactSheet.images.map(image=>({index:image.index,path:'logs/30/'+stamp+'-'+id+'-zone-'+String(image.index).padStart(2,'0')+'.jpg',world:image.world,camera:image.camera,width:image.width,height:image.height,format:'image/jpeg',uploaded:false}));
  const report={
   app:'SOLO: Wet Ground',build:'2026-11-29-wg2-independent-audit-logger-r19',format:5,type:'map-ground-level-visual-audit',id,createdAt:new Date().toISOString(),
   purpose:manualMode?'Independent 30-view audit; gameplay logs are collected separately. Review the exact user-positioned and user-aimed numbered camera slots. User-skipped slots remain visibly marked; no advisory zone or automatic pose validation is applied. The top-down overview is excluded.':'Independent 30-view audit; gameplay logs are collected separately. Review 30 human-height street-level views across the map. The user explicitly excluded the top-down overview; no overhead capture is performed or uploaded.',
   pipeline:{version:6,expectedSnapshots:30,capturedSnapshots:contactSheet.images.length,skippedSnapshots:contactSheet.skippedSnapshots,uploadedSnapshots:0,stages:['github-preflight',manualMode?'manual-user-camera-layout':'grid-validation',manualMode?'exact-user-camera-poses':'zone-locked-camera-placement','30-numbered-camera-slots','scene-audit','linked-gameplay-performance-log','atomic-git-commit','automatic-jpeg-decode-workflow'],complete:false},
   capture:{metrics:captureDiagnostics,kind:manualMode?'user-positioned-numbered-camera-views':'ground-level-camera-views',format:'image/jpeg',heightAboveGround:manualMode?null:1.72,cameraCalibration:manualMode?{method:'exact-user-selected-position-and-direction',zoneLocked:false,automaticPositionValidation:false}:{method:'world-bounds-and-triangle-ray-clearance',testedAxes:8,targetHeight:1.57,maxOffsetMeters:11.5,minForwardClearanceMeters:18,minSideClearanceMeters:2.2,minViewConeClearanceMeters:10,zoneLocked:true},cameraAudit:contactSheet.cameraAudit,manualCameraLayout:contactSheet.manualCameraLayout,topDownRequested:false,topDownCaptured:false,topDownUploaded:false,excludedByUser:true},
   mapAreaAtlas:{kind:manualMode?'30-numbered-user-positioned-camera-slots':'30-independent-ground-level-camera-captures',format:'image/jpeg',width:contactSheet.width,height:contactSheet.height,columns:contactSheet.columns,rows:contactSheet.rows,tileWidth:contactSheet.tileWidth,tileHeight:contactSheet.tileHeight,tiles:contactSheet.tiles,imagePath:atlasPath,individualImages:imageRecords},
   botCameraViews:{kind:'disabled-by-design',requested:0,captured:0,selection:'bots and AI remain disabled'},
   game:{started:state.started,paused:state.paused??false,round:state.roundNumber,team:state.playerTeam,fps:state.fps,scale:state.scale},
  modelAudit:window.__SOLO_WG2_AUDIT__||null,visualAudit,performanceAudit:collectPerformanceAudit(),
   render:{engineWidth:engine.getRenderWidth(),engineHeight:engine.getRenderHeight(),canvasWidth:canvas.width,canvasHeight:canvas.height,canvasCssWidth:canvas.clientWidth,canvasCssHeight:canvas.clientHeight,hardwareScaling:engine.getHardwareScalingLevel(),devicePixelRatio,activeMeshes:scene.getActiveMeshes().length,totalMeshes:scene.meshes.length,sceneIndexMode:WG2_SCENE_INDEX_MODE,requestedSceneIndexMode:REQUESTED_SCENE_INDEX_MODE,resolutionPolicy:'preserve-native-mobile-scale-no-dynamic-downscale'}
  };
  // Bind each geometry audit row to the exact JPG produced by this same capture run.
  // Never retain a path from an older 30-view report.
  if(report.modelAudit?.viewRemediation){
   const currentImages=new Map(imageRecords.map(item=>[item.index,item.path]));
   const remediation=report.modelAudit.viewRemediation;
   remediation.sourceRunId=id;remediation.sourceReportPath=jsonPath;
   remediation.imageBinding='current-capture-manifest';
   remediation.results=(remediation.results||[]).map(item=>({...item,
    snapshot:currentImages.get(item.view)||null,
    snapshotUploaded:currentImages.has(item.view)
   }));
   remediation.snapshotBoundCount=remediation.results.filter(item=>item.snapshot).length;
   remediation.snapshotMissingViews=remediation.results.filter(item=>!item.snapshot).map(item=>item.view);
  }
  await paintMapOverviewStatus(btn,'ПОДГОТОВКА ПАКЕТА…','Этап 4/5: готовлю '+contactSheet.images.length+' JPEG, '+contactSheet.skippedSnapshots+' пропущенных слотов, контактный лист и манифест.');
  for(const record of imageRecords){record.uploaded=true;report.pipeline.uploadedSnapshots++;}
  report.mapAreaAtlas.uploaded=true;
  report.pipeline.complete=true;report.pipeline.completedAt=new Date().toISOString();
  report.pipeline.uploadedFiles=[...imageRecords.map(item=>item.path),atlasPath,jsonPath];
  const manifestContent=encodeGameplayLog(JSON.stringify(report));
  const batchFiles=[...contactSheet.images.map((image,index)=>({path:imageRecords[index].path,base64:image.base64})),{path:atlasPath,base64:contactSheet.base64},{path:jsonPath,base64:manifestContent}];
  await paintMapOverviewStatus(btn,'ОТПРАВКА 0/'+batchFiles.length+'…','Этап 5/5: загружаю '+batchFiles.length+' файлов в один commit. Декодер получит один запуск после публикации.');
  const batchResult=await uploadMapReportBatch(batchFiles,token,'Add complete 30-view ground-level visual audit '+id,(done,total,path)=>{
   if(btn)btn.textContent='ОТПРАВКА '+done+'/'+total+'…';
   setMapOverviewStatus('Этап 5/5: передача Git-blob '+done+'/'+total+' — '+path.split('/').pop()+'.','working');
  });
  uploaded.push(...batchFiles.map(file=>file.path));
  const jsonResult={commit:{sha:batchResult.commit}};
  const commit=jsonResult.commit?.sha||'ok';
  if(btn){btn.textContent='✓ 30/30 ГОТОВО';btn.title='30 ракурсов, контактный лист и манифест отправлены независимо от игровых логов.';}
  setMapOverviewStatus('ГОТОВО: 30/30 снимков. Игровые логи собираются отдельно. Commit '+String(commit).slice(0,10)+'.','success');
  alert('Отдельный отчёт 30 ракурсов отправлен в GitHub.\n30/30 снимков с уровня улицы\nКонтактный лист и JSON-манифест\n'+jsonPath+'\n'+atlasPath+'\nCommit: '+commit);
  await restoreFullscreenLandscapeAfterReport();
 }catch(error){
  console.error('Ground-level map report failed',error);
  if(btn){btn.textContent='↻ ПОВТОРИТЬ 30 СНИМКОВ';btn.title='Ошибка: '+error.message;}
  setMapOverviewStatus('НЕ ЗАВЕРШЕНО: '+String(error?.message||error).slice(0,160)+(uploaded.length?' Уже загружено: '+uploaded.length+' файл(а). Манифест полноты не опубликован.':''),'error');
  alert('Отчёт не завершён: '+error.message+(uploaded.length?'\nУже загружено: '+uploaded.length+' файлов.\nНеполный отчёт не помечен как готовый.':''));
 }finally{
  mapAuditCapturing=false;
  issueReportBusy=false;
  if(btn){btn.disabled=false;btn.setAttribute('aria-busy','false');}
  if(issueBtn){issueBtn.disabled=false;issueBtn.title='Отметить баг';}
 }
}
async function uploadMapReportBatch(files,token,message,onProgress=()=>{}){
 if(!Array.isArray(files)||!files.length)throw new Error('Пакет визуального отчёта пуст.');
 const api='https://api.github.com/repos/desdesyo/CSS-Bot-Community';
 const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
 const request=async(url,method='GET',body=null)=>{
  let lastError;
  for(let attempt=0;attempt<4;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
   try{
    const response=await fetch(url,{method,headers,body:body?JSON.stringify(body):undefined,signal:controller.signal});
    const result=await response.json().catch(()=>({}));
    if(response.ok)return result;
    if(response.status===401||response.status===403)throw new Error('GitHub отклонил токен или права ('+response.status+'). Требуется Contents: Read and write.');
    if(response.status!==408&&response.status!==429&&response.status<500)throw new Error('GitHub API HTTP '+response.status+': '+(result.message||'request rejected'));
    lastError=new Error(result.message||('GitHub временно недоступен: HTTP '+response.status));
   }catch(error){
    if(/отклонил токен|Contents: Read and write|GitHub API HTTP 4/.test(String(error?.message)))throw error;
    lastError=error;
   }finally{clearTimeout(timer);}
   if(attempt<3)await new Promise(resolve=>setTimeout(resolve,500*(2**attempt)));
  }
  throw lastError||new Error('GitHub API request failed');
 };
 // All 33 files (30 camera JPEGs, atlas, linked gameplay log, manifest) are committed atomically. One decoder workflow runs for the bundle.
 const blobs=new Array(files.length);let cursor=0,done=0;
 async function worker(){
  while(true){
   const index=cursor++;if(index>=files.length)return;
   const file=files[index];
   if(!file.path||typeof file.base64!=='string'||!file.base64.length)throw new Error('Пустой файл визуального отчёта: '+(file.path||index));
   const blob=await request(api+'/git/blobs','POST',{content:file.base64,encoding:'base64'});
   if(!blob.sha)throw new Error('GitHub не вернул SHA для '+file.path);
   blobs[index]={path:file.path,mode:'100644',type:'blob',sha:blob.sha};
   done++;onProgress(done,files.length,file.path);
  }
 }
 await Promise.all(Array.from({length:Math.min(3,files.length)},worker));
 // Read the branch head after blob uploads so the commit is based on the newest main.
 for(let commitAttempt=0;commitAttempt<3;commitAttempt++){
  const ref=await request(api+'/git/ref/heads/main'),parentSha=ref.object?.sha;
  if(!parentSha)throw new Error('Не удалось получить HEAD main для пакетной загрузки.');
  const parent=await request(api+'/git/commits/'+parentSha);
  if(!parent.tree?.sha)throw new Error('У HEAD main отсутствует Git tree.');
  const tree=await request(api+'/git/trees','POST',{base_tree:parent.tree.sha,tree:blobs});
  if(!tree.sha)throw new Error('GitHub не создал Git tree визуального отчёта.');
  const commit=await request(api+'/git/commits','POST',{message,tree:tree.sha,parents:[parentSha]});
  if(!commit.sha)throw new Error('GitHub не создал commit визуального отчёта.');
  try{
   const updated=await request(api+'/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
   if(updated.object?.sha&&updated.object.sha!==commit.sha)throw new Error('GitHub обновил main на неожиданный commit.');
   return {commit:commit.sha,files:files.length};
  }catch(error){
   if(commitAttempt===2||!/HTTP 409|HTTP 422|fast forward|reference update/i.test(String(error?.message)))throw error;
  }
 }
 throw new Error('Не удалось безопасно опубликовать пакет после трёх попыток.');

}
async function uploadIssueFile(path,content,message,token){
 try{return await uploadReportFile({apiUrl:'https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'},path,content,message,branch:GAME_LOG_BRANCH,retries:3,timeoutMs:20000});}
 catch(error){if(/отклонил токен|Contents: Read and write/.test(String(error?.message))){try{localStorage.removeItem('solo_github_log_token')}catch{}}throw error;}
}
async function submitIssueReport(){
 if(issueReportBusy){alert('Сейчас формируется другой отчёт. Дождись завершения обзора или отправки.');return;}
 const description=prompt('Что именно здесь не так? Например: невидимая стена, текстура, прозрачная стена, непроходимый проход. Можно оставить пустым.');
 if(description===null)return;
 // Request credentials while the click still has user activation. Mobile browsers may
 // suppress prompt() after an awaited screenshot operation.
 let token=savedGameplayToken();
 if(!token){token=prompt('Для отправки отчёта нужен Fine-grained GitHub token для desdesyo/CSS-Bot-Community с Contents: Read and write.');if(!token)return;token=token.trim();if(!token)return;try{localStorage.setItem('solo_github_log_token',token)}catch(e){alert('Не удалось сохранить токен');return}}
 const context=collectIssueSceneContext(),screenshot=await captureIssueScreenshot();
  // A bug marker must not trigger a second 1280x960 GPU render. Top-down and 30-zone
  // captures belong to the dedicated map-overview action, not the lightweight bug report.
  const mapCapture={base64:null,error:'Top-down capture skipped in bug report to keep the live render loop responsive.'};
  const stamp=new Date().toISOString().replace(/[:.]/g,'-'),id='issue-'+Date.now().toString(36);
  const topDownPath=null;
 const playingSamples=issuePerformanceRing.filter(s=>s.playing),perfValues=playingSamples.map(s=>s.frameMs),renderValues=playingSamples.map(s=>s.renderMs);const recentPerformance={samples:issuePerformanceRing.slice(-90),sampleCount:issuePerformanceRing.length,averageFrameMs:perfValues.length?+(perfValues.reduce((a,b)=>a+b,0)/perfValues.length).toFixed(2):null,averageRenderMs:renderValues.length?+(renderValues.reduce((a,b)=>a+b,0)/renderValues.length).toFixed(2):null,maxFrameMs:perfValues.length?Math.max(...perfValues):null,maxRenderMs:renderValues.length?Math.max(...renderValues):null,hitches50:perfValues.filter(v=>v>50).length,hitches100:perfValues.filter(v=>v>100).length};
 const report={app:'SOLO: Wet Ground',build:'2026-11-29-wg2-independent-audit-logger-r19',format:3,type:'player-marked-visual-or-world-issue',id,createdAt:new Date().toISOString(),description:description.trim(),userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},game:{started:state.started,paused:state.paused??false,roundTime:+state.roundTime.toFixed(2),kills:state.kills,fps:state.fps,scale:state.scale,round:state.roundNumber,team:state.playerTeam},context,recentEvents:issueEventRing.slice(-100),runtimeErrors:issueRuntimeErrors.slice(-20),recentPerformance,screenshot:{captured:!!screenshot,format:'image/png',path:screenshot?'logs/bugs/'+stamp+'-'+id+'.png':null,error:screenshot?null:'Canvas screenshot unavailable (WebGL buffer may not be preserved)'},topDownMapScreenshot:{captured:false,format:'image/png',path:null,error:mapCapture.error,worldBounds:null},recentGameplayLog:buildIssueLogAttachment({recording:gameLogRecording,session:gameLogSession,pageId:gameLogPageId,records:gameLogRecords,events:gameLogEvents,performance:{...gameLogPerf,frameMs:gameLogFrameMs,renderMs:gameLogRenderMs}})};
 issueReportBusy=true;const btn=$('issueQuick'),mapBtn=$('mapOverviewQuick');btn.disabled=true;btn.textContent='СБОР…';if(mapBtn){mapBtn.disabled=true;mapBtn.title='Сначала дождись завершения отчёта об ошибке.';setMapOverviewStatus('Собираю отчёт об ошибке. Обзор карты временно заблокирован.','working');}
 try{
  const jsonPath='logs/bugs/'+stamp+'-'+id+'.json';
  const jsonResult=await uploadIssueFile(jsonPath,encodeGameplayLog(JSON.stringify(report)),'Add player issue report '+id,token);
  let imagePath=null;
  if(screenshot){imagePath='logs/bugs/'+stamp+'-'+id+'.png';await uploadIssueFile(imagePath,screenshot,'Add screenshot for '+id,token)}
  if(gameLogRecording)gameLogEvent('issue-marker',{id,description:description.trim(),jsonPath,imagePath});
  btn.textContent='✓ ОТПРАВЛЕНО';btn.title='Отчёт отправлен в GitHub';
  alert('Отчёт отправлен в GitHub.\n'+jsonPath+(imagePath?'\n'+imagePath:'\nСнимок экрана не удалось получить; отправлен контекст сцены.')+'\nCommit: '+(jsonResult.commit?.sha||'ok'));await restoreFullscreenLandscapeAfterReport();
 }catch(error){console.error('Issue report upload failed',error);btn.textContent='↻ ПОВТОРИТЬ ОТЧЁТ';alert('Не удалось отправить отчёт: '+error.message)}
 finally{issueReportBusy=false;btn.disabled=false;if(mapBtn){mapBtn.disabled=false;mapBtn.title='Сделать снимок всей карты сверху и отправить визуальный отчёт';setMapOverviewStatus('Готов к сбору: общий вид, 30 зон и до 3 POV ботов.','info');}}
}

function toggleGameplayRecording(){if(gameLogUploading)return;if(gameLogRecording){gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();$('logsQuick').textContent='● ЛОГИ';$('logsQuick').title='Запись остановлена. Используй «Отправить в GitHub» для загрузки.';updateLogStatus();}else startGameplayLog();}
function handleGameplayLogs(){if(gameLogUploading)return;if(gameLogRecording||gameLogRecords.length||gameLogEvents.length){void stopAndUploadGameplayLog();return;}startGameplayLog();$('logsQuick').title='Запись идёт. Нажми ещё раз, чтобы остановить и отправить логи в GitHub.';}
function switchMenuMode(editMode){
 const url=new URL(location.href);
 if(editMode)url.searchParams.set('mode','edit');else url.searchParams.delete('mode');
 if(url.href!==location.href)location.assign(url.toString());
}
function showMenuTab(tab){for(const button of document.querySelectorAll('[data-menu-tab]'))button.classList.toggle('active',button.dataset.menuTab===tab);for(const pane of document.querySelectorAll('.menuPane'))pane.classList.toggle('active',pane.id==='pane-'+tab);if(tab==='logs')updateLogStatus();}
function loadMenuSettings(){try{const s=JSON.parse(localStorage.getItem('solo_menu_settings_v1')||'{}');state.lookSensitivity=Math.max(.5,Math.min(2.5,Number(s.sensitivity)||1));const fov=Math.max(65,Math.min(100,Number(s.fov)||80));$('lookSensitivity').value=state.lookSensitivity;$('fieldOfView').value=fov;$('showMinimap').checked=s.minimap!==false;$('lookSensitivityValue').textContent=state.lookSensitivity.toFixed(2)+'×';$('fieldOfViewValue').textContent=fov+'°';if(camera)camera.fov=fov*Math.PI/180;$('minimap').style.display=s.minimap===false?'none':'';}catch(e){}}
function saveMenuSettings(){const settings={sensitivity:Number($('lookSensitivity').value),fov:Number($('fieldOfView').value),minimap:$('showMinimap').checked};state.lookSensitivity=settings.sensitivity;$('lookSensitivityValue').textContent=settings.sensitivity.toFixed(2)+'×';$('fieldOfViewValue').textContent=settings.fov+'°';if(camera)camera.fov=settings.fov*Math.PI/180;$('minimap').style.display=settings.minimap?'':'none';try{localStorage.setItem('solo_menu_settings_v1',JSON.stringify(settings))}catch(e){}}
function installMenuControls(){installInputDiagnostics();const playMode=$('modePlay'),inspectMode=$('modeInspect');if(playMode){playMode.setAttribute('aria-pressed',String(!MAP_EDIT_MODE));playMode.addEventListener('click',()=>switchMenuMode(false));}if(inspectMode){inspectMode.setAttribute('aria-pressed',String(MAP_EDIT_MODE));inspectMode.addEventListener('click',()=>switchMenuMode(true));}const editButton=$('mapEditLaunch');if(editButton){editButton.textContent=MAP_EDIT_MODE?'ВЫЙТИ ИЗ РЕДАКТОРА':'РЕДАКТОР КАРТЫ · БЕЗ БОТОВ';editButton.addEventListener('click',()=>{const url=new URL(location.href);if(MAP_EDIT_MODE)url.searchParams.delete('mode');else url.searchParams.set('mode','edit');location.assign(url.toString());});}document.querySelectorAll('[data-menu-tab]').forEach(b=>b.addEventListener('click',()=>showMenuTab(b.dataset.menuTab)));$('lookSensitivity').addEventListener('input',saveMenuSettings);$('fieldOfView').addEventListener('input',saveMenuSettings);$('showMinimap').addEventListener('change',saveMenuSettings);$('logsStart').addEventListener('click',toggleGameplayRecording);$('logsDownload').addEventListener('click',downloadGameplayLog);$('logsUpload').addEventListener('click',()=>{if(gameLogRecording){gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();}void stopAndUploadGameplayLog();});loadMenuSettings();void restoreGameplayLog();updateLogStatus();}
window.addEventListener('error',e=>{const item={wall:new Date().toISOString(),type:'window-error',message:String(e.message||'').slice(0,500),source:String(e.filename||'').slice(-180),line:e.lineno||0,column:e.colno||0,stack:String(e.error?.stack||'').slice(0,1800)};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('window-error',item)});
window.addEventListener('unhandledrejection',e=>{const item={wall:new Date().toISOString(),type:'unhandled-rejection',reason:String(e.reason?.stack||e.reason).slice(0,1800)};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('unhandled-rejection',item)});
window.addEventListener('webglcontextlost',e=>{const item={wall:new Date().toISOString(),type:'webgl-context-lost'};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('webgl-context-lost',{status:'lost'})},true);
window.addEventListener('webglcontextrestored',()=>gameLogEvent('webgl-context-restored'),true);
window.addEventListener('gamepadconnected',e=>{state.gamepadIndex=e.gamepad?.index??null;state.gamepadId=e.gamepad?.id||null;setGamepadHudActive(true);gameLogEvent('gamepad-connected',{id:state.gamepadId,index:state.gamepadIndex,mapping:e.gamepad?.mapping||null,axes:e.gamepad?.axes?.length||0,buttons:e.gamepad?.buttons?.length||0});});
window.addEventListener('gamepaddisconnected',e=>{if(state.gamepadIndex===e.gamepad?.index){state.gamepadIndex=null;state.gamepadId=null;state.gamepadMove.x=state.gamepadMove.y=state.gamepadLook.x=state.gamepadLook.y=0;state.gamepadFire=false;if(state.fireInputSource==='gamepad-trigger'){state.firing=false;state.fireInputSource='';}}state.gamepadButtons=[];setGamepadHudActive(false);gameLogEvent('gamepad-disconnected',{id:e.gamepad?.id||null,index:e.gamepad?.index??null});});
document.addEventListener('visibilitychange',()=>gameLogEvent('visibility',{state:document.visibilityState}));

async function boot() {
  try {
    if(!window.BABYLON)throw new Error('Babylon.js CDN недоступен');
    const B=window.BABYLON;
    engine=new B.Engine(canvas,false,{preserveDrawingBuffer:false,stencil:false,antialias:false,powerPreference:'high-performance',audioEngine:false},false);
    installEngineViewportSync();applyRenderScale();syncEngineViewport('engine-created');
    scene=new B.Scene(engine);
    // Separate CPU scene phases from GPU execution. GPU time stays null when the
    // browser/device lacks a disjoint timer query extension; CPU wall time is not a GPU proxy.
    try{sceneInstrumentation=new B.SceneInstrumentation(scene);sceneInstrumentation.captureFrameTime=true;sceneInstrumentation.captureRenderTime=true;sceneInstrumentation.captureActiveMeshesEvaluationTime=true;sceneInstrumentation.captureRenderTargetsRenderTime=true;sceneInstrumentation.captureParticlesRenderTime=true;}catch(error){console.warn('[WG2] Scene instrumentation unavailable',error);}
    try{engineInstrumentation=new B.EngineInstrumentation(engine);engineInstrumentation.captureGPUFrameTime=true;}catch(error){console.warn('[WG2] GPU timer instrumentation unavailable',error);}
    scene.skipPointerMovePicking=true;scene.clearColor=new B.Color4(.055,.055,.105,1);scene.ambientColor=new B.Color3(.18,.16,.20);scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=mobile?.0017:.0020;scene.fogColor=new B.Color3(.25,.18,.15);
    scene.imageProcessingConfiguration.toneMappingEnabled=true;
    scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure=1.08;scene.imageProcessingConfiguration.contrast=1.16;
    const sunsetCurves=new B.ColorCurves();
    sunsetCurves.globalHue=20;sunsetCurves.globalDensity=8;sunsetCurves.globalSaturation=8;sunsetCurves.globalExposure=0;
    sunsetCurves.highlightsHue=28;sunsetCurves.highlightsDensity=34;sunsetCurves.highlightsSaturation=22;sunsetCurves.highlightsExposure=8;
    sunsetCurves.midtonesHue=24;sunsetCurves.midtonesDensity=10;sunsetCurves.midtonesSaturation=8;sunsetCurves.midtonesExposure=0;
    sunsetCurves.shadowsHue=220;sunsetCurves.shadowsDensity=22;sunsetCurves.shadowsSaturation=18;sunsetCurves.shadowsExposure=-4;
    scene.imageProcessingConfiguration.colorCurves=sunsetCurves;scene.imageProcessingConfiguration.colorCurvesEnabled=true;
    scene.imageProcessingConfiguration.vignetteEnabled=true;scene.imageProcessingConfiguration.vignetteWeight=.16;scene.imageProcessingConfiguration.vignetteColor=new B.Color4(.015,.02,.055,0);
    scene.environmentIntensity=mobile?.9:1.15;
    // Real image-based lighting supplies physically plausible highlights to wet stone,
    // glazing and metal while the hand-authored sky remains the visible atmosphere.
    let environmentReady=Promise.resolve('fallback');
    try {
      const fallbackEnvironment=B.CubeTexture.CreateFromPrefilteredData('https://assets.babylonjs.com/environments/environmentSpecular.env',scene);
      fallbackEnvironment.gammaSpace=false;
      scene.environmentTexture=fallbackEnvironment;
      scene.environmentIntensity=mobile?.62:.88;
      // Resolve the optional HDR before showing the playable scene. This prevents a
      // second lighting/IBL swap while the player is already moving through the map.
      if(B.HDRCubeTexture){
        environmentReady=new Promise(resolve=>{
          let settled=false;
          const timer=setTimeout(()=>{settled=true;resolve('fallback-timeout')},8000);
          let streetNightHdr=null;
          const finishFallback=()=>{if(settled)return;settled=true;clearTimeout(timer);resolve('fallback');};
          try{
            streetNightHdr=new B.HDRCubeTexture('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/cobblestone_street_night_1k.hdr',scene,mobile?64:128,false,true,false,true);
            streetNightHdr.onLoadObservable.addOnce(()=>{
              if(settled){streetNightHdr.dispose();return;}
              settled=true;clearTimeout(timer);
              streetNightHdr.rotationY=.42;
              scene.environmentTexture=streetNightHdr;
              scene.environmentIntensity=mobile?.52:.72;
              fallbackEnvironment.dispose();
              resolve('hdr');
            });
            streetNightHdr.onErrorObservable?.addOnce(finishFallback);
          }catch(error){finishFallback();console.warn('SOLO HDR environment unavailable; using fallback.',error);}
        });
      }
    } catch(environmentError) {
      console.warn('SOLO environment reflections unavailable; direct lighting remains active.',environmentError);
    }
    camera=new B.UniversalCamera('fps-camera',new B.Vector3(0,1.72,-41),scene);scene.activeCamera=camera;scene.activeCameras=null;camera.layerMask=0x0FFFFFFF;camera.minZ=.08;camera.maxZ=180;camera.fov=1.04;camera.inertia=0;camera.angularSensibility=2400;camera.speed=0;camera.inputs.clear();
    // The map owns the textured skybox. A second giant solid sphere caused the
    // false black-ceiling look and competed with the horizon gradient.
    const hemi=new B.HemisphericLight('warm dusk sky fill',new B.Vector3(0,1,0),scene);hemi.intensity=.78;hemi.diffuse=new B.Color3(.55,.43,.46);hemi.groundColor=new B.Color3(.12,.12,.19);
    const sun=new B.DirectionalLight('low orange setting sun',new B.Vector3(0,-.24,-.65),scene);sun.position=new B.Vector3(0,18,32);sun.diffuse=new B.Color3(1,.43,.19);sun.intensity=1.12;
    const cityFill=new B.DirectionalLight('distant city sky bounce — cool blue dusk',new B.Vector3(.55,-.22,-.3),scene);cityFill.diffuse=new B.Color3(.24,.32,.49);cityFill.intensity=.22;
    // Mobile WG2 never registers shadow casters or shadow receivers; do not allocate an unused 1024² shadow map.
    shadowGen=mobile?null:new B.ShadowGenerator(2048,sun);if(shadowGen){shadowGen.useBlurExponentialShadowMap=true;shadowGen.usePercentageCloserFiltering=true;shadowGen.blurKernel=22;shadowGen.bias=.0003;shadowGen.normalBias=.014;shadowGen.darkness=.22;}
    enemyMaterial=mat('enemy uniform','#596c64',.88);allyMaterial=mat('friendly uniform','#526a83',.88);
    setLoadProgress('Построение района WG 2.0…',12,'Создание городской сцены и загрузка локальных 3D-моделей…');
    const mapBuildStats=await buildWG2Map(B,scene,mobile,shadowGen,(progress)=>{
      if(progress.phase==='manifest')setLoadProgress('Построение района WG 2.0…',14,'Проверка каталога моделей…');
      else if(progress.phase==='model'){
        const pct=16+Math.round((progress.index-1)/Math.max(1,progress.total)*54);
        const label=progress.status==='loaded'?'Загружено':progress.status==='failed'?'Пропуск модели':'Загружается';
        setLoadProgress('Построение района WG 2.0…',pct,label+' 3D-модель '+progress.index+'/'+progress.total+': '+progress.id);
      }else if(progress.phase==='geometry')setLoadProgress('Построение геометрии района…',74,'Модели обработаны. Создание улиц, зданий, покрытий и освещения…');
      else if(progress.phase==='complete')setLoadProgress('Завершение сборки района…',91,'Подготовка коллизий, навигации и игровых объектов…');
    });window.__SOLO_MAP_STATS__=mapBuildStats;
    syncEngineViewport('map-built');
    window.__SOLO_SCENE_PROFILE__={mode:'baseline',requestedMode:REQUESTED_SCENE_INDEX_MODE,octreeEnabled:false,disabledReason:REQUESTED_SCENE_INDEX_MODE==='octree'?'disabled-after-zero-active-mesh-regression':null,rendererVersion:B.Engine.Version||null};
    // The fallback environment is already assigned; optional remote HDR must not block startup.
    void environmentReady.then(result=>{window.__SOLO_ENVIRONMENT_STATE__=result;gameLogEvent('environment-ready',{result});}).catch(error=>gameLogEvent('environment-load-error',{message:String(error?.message||error).slice(0,180)}));
    // GlowLayer performs an additional full-screen render/blur pass. The Redmi-class
    // mobile GPU is already fill/draw-call bound, so preserve emissive materials but
    // skip this expensive post-process on touch devices.
    const glowLayer=mobile?null:new B.GlowLayer('wet quarter emissive glow',scene,{blurKernelSize:32});
    if(glowLayer)glowLayer.intensity=.48;
    window.__SOLO_GLOW_LAYER__=glowLayer;
    state.playerHitbox=B.MeshBuilder.CreateCapsule('player-hitbox',{height:1.25,radius:.34,tessellation:8},scene);state.playerHitbox.visibility=.001;state.playerHitbox.isVisible=true;state.playerHitbox.alwaysSelectAsActiveMesh=true;state.playerHitbox.isPickable=true;state.playerHitbox.position.copyFrom(camera.position).addInPlace(new B.Vector3(0,-.38,0));
    collisionBoxes=scene.metadata?.soloCollisionBoxes||scene.meshes.filter(m=>m&&m.checkCollisions&&m.isEnabled()&&m.isVisible).map(m=>{m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;return {name:m.name,minX:b.minimumWorld.x,maxX:b.maximumWorld.x,minY:b.minimumWorld.y,maxY:b.maximumWorld.y,minZ:b.minimumWorld.z,maxZ:b.maximumWorld.z}});
    collisionIndex=buildCollisionSpatialIndex(collisionBoxes,8);navigationGrid=BOT_SYSTEM_ENABLED?buildNavigationGrid(collisionBoxes,.38,1.5):null;
    initMapEditor();if(!MAP_EDIT_MODE)restoreManualCameraSlots();
    playerSpawn=findSafePlayerSpawn([getPlayerSpawn(state.playerTeam)],collisionBoxes,.36,1.72,0)||getPlayerSpawn(state.playerTeam);
    camera.position.set(playerSpawn.x,1.72,playerSpawn.z);
    if(BOT_SYSTEM_ENABLED){
      $('loadState').textContent='Загрузка 3D-бойцов и анимаций…';
      humanBotAssets=await loadHumanBotAssets(B,scene);
      buildBots();
    }else{
      // Full bot shutdown: do not download models or create bot entities.
      humanBotAssets=null;state.bots.length=0;
      gameLogEvent('bot-system-disabled',{enabled:false,assetsLoaded:false,entitiesCreated:0,aiDisabled:true});
    }
    buildPlayerWeapon();initInput();drawMinimap();installEngineViewportSync();syncEngineViewport('scene-ready');
    document.addEventListener('fullscreenchange',()=>{
      const button=$('fullScreen');
      if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Выйти из полного экрана':'Полноэкранный режим');}
      settleEngineViewportAfterRotation('fullscreen-ui-settled');
    });
    if(MAP_EDIT_MODE){document.body.classList.add('map-edit-mode');$('round').textContent='РЕДАКТОР';$('timer').textContent='БЕЗ РАУНДА';$('ammo').textContent='';$('kills').textContent='';$('team').textContent='MAP EDITOR';$('bottom').textContent='WASD — движение · мышь — обзор · ESC — курсор · РЕДАКТОР КАРТЫ';$('gamepadHint').textContent='РЕЖИМ КАРТЫ · ЛЕВЫЙ СТИК — ДВИЖЕНИЕ · ПРАВЫЙ — ОБЗОР';$('weaponBar').hidden=true;$('weaponName').hidden=true;$('reload').hidden=true;$('fire').hidden=true;$('spectatorHud').hidden=true;} const readyOverlay=$('overlay');if(readyOverlay){readyOverlay.dataset.engineState='ready';readyOverlay.classList.remove('is-loading','is-error');readyOverlay.style.display='flex';}stopLoadMonitor('ready'); $('start').disabled=false;$('loadState').textContent=MAP_EDIT_MODE?'РЕДАКТОР КАРТЫ · БОТЫ: 0 · AI: OFF':'БОТЫ ПОЛНОСТЬЮ ОТКЛЮЧЕНЫ';if(MAP_EDIT_MODE){$('teamSelect').hidden=true;$('modeHint').textContent='РЕЖИМ ОСМОТРА КАРТЫ · 0 БОТОВ · 0 AI-ОБНОВЛЕНИЙ';$('menuLead').textContent='Свободный осмотр WG 2.0 без раундов, стрельбы, ботов и фонового AI.';$('start').textContent='НАЧАТЬ ОСМОТР';}else{$('modeHint').textContent='ТЕСТОВАЯ СЦЕНА · БОТЫ ПОЛНОСТЬЮ ОТКЛЮЧЕНЫ';} $('quality').textContent=mobile?'MOBILE PROFILE · FULL RESOLUTION · TARGET 40 FPS':'DESKTOP PROFILE · SHADOWS 2048';installMenuControls();
    $('selectCT').addEventListener('click',()=>setPlayerTeam('CT'));$('selectT').addEventListener('click',()=>setPlayerTeam('T'));$('start').addEventListener('click',start);
    syncEngineViewport('ready');
    Object.assign(window.__SOLO_ENGINE_HEALTH__,{state:'ready',readyAt:Date.now(),bootDurationMs:Date.now()-(window.__SOLO_ENGINE_HEALTH__?.startedAt||Date.now()),mobile,mapStats:mapBuildStats,sceneProfile:window.__SOLO_SCENE_PROFILE__||null,canvasWidth:canvas.width,canvasHeight:canvas.height});
    let last=performance.now();
    engine.runRenderLoop(()=>{
      const now=performance.now();if(window.__SOLO_ENGINE_HEALTH__){window.__SOLO_ENGINE_HEALTH__.frames++;window.__SOLO_ENGINE_HEALTH__.lastFrameAt=now;}
      const rawDt=Math.max(0,(now-last)/1000),dt=Math.min(.05,rawDt);last=now;
      if(state.started&&BOT_SYSTEM_ENABLED)sampleBotWalkLocations(now);
      const updateStarted=performance.now();
      pollGamepadInput(dt);
      if(state.started) {
        updatePlayer(dt);weaponViewmodel?.update(dt,Math.max(Math.hypot(state.joy.x,state.joy.y),Math.hypot(state.gamepadMove.x,state.gamepadMove.y),state.keys.has('KeyW')||state.keys.has('KeyA')||state.keys.has('KeyS')||state.keys.has('KeyD')?1:0,(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight'))?1.25:0));resolvePlayerMeleeImpact();updateBulletPhysics(dt);if(BOT_SYSTEM_ENABLED){updateBotMotion(dt);state.aiAccumulator+=dt;state.roundTime-=dt;}state.simTime+=dt;
        if(!MAP_EDIT_MODE&&state.firing&&now-state.lastShot>=105)fire();
        if(now-state.lastHud>=250){
          $('timer').textContent=String(Math.max(0,Math.ceil(state.roundTime/60))).padStart(2,'0')+':'+String(Math.max(0,Math.ceil(state.roundTime%60))).padStart(2,'0');
          const shieldSeconds=Math.max(0,Math.ceil((state.spawnProtectedUntil-now)/1000));$('safeStatus').textContent=shieldSeconds>0?'SAFE '+shieldSeconds:'';$('safeStatus').style.display=shieldSeconds>0?'inline-flex':'none';
          state.lastHud=now;
        }
        // Map-authoring mode intentionally has no active roster: freeze round rules
        // and never interpret Array.every([]) as an eliminated enemy team.
        if(!MAP_EDIT_MODE){
          if(state.roundTime<=0)endRound(state.playerTeam==='CT','TIME EXPIRED');
          const aiTick=mobile?.32:.16;
          if(state.aiAccumulator>=aiTick){state.aiAccumulator%=aiTick;updateBotAI()}
          const enemyBots=state.bots.filter(b=>b.team==='enemy');
          if(enemyBots.length>0&&enemyBots.every(b=>!b.alive))endRound(true,'ALL ENEMIES ELIMINATED');
          if(state.playerDead&&!aliveAllies().length&&!state.roundEnding)endRound(false,'TEAM ELIMINATED');
          if(state.playerDead)updateSpectatorCamera();
        }
      }
      state.lastUpdateMs=performance.now()-updateStarted;
      if(state.roundEnding){const seconds=Math.max(0,Math.ceil((state.roundEndAt-now)/1000));$('roundCountdown').textContent=seconds>0?'СЛЕДУЮЩИЙ РАУНД ЧЕРЕЗ '+seconds:'ЗАГРУЗКА СЛЕДУЮЩЕГО РАУНДА';if(now>=state.roundEndAt){state.roundEnding=false;state.roundNumber++;$('roundEnd').hidden=true;start();}}
      if(state.started&&now-state.minimapAt>=(mobile?240:160)){drawMinimap();state.minimapAt=now;}
      recordFieldPlayerPosition(now);captureGameplayLog(rawDt,now);
      const frameTime=Math.min(5000,Math.max(0,rawDt*1000));
      state.frameSamples.push(frameTime);state.performanceSamples.push({at:now,ms:frameTime});
      if(now-state.performanceTrimAt>=1000){while(state.performanceSamples.length&&now-state.performanceSamples[0].at>30000)state.performanceSamples.shift();state.performanceTrimAt=now;}
      if(now-state.sampleAt>=2000){
        state.frameSamples.sort((a,b)=>a-b);const p95=state.frameSamples[Math.min(state.frameSamples.length-1,Math.floor(state.frameSamples.length*.95))]||16.7;
        state.lastP95=p95;
        const next=adaptiveScale(p95,state.scale,mobile);
        if(Math.abs(next-state.scale)>=.02){state.scale=next;applyRenderScale()}
        state.fps=Math.round(1000/(state.frameSamples.reduce((a,b)=>a+b,0)/Math.max(1,state.frameSamples.length)));
        $('fps').textContent=state.fps+' FPS';$('quality').textContent=(mobile?'MOBILE':'DESKTOP')+' · SCALE '+Math.round(state.scale*100)+'% · P95 '+Math.round(p95)+'ms';
        state.frameSamples.length=0;state.sampleAt=now;
      }
      const renderStarted=performance.now();scene.render();state.lastRenderMs=performance.now()-renderStarted;
      const health=window.__SOLO_ENGINE_HEALTH__;
      if(health&&(health.frames<=5||health.frames%30===0)){
        const active=scene.getActiveMeshes?.(),activeList=active?.data?.slice?.(0,active.length)||[];
        const worldActiveMeshes=activeList.filter(mesh=>mesh&&mesh!==state.playerHitbox&&mesh.isEnabled?.()&&mesh.isVisible&&mesh.getTotalVertices?.()>0).length;
        const renderWidth=engine.getRenderWidth(),renderHeight=engine.getRenderHeight(),cssWidth=Math.max(1,canvas.clientWidth),cssHeight=Math.max(1,canvas.clientHeight);
        Object.assign(health,{activeMeshes:active?.length??null,worldActiveMeshes,drawCalls:sceneInstrumentation?.drawCallsCounter?.current??null,renderTarget:{width:renderWidth,height:renderHeight},viewport:{cssWidth,cssHeight,cssAspect:+(cssWidth/cssHeight).toFixed(4),renderWidth,renderHeight,renderAspect:+(renderWidth/renderHeight).toFixed(4)}});
      }
    });
  } catch(error) { if(window.__SOLO_ENGINE_HEALTH__){window.__SOLO_ENGINE_HEALTH__.state='error';window.__SOLO_ENGINE_HEALTH__.error=String(error?.stack||error?.message||error).slice(0,2000);}stopLoadMonitor('error');if(loadDetail)loadDetail.textContent='Ошибка: '+(error?.message||error); console.error(error);const failedOverlay=$('overlay');if(failedOverlay){failedOverlay.dataset.engineState='error';failedOverlay.classList.remove('is-loading');failedOverlay.classList.add('is-error');}status.textContent='Ошибка запуска: '+error.message;$('quality').textContent='ENGINE ERROR'; }
}
if(!window.__SOLO_BOOT_PROMISE__)window.__SOLO_BOOT_PROMISE__=boot();
