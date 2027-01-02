const $ = (id) => document.getElementById(id);
const canvas = $('renderCanvas');
const mobile = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const QA_MODE = new URLSearchParams(location.search).get('qa') === '1';
const AK74_DIAGNOSTIC_OFF = new URLSearchParams(location.search).get('ak74') === 'off';
import { updateMobileFallback } from './gameplay-performance-governor.mjs?v=20261204-720p-first-r1';
import { createPerformanceHud } from './performance-diagnostics.mjs?v=mobile-profiler-r2';
import { medianOf, nextRenderScale, RESOLUTION_POLICY } from './mobile-resolution.mjs?v=20261230-r1';
import { summarizeFrameIntervals } from './engine-frame-metrics.mjs?v=20270102-r1';
import { readPointerDelta } from './camera-look-input.mjs?v=20270102-r1';
import { getLatestCartographyPlan, getGeneratedAssetById } from './worldforge-bridge.mjs?v=7';
import { importWorldForgePlacedAssets } from './worldforge-runtime-assets.mjs?v=2';
import { adaptWorldForgeNavigationForRuntime } from './worldforge-runtime-handoff.mjs?v=3';
import { moveToward, createTeamRoster, cameraRelativeMovement, minimapArrowCanvasAngle, moveWithAabbCollisions, findSafePlayerSpawn, findPathAStar, TEAM_SPAWNS, BOMB_SITE, aimCandidateScore, getPlayerSpawn, advancePatrolIndex, selectNextLivingBot, configureBotVisuals, buildNavigationGrid, buildCollisionSpatialIndex, queryCollisionSpatialIndex } from './engine-core.mjs?v=20261201-ramp-arrow-escape-r2';
import { createSiteHoldRoute, getBotTacticalRole, getBotCombatPlan } from './bot-tactics.mjs?v=20261201-role-hold-r2';
import { chooseBotCoverPosition } from './bot-cover.mjs?v=20261201-cover-r1';
import { selectSquadSuppressionTarget } from './bot-suppression.mjs?v=20261201-suppression-r1';
import { WorldIntelligenceGameAdapter } from './world-intelligence-game-adapter.mjs?v=20261231-map-independent-learning-r4';
import { loadHumanBotAssets, createHumanBot, animateHumanBot, updateHumanBotAnimation, stopHumanBot, classifyBotHitZone } from './human-bots.mjs?v=20270102-actions-r1';
import { startBotRagdoll } from './bot-ragdoll.mjs?v=20270102-death-r2';
import { createWeaponViewmodel } from './weapon-viewmodel.mjs?v=20261229-muzzle-flash-r1';
import { createAudioEngine } from './audio/audio-engine.mjs?v=20261130-audio-echo-r3';
import { SOLO_AUDIO_ASSETS } from './audio/audio-assets.mjs?v=solo-audio-release-r1';
import { buildIssueLogAttachment } from './gameplay-log-session.mjs';
import { reportDateFolder, datedReportPath } from './report-storage.mjs';
import { buildMapSnapshotGrid, validateMapSnapshotPoints, uploadReportFile } from './map-report-pipeline.mjs?v=20261128-reportfix1';
import { buildWG2Map } from './wg2-map.mjs?v=wg2-city-backdrop-3d-20261129';
import { buildWG2CityV3 } from './wg2-city-v3.mjs?v=wg2-city-v3-authored-blocks-r7';
import { buildPoisonRiverStage1Map, getStage1Spawn, getStage1Objective, sampleStage1WalkHeight, isStage1Walkable, isStage1WaterAt, isStage1ChannelAt, isStage1TunnelAt, findStage1Route, getStage1JumpRoute, findStage1JumpPadAt, getStage1WaterProbe, getStage1BridgeRoute, getStage1TunnelRoute } from './poison-river-stage1-runtime.mjs?v=stage1-flashlight-wired-r11';
import { createAK74Viewmodel } from './ak74-viewmodel.mjs?v=ak74-modeler-r1';
import { attachBotAK74, poseBotSupportHand, syncBotAK74Grip } from './bot-ak74.mjs?v=20270102-fixed-right-hand-mount-r3';
import { RELOAD_SECONDS } from './ak74-animation.mjs';
import { createPlayerMotor } from './player-physics.mjs?v=weight-r1';
import { addTracerStreak, spawnBulletMark } from './weapon-effects.mjs';
import { buildPoisonRiverMap, samplePoisonRiverWalkHeight, POISON_RIVER_JUMP_PLATFORMS, findPoisonRiverJumpPadAt, POISON_RIVER_JUMP_LINKS, POISON_RIVER_SPEC, isPoisonRiverWalkableAt, isPoisonRiverChannelAt, isPoisonRiverWaterAt, isPoisonRiverTunnelAt, poisonRiverChannelToWorld, advancePoisonRiverExposure } from './poison-river-worldforge.mjs?v=worldforge-iteration-01-r53';
// Only Poison River Stage 1 is exposed by the release runtime.
const MAP_OPTIONS=['poison-river-stage1'];
// Release scope: only the authored Poison River Stage 1 world is selectable or bootable.
// Legacy map builders remain in source history, but query strings and stale localStorage
// values cannot route players into another map.
const MAP_SELECTION='poison-river-stage1';
const CITY_V3_MODE=MAP_SELECTION==='city-v3';
const POISON_RIVER_STAGE1_MODE=MAP_SELECTION==='poison-river-stage1';
const POISON_RIVER_MODE=POISON_RIVER_STAGE1_MODE;
const MAP_EDIT_MODE=false; // Map authoring is a separate tool and is never part of the game runtime.
const ACTIVE_BOMB_SITE=POISON_RIVER_STAGE1_MODE?getStage1Objective('B'):POISON_RIVER_MODE?{x:POISON_RIVER_SPEC.objectives.B.x,z:POISON_RIVER_SPEC.objectives.B.z}:BOMB_SITE;
const PR_JUMP_PADS=POISON_RIVER_JUMP_PLATFORMS.map(p=>[p.x,p.z]);
let BOT_SYSTEM_ENABLED=POISON_RIVER_STAGE1_MODE?true:(()=>{try{return localStorage.getItem('solo_bots_enabled_v1')!=='false'}catch{return true}})();
const BOT_VISUALS_ENABLED=true; // Bot characters are rendered when the player enables the bot mode.
const audioEngine=createAudioEngine({config:{enabled:true,maxVoices:16,maxCacheBytes:8*1024*1024,categoryLimits:{weapon:6,movement:4,environment:2,combat:4},echoDelaySeconds:.115,echoFeedback:.20,echoWet:.17,echoCutoffHz:4600}});
audioEngine.registerMany(SOLO_AUDIO_ASSETS);
let gameAudioReady=false,gameAudioLoading=false;
// Stop all active voices when the game is backgrounded; never leave ambience running off-screen.
document.addEventListener('visibilitychange',()=>{audioEngine.setEnabled(!document.hidden&&gameAudioReady);if(!document.hidden&&gameAudioReady)audioEngine.context?.resume?.().catch?.(()=>{});});
window.addEventListener('pagehide',()=>audioEngine.setEnabled(false));
async function initializeGameAudio(){
  if(gameAudioReady||gameAudioLoading||MAP_EDIT_MODE)return;
  gameAudioLoading=true;
  try{
    const unlocked=await audioEngine.unlock();
    if(!unlocked)return;
    const loaded=await audioEngine.preloadMany(['rifle-shot','pistol-shot']);
    gameAudioReady=loaded.some(item=>item.ok);
    window.__SOLO_AUDIO_DIAGNOSTICS__=audioEngine.getDiagnostics();
    gameLogEvent('audio-initialized',{ready:gameAudioReady,assets:loaded.map(item=>({id:item.id,ok:item.ok,error:item.error}))});
  }catch(error){
    gameLogEvent('audio-initialize-error',{message:String(error?.message||error).slice(0,180)});
  }finally{gameAudioLoading=false;}
}

const RIFLE_MAG_SIZE=POISON_RIVER_STAGE1_MODE?30:24,RIFLE_START_RESERVE=POISON_RIVER_STAGE1_MODE?180:168;
const state = { started:false, paused:false, playerTeam:'CT', hp:100, ammo:RIFLE_MAG_SIZE, reserve:RIFLE_START_RESERVE, fps:0, scale:mobile?1:1, frameSamples:[], lastP50:null, lastP95:null, lastP99:null, sampleAt:performance.now(), browserStalls:0, aiAccumulator:0, simTime:0, bots:[], keys:new Set(), joy:{x:0,y:0}, look:{x:0,y:0}, lastShot:0, lastHud:0, firing:false, reloading:false, playerDead:false, kills:0, roundTime:180, projectiles:[], weaponSlot:'rifle', weaponAmmo:{rifle:RIFLE_MAG_SIZE,pistol:12}, weaponReserve:{rifle:RIFLE_START_RESERVE,pistol:48}, lastMove:null, lastMoveWasBlocked:false, lastRenderMs:0, lastUpdateMs:0, aimTargetId:null, fireStick:{x:0,y:0}, gamepadMove:{x:0,y:0}, gamepadLook:{x:0,y:0}, gamepadButtons:[], gamepadIndex:null, gamepadId:null, gamepadFire:false, playerHitbox:null, spawnProtectedUntil:0, minimapAt:0, lookSensitivity:1, roundNumber:1, roundEnding:false, roundEndAt:0, spectatorBotId:null, poisonExposureSeconds:0, cameraMode:false, cameraFlyVertical:0 };
// Durable policy is shared across maps and browser sessions; the storage key intentionally has no map ID.
const WORLD_INTELLIGENCE_LEARNING_KEY='solo_world_intelligence_learning_v1';
let savedWorldIntelligenceLearning=null;
try{const raw=localStorage.getItem(WORLD_INTELLIGENCE_LEARNING_KEY);if(raw)savedWorldIntelligenceLearning=JSON.parse(raw);}catch{}
const worldIntelligenceGameAdapter=new WorldIntelligenceGameAdapter({seed:20261230,learningState:savedWorldIntelligenceLearning});
let worldIntelligenceLearningPersistAt=0,worldIntelligenceLearningStorageWarned=false;
function persistWorldIntelligenceLearning(force=false,now=performance.now()){
  if(!force&&now-worldIntelligenceLearningPersistAt<5000)return false;
  try{localStorage.setItem(WORLD_INTELLIGENCE_LEARNING_KEY,JSON.stringify(worldIntelligenceGameAdapter.exportLearningState()));worldIntelligenceLearningPersistAt=now;return true;}
  catch(error){if(!worldIntelligenceLearningStorageWarned){worldIntelligenceLearningStorageWarned=true;console.warn('World Intelligence learning persistence unavailable',error);}return false;}
}
window.addEventListener('beforeunload',()=>persistWorldIntelligenceLearning(true));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')persistWorldIntelligenceLearning(true);});
const status = $('loadState'), startButton = $('start'), overlay = $('overlay');
function mat(name, color, roughness=0.8, metallic=0) {
  const tint=BABYLON.Color3.FromHexString(color);
  const m = new BABYLON.PBRMaterial(name, scene);
  m.albedoColor=tint; m.roughness=mobile?Math.max(.28,roughness):roughness; m.metallic=metallic;
  m.environmentIntensity=mobile?.8:1.05; m.directIntensity=1.05;
  if(m.clearCoat){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.12;m.clearCoat.roughness=.32;}
  return m;
}
// ?res=native отключает динамическое разрешение (для сравнения на телефоне).
const DYNAMIC_RESOLUTION=mobile&&new URLSearchParams(location.search).get('res')!=='native';
const resolutionMemory={};
const renderPixelRatio=mobile?Math.min(Math.max(1,window.devicePixelRatio||1),3):Math.min(Math.max(1,window.devicePixelRatio||1),1.5);
function renderResolution(){
 const width=Math.max(1,Math.round((canvas.clientWidth||innerWidth)*renderPixelRatio*state.scale));
 const height=Math.max(1,Math.round((canvas.clientHeight||innerHeight)*renderPixelRatio*state.scale));
 return {width,height};
}
function applyRenderScale(){if(engine)engine.setHardwareScalingLevel(1/(state.scale*renderPixelRatio));}
function setLoadProgress(percent,label){
  const value=Math.max(0,Math.min(100,Math.round(percent)));
  const fill=$('loadProgressFill'),track=$('loadProgress');
  if(fill)fill.style.width=value+'%';
  if(track)track.setAttribute('aria-valuenow',String(value));
  if(label&&status)status.textContent=label;
}
let engine, scene, camera, shadowGen, enemyMaterial, allyMaterial, humanBotAssets, botWeaponMaterials, botAssetsLoading=null;
function publishBotAssetAudit(){
  const a=humanBotAssets;
  window.__SOLO_BOT_ASSET_AUDIT__=a?{
    modelCount:a.models?.length||0,
    expectedModelCount:6,
    animations:Object.keys(a.animations||{}),
    failedModels:a.failedModels||[],
    failedAnimations:a.failedAnimations||[],
    skipped:!!a.skipped,
    sources:a.assetSources||null
  }:null;
}
const MANUAL_CAMERA_STORAGE_KEY='solo_manual_camera_layout_'+MAP_SELECTION+'_v1';
const LEGACY_MANUAL_CAMERA_STORAGE_KEY='solo_wg2_manual_camera_layout_v1';
const ACTIVE_MAP_LABEL=POISON_RIVER_STAGE1_MODE?'Poison River · Claude Stage 1':POISON_RIVER_MODE?'Poison River':CITY_V3_MODE?'City V3':'Stable WG2';
const manualCameraSlots=Array(30).fill(null);
let selectedManualCameraId=1;

let weaponGeometryRoot, rifleRoot, pistolRoot, knifeRoot, collisionBoxes=[], collisionIndex=null, navigationGrid=null, playerSpawn=getPlayerSpawn('CT'), projectileMaterial, metalSparkMaterial;
const metalImpactSparks=[];
function ensurePoisonRiverCrossingNavigation(){
 if(!POISON_RIVER_MODE||POISON_RIVER_STAGE1_MODE||navigationGrid?.kind!=='solo-nav-grid-v1')return{applied:false};
 const openCorridor=(centerX,halfWidth,minZ,maxZ)=>{
  let opened=0;
  for(let ix=0;ix<navigationGrid.width;ix++){
   const x=navigationGrid.minX+ix*navigationGrid.cellSize;
   if(Math.abs(x-centerX)>halfWidth)continue;
   for(let iz=0;iz<navigationGrid.height;iz++){
    const z=navigationGrid.minZ+iz*navigationGrid.cellSize;
    if(z<minZ||z>maxZ||!isPoisonRiverWalkableAt(x,z))continue;
    navigationGrid.walkable[iz*navigationGrid.width+ix]=1;opened++;
   }
  }
  return opened;
 };
 const bridgeOpenedCells=openCorridor(-58,1.6,-35,35);
 const tunnelOpenedCells=openCorridor(58,1.6,-100,100);
 const audit={applied:true,bridgeOpenedCells,tunnelOpenedCells,grid:{width:navigationGrid.width,height:navigationGrid.height,cellSize:navigationGrid.cellSize},reason:"preserve authored bridge and dry berm-tunnel corridors after collider/cartography intersection"};
 window.__SOLO_NAV_AUDIT__=audit;
 return audit;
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
      const segment=(d-3.4)/2,offset=(d+3.4)/4;      wall(name+' west jamb north',cx-w/2,y,cz-offset,t,h,segment,m);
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
  const root=new BABYLON.TransformNode('bot-'+id,scene);root.metadata={...(root.metadata||{}),botId:id};
  const human=createHumanBot(BABYLON,scene,shadowGen,root,team,id,humanBotAssets,mobile||!BOT_VISUALS_ENABLED);
  human.body.metadata={...(human.body.metadata||{}),botId:id,botHitZone:'body'};human.head.metadata={...(human.head.metadata||{}),botId:id,botHitZone:'head'};
  root.position.set(x,(POISON_RIVER_MODE?activeMapWalkHeight(x,z):0)+human.floorOffset,z);
  const weapons=createBotWeapon(root,id,team);
  const fallbackRifleMeshes=weapons.rifle.getChildMeshes(false);
  attachBotAK74(BABYLON,scene,weapons.rifle,id).then(result=>{
    for(const mesh of fallbackRifleMeshes)mesh.dispose(false,false);
    weapons.muzzles.rifle.position.copyFrom(result.muzzlePosition);
    weapons.supportHandPosition=result.supportHandPosition;
    weapons.rifle.metadata={...(weapons.rifle.metadata||{}),weaponModel:'ak74-classic-01.glb',weaponModelSource:'shared-player-ak74-asset'};
  }).catch(error=>console.warn('[SOLO] Bot AK-74 asset unavailable; keeping fallback rifle:',error));
  configureBotVisuals(root.getChildMeshes(false),[human.body,human.head],BOT_VISUALS_ENABLED);
  const botGripState={root,rightHand:human.rig.rightHand,rig:human.rig,weapons};
  const gripSync=scene.onBeforeRenderObservable.add(()=>{
    if(!root.isDisposed()&&!weapons.rifle.isDisposed()){const liveBot=state.bots.find(item=>item.id===id);if(liveBot){botGripState.weaponKick=liveBot.weaponKick;syncBotAK74Grip(BABYLON,botGripState);poseBotSupportHand(BABYLON,botGripState);}}
  });
  root.onDisposeObservable.add(()=>scene.onBeforeRenderObservable.remove(gripSync));
  state.bots.push({id,team,root,body:human.body,head:human.head,rig:human.rig,weapons,rifle:weapons.rifle,activeWeapon:'rifle',rightHand:human.rig.rightHand,ammo:30,reserve:90,pistolAmmo:12,pistolReserve:36,reloadUntil:0,meleeUntil:0,weaponKick:0,fireAt:0,deadAt:0,spawn:{x,z},floorOffset:human.floorOffset,faction:z<0?'T':'CT',role:getBotTacticalRole(z<0?'T':'CT',id),waypoints,baseWaypoints:waypoints.map(p=>p.slice()),index:0,speed:team==='enemy'?2.05:1.9,phase:id*.73,health:100,alive:true,navPath:[],navIndex:0,navGoal:null,repathAt:0,target:null,combatState:'patrol',combatStrafeAt:0,combatSide:id%2?1:-1,coverGoal:null,coverTarget:null,coverUntil:0,coverArrivedAt:0,nextCoverScanAt:0,lastThreatPosition:null,lastThreatAt:0,lastThreatId:null,suppressionThreatId:null,routeCompleted:false,jumpOffset:0,jumpVelocity:0,jumpBaseHeight:null,jumpTargetPad:null,stuckSince:0,lastProgressX:x,lastProgressZ:z,lastProgressAt:performance.now(),pathFailures:0});
  return root;
}
function buildBots() {
  worldIntelligenceGameAdapter.reset();
  if(POISON_RIVER_STAGE1_MODE){
    if(!humanBotAssets){state.bots.length=0;return;}
    const enemyTeam='T',spawn=getStage1Spawn(enemyTeam),route=findStage1Route('T','CT',['bridge'])||[[spawn.x,spawn.z],[playerSpawn.x,playerSpawn.z]];
    makeBot(1,'enemy',spawn.x,spawn.z,route);return;
  }
  // In map-edit mode the roster is completely absent: no models, entities or AI.
  if(!BOT_SYSTEM_ENABLED){state.bots.length=0;return;}
  // The player takes the sixth landing slot; eleven AI soldiers fill the rest.
  // T attackers advance through the central avenue and side alleys to the bombsite.
  // CT defenders deploy beside the site and patrol its approaches.
  const bridgeSouth={x:-58,z:-18},bridgeNorth={x:-58,z:18};
  const tunnelNorth={x:58,z:18},tunnelSouth={x:58,z:-18};
  const tRoutes=POISON_RIVER_MODE?[
    [[-45,-70],[-32,-62],[-10,-52],[15,-47],[35,-42]],
    [[-45,-70],[-49,-60],[bridgeSouth.x,bridgeSouth.z],[bridgeNorth.x,bridgeNorth.z],[-35,42]],
    [[-45,-70],[-38,-76],[-24,-66],[-7,-53],[35,-42]],
    [[-45,-70],[-54,-58],[bridgeSouth.x,bridgeSouth.z],[bridgeNorth.x,bridgeNorth.z],[-35,42]],
    [[-45,-70],[-28,-69],[-12,-55],[12,-48],[35,-42]],
    [[-45,-70],[-36,-58],[-18,-47],[8,-44],[35,-42]]
  ]:[
    [[-3,-35],[-6,-27],[-7,-18],[-4,-9],[-2,2],[-1,14],[ACTIVE_BOMB_SITE.x,ACTIVE_BOMB_SITE.z]],
    [[3,-37],[7,-29],[8,-20],[5,-10],[3,1],[2,13],[ACTIVE_BOMB_SITE.x,ACTIVE_BOMB_SITE.z]],
    [[-6,-35],[-13,-29],[-16,-20],[-13,-10],[-8,1],[-5,13],[-2,21]],
    [[6,-37],[13,-29],[16,-20],[13,-10],[8,1],[5,13],[2,21]],
    [[0,-40],[0,-31],[1,-21],[0,-11],[0,0],[0,12],[ACTIVE_BOMB_SITE.x,ACTIVE_BOMB_SITE.z]],
    [[-2,-36],[-2,-26],[2,-17],[7,-8],[7,3],[4,14],[1,22]]
  ];
  const ctRoutes=POISON_RIVER_MODE?[
    [[45,70],[32,62],[8,52],[-15,46],[-35,42]],
    [[45,70],[49,60],[tunnelNorth.x,tunnelNorth.z],[tunnelSouth.x,tunnelSouth.z],[35,-42]],
    [[45,70],[38,76],[18,62],[-8,50],[-35,42]],
    [[45,70],[54,58],[tunnelNorth.x,tunnelNorth.z],[tunnelSouth.x,tunnelSouth.z],[35,-42]],
    [[45,70],[26,68],[6,54],[-18,47],[-35,42]],
    [[45,70],[36,58],[18,48],[-8,44],[-35,42]]
  ]:[
    [[-8,38],[-5,36],[-2.8,34],[-1.2,32],[-1.2,27],[-1.2,23]],
    [[-4,38],[-2.8,36],[-1.9,34],[-.6,32],[-.6,27],[-.6,23]],
    [[0,39],[0,36],[0,34],[0,32],[0,27],[0,23]],
    [[4,38],[2.8,36],[1.9,34],[.6,32],[.6,27],[.6,23]],
    [[8,38],[5,36],[2.8,34],[1.2,32],[1.2,27],[1.2,23]],
    [[0,38],[0,36],[0,34],[0,32],[0,27],[0,23]]
  ];
  const poisonSlots=team=>{const base=POISON_RIVER_SPEC.spawnAnchors[team],offsets=[[0,0],[-3.2,-2.2],[3.2,-2.2],[-3.2,2.2],[3.2,2.2],[0,4.4]];return offsets.map(([dx,dz])=>[base.x+dx,base.z+dz]);};
  const poisonRoster=playerTeam=>{const enemyFaction=playerTeam==='CT'?'T':'CT',enemy=poisonSlots(enemyFaction).map(([x,z],i)=>[i+1,'enemy',x,z]),ally=poisonSlots(playerTeam).slice(1,6).map(([x,z],i)=>[i+7,'ally',x,z]);return [...enemy,...ally];};
  const roster=POISON_RIVER_MODE?poisonRoster(state.playerTeam):createTeamRoster(state.playerTeam);
  for(const [id,team,x,z] of roster){
    const faction=team==='ally'?state.playerTeam:(state.playerTeam==='CT'?'T':'CT');
    const routeSet=faction==='T'?tRoutes:ctRoutes,route=routeSet[(id-1)%routeSet.length],spawnRoute=POISON_RIVER_MODE?[[x,z],...route.slice(1)]:route;
    makeBot(id,team,x,z,spawnRoute);
  }
  // All allied bots remain ordinary combatants; no developer/observer bot role exists.
}
function updateBotModeMenu(){
 const on=$('botsOn'),off=$('botsOff');
 on?.classList.toggle('selected',BOT_SYSTEM_ENABLED);on?.setAttribute('aria-pressed',String(BOT_SYSTEM_ENABLED));
 off?.classList.toggle('selected',!BOT_SYSTEM_ENABLED);off?.setAttribute('aria-pressed',String(!BOT_SYSTEM_ENABLED));
 const hint=$('modeHint'),round=$('round'),timer=$('timer'),hudRound=$('hudRound'),hudTimer=$('hudV3Timer'),load=$('loadState');
 const locked=state.started||state.paused||state.playerDead||POISON_RIVER_STAGE1_MODE;
 if(on)on.disabled=locked;if(off)off.disabled=locked;
 if(hint&&!MAP_EDIT_MODE)hint.textContent=BOT_SYSTEM_ENABLED?'БОТЫ ВКЛЮЧЕНЫ · '+state.bots.length+' БОЙЦОВ В МАТЧЕ':'БОТЫ ОТКЛЮЧЕНЫ · СВОБОДНЫЙ ОСМОТР';
 if(load&&!state.paused&&$('overlay')?.dataset.engineState==='ready')load.textContent=MAP_EDIT_MODE?'РЕДАКТОР КАРТЫ':(BOT_SYSTEM_ENABLED?'БОТЫ ВКЛЮЧЕНЫ · '+state.bots.length+' БОЙЦОВ':'БОТЫ ОТКЛЮЧЕНЫ');
 if(hudRound)hudRound.textContent=BOT_SYSTEM_ENABLED?(round?.textContent||'РАУНД'):'СВОБОДНЫЙ ОСМОТР';
 if(hudTimer)hudTimer.textContent=BOT_SYSTEM_ENABLED?(timer?.textContent||'00:00'):'БОТЫ ОТКЛЮЧЕНЫ';
}
async function setBotMode(enabled){
 if(state.started||state.paused||state.playerDead||MAP_EDIT_MODE||POISON_RIVER_STAGE1_MODE)return false;
 const next=!!enabled;
 if(next===BOT_SYSTEM_ENABLED&&(!next||state.bots.length)){updateBotModeMenu();return true;}
 const controls=[$('botsOn'),$('botsOff')].filter(Boolean),start=$('start');
 controls.forEach(button=>button.disabled=true);if(start)start.disabled=true;
 try{
  if(next){
   if(!humanBotAssets){
    if(!botAssetsLoading)botAssetsLoading=loadHumanBotAssets(window.BABYLON,scene);
    const pending=botAssetsLoading;
    try{humanBotAssets=await pending;publishBotAssetAudit();}finally{if(botAssetsLoading===pending)botAssetsLoading=null;}
   }
   BOT_SYSTEM_ENABLED=true;
   buildBots();
  }else{
   BOT_SYSTEM_ENABLED=false;
   for(const bot of state.bots)bot.root.dispose();
   state.bots.length=0;
  }
  try{localStorage.setItem('solo_bots_enabled_v1',String(BOT_SYSTEM_ENABLED));}catch{}
  updateBotModeMenu();
  gameLogEvent('bot-mode-selected',{enabled:BOT_SYSTEM_ENABLED,activeBotCount:state.bots.length,assetsLoaded:!!humanBotAssets});
  return true;
 }catch(error){
  BOT_SYSTEM_ENABLED=false;
  for(const bot of state.bots)bot.root.dispose();
  state.bots.length=0;
  try{localStorage.setItem('solo_bots_enabled_v1','false');}catch{}
  updateBotModeMenu();
  const hint=$('modeHint');if(hint)hint.textContent='БОТЫ НЕ ЗАГРУЗИЛИСЬ · МОЖНО ИГРАТЬ БЕЗ НИХ';
  gameLogEvent('bot-mode-load-failed',{message:String(error?.message||error).slice(0,240)});
  console.error('[SOLO] Bot mode could not be enabled',error);
  return false;
 }finally{
  controls.forEach(button=>button.disabled=false);if(start)start.disabled=false;
 }
}
let weaponRoot, muzzleFlash, weaponViewmodel, ak74Viewmodel=null, stowedWeaponRoot=null;
// Stage 1: автомат показывает отдельный вид с руками; пистолет и нож остаются в старом.
function syncStage1Weapon(){
  if(!ak74Viewmodel)return;
  const rifle=state.weaponSlot==='rifle',parent=rifle?stowedWeaponRoot:camera;
  if(weaponRoot.parent!==parent)weaponRoot.parent=parent;
  const shown=rifle&&weaponRoot.isEnabled(false);
  if(ak74Viewmodel.root.isEnabled(false)!==shown)ak74Viewmodel.setEnabled(shown);
}
function buildPlayerWeapon(){
  weaponViewmodel=createWeaponViewmodel(BABYLON,scene,camera,mobile);
  weaponRoot=weaponViewmodel.root;
  muzzleFlash=weaponViewmodel.muzzleFlash;
  if(POISON_RIVER_STAGE1_MODE&&!AK74_DIAGNOSTIC_OFF){ak74Viewmodel=createAK74Viewmodel(BABYLON,scene,camera);muzzleFlash=ak74Viewmodel.muzzle;rifleRoot=ak74Viewmodel.root;stowedWeaponRoot=new BABYLON.TransformNode('stowed-weapon-root',scene);stowedWeaponRoot.setEnabled(false);syncStage1Weapon();}else rifleRoot=weaponViewmodel.rifle;
  pistolRoot=weaponViewmodel.pistol;
  knifeRoot=weaponViewmodel.knife;
  const oldWeaponBar=$('weaponBar');
  if(oldWeaponBar){oldWeaponBar.hidden=true;oldWeaponBar.setAttribute('aria-hidden','true');oldWeaponBar.style.setProperty('display','none','important');oldWeaponBar.style.setProperty('pointer-events','none','important');}
  selectWeapon('rifle','default-loadout');
}
function selectWeapon(slot,source='unknown'){
  const previous=state.weaponSlot;
  if(!['rifle','pistol','knife'].includes(slot)){gameLogEvent('weapon-select-rejected',{requested:slot,source,hasWeaponRoot:!!weaponRoot});return false;}
  state.weaponSlot=slot;
  for(const button of document.querySelectorAll('#weaponLoadout [data-menu-weapon]')){
    const active=button.dataset.menuWeapon===slot;
    button.classList.toggle('selected',active);
    button.setAttribute('aria-pressed',String(active));
  }
  const labels={rifle:POISON_RIVER_STAGE1_MODE?'AK-74 · 5.45×39':'MP5 · ВИНТОВКА',pistol:'9 ММ · ПИСТОЛЕТ',knife:'БОЕВОЙ НОЖ'};
  const choice=$('weaponChoiceLabel');if(choice)choice.textContent=labels[slot];
  $('ammo').textContent=slot==='knife'?'MELEE':state.weaponAmmo[slot]+' / '+state.weaponReserve[slot];
  for(const button of document.querySelectorAll('#weaponBar [data-weapon]')){const active=button.dataset.weapon===slot;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));}
  $('weaponName').textContent=slot==='rifle'?(POISON_RIVER_STAGE1_MODE?'AK-74 · 5.45×39':'MP5A3 · 9×19'):slot==='pistol'?'9MM PISTOL':'COMBAT KNIFE';
  try{weaponViewmodel?.select(slot);rifleRoot?.setEnabled(slot==='rifle');pistolRoot?.setEnabled(slot==='pistol');knifeRoot?.setEnabled(slot==='knife');syncStage1Weapon();}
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
  const build=(name,offset)=>{const holder=new BABYLON.TransformNode(name+'-'+id,scene);holder.parent=root;holder.position.set(offset.x,offset.y,offset.z);return holder;};
  const make=(parent,name,pos,size,material)=>{
    const m=BABYLON.MeshBuilder.CreateBox(name+'-'+id,{width:size[0],height:size[1],depth:size[2]},scene);
    m.parent=parent;m.position.set(...pos);m.material=material;m.isPickable=false;m.receiveShadows=true;return m;
  };
  const rifle=build('bot-rifle',{x:.22,y:1.24,z:.20});
  const rifleMuzzle=new BABYLON.TransformNode('bot-rifle-muzzle-'+id,scene);rifleMuzzle.parent=rifle;rifleMuzzle.position.set(0,.015,.64);
  make(rifle,'bot rifle receiver',[0,0,0],[.105,.09,.27],botWeaponMaterials.body);
  make(rifle,'bot rifle handguard',[0,.005,.25],[.085,.075,.28],botWeaponMaterials.body);
  make(rifle,'bot rifle barrel',[0,.015,.48],[.035,.035,.24],botWeaponMaterials.metal);
  make(rifle,'bot rifle muzzle',[0,.015,.61],[.045,.045,.055],botWeaponMaterials.grip);
  make(rifle,'bot rifle stock',[0,0,-.22],[.09,.085,.22],botWeaponMaterials.body);
  make(rifle,'bot rifle magazine',[0,-.13,.02],[.075,.18,.09],botWeaponMaterials.metal);
  make(rifle,'bot rifle grip',[0,-.105,-.045],[.07,.16,.075],botWeaponMaterials.grip);
  make(rifle,'bot rifle optic',[0,.075,.015],[.065,.055,.09],botWeaponMaterials.grip);
  const pistol=build('bot-pistol',{x:.19,y:1.22,z:.23});
  const pistolMuzzle=new BABYLON.TransformNode('bot-pistol-muzzle-'+id,scene);pistolMuzzle.parent=pistol;pistolMuzzle.position.set(0,.015,.19);
  make(pistol,'bot pistol slide',[0,.015,.06],[.075,.07,.25],botWeaponMaterials.metal);
  make(pistol,'bot pistol frame',[0,-.04,.10],[.07,.07,.17],botWeaponMaterials.body);
  make(pistol,'bot pistol grip',[0,-.12,.16],[.065,.15,.08],botWeaponMaterials.grip);
  make(pistol,'bot pistol magazine',[0,-.13,.12],[.045,.12,.045],botWeaponMaterials.metal);
  const knife=build('bot-knife',{x:.16,y:1.18,z:.20});  make(knife,'bot knife handle',[0,0,.08],[.045,.045,.16],botWeaponMaterials.grip);
  make(knife,'bot knife guard',[0,.025,-.005],[.095,.018,.025],botWeaponMaterials.metal);
  make(knife,'bot knife blade',[0,.025,-.16],[.045,.018,.27],botWeaponMaterials.knife);
  pistol.setEnabled(false);knife.setEnabled(false);
  return {rifle,pistol,knife,muzzles:{rifle:rifleMuzzle,pistol:pistolMuzzle}};
}
function getBotWeaponMuzzle(bot){
  const muzzle=bot?.weapons?.muzzles?.[bot.activeWeapon||'rifle'];
  if(muzzle){muzzle.computeWorldMatrix(true);return muzzle.getAbsolutePosition().clone();}
  return bot.root.position.add(new BABYLON.Vector3(0,1.48,0));
}
function getSelectedMapSpawn(team) {
  if(POISON_RIVER_STAGE1_MODE)return getStage1Spawn(team);
  if(POISON_RIVER_MODE){const anchor=POISON_RIVER_SPEC.spawnAnchors[team];const x=anchor.x,z=anchor.z;return{x,z,y:activeMapWalkHeight(x,z)};}
  return {...getPlayerSpawn(team),y:0};
}
function activeMapWalkable(x,z){return !POISON_RIVER_MODE||(POISON_RIVER_STAGE1_MODE?isStage1Walkable(x,z):isPoisonRiverWalkableAt(x,z))}
function activeMapJumpPlatforms(){return POISON_RIVER_STAGE1_MODE?getStage1JumpRoute().platforms:POISON_RIVER_JUMP_PLATFORMS;}
function activeMapJumpLinks(){return POISON_RIVER_STAGE1_MODE?getStage1JumpRoute().links:POISON_RIVER_JUMP_LINKS;}
function jumpPadAt(x,z){return POISON_RIVER_STAGE1_MODE?findStage1JumpPadAt(x,z):POISON_RIVER_MODE?findPoisonRiverJumpPadAt(x,z): -1;}
function activeMapWalkHeight(x,z){return POISON_RIVER_STAGE1_MODE?sampleStage1WalkHeight(x,z):samplePoisonRiverWalkHeight(x,z);}
function activeMapWaterAt(x,z,footY){return POISON_RIVER_STAGE1_MODE?isStage1WaterAt(x,z,footY):isPoisonRiverWaterAt(x,z,footY);}
function activeMapChannelAt(x,z){return POISON_RIVER_STAGE1_MODE?isStage1ChannelAt(x,z):isPoisonRiverChannelAt(x,z);}
function activeMapTunnelAt(x,z){return POISON_RIVER_STAGE1_MODE?isStage1TunnelAt(x,z):isPoisonRiverTunnelAt(x,z);}

function setPlayerTeam(team) {
  if(state.started || (team!=='CT' && team!=='T') || (POISON_RIVER_STAGE1_MODE && team!=='CT')) return;
  state.playerTeam=team;
  playerSpawn=getSelectedMapSpawn(team);
  for(const bot of state.bots) bot.root.dispose();
  state.bots.length=0;
  buildBots();
  $('team').textContent='TEAM '+team;
  $('selectCT').classList.toggle('selected',team==='CT');
  $('selectT').classList.toggle('selected',team==='T');
}
if(POISON_RIVER_STAGE1_MODE){const tButton=$('selectT');if(tButton){tButton.disabled=true;tButton.setAttribute('aria-disabled','true');tButton.title='Poison River Stage 1: игрок всегда за CT';}}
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
function findBotCoverPlan(bot,target){
  const targetPosition=target.position,targetAim=new BABYLON.Vector3(targetPosition.x,target.kind==='player'?targetPosition.y-.25:targetPosition.y+1.28,targetPosition.z);
  const nearby=collisionBoxes.filter(box=>box.maxY>=1.2&&box.minY<1.65&&Math.hypot((box.minX+box.maxX)*.5-bot.root.position.x,(box.minZ+box.maxZ)*.5-bot.root.position.z)<15&&Math.hypot((box.minX+box.maxX)*.5-targetPosition.x,(box.minZ+box.maxZ)*.5-targetPosition.z)<17).sort((a,b)=>Math.hypot((a.minX+a.maxX)*.5-bot.root.position.x,(a.minZ+a.maxZ)*.5-bot.root.position.z)-Math.hypot((b.minX+b.maxX)*.5-bot.root.position.x,(b.minZ+b.maxZ)*.5-bot.root.position.z)).slice(0,10);
  const candidates=[];
  for(let index=0;index<nearby.length;index++){const box=nearby[index],cx=(box.minX+box.maxX)*.5,cz=(box.minZ+box.maxZ)*.5,pad=.72;candidates.push({id:String(index)+'-n',x:cx,z:box.minZ-pad},{id:String(index)+'-s',x:cx,z:box.maxZ+pad},{id:String(index)+'-w',x:box.minX-pad,z:cz},{id:String(index)+'-e',x:box.maxX+pad,z:cz});}
  const paths=new Map();
  const selected=chooseBotCoverPosition({position:{x:bot.root.position.x,z:bot.root.position.z},target:{x:targetPosition.x,z:targetPosition.z},candidates,preferredDistance:7,maxTravelDistance:18,minTargetDistance:3.5,maxTargetDistance:16,hasLineOfSight(point){return hasBotLineOfSight(new BABYLON.Vector3(point.x,1.48,point.z),targetAim);},isReachable(point){if(!fieldPointWalkable(point.x,point.z,.46))return false;const path=findPathAStar(bot.root.position,{x:point.x,z:point.z},navigationGrid,.38,1.5);if(!path.length)return false;paths.set(point.id,path);return true;}});
  return selected?{...selected,path:paths.get(selected.id)||[]}:null;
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
  worldIntelligenceGameAdapter.beginFrame(state.bots,now/1000);
  for(const bot of state.bots) {
    if(!bot.alive)continue;
    if(bot.jumpTestActive)continue;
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
    const visibleCandidates=[];
    for(const candidate of candidates){
      const origin=getBotWeaponMuzzle(bot);
      const aim=candidate.kind==='player'?candidate.position.add(new BABYLON.Vector3(0,-.25,0)):candidate.position.add(new BABYLON.Vector3(0,1.28,0));
      const delta=aim.subtract(origin),distance=delta.length();
      if(distance<1.25||distance>40)continue;
      const visible=hasBotLineOfSight(origin,aim);
      if(visible)visibleCandidates.push({...candidate,visible:true,id:candidate.kind==='player'?'player':'bot-'+candidate.bot.id});
    }
    if(visibleCandidates.length){
      try{
        const selection=worldIntelligenceGameAdapter.selectVisibleTarget(bot,visibleCandidates,state.bots,now/1000);
        chosen=selection?.target||visibleCandidates[0];
        if(selection?.intent){
          const selectedId=chosen.id|| (chosen.kind==='player'?'player':'bot-'+chosen.bot.id);
          if(bot.worldBrainLastTargetId!==selectedId){bot.worldBrainLastTargetId=selectedId;gameLogEvent('bot-world-intelligence-target',{id:bot.id,team:bot.team,targetId:selectedId,reasonCodes:selection.intent.reasonCodes||[]});}
          if(selection.teamAssignment){
            const nextTask=selection.teamAssignment.task,nextTarget=selection.teamAssignment.target,lastTarget=bot.worldBrainLastTaskTarget;
            const targetChanged=!lastTarget||Math.hypot(lastTarget.x-nextTarget.x,lastTarget.z-nextTarget.z)>1.5;
            if(bot.worldBrainLastTask!==nextTask||targetChanged){
              bot.worldBrainLastTask=nextTask;bot.worldBrainLastTaskTarget={x:nextTarget.x,z:nextTarget.z};
              gameLogEvent('bot-world-intelligence-team-shadow',{id:bot.id,team:bot.team,contactId:selection.teamAssignment.siteId,task:nextTask,target:nextTarget});
            }
          }
          if(selection.teamAssignment&&now-(bot.worldBrainShadowSampleAt??-Infinity)>=2000){
            bot.worldBrainShadowSampleAt=now;
            const p=bot.root.position,assigned=selection.teamAssignment.target,legacy=bot.navGoal;
            gameLogEvent('bot-world-intelligence-shadow-sample',{
              id:bot.id,team:bot.team,task:selection.teamAssignment.task,contactId:selection.teamAssignment.siteId,
              distanceToAssignedTarget:+Math.hypot(p.x-assigned.x,p.z-assigned.z).toFixed(2),
              legacyNavAlignment:legacy?+Math.hypot(legacy.x-assigned.x,legacy.z-assigned.z).toFixed(2):null
            });
          }
        }
      }catch(error){
        chosen=visibleCandidates[0];
        gameLogEvent('bot-world-intelligence-error',{id:bot.id,message:String(error?.message||error).slice(0,180)});
      }
      chosenDistance=BABYLON.Vector3.Distance(bot.root.position,chosen.position);
    }else bot.worldBrainLastTargetId=null;
    if(!chosen&&!bot.coverGoal){
      const report=selectSquadSuppressionTarget({bot:{id:bot.id,team:bot.team,position:{x:bot.root.position.x,z:bot.root.position.z}},teammates:state.bots,now,maxAge:2400,maxDistance:24});
      if(report&&report.distance>=2.5){chosen={kind:'suppression',position:new BABYLON.Vector3(report.position.x,report.position.y,report.position.z),visible:true,threatId:report.threatId,sourceAllyId:report.sourceAllyId};chosenDistance=BABYLON.Vector3.Distance(bot.root.position,chosen.position);if(bot.suppressionThreatId!==report.threatId){bot.suppressionThreatId=report.threatId;gameLogEvent('bot-suppression-acquired',{id:bot.id,team:bot.team,threatId:report.threatId,sourceAllyId:report.sourceAllyId,age:report.age,distance:+report.distance.toFixed(2)});}}
      else if(!report)bot.suppressionThreatId=null;
    }
    if(!chosen&&bot.coverTarget&&now<bot.coverUntil){
      const remembered=bot.coverTarget.kind==='player'?(!state.playerDead?camera.position:null):(bot.coverTarget.bot?.alive?bot.coverTarget.bot.root.position:null);
      if(remembered){chosen={...bot.coverTarget,position:remembered,visible:false};chosenDistance=BABYLON.Vector3.Distance(bot.root.position,remembered);}
      else{bot.coverTarget=null;bot.coverGoal=null;bot.coverUntil=0;bot.coverArrivedAt=0;}
    }
    if(!chosen&&bot.coverGoal&&now>=bot.coverUntil){bot.coverTarget=null;bot.coverGoal=null;bot.coverUntil=0;bot.coverArrivedAt=0;}
    bot.target=chosen;
    if(chosen&&bot.coverGoal){
      const goal=bot.coverGoal,coverDistance=Math.hypot(goal.x-bot.root.position.x,goal.z-bot.root.position.z);
      if(coverDistance>=.9){
        bot.combatState='seek-cover';
        if(!bot.navGoal||Math.hypot(bot.navGoal.x-goal.x,bot.navGoal.z-goal.z)>1||now>bot.repathAt){bot.navPath=findPathAStar(bot.root.position,goal,navigationGrid,.38,1.5);bot.navIndex=0;bot.navGoal=goal;bot.repathAt=now+1800;}
        continue;
      }
      if(chosen.visible===false){
        bot.combatState='cover';bot.coverArrivedAt=bot.coverArrivedAt||now;bot.navPath=[];bot.navGoal=null;
        if(now-bot.coverArrivedAt>=1700){bot.coverGoal=null;bot.coverTarget=null;bot.coverUntil=0;bot.coverArrivedAt=0;bot.combatState='patrol';bot.target=null;}
        continue;
      }
      bot.coverGoal=null;bot.coverTarget=null;bot.coverUntil=0;bot.coverArrivedAt=0;
    }
    if(chosen){
      let coverPlan=null;
      if(chosen.kind!=='suppression'&&chosen.visible!==false&&bot.health<=48&&now>=bot.nextCoverScanAt){bot.nextCoverScanAt=now+3200;coverPlan=findBotCoverPlan(bot,chosen);}
      bot.fieldExploreGoal=null;
      const target=chosen.position;
      // The shared GameBrainRuntime chooses the high-level tactical action; Babylon still executes
      // its established navigation, weapon, projectile and cover mechanics.
      if(chosenDistance<2.15){bot.activeWeapon='knife';bot.meleeUntil=bot.meleeUntil||0;}
      else if(bot.ammo<=0&&bot.reserve<=0)bot.activeWeapon='pistol';
      else if(bot.activeWeapon==='knife'&&chosenDistance>3.2)bot.activeWeapon=bot.ammo>0?'rifle':'pistol';
      const weapon=bot.weapons;
      weapon.rifle.setEnabled(bot.activeWeapon==='rifle');
      weapon.pistol.setEnabled(bot.activeWeapon==='pistol');
      weapon.knife.setEnabled(bot.activeWeapon==='knife');
      const combatPlan=chosen.kind==='suppression'?null:getBotCombatPlan(bot.role,{x:bot.root.position.x,z:bot.root.position.z},{x:target.x,z:target.z},bot.combatSide);
      let tacticalIntent=null;
      try{tacticalIntent=worldIntelligenceGameAdapter.selectTacticalAction(bot,{chosen,chosenDistance,combatPlan,coverPlan,bots:state.bots,now:now/1000});}
      catch(error){gameLogEvent('bot-world-intelligence-action-error',{id:bot.id,message:String(error?.message||error).slice(0,180)});}
      const legacyAction=chosen.kind==='suppression'?'suppress':(combatPlan?.mode==='approach'||combatPlan?.mode==='reposition'?combatPlan.mode:'engage');
      const tacticalAction=tacticalIntent?.action||legacyAction;
      if(bot.worldBrainLastAction!==tacticalAction){bot.worldBrainLastAction=tacticalAction;gameLogEvent('bot-world-intelligence-action',{id:bot.id,team:bot.team,action:tacticalAction,goalId:tacticalIntent?.goalId||null,reasonCodes:tacticalIntent?.reasonCodes||[]});}
      if(tacticalAction==='take-cover'&&coverPlan){
        bot.coverGoal={x:coverPlan.x,z:coverPlan.z};bot.coverTarget=chosen;bot.coverUntil=now+6500;bot.coverArrivedAt=0;bot.navPath=coverPlan.path;bot.navIndex=0;bot.navGoal={x:coverPlan.x,z:coverPlan.z};bot.repathAt=now+2200;bot.combatState='seek-cover';
        gameLogEvent('bot-cover-selected',{id:bot.id,team:bot.team,role:bot.role,obstacle:coverPlan.id,goal:bot.coverGoal,travelDistance:+coverPlan.travelDistance.toFixed(2),targetDistance:+coverPlan.targetDistance.toFixed(2)});continue;
      }
      if(tacticalAction==='suppress'){
        bot.combatState='suppress';bot.navPath=[];bot.navGoal=null;
      }else if(tacticalAction==='approach'||tacticalAction==='reposition'){
        bot.combatState=tacticalAction;
        const goal=combatPlan?.goal;
        if(goal&&(!bot.navGoal||Math.hypot(bot.navGoal.x-goal.x,bot.navGoal.z-goal.z)>2||now>bot.repathAt)){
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
            else if(chosen.bot?.alive)damageBot(chosen.bot,45,false,bot.id);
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
            bot.fireAt=now+(chosen.kind==='suppression'?420:isPistol?1250:1450)+Math.random()*(chosen.kind==='suppression'?180:isPistol?450:550);
            const origin=getBotWeaponMuzzle(bot);
            const aim=chosen.kind==='player'?target.add(new BABYLON.Vector3(0,-.12,0)):target.add(new BABYLON.Vector3(0,1.28,0));
            const direction=aim.subtract(origin).normalize();
            const spread=chosen.kind==='suppression'?.145:isPistol?.105:.082;
            direction.x+=(Math.random()-.5)*spread;direction.y+=(Math.random()-.5)*spread*.7;direction.z+=(Math.random()-.5)*spread;direction.normalize();
            spawnProjectile(origin,direction,bot.team,isPistol?36:42,bot.id,isPistol?12:9);
            if(chosen.kind==='suppression')gameLogEvent('bot-suppressive-fire',{id:bot.id,team:bot.team,threatId:chosen.threatId,sourceAllyId:chosen.sourceAllyId,position:{x:+target.x.toFixed(2),z:+target.z.toFixed(2)},weapon:bot.activeWeapon});
             else gameLogEvent('bot-shot',{id:bot.id,team:bot.team,target:chosen.kind==='player'?'player':chosen.bot?.id||null,weapon:bot.activeWeapon,distance:+chosenDistance.toFixed(2),ammo:bot[magazine]});
            bot.weaponKick=Math.min(.16,bot.weaponKick+(isPistol?.09:.055));
            bot.animationFirePending=true;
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
         else if(!bot.routeCompleted){bot.routeCompleted=true;bot.waypoints=createSiteHoldRoute(bot.faction,bot.id,ACTIVE_BOMB_SITE);bot.index=0;bot.navPath=[];bot.navGoal=null;bot.repathAt=0;gameLogEvent('bot-route-phase',{id:bot.id,phase:'site-hold',role:bot.role,anchor:bot.waypoints[0]});}
         else bot.index=advancePatrolIndex(bot.index,bot.waypoints.length);
         bot.navPath=[];bot.navGoal=null;bot.repathAt=0;
       }
      const goal={x:wp[0],z:wp[1]};if(!bot.navGoal||Math.hypot(bot.navGoal.x-goal.x,bot.navGoal.z-goal.z)>.1||now>bot.repathAt){bot.navPath=findPathAStar(bot.root.position,goal,navigationGrid,.38,1.5);bot.navIndex=0;bot.navGoal=goal;bot.repathAt=now+2500;}
    }
  }
  persistWorldIntelligenceLearning(false,now);
}
function updateBotMotion(dt) {
  const now=performance.now();
  for(const bot of state.bots) {
    if(!bot.alive)continue;
    let goal=null;
    if(bot.navPath?.length&&bot.navIndex<bot.navPath.length){
      goal=bot.navPath[bot.navIndex];
      if(Math.hypot(goal.x-bot.root.position.x,goal.z-bot.root.position.z)<.55&&bot.jumpOffset<=0)bot.navIndex++;
      if(bot.navIndex>=bot.navPath.length){if(bot.jumpOffset>0){bot.navIndex=bot.navPath.length-1;goal=bot.navPath[bot.navIndex];}else{bot.navPath=[];bot.navGoal=null;bot.repathAt=0;goal=null;}}
    }
    if(!goal&&bot.combatState==='patrol'){
      const wp=bot.waypoints[bot.index];goal={x:wp[0],z:wp[1]};
    }
    if(goal){
      const dx=goal.x-bot.root.position.x,dz=goal.z-bot.root.position.z,dist=Math.hypot(dx,dz);
      const targetPad=jumpPadAt(goal.x,goal.z),currentPad=jumpPadAt(bot.root.position.x,bot.root.position.z);
      if(POISON_RIVER_MODE&&bot.jumpOffset<=0&&(targetPad>=0||currentPad>=0)&&targetPad!==currentPad&&dist<8.2){bot.jumpOffset=.001;bot.jumpVelocity=POISON_RIVER_STAGE1_MODE?12.5:9.5;bot.jumpBaseHeight=activeMapWalkHeight(bot.root.position.x,bot.root.position.z);bot.jumpTargetPad=targetPad;gameLogEvent('bot-jump-start',{botId:bot.id,targetPad,x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)});}
      if(bot.jumpOffset>0){bot.jumpVelocity-=26*dt;bot.jumpOffset=Math.max(0,bot.jumpOffset+bot.jumpVelocity*dt);if(bot.jumpOffset===0){const targetPad=bot.jumpTargetPad;let landedPad=jumpPadAt(bot.root.position.x,bot.root.position.z),snapped=false;if(POISON_RIVER_MODE&&targetPad>=0&&landedPad!==targetPad){const pad=activeMapJumpPlatforms()[targetPad],miss=pad?Math.hypot(pad.x-bot.root.position.x,pad.z-bot.root.position.z):Infinity;if(pad&&miss<=2.8){bot.root.position.x=pad.x;bot.root.position.z=pad.z;landedPad=targetPad;snapped=true;}}if(bot.jumpTestActive&&(targetPad<0||landedPad===targetPad))bot.jumpTestLandings=(bot.jumpTestLandings||0)+1;gameLogEvent('bot-jump-land',{botId:bot.id,targetPad,landedPad,snapped,x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)});bot.jumpBaseHeight=null;bot.jumpTargetPad=null;}}
      const next=moveToward({x:bot.root.position.x,z:bot.root.position.z},goal,bot.jumpOffset>0?5.4:(bot.combatState==='patrol'?bot.speed:bot.speed*1.12),dt);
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
      const startX=bot.root.position.x,startZ=bot.root.position.z;      const baseMoveX=next.x-startX,baseMoveZ=next.z-startZ;
      const moveX=baseMoveX+(avoidX/Math.max(.001,avoidLength))*steer;
      const moveZ=baseMoveZ+(avoidZ/Math.max(.001,avoidLength))*steer;
      // Try the separation steer first, then retry the clean route step if the
      // avoidance vector would push a soldier into a wall or doorway frame.
      const botFloor=POISON_RIVER_MODE?(bot.jumpOffset>0?(bot.jumpBaseHeight??activeMapWalkHeight(startX,startZ)):activeMapWalkHeight(startX,startZ)):0;
      let resolved=POISON_RIVER_MODE?(bot.jumpOffset>0?{x:next.x,z:next.z,blockedX:false,blockedZ:false}:moveWithAabbCollisions({x:startX,y:botFloor+1.72,z:startZ},{x:moveX,z:moveZ},collisionBoxes,.38,1.72,.07,collisionIndex)):moveWithAabbCollisions({x:startX,y:1.72,z:startZ},{x:moveX,z:moveZ},collisionBoxes,.38,1.72,.07,collisionIndex);
      if(POISON_RIVER_MODE&&bot.jumpOffset<=0&&!activeMapWalkable(resolved.x,resolved.z)){resolved.x=startX;resolved.z=startZ;resolved.blockedX=true;resolved.blockedZ=true;}
      if((resolved.blockedX||resolved.blockedZ)&&avoidLength>.001){
        const direct=POISON_RIVER_MODE?moveWithAabbCollisions({x:startX,y:botFloor+1.72+bot.jumpOffset,z:startZ},{x:baseMoveX,z:baseMoveZ},collisionBoxes,.38,1.72,.07,collisionIndex):moveWithAabbCollisions({x:startX,y:1.72,z:startZ},{x:baseMoveX,z:baseMoveZ},collisionBoxes,.38,1.72,.07,collisionIndex);
        const steeredDistance=Math.hypot(resolved.x-startX,resolved.z-startZ);
        const directDistance=Math.hypot(direct.x-startX,direct.z-startZ);
        if(directDistance>steeredDistance+1e-4)resolved=direct;
      }
      // The authored right mountain tunnel is a clear, straight corridor. Keep bots on its center lane instead of snagging on decorative portal frames.
      if(POISON_RIVER_MODE&&activeMapTunnelAt(startX,startZ)&&activeMapTunnelAt(next.x,next.z)){resolved={x:next.x,z:next.z,blockedX:false,blockedZ:false,blockedBy:[]};}
      // The authored timber bridge is a clear, straight deck. Keep actors on its narrow center lane rather than letting deck/beam AABBs snag movement.
      const bridgeBypassApplied=POISON_RIVER_MODE&&(POISON_RIVER_STAGE1_MODE?Math.abs(startX+48)<=2.4&&Math.abs(startZ)<=12&&Math.abs(next.x+48)<=2.4&&Math.abs(next.z)<=12:Math.abs(startX+58)<=2.4&&Math.abs(startZ)<=35&&Math.abs(next.x+58)<=2.4&&Math.abs(next.z)<=35);if(bridgeBypassApplied){resolved={x:next.x,z:next.z,blockedX:false,blockedZ:false,blockedBy:[]};}
      if(POISON_RIVER_MODE&&bot.jumpOffset<=0&&!activeMapWalkable(resolved.x,resolved.z)){resolved.x=startX;resolved.z=startZ;resolved.blockedX=true;resolved.blockedZ=true;}
      bot.lastMoveAudit={startX,startZ,nextX:Number.isFinite(next?.x)?next.x:null,nextZ:Number.isFinite(next?.z)?next.z:null,moveX,moveZ,resolvedX:resolved.x,resolvedZ:resolved.z,blockedX:!!resolved.blockedX,blockedZ:!!resolved.blockedZ,blockedBy:resolved.blockedBy||[],walkable:POISON_RIVER_MODE?activeMapWalkable(resolved.x,resolved.z):true,bridgeBypassApplied};if(!bot.lastMoveAudit.walkable||bot.lastMoveAudit.blockedX||bot.lastMoveAudit.blockedZ)bot.lastBlockedMoveAudit=bot.lastMoveAudit;const actualMove=Math.hypot(resolved.x-startX,resolved.z-startZ);if(actualMove<.02&&Math.hypot(moveX,moveZ)>.02)bot.lastNoProgressMoveAudit={...bot.lastMoveAudit,actualMove};
      bot.root.position.x=resolved.x;bot.root.position.z=resolved.z;
      if(POISON_RIVER_MODE&&bot.jumpOffset>0&&bot.jumpVelocity<0&&bot.jumpTargetPad>=0&&jumpPadAt(resolved.x,resolved.z)===bot.jumpTargetPad){bot.jumpOffset=0;bot.jumpVelocity=0;bot.jumpBaseHeight=null;if(bot.jumpTestActive)bot.jumpTestLandings=(bot.jumpTestLandings||0)+1;gameLogEvent('bot-jump-land',{botId:bot.id,pad:bot.jumpTargetPad,x:+resolved.x.toFixed(2),z:+resolved.z.toFixed(2),platformSnap:true});bot.jumpTargetPad=null;}
      if(POISON_RIVER_MODE)bot.root.position.y=(bot.jumpOffset>0?bot.jumpBaseHeight:activeMapWalkHeight(resolved.x,resolved.z))+(bot.floorOffset||0)+bot.jumpOffset;
      if((resolved.blockedX||resolved.blockedZ)&&dist>.8&&bot.jumpOffset<=0){
        if(!bot.blockedLogged)gameLogEvent('bot-path-blocked',{id:bot.id,team:bot.team,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)},goal,blockedX:resolved.blockedX,blockedZ:resolved.blockedZ});
        bot.blockedLogged=true;bot.navPath=[];bot.navGoal=null;bot.repathAt=0;bot.pathFailures=(bot.pathFailures||0)+1;
      }else bot.blockedLogged=false;
      const progress=Math.hypot(bot.root.position.x-(bot.lastProgressX??bot.root.position.x),bot.root.position.z-(bot.lastProgressZ??bot.root.position.z));
      if(progress>.18){bot.lastProgressX=bot.root.position.x;bot.lastProgressZ=bot.root.position.z;bot.lastProgressAt=performance.now();bot.stuckSince=0;bot.pathFailures=0;}
      else if(!bot.jumpTestActive&&dist>1.05&&performance.now()-(bot.lastProgressAt||0)>1450){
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
    updateHumanBotAnimation(bot.rig,dt,{moving:bot.rig.current==='walk'||bot.rig.current==='run',running:bot.rig.current==='run',crouched:bot.combatState==='cover'||bot.combatState==='seek-cover',airborne:(bot.jumpOffset||0)>.01,reloading:(bot.reloadUntil||0)>now,fired:!!bot.animationFirePending});
    bot.animationFirePending=false;
      if(POISON_RIVER_MODE){
        const footY=bot.root.position.y-(bot.floorOffset||0)-bot.jumpOffset;
        if(activeMapWaterAt(bot.root.position.x,bot.root.position.z,footY)){
          const exposure=advancePoisonRiverExposure(bot.poisonExposureSeconds||0,dt);bot.poisonExposureSeconds=exposure.elapsedSeconds;
          if(exposure.damage>0){const previousHp=bot.health;damageBot(bot,exposure.damage,false);gameLogEvent('bot-toxic-water-damage',{id:bot.id,damage:exposure.damage,ticks:exposure.ticks,exposureSeconds:+bot.poisonExposureSeconds.toFixed(2),previousHp,remainingHp:bot.health});}
        }else bot.poisonExposureSeconds=0;
      }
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
    projectileMaterial=new BABYLON.StandardMaterial('silver-combat-projectile-material',scene);
    projectileMaterial.diffuseColor=new BABYLON.Color3(.72,.76,.82);
    projectileMaterial.specularColor=new BABYLON.Color3(.96,.98,1);
    projectileMaterial.emissiveColor=new BABYLON.Color3(.055,.06,.075);
  }
  // 5.56 mm-class projectile proportions: about 23 mm long and 5.7 mm wide.
  const mesh=BABYLON.MeshBuilder.CreateCylinder('combat-projectile',{height:.023,diameterTop:.0057,diameterBottom:.0057,tessellation:10},scene);
  const dir=direction.clone().normalize(),axis=BABYLON.Vector3.Cross(BABYLON.Axis.Y,dir);
  if(axis.lengthSquared()>1e-8){
    axis.normalize();
    mesh.rotationQuaternion=BABYLON.Quaternion.RotationAxis(axis,Math.acos(BABYLON.Scalar.Clamp(BABYLON.Vector3.Dot(BABYLON.Axis.Y,dir),-1,1)));
  }else if(dir.y<0)mesh.rotation.x=Math.PI;
  mesh.material=projectileMaterial;mesh.position.copyFrom(origin);mesh.isPickable=false;
  const streak=addTracerStreak(BABYLON,scene,mesh);
  state.projectiles.push({mesh,streak,velocity:dir.scale(speed),life:1.7,ownerTeam,ownerId,damage,gravity:ownerId==='player'?0:(speed<60?1.35:9.81)});
}
function isMetalImpactSurface(mesh){
  if(!mesh)return false;
  const material=mesh.material,materials=[material,...(material?.subMaterials||[])];
  const labels=((mesh.name||'')+' '+materials.map(item=>item?.name||'').join(' ')).toLowerCase();
  return materials.some(item=>Number(item?.metallic)>=.42)||/metal|steel|iron|rail|pipe|grate|fence|chain.?link/.test(labels);
}
function spawnMetalImpactSparks(point,normal,velocity){
  if(!point)return;
  if(!metalSparkMaterial){
    metalSparkMaterial=new BABYLON.StandardMaterial('hot-metal-impact-spark-material',scene);
    metalSparkMaterial.emissiveColor=new BABYLON.Color3(1,.48,.12);
    metalSparkMaterial.diffuseColor=new BABYLON.Color3(1,.72,.34);
    metalSparkMaterial.disableLighting=true;
  }
  const n=normal?.clone?.()||velocity.scale(-1).normalize();
  if(n.lengthSquared()<1e-6)n.set(0,1,0);else n.normalize();
  const tangent=BABYLON.Vector3.Cross(n,Math.abs(n.y)<.9?BABYLON.Axis.Y:BABYLON.Axis.X).normalize();
  const bitangent=BABYLON.Vector3.Cross(n,tangent).normalize();
  for(let i=0;i<6;i++){
    const a=Math.random()*Math.PI*2,spread=.25+Math.random()*.75;
    const dir=n.scale(.45+Math.random()*.75).addInPlace(tangent.scale(Math.cos(a)*spread)).addInPlace(bitangent.scale(Math.sin(a)*spread)).normalize();
    const length=.045+Math.random()*.075,start=point.add(n.scale(.006)),end=start.add(dir.scale(length));
    const line=BABYLON.MeshBuilder.CreateLines('metal-impact-spark',{points:[start,end]},scene);    line.color=new BABYLON.Color3(1,.48+Math.random()*.38,.12);line.alpha=1;line.isPickable=false;
    metalImpactSparks.push({mesh:line,velocity:dir.scale(1.2+Math.random()*2.1),life:.09+Math.random()*.09,maxLife:.18});
  }
}
// Runs every frame, also after the round has ended, until each body has settled.
function updateBotRagdolls(dt){
  for(const bot of state.bots)if(bot.ragdollActive)bot.ragdollActive=bot.ragdoll.update(dt);
}
function startBotDeath(bot,credit,impact){
  const from=impact?.from||(credit?scene.activeCamera?.globalPosition:null);
  bot.ragdollAttempted=true;bot.ragdollFailure={reason:'start-returned-null'};
  try{
    bot.ragdoll=startBotRagdoll(BABYLON,bot,{
      groundHeight:POISON_RIVER_MODE?activeMapWalkHeight:()=>0,
      blocked:POISON_RIVER_MODE?(x,z)=>!activeMapWalkable(x,z):null,
      from,headshot:Boolean(impact?.headshot)
    });
    if(!bot.ragdoll&&!bot.ragdollFailure)bot.ragdollFailure={reason:'driver-returned-null-without-diagnostics'};
    bot.ragdollActive=Boolean(bot.ragdoll);
  }catch(error){bot.ragdollFailure={reason:'exception',message:String(error?.message||error),stack:String(error?.stack||'')};console.warn('[SOLO] Bot ragdoll unavailable:',error);bot.ragdoll=null;bot.ragdollActive=false;}
}
function resetBotDeath(bot){bot.ragdoll?.restore();bot.ragdoll=null;bot.ragdollActive=false;}
function killBot(bot,credit=false,impact=null) {
  if(!bot||!bot.alive)return;
  gameLogEvent('bot-killed',{id:bot.id,team:bot.team,credited:credit,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)}});
  bot.health=0;bot.alive=false;bot.deadAt=performance.now();
  bot.body.isPickable=false;bot.head.isPickable=false;bot.combatState='dead';bot.target=null;bot.navPath=[];
  stopHumanBot(bot.rig);startBotDeath(bot,credit,impact);if(credit){state.kills++;$('kills').textContent='KILLS '+state.kills}
  if(state.playerDead&&bot.team==='ally'&&bot.id===state.spectatorBotId)cycleSpectator(1);
  if(state.playerDead&&bot.team==='ally'&&!aliveAllies().length)endRound(false,'TEAM ELIMINATED');
  if(bot.team==='enemy'&&state.bots.filter(other=>other.team==='enemy'&&other.alive).length===0)endRound(true,'ALL ENEMIES ELIMINATED');
}
function damageBot(bot,damage,credit=false,sourceId=null) {
  if(!bot?.alive)return;
  const source=state.bots.find(candidate=>candidate.id===sourceId&&candidate.alive);
  if(source&&source.team!==bot.team){bot.lastThreatPosition={x:source.root.position.x,y:source.root.position.y,z:source.root.position.z};bot.lastThreatAt=performance.now();bot.lastThreatId=source.id;gameLogEvent('bot-threat-reported',{id:bot.id,team:bot.team,threatId:source.id,position:bot.lastThreatPosition});}
  // Keep HP authoritative and finite. A malformed display/state value must not
  // turn subtraction into NaN and silently prevent the death/ragdoll transition.
  const rawHp=Number(bot.health);
  const previousHp=Number.isFinite(rawHp)?Math.min(100,Math.max(0,rawHp)):100;
  const rawDamage=Number(damage);
  const requestedDamage=Number.isFinite(rawDamage)?Math.max(0,rawDamage):0;
  const appliedDamage=Math.min(previousHp,requestedDamage);
  bot.health=Math.max(0,previousHp-appliedDamage);
  gameLogEvent('bot-damaged',{id:bot.id,team:bot.team,damage:+appliedDamage.toFixed(1),requestedDamage:+requestedDamage.toFixed(1),previousHp,remainingHp:bot.health,credited:credit});
  if(bot.health<=0)killBot(bot,credit,{headshot:bot.lastHitHeadshot,from:source?.root.position||null});
  bot.lastHitHeadshot=false;
}
function isBotMeshDescendant(mesh,root){
 if(!mesh||!root)return false;
 if(mesh.metadata?.botId!=null&&root.metadata?.botId!=null&&mesh.metadata.botId===root.metadata.botId)return true;
 for(let node=mesh;node;node=node.parent)if(node===root)return true;
 return false;
}
function findBotForHitMesh(mesh){return state.bots.find(bot=>isBotMeshDescendant(mesh,bot.root))||null;}
function isBotHeadHit(mesh,bot){return !!bot&&(mesh===bot.head||mesh.metadata?.botHitZone==='head'||classifyBotHitZone(mesh)==='head'||String(mesh.name||'').toLowerCase().startsWith('head-'));}
function resolvePlayerHitscan(slot) {
  // Resolve the shot against the same center-screen direction the player is aiming.
  // The visible projectile remains a tracer; hit registration no longer depends on
  // a fast projectile crossing a thin collider between mobile frames.
  const ray=camera.getForwardRay(120);
  const hit=scene.pickWithRay(ray,m=>{
    if(!m||!m.isEnabled()||!m.isPickable)return false;
    const n=m.name.toLowerCase();
    return !!findBotForHitMesh(m)||n.startsWith('body-')||n.startsWith('head-')||n.includes('wall')||n.includes('crate')||n.includes('cover')||n.includes('barrier')||n.includes('beam')||n==='ground'||m.metadata?.soloProjectileBlocker===true;
  });
  if(!hit?.hit||!hit.pickedMesh){
    gameLogEvent('shot-miss',{slot,range:120});
    return;
  }
  const mesh=hit.pickedMesh;
  const bot=findBotForHitMesh(mesh);
  if(!bot)spawnBulletMark(BABYLON,scene,hit.pickedPoint,hit.getNormal?.(true));
  if(bot?.alive&&bot.team==='enemy'){
    const headshot=isBotHeadHit(mesh,bot);
    const damage=headshot?100:34;
    bot.lastHitHeadshot=headshot;damageBot(bot,damage,true);
    gameLogEvent('shot-hit',{slot,target:bot.id,damage,headshot,distance:+hit.distance.toFixed(2),remainingHp:bot.health});
    return;
  }
  gameLogEvent('shot-blocked',{slot,mesh:mesh.name,distance:+hit.distance.toFixed(2)});
}
function updateBulletPhysics(dt) {
  for(let i=state.projectiles.length-1;i>=0;i--) {
    const p=state.projectiles[i];p.life-=dt;if(p.life<1.66)p.streak?.setEnabled(true);p.velocity.y-=(p.gravity??9.81)*dt;
    const from=p.mesh.position.clone(),to=from.add(p.velocity.scale(dt)),segment=to.subtract(p.mesh.position),distance=segment.length();
    let hit=null;
    if(distance>.0001){
      const ray=new BABYLON.Ray(p.mesh.position.clone(),segment.scale(1/distance),distance);
      hit=scene.pickWithRay(ray,m=>{
        if(!m||!m.isEnabled()||!m.isPickable)return false;
        const n=m.name.toLowerCase();
        const targetBot=findBotForHitMesh(m);if(targetBot&&String(targetBot.id)===String(p.ownerId))return false;return !!targetBot||n==='player-hitbox'||n.includes('wall')||n.includes('crate')||n.includes('cover')||n.includes('barrier')||n.includes('beam')||n==='ground'||m.metadata?.soloProjectileBlocker===true;
      });
    }
    if(hit?.hit&&hit.pickedMesh){
      if(isMetalImpactSurface(hit.pickedMesh))spawnMetalImpactSparks(hit.pickedPoint,hit.getNormal?.(true),p.velocity);
      const bot=findBotForHitMesh(hit.pickedMesh);
      if(bot&&bot.alive&&bot.team!==p.ownerTeam&&p.damage>0){bot.lastHitHeadshot=isBotHeadHit(hit.pickedMesh,bot);damageBot(bot,isBotHeadHit(hit.pickedMesh,bot)?Math.max(100,p.damage*2):p.damage,p.ownerId==='player',p.ownerId);}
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
  for(let i=metalImpactSparks.length-1;i>=0;i--){
    const spark=metalImpactSparks[i];spark.life-=dt;
    spark.mesh.position.addInPlace(spark.velocity.scale(dt));
    spark.mesh.alpha=Math.max(0,spark.life/spark.maxLife);
    if(spark.life<=0){spark.mesh.dispose();metalImpactSparks.splice(i,1);}
  }
}
function fire() {
  if(MAP_EDIT_MODE||state.cameraMode)return;
  const now=performance.now();if(!state.started||state.playerDead||state.reloading){gameLogEvent('fire-blocked',{source:state.fireInputSource||'loop',started:state.started,playerDead:state.playerDead,reloading:state.reloading,slot:state.weaponSlot});return;}
  const slot=state.weaponSlot,rate=slot==='rifle'?105:slot==='pistol'?240:520;
  if(now-state.lastShot<rate)return;
  if(slot==='knife'){
    if(!weaponViewmodel?.fire())return;
    state.lastShot=now;
    gameLogEvent('melee-swing-start',{source:state.fireInputSource||'loop',slot,range:2.8});
    return;
  }
  if(state.weaponAmmo[slot]<=0){if(state.weaponReserve[slot]>0)reload();return;}
  state.lastShot=now;state.weaponAmmo[slot]--;
  if(gameAudioReady){audioEngine.play(slot==='rifle'?'rifle-shot':'pistol-shot');window.__SOLO_AUDIO_DIAGNOSTICS__=audioEngine.getDiagnostics();}
  gameLogEvent('shot-fired',{source:state.fireInputSource||'loop',slot,ammo:state.weaponAmmo[slot],yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3)});
  const ray=camera.getForwardRay(1);
  const muzzleNode=slot==='rifle'?(ak74Viewmodel?.muzzle||weaponViewmodel?.muzzleFlash):weaponViewmodel?.pistolFlash;
  const origin=muzzleNode?.getAbsolutePosition().clone()||camera.position.add(ray.direction.scale(.7));
  resolvePlayerHitscan(slot);
  // Tracer only: damage is applied once by the center-screen hitscan above.
  spawnProjectile(origin,ray.direction,'ally',slot==='rifle'?125:105,'player',0);
  weaponViewmodel?.fire();
  if(ak74Viewmodel&&slot==='rifle'){ak74Viewmodel.fire();camera.rotation.x=Math.max(-1.45,camera.rotation.x-.0065);camera.rotation.y+=(Math.random()-.5)*.004;}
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
  const slot=state.weaponSlot,max=slot==='rifle'?RIFLE_MAG_SIZE:12;
  if(!state.started||state.reloading||slot==='knife'||state.weaponAmmo[slot]===max||state.weaponReserve[slot]===0||state.playerDead)return;
  const longReload=ak74Viewmodel&&slot==='rifle',empty=state.weaponAmmo[slot]===0,seconds=longReload?RELOAD_SECONDS[empty?'empty':'tactical']:1.25;
  state.reloading=true;weaponViewmodel?.beginReload(seconds);if(longReload)ak74Viewmodel.beginReload(seconds,empty);$('reload').disabled=true;$('reload').textContent='RELOADING…';
  window.setTimeout(()=>{
    if(!state.started){state.reloading=false;weaponViewmodel?.completeReload();ak74Viewmodel?.completeReload();$('reload').disabled=false;$('reload').textContent='RELOAD · R';return;}
    const max=slot==='rifle'?RIFLE_MAG_SIZE:12,n=Math.min(max-state.weaponAmmo[slot],state.weaponReserve[slot]);
    state.weaponAmmo[slot]+=n;state.weaponReserve[slot]-=n;state.reloading=false;weaponViewmodel?.completeReload();ak74Viewmodel?.completeReload();
    $('ammo').textContent=state.weaponAmmo[slot]+' / '+state.weaponReserve[slot];$('reload').disabled=false;$('reload').textContent='RELOAD · R';
  },seconds*1000);
}

const CONTROL_LAYOUT_KEY='solo_control_layout_v1';
const CONTROL_LAYOUT_IDS=['stick','fire','reload','weaponBar','actions','mapOverviewQuick','problemPointQuick','cameraToolbarToggle'];
let controlLayoutEditing=false;
function controlLayoutTargets(){return CONTROL_LAYOUT_IDS.map(id=>$(id)).filter(el=>el&&!el.hidden&&getComputedStyle(el).display!=='none');}
function saveControlLayout(){
 const data={};for(const el of controlLayoutTargets()){const r=el.getBoundingClientRect();data[el.id]={x:Math.max(0,Math.min(1,r.left/innerWidth)),y:Math.max(0,Math.min(1,r.top/innerHeight))};}
 try{localStorage.setItem(CONTROL_LAYOUT_KEY,JSON.stringify(data));}catch{}
}
function restoreControlLayout(){
 try{const data=JSON.parse(localStorage.getItem(CONTROL_LAYOUT_KEY)||'{}');for(const [id,pos] of Object.entries(data)){const el=$(id);if(!el||!Number.isFinite(pos?.x)||!Number.isFinite(pos?.y))continue;el.style.left=Math.round(pos.x*innerWidth)+'px';el.style.top=Math.round(pos.y*innerHeight)+'px';el.style.right='auto';el.style.bottom='auto';el.style.transform='none';}}catch{}
}
function setControlLayoutEditing(enabled){
 controlLayoutEditing=!!enabled;document.body.classList.toggle('control-layout-editing',controlLayoutEditing);
 const panel=$('controlLayoutPanel');if(panel)panel.hidden=!controlLayoutEditing;
 const button=$('controlLayoutQuick');if(button){button.textContent=controlLayoutEditing?'↔ РЕЖИМ ПЕРЕНОСА':'↔ РАСПОЛОЖЕНИЕ';button.setAttribute('aria-pressed',String(controlLayoutEditing));}
 if(controlLayoutEditing)restoreControlLayout();else saveControlLayout();
}
function installControlLayoutEditor(){
 const open=$('controlLayoutQuick'),done=$('controlLayoutDone'),reset=$('controlLayoutReset');
 if(!open||open.dataset.bound)return;open.dataset.bound='1';
 open.addEventListener('click',()=>setControlLayoutEditing(!controlLayoutEditing));
 done?.addEventListener('click',()=>setControlLayoutEditing(false));
 reset?.addEventListener('click',()=>{try{localStorage.removeItem(CONTROL_LAYOUT_KEY);}catch{}for(const el of CONTROL_LAYOUT_IDS.map(id=>$(id)).filter(Boolean)){el.style.left='';el.style.top='';el.style.right='';el.style.bottom='';el.style.transform='';}setControlLayoutEditing(true);});
 document.addEventListener('pointerdown',event=>{
  if(!controlLayoutEditing)return;
  const target=event.target.closest?.('#stick,#fire,#reload,#weaponBar,#actions,#mapOverviewQuick,#problemPointQuick,#cameraToolbarToggle');
  if(!target||target.hidden)return;
  event.preventDefault();event.stopImmediatePropagation();
  const rect=target.getBoundingClientRect(),startX=event.clientX,startY=event.clientY,left=rect.left,top=rect.top;
  target.setPointerCapture?.(event.pointerId);
  const move=e=>{if(e.pointerId!==event.pointerId)return;const x=Math.max(0,Math.min(innerWidth-rect.width,left+e.clientX-startX)),y=Math.max(0,Math.min(innerHeight-rect.height,top+e.clientY-startY));target.style.left=Math.round(x)+'px';target.style.top=Math.round(y)+'px';target.style.right='auto';target.style.bottom='auto';target.style.transform='none';};
  const end=e=>{if(e.pointerId!==event.pointerId)return;target.removeEventListener('pointermove',move);target.removeEventListener('pointerup',end);target.removeEventListener('pointercancel',end);saveControlLayout();};
  target.addEventListener('pointermove',move);target.addEventListener('pointerup',end);target.addEventListener('pointercancel',end);
 },true);
 restoreControlLayout();
 window.addEventListener('resize',restoreControlLayout);
}

function initInput() {
  installControlLayoutEditor();
  // A held movement touch must not prevent a second finger from activating HUD buttons.
  // Fire and weapon selection already own dedicated pointer handlers.
  const touchActionTimes=new WeakMap();
  document.addEventListener('pointerdown',e=>{
    if(!mobile||e.pointerType!=='touch')return;
    const button=e.target.closest?.('button');
    if(!button||button.disabled||button.id==='fire'||button.matches('[data-weapon]')||button.closest('#touch'))return;
    // Unlock Web Audio directly inside the trusted touch gesture before the synthetic click.
    if(button.id==='start')initializeGameAudio();
    touchActionTimes.set(button,performance.now());
    button.click();
  },{capture:true,passive:true});
  document.addEventListener('click',e=>{
    if(!mobile||e.detail===0)return;
    const button=e.target.closest?.('button');
    const activatedAt=button&&touchActionTimes.get(button);
    if(activatedAt!==undefined&&performance.now()-activatedAt<900){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
  window.addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();toggleCameraMode();return;}if(state.playerDead&&(e.code==='KeyQ'||e.code==='KeyE')){cycleSpectator(e.code==='KeyE'?1:-1);return;}state.keys.add(e.code);if(e.code==='KeyR')reload();if(e.code==='KeyF')toggleFullscreen();if(state.cameraMode&&e.code==='Space')state.cameraFlyVertical=1;if(state.cameraMode&&(e.code==='ControlLeft'||e.code==='ControlRight'))state.cameraFlyVertical=-1;});
  window.addEventListener('keyup',e=>{state.keys.delete(e.code);if(state.cameraMode&&(e.code==='Space'||e.code==='ControlLeft'||e.code==='ControlRight'))state.cameraFlyVertical=0;});
  canvas.addEventListener('click',()=>{if(!MAP_EDIT_MODE&&!mobile&&state.started)canvas.requestPointerLock?.()});
  let ignoreNextPointerLockMove=false,initialPointerLockPending=true;
  document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===canvas&&initialPointerLockPending){initialPointerLockPending=false;ignoreNextPointerLockMove=true;camera.rotation.x=0;}});
  window.addEventListener('mousemove',e=>{if(!state.playerDead&&document.pointerLockElement===canvas){if(ignoreNextPointerLockMove){ignoreNextPointerLockMove=false;return;}camera.rotation.y+=e.movementX*.0022*state.lookSensitivity;camera.rotation.x=Math.max(-1.35,Math.min(1.35,camera.rotation.x+e.movementY*.0022*state.lookSensitivity))}});
  // Desktop firing is canvas-only. Mobile taps must never synthesize a shot; the FIRE pointer control owns touch shooting.
  canvas.addEventListener('mousedown',e=>{if(!mobile&&e.button===0&&state.started){state.fireInputSource='desktop-mousedown';state.firing=true;fire()}});
  window.addEventListener('mouseup',e=>{if(e.button===0)state.firing=false});
  window.addEventListener('blur',()=>{state.keys.clear();state.firing=false});
  const stick=$('stick'),nub=$('nub');let stickId=null,origin=null,lastStickTrace=0;
  stick.addEventListener('pointerdown',e=>{if(stickId!==null)return;stickId=e.pointerId;origin={x:e.clientX,y:e.clientY};e.preventDefault();});
  window.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;const dx=e.clientX-origin.x,dy=e.clientY-origin.y,len=Math.max(1,Math.hypot(dx,dy)),k=Math.min(1,48/len);state.joy.x=dx/48*k;state.joy.y=dy/48*k;nub.style.transform='translate('+state.joy.x*38+'px,'+state.joy.y*38+'px)';const now=performance.now();if(now-lastStickTrace>120){lastStickTrace=now;gameLogEvent('movement-stick',{pointerType:e.pointerType,pointerId:e.pointerId,dx:+dx.toFixed(1),dy:+dy.toFixed(1),axisX:+state.joy.x.toFixed(2),axisY:+state.joy.y.toFixed(2)})}});
  const resetStick=e=>{if(e&&e.pointerId!==stickId)return;stickId=null;state.joy.x=state.joy.y=0;nub.style.transform=''};
  window.addEventListener('pointerup',resetStick);window.addEventListener('pointercancel',resetStick);
  const look=$('look');let lookId=null,last=null,lastLookTrace=0;look.addEventListener('pointerdown',e=>{if(lookId!==null)return;lookId=e.pointerId;last={x:e.clientX,y:e.clientY};try{look.setPointerCapture(e.pointerId)}catch{}e.preventDefault();});
  window.addEventListener('pointermove',e=>{if(state.playerDead||e.pointerId!==lookId)return;const delta=readPointerDelta(e,last),{dx,dy}=delta;last=delta.last;if(!dx&&!dy)return;camera.rotation.y+=dx*.0095*state.lookSensitivity;camera.rotation.x=Math.max(-1.3,Math.min(1.3,camera.rotation.x+dy*.0095*state.lookSensitivity));const now=performance.now();if(now-lastLookTrace>120){lastLookTrace=now;gameLogEvent('look-swipe',{pointerType:e.pointerType,pointerId:e.pointerId,dx:+dx.toFixed(1),dy:+dy.toFixed(1),yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3),sensitivity:state.lookSensitivity})}});
  const stopLook=e=>{if(e&&e.pointerId!==lookId)return;lookId=null;last=null};window.addEventListener('pointerup',stopLook);window.addEventListener('pointercancel',stopLook);look.addEventListener('lostpointercapture',stopLook);
  const fireButton=$('fire'),fireNub=$('fireNub');let fireId=null,fireLast=null;
  fireButton.addEventListener('pointerdown',e=>{
    e.preventDefault();fireId=e.pointerId;fireButton.setPointerCapture(e.pointerId);
    const r=fireButton.getBoundingClientRect();fireLast={x:e.clientX,y:e.clientY};
    state.fireInputSource='touch-fire-pointerdown';gameLogEvent('fire-control-down',{pointerType:e.pointerType,pointerId:e.pointerId,x:e.clientX,y:e.clientY});state.firing=true;fireButton.classList.add('active');fire();
  });
  fireButton.addEventListener('pointermove',e=>{
    if(e.pointerId!==fireId||!fireLast)return;
    const delta=readPointerDelta(e,fireLast),{dx,dy}=delta;fireLast=delta.last;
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
  weaponBar.hidden=true;weaponBar.setAttribute('aria-hidden','true');weaponBar.style.setProperty('display','none','important');weaponBar.style.setProperty('pointer-events','none','important');
  weaponBar.style.zIndex='30';
  for(const button of weaponBar.querySelectorAll('[data-weapon]')){
    button.style.pointerEvents='auto';
    button.style.touchAction='manipulation';button.style.zIndex='41';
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
  $('manualScreensQuick').addEventListener('click',openManualScreensPanel);
  $('hudScreensQuick')?.addEventListener('click',openManualScreensPanel);
  $('manualScreensClose').addEventListener('click',closeManualScreensPanel);
  $('manualScreensChoose').addEventListener('click',()=>$('manualScreensInput').click());
  $('manualScreensInput').addEventListener('change',handleManualScreensSelection);
  $('manualScreensSend').addEventListener('click',sendManualScreenshots);
  $('mapOverviewQuick').addEventListener('click',submitMapOverviewReport);
  $('pause').addEventListener('click',()=>{
    if(!state.started)return;
    state.started=false;$('weaponBar').hidden=true;$('weaponBar').setAttribute('aria-hidden','true');state.paused=true;updateBotModeMenu();state.firing=false;$('cameraToolbarToggle').hidden=true;$('cameraPlacementPanel').hidden=true;$('cameraToolbarToggle').setAttribute('aria-expanded','false');window.__SOLO_CAMERA_PANEL_OPEN__=false;
    gameLogEvent('game-paused',{weapon:state.weaponSlot,position:{x:camera.position.x,z:camera.position.z}});
    scene.metadata?.poisonRiverStage1?.ambience?.setGamePaused?.(true);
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
    if(hit?.hit&&!isBotMeshDescendant(hit.pickedMesh,bot.root))continue;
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
function getManualCameraPlacementError(id,x,z,y){
 if(!Number.isInteger(Number(id))||Number(id)<1||Number(id)>30)return 'Неверный номер камеры.';
 if(![x,z,y].every(Number.isFinite))return 'Положение камеры не определено.';
 // Camera IDs are labels only; any reachable player viewpoint is valid.
 return null;
}
function setManualCameraStatus(message,stateName='info'){
 const el=$('cameraPlacementStatus');
 if(el){el.textContent=message;el.dataset.state=stateName;}
}
function persistManualCameraSlots(){
 try{
  const payload=manualCameraSlots.map((slot,index)=>slot?{id:index+1,...slot}:null);
  localStorage.setItem(MANUAL_CAMERA_STORAGE_KEY,JSON.stringify({format:4,map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,layout:'user-audited-30-camera-points',slots:payload}));
  drawMinimap();return true;
 }catch(error){setManualCameraStatus('Не удалось сохранить камеры в этом браузере: '+String(error?.message||error),'error');return false;}
}
function restoreManualCameraSlots(){
 let data=null;try{data=JSON.parse(localStorage.getItem(MANUAL_CAMERA_STORAGE_KEY)||'null');}catch{}
 if(!data){
  try{const legacy=JSON.parse(localStorage.getItem(LEGACY_MANUAL_CAMERA_STORAGE_KEY)||'null');
   const legacySlots=Array.isArray(legacy)?legacy:(Array.isArray(legacy?.slots)?legacy.slots:[]);
   const poisonRiverLayout=legacySlots.some(p=>p&&!p.skipped&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(Math.abs(p.x)>53||Math.abs(p.z)>42));
   const legacyBelongsHere=MAP_SELECTION==='city-v3'&&(legacy?.map==='WG 2.0 City V3'||legacy?.map==='city-v3'||Array.isArray(legacy))&&!poisonRiverLayout||MAP_SELECTION==='poison-river'&&poisonRiverLayout;
   if(legacyBelongsHere){data={...legacy,map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,slots:legacySlots};localStorage.setItem(MANUAL_CAMERA_STORAGE_KEY,JSON.stringify(data));}
  }catch{}
 }
 const savedMap=Array.isArray(data)?null:data?.map;if(savedMap&&savedMap!==MAP_SELECTION)return;
 const slots=Array.isArray(data)?data:(Array.isArray(data?.slots)?data.slots:[]);
 for(const item of slots){
  const id=Number(item?.id);if(!Number.isInteger(id)||id<1||id>30)continue;
  if(item.skipped){manualCameraSlots[id-1]={skipped:true};continue;}
  if(![item.x,item.y,item.z,item.yaw,item.pitch].every(Number.isFinite))continue;
  if(item.source==='approved')continue;
  manualCameraSlots[id-1]={x:item.x,y:item.y,z:item.z,yaw:item.yaw,pitch:item.pitch,source:'manual',updatedAt:item.updatedAt||null};
 }
 const next=manualCameraSlots.findIndex(slot=>slot===null);selectedManualCameraId=next>=0?next+1:1;
}
function updateManualCameraSelection(){
 const select=$('cameraPlacementSelect');if(select)select.value=String(selectedManualCameraId);
 const slot=manualCameraSlots[selectedManualCameraId-1];
 const save=$('cameraPlaceHere');if(save){save.textContent='● '+String(selectedManualCameraId).padStart(2,'0');save.dataset.saved=slot&&!slot.skipped?'true':'false';save.setAttribute('aria-label',(slot&&!slot.skipped?'Заменить камеру ':'Установить камеру ')+String(selectedManualCameraId).padStart(2,'0')+' в текущем месте');}
 const configured=manualCameraSlots.filter(item=>item&&!item.skipped).length,skipped=manualCameraSlots.filter(item=>item?.skipped).length;
 const progress=$('cameraPlacementProgress');if(progress)progress.textContent=configured+'/30 · пропущено '+skipped;
 if(slot?.skipped)setManualCameraStatus('Камера №'+selectedManualCameraId+' пропущена. Её можно выбрать снова и сохранить.','warning');
 else if(slot)setManualCameraStatus('Камера №'+selectedManualCameraId+' сохранена в выбранной тобой точке. Можно перейти к ней или заменить положение.','success');
 else setManualCameraStatus('Камера №'+selectedManualCameraId+' свободна. Выбери проблемное место, направь обзор и сохрани точку.','info');
 drawMinimap();
}
function saveCurrentManualCamera(){
 if(!camera){setManualCameraStatus('Игровая камера ещё не создана. Начни игровой осмотр и повтори сохранение.','error');return false;}
 const id=selectedManualCameraId,x=+camera.position.x.toFixed(3),z=+camera.position.z.toFixed(3),y=+camera.position.y.toFixed(3);
 const error=getManualCameraPlacementError(id,x,z,y);
 if(error){setManualCameraStatus(error,'warning');gameLogEvent('manual-camera-save-rejected',{id,x,y:camera.position.y,z,reason:error});return false;}
 const slot={x,y,z,yaw:+camera.rotation.y.toFixed(4),pitch:+camera.rotation.x.toFixed(4),source:'manual',updatedAt:new Date().toISOString()};
 const previous=manualCameraSlots[id-1];
 manualCameraSlots[id-1]=slot;
 if(!persistManualCameraSlots()){manualCameraSlots[id-1]=previous;updateManualCameraSelection();return false;}
 gameLogEvent('manual-camera-saved',{id,x,y,z,yaw:slot.yaw,pitch:slot.pitch});
 updateManualCameraSelection();
 setManualCameraStatus('✓ Камера №'+String(id).padStart(2,'0')+' установлена в текущей точке. Координаты и направление сохранены.','success');
 return true;
}
function skipManualCamera(){
 const id=selectedManualCameraId,previous=manualCameraSlots[id-1];
 if(!previous){setManualCameraStatus('Камера №'+id+' уже свободна.','info');return;}
 manualCameraSlots[id-1]=null;
 if(!persistManualCameraSlots()){manualCameraSlots[id-1]=previous;return;}
 setManualCameraStatus('Точка камеры №'+id+' удалена. Слот свободен для нового ракурса; полный отчёт пока не соберётся.','warning');
 updateManualCameraSelection();
}
function goToManualCamera(){
 const slot=manualCameraSlots[selectedManualCameraId-1];
 if(!slot||slot.skipped){setManualCameraStatus('Для камеры №'+selectedManualCameraId+' нет сохранённой точки.','warning');return false;}
 camera.position.set(slot.x,slot.y,slot.z);camera.rotation.set(slot.pitch,slot.yaw,0);
 if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));
 const panel=$('cameraPlacementPanel');if(panel)panel.hidden=true;
 $('cameraToolbarToggle')?.setAttribute('aria-expanded','false');window.__SOLO_CAMERA_PANEL_OPEN__=false;
 setManualCameraStatus('Переход к камере №'+selectedManualCameraId+'. Панель закрыта, обзор свободен.','success');
 drawMinimap();return true;
}
function exportManualCameraSlots(){
 const payload={format:4,map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,createdAt:new Date().toISOString(),rules:{nominalPlayerEyeHeightMeters:1.72,placement:'user-selected-world-position-and-direction'},slots:manualCameraSlots.map((slot,index)=>slot?{id:index+1,...slot}:null)};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');
 anchor.href=url;anchor.download=MAP_SELECTION+'-manual-cameras-30.json';document.body.appendChild(anchor);anchor.click();window.__SOLO_CAMERA_EXPORT_AUDIT__={filename:anchor.download,bytes:blob.size,createdAt:Date.now()};anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 setManualCameraStatus('Экспортированы 30 номеров: '+manualCameraSlots.filter(Boolean).length+' заполнено/пропущено.','success');
}
function readManualCameraLayoutForCapture(){
 let data=null;try{data=JSON.parse(localStorage.getItem(MANUAL_CAMERA_STORAGE_KEY)||'null');}catch{}
 const raw=Array.isArray(data)?data:(Array.isArray(data?.slots)?data.slots:[]),slots=Array(30).fill(null);
 for(const item of raw){
  const id=Number(item?.id);if(!Number.isInteger(id)||id<1||id>30)continue;
  if(item.skipped||item.source==='approved')continue;
  if([item.x,item.y,item.z,item.yaw,item.pitch].every(Number.isFinite))slots[id-1]={id,x:item.x,y:item.y,z:item.z,yaw:item.yaw,pitch:item.pitch,source:'manual',updatedAt:item.updatedAt||null};
 }
 return slots;
}
function validateManualCameraLayout(slots){
 if(!Array.isArray(slots)||slots.length!==30)throw new Error('Нужны ровно 30 пронумерованных камер.');
 const missing=slots.map((slot,index)=>!slot||slot.skipped?index+1:null).filter(Boolean);
 if(missing.length)throw new Error('Не установлены камеры: '+missing.map(id=>'№'+id).join(', ')+'. Для полного отчёта нужны 30 реальных позиций.');
 for(const slot of slots){
  const error=getManualCameraPlacementError(slot.id,slot.x,slot.z,slot.y);
  if(error)throw new Error('Камера №'+slot.id+': '+error);
 }
 return true;
}
function initManualCameraTools(){
 restoreManualCameraSlots();
 const select=$('cameraPlacementSelect');
 if(select){
  select.innerHTML=Array.from({length:30},(_,i)=>'<option value="'+(i+1)+'">КАМЕРА №'+String(i+1).padStart(2,'0')+'</option>').join('');
  select.value=String(selectedManualCameraId);
  select.addEventListener('change',()=>{selectedManualCameraId=Math.max(1,Math.min(30,Number(select.value)||1));updateManualCameraSelection();});
 }
 $('cameraPlaceHere')?.addEventListener('click',saveCurrentManualCamera);
 $('cameraStepLeft')?.addEventListener('click',()=>{selectedManualCameraId=Math.max(1,selectedManualCameraId-1);updateManualCameraSelection();});
 $('cameraStepRight')?.addEventListener('click',()=>{selectedManualCameraId=Math.min(30,selectedManualCameraId+1);updateManualCameraSelection();});
 const toggleCameraPanel=forceOpen=>{
  const panel=$('cameraPlacementPanel'),open=typeof forceOpen==='boolean'?forceOpen:panel.hidden;
  panel.hidden=!open;$('cameraToolbarToggle').setAttribute('aria-expanded',String(open));
  window.__SOLO_CAMERA_PANEL_OPEN__=open;
  if(open){if(document.pointerLockElement===canvas)document.exitPointerLock?.();}
  else if(state.started&&!mobile&&canvas.requestPointerLock){try{canvas.requestPointerLock();}catch{}}
  setManualCameraStatus(open?'Выбрана камера №'+selectedManualCameraId+'. На ПК F6 открывает эту панель; курсор освобождён для кнопок.':'Панель закрыта. Управление обзором снова активно.','info');
  drawMinimap();
 };
 $('cameraToolbarToggle')?.addEventListener('click',()=>toggleCameraPanel());
 window.addEventListener('keydown',event=>{
  if(event.code==='F6'&&state.started&&!state.paused){event.preventDefault();toggleCameraPanel();}
 });
 $('cameraSkip')?.addEventListener('click',skipManualCamera);
 $('cameraGoTo')?.addEventListener('click',goToManualCamera);
 $('cameraExport')?.addEventListener('click',exportManualCameraSlots);
 $('cameraReport')?.addEventListener('click',submitMapOverviewReport);
 updateManualCameraSelection();
}


const PROBLEM_POINTS_KEY='solo_problem_points_'+MAP_SELECTION+'_v1',LEGACY_PROBLEM_POINTS_KEY='solo_wg2_problem_points_v1',PROBLEM_POINTS_PATH='logs/map-problem-points/'+MAP_SELECTION+'.json',LEGACY_PROBLEM_POINTS_PATH='logs/map-problem-points/active.json';
const problemPoints=Array(5).fill(null);let problemPointsBusy=false;
function restoreProblemPoints(){
 try{
  let a=JSON.parse(localStorage.getItem(PROBLEM_POINTS_KEY)||'null');
  if(!Array.isArray(a)){
   const legacy=JSON.parse(localStorage.getItem(LEGACY_PROBLEM_POINTS_KEY)||'null'),items=Array.isArray(legacy)?legacy:(Array.isArray(legacy?.points)?legacy.points:[]);
   const poisonRiverLayout=items.some(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(Math.abs(p.x)>53||Math.abs(p.z)>42));
   const belongs=MAP_SELECTION==='city-v3'&&(legacy?.map==='WG 2.0 City V3'||Array.isArray(legacy))&&!poisonRiverLayout||MAP_SELECTION==='poison-river'&&poisonRiverLayout;
   if(belongs){a=items;localStorage.setItem(PROBLEM_POINTS_KEY,JSON.stringify(a));}
  }
  if(Array.isArray(a))for(const p of a){const id=Number(p?.id);if(Number.isInteger(id)&&id>=1&&id<=5&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&typeof p.description==='string')problemPoints[id-1]=p;}
 }catch{}
}
function persistProblemPointsLocal(){try{localStorage.setItem(PROBLEM_POINTS_KEY,JSON.stringify(problemPoints.filter(Boolean)))}catch{}}
function drawProblemPointMarkers(ctx,px,py){for(const p of problemPoints){if(!p)continue;const x=px(p.x),y=py(p.z);ctx.beginPath();ctx.fillStyle='#ffc44d';ctx.strokeStyle='#38240a';ctx.lineWidth=1.6;ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#201606';ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(p.id),x,y)}}
function setProblemPointsStatus(m,s='info'){const el=$('problemPointsStatus');if(el){el.textContent=m;el.dataset.state=s}}
async function syncProblemPointsGitHub(eventType=null,point=null){
 const token=await requestReportToken();if(!token)throw Error('Синхронизация отменена');
 const payload={format:3,map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,updatedAt:new Date().toISOString(),limit:5,points:problemPoints.filter(Boolean)};
 const files=[{path:PROBLEM_POINTS_PATH,base64:encodeGameplayLog(JSON.stringify(payload))}];
 if(eventType&&point){const eventAt=new Date().toISOString(),date=reportDateFolder(eventAt),stamp=eventAt.replace(/[:.]/g,'-'),event={type:'map-problem-point-event',event:eventType,createdAt:eventAt,pointCreatedAt:point.createdAt||null,map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,point:{...point,status:eventType==='closed'?'closed':'active'}};files.push({path:datedReportPath('points',date,stamp+'-'+MAP_SELECTION+'-point-'+point.id+'-'+eventType+'.json'),base64:encodeGameplayLog(JSON.stringify(event))});}
 return uploadMapReportBatch(files,token,'Update active map problem points'+(eventType?' ('+eventType+')':''));
}
async function loadProblemPointsFromGitHub(){const token=savedGameplayToken();if(!token)return;try{let response=null,data=null;for(const path of [PROBLEM_POINTS_PATH,LEGACY_PROBLEM_POINTS_PATH]){const r=await fetch('https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents/'+path+'?ref='+encodeURIComponent(GAME_LOG_BRANCH),{headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'}});if(r.status===404)continue;if(!r.ok)throw Error('HTTP '+r.status);const f=await r.json(),candidate=JSON.parse(decodeURIComponent(escape(atob(f.content.replace(/\\s/g,'')))));const items=Array.isArray(candidate.points)?candidate.points:[];const poisonRiverLayout=items.some(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(Math.abs(p.x)>53||Math.abs(p.z)>42));const belongs=candidate.map===MAP_SELECTION||path===LEGACY_PROBLEM_POINTS_PATH&&(MAP_SELECTION==='city-v3'&&candidate.map==='WG 2.0 City V3'||MAP_SELECTION==='poison-river'&&poisonRiverLayout);if(!belongs)continue;response=r;data=candidate;break;}if(!response||!data||!Array.isArray(data.points))return;problemPoints.fill(null);for(const p of data.points){const id=Number(p?.id);if(Number.isInteger(id)&&id>=1&&id<=5&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&typeof p.description==='string')problemPoints[id-1]=p}persistProblemPointsLocal();drawMinimap();renderProblemPoints()}catch(err){setProblemPointsStatus('Не удалось загрузить отметки из GitHub: '+err.message,'warning')}}
function renderProblemPoints(){const list=$('problemPointsList');if(!list)return;list.replaceChildren();const active=problemPoints.filter(Boolean);if(!active.length){list.textContent='Активных проблемных точек нет.';return}for(const p of active){const row=document.createElement('article');row.className='problem-point-row';const title=document.createElement('strong');title.textContent='ТОЧКА №'+p.id;const desc=document.createElement('p');desc.textContent=p.description;const coords=document.createElement('small');coords.textContent='X '+p.x.toFixed(2)+' · Z '+p.z.toFixed(2)+' · направление '+p.yaw.toFixed(2);const actions=document.createElement('div');actions.className='problem-point-actions';const go=document.createElement('button');go.type='button';go.textContent='ПЕРЕЙТИ';go.onclick=()=>{camera.position.set(p.x,p.y,p.z);camera.rotation.set(p.pitch,p.yaw,0);if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0))};const accept=document.createElement('button');accept.type='button';accept.textContent='ПРИНЯТЬ И УДАЛИТЬ';accept.onclick=async()=>{if(!confirm('Ты принимаешь исправление точки №'+p.id+'? Она будет удалена из активных проблемных зон.'))return;problemPoints[p.id-1]=null;persistProblemPointsLocal();try{await syncProblemPointsGitHub('closed',p);setProblemPointsStatus('Точка №'+p.id+' закрыта и удалена из GitHub.','success')}catch(err){problemPoints[p.id-1]=p;persistProblemPointsLocal();setProblemPointsStatus('Не удалось закрыть точку в GitHub: '+err.message,'error')}renderProblemPoints();drawMinimap()};actions.append(go,accept);row.append(title,desc,coords,actions);list.append(row)}}
async function createProblemPoint(){activateReportPresentation();if(!camera||problemPointsBusy)return;const slot=problemPoints.findIndex(p=>!p);if(slot<0){setProblemPointsStatus('Лимит: 5 активных точек. Сначала прими исправление одной из них.','warning');$('problemPointsPanel').hidden=false;renderProblemPoints();return}const details=await requestReportForm({title:'ОТМЕТИТЬ ПРОБЛЕМНУЮ ЗОНУ',descriptionLabel:'Что нужно проверить в этой точке?',placeholder:'Опиши проблему на карте…'});if(!details)return;const description=details.description;if(!description.trim()){setProblemPointsStatus('Описание обязательно. Точка не сохранена.','warning');return}const p={id:slot+1,x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3),yaw:+camera.rotation.y.toFixed(4),pitch:+camera.rotation.x.toFixed(4),description:description.trim(),status:'active',createdAt:new Date().toISOString()};problemPoints[slot]=p;persistProblemPointsLocal();drawMinimap();renderProblemPoints();$('problemPointsPanel').hidden=false;problemPointsBusy=true;setProblemPointsStatus('Сохраняю точку №'+p.id+' в GitHub…','working');try{await syncProblemPointsGitHub('created',p);setProblemPointsStatus('Точка №'+p.id+' сохранена. На миникарте она отмечена номером '+p.id+'.','success')}catch(err){problemPoints[slot]=null;persistProblemPointsLocal();drawMinimap();renderProblemPoints();setProblemPointsStatus('GitHub не принял точку: '+err.message+'.','error')}finally{problemPointsBusy=false}}
function initProblemPointTools(){restoreProblemPoints();renderProblemPoints();$('problemPointQuick')?.addEventListener('click',createProblemPoint);$('problemPointsOpen')?.addEventListener('click',()=>{$('problemPointsPanel').hidden=!$('problemPointsPanel').hidden;renderProblemPoints()});$('problemPointsClose')?.addEventListener('click',()=>$('problemPointsPanel').hidden=true);void loadProblemPointsFromGitHub()}

function createMinimapProjection(width,height,pad,bounds){
  const minX=Number(bounds?.minX),maxX=Number(bounds?.maxX),minZ=Number(bounds?.minZ),maxZ=Number(bounds?.maxZ);
  const spanX=Math.max(1,maxX-minX),spanZ=Math.max(1,maxZ-minZ);
  const scale=Math.min((width-pad*2)/spanX,(height-pad*2)/spanZ);
  const mapWidth=spanX*scale,mapHeight=spanZ*scale,left=(width-mapWidth)/2,top=(height-mapHeight)/2;
  return {scale,left,top,width:mapWidth,height:mapHeight,
    px:x=>left+(x-minX)*scale,
    py:z=>top+(z-minZ)*scale};
}
function drawMinimap(){
  const canvas=$('minimap'),ctx=canvas?.getContext('2d');if(!ctx||!scene||!camera)return;
  const width=canvas.width,height=canvas.height,pad=8,bounds=getMapOverviewBounds();
  const projection=createMinimapProjection(width,height,pad,bounds),{px,py,scale}=projection;
  ctx.clearRect(0,0,width,height);ctx.fillStyle='#101a20e8';ctx.fillRect(0,0,width,height);
  // The projection uses the playable foundation bounds, exactly the same world X/Z
  // coordinates as movement, collision geometry and the 30-camera zone grid.
  ctx.strokeStyle='#8b9a91';ctx.lineWidth=1;ctx.strokeRect(projection.left,projection.top,projection.width,projection.height);
  ctx.strokeStyle='#ffffff18';ctx.beginPath();ctx.moveTo(px(0),projection.top);ctx.lineTo(px(0),projection.top+projection.height);ctx.moveTo(projection.left,py(0));ctx.lineTo(projection.left+projection.width,py(0));ctx.stroke();
  // Draw only collision geometry from the active world; stale hand-drawn map
  // coordinates made the old radar disagree with City V3's actual streets.
  const mapFeatures=scene.metadata?.wg2?.minimapFeatures;
  if(Array.isArray(mapFeatures)){
    for(const feature of mapFeatures){
      if(!feature||![feature.x,feature.z,feature.w,feature.d].every(Number.isFinite))continue;
      const x=px(feature.x-feature.w/2),y=py(feature.z-feature.d/2),w=Math.max(1,feature.w*scale),h=Math.max(1,feature.d*scale);
      ctx.fillStyle=feature.kind==='road'?'#26343bdc':feature.kind==='sidewalk'?'#7b8580c9':'#a49b8acb';
      ctx.fillRect(x,y,w,h);
      if(feature.kind==='building'){ctx.strokeStyle='#d0c5ad';ctx.lineWidth=.8;ctx.strokeRect(x,y,w,h);}
    }
  }
  ctx.fillStyle='#9aa69b88';
  for(const b of collisionBoxes){
    const x=px(b.minX),y=py(b.minZ),w=Math.max(1,(b.maxX-b.minX)*scale),h=Math.max(1,(b.maxZ-b.minZ)*scale);
    ctx.fillRect(x,y,w,h);
  }
  const site=ACTIVE_BOMB_SITE;
  if(POISON_RIVER_MODE){const a=POISON_RIVER_STAGE1_MODE?getStage1Objective('A'):POISON_RIVER_SPEC.objectives.A;ctx.strokeStyle='#d9c36e';ctx.lineWidth=1.4;ctx.strokeRect(px(a.x-7),py(a.z-7),14*scale,14*scale);ctx.fillStyle='#d9c36e';ctx.fillRect(px(a.x-1.8),py(a.z-1.8),3.6*scale,3.6*scale);}
  ctx.strokeStyle='#45d4df';ctx.lineWidth=1.4;
  if(site&&Number.isFinite(site.x+site.z)){ctx.strokeRect(px(site.x-7),py(site.z-7),14*scale,14*scale);ctx.fillStyle='#e6b44f';ctx.fillRect(px(site.x-1.8),py(site.z-1.8),3.6*scale,3.6*scale);}
  for(const [team,color] of [['T','#a75c4d'],['CT','#527b9c']]){
    const spawn=POISON_RIVER_MODE?getSelectedMapSpawn(team):getPlayerSpawn(team);
    if(spawn&&Number.isFinite(spawn.x+spawn.z)){ctx.fillStyle=color;ctx.beginPath();ctx.arc(px(spawn.x),py(spawn.z),3.2,0,Math.PI*2);ctx.fill();}
  }
  for(const bot of state.bots){if(!bot.alive)continue;ctx.beginPath();ctx.fillStyle=bot.team==='ally'?'#73b9e8':'#ed7468';ctx.arc(px(bot.root.position.x),py(bot.root.position.z),2.7,0,Math.PI*2);ctx.fill();}
  drawProblemPointMarkers(ctx,px,py);
  if(window.__SOLO_CAMERA_PANEL_OPEN__){
    for(let index=0;index<manualCameraSlots.length;index++){
      const slot=manualCameraSlots[index];if(!slot||slot.skipped)continue;
      const sx=px(slot.x),sy=py(slot.z),length=7;
      const ex=px(slot.x+Math.sin(slot.yaw)*length),ey=py(slot.z+Math.cos(slot.yaw)*length);
      ctx.beginPath();ctx.strokeStyle='#35ed8c';ctx.lineWidth=1.7;ctx.moveTo(sx,sy);ctx.lineTo(ex,ey);ctx.stroke();
      ctx.beginPath();ctx.fillStyle='#18f078';ctx.strokeStyle='#062b19';ctx.lineWidth=1.4;ctx.arc(sx,sy,4.1,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#eaffef';ctx.font='bold 7px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(index+1),sx,sy);
      if(index+1===selectedManualCameraId){ctx.beginPath();ctx.strokeStyle='#f6ff9b';ctx.lineWidth=1.4;ctx.arc(sx,sy,6.5,0,Math.PI*2);ctx.stroke();}
    }
  }
  const x=px(camera.position.x),y=py(camera.position.z),forward=cameraForwardOnMap();
  ctx.save();ctx.translate(x,y);ctx.rotate(minimapArrowCanvasAngle(forward));ctx.fillStyle='#fff';ctx.strokeStyle='#101820';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4.5,5);ctx.lineTo(0,3);ctx.lineTo(-4.5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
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
  if(rising(4)||rising(5))state.keys.add('ShiftLeft');else if(!down(4)&&!down(5))state.keys.delete('ShiftLeft');
 }
 state.gamepadButtons=buttons.map(b=>!!b&&(!!b.pressed||(b.value||0)>.5));
}
function installHudV3(){
 const tools=$('hudV3Tools'),actions=$('actions');if(!tools||!actions||tools.dataset.bound)return;tools.dataset.bound='1';
 const eye=$('eyeToggle'),fps=$('fps'),full=$('fullScreen'),pause=$('pause'),ammo=$('ammo');
 if(fps)tools.append(fps);if(full)tools.append(full);if(pause)tools.append(pause);if(eye)tools.append(eye);if(ammo)tools.append(ammo);const cameraMode=$('cameraModeQuick');if(cameraMode)tools.append(cameraMode);
 for(const id of ['mapOverviewQuick','logsQuick','issueQuick','cameraToolbarToggle','problemPointQuick','manualScreensQuick']){
  const el=$(id);if(el)actions.append(el);
 }
 const legacyClose=$('reportsClose');legacyClose?.addEventListener('click',()=>{actions.classList.remove('open');eye?.setAttribute('aria-pressed','false');});
 eye?.addEventListener('click',()=>{
  const open=!actions.classList.contains('open');
  actions.classList.toggle('open',open);eye.setAttribute('aria-pressed',String(open));eye.setAttribute('aria-label',open?'Скрыть диагностические кнопки':'Показать диагностические кнопки');eye.title=open?'Скрыть диагностические кнопки':'Показать диагностические кнопки';
  if(open&&document.pointerLockElement===canvas)document.exitPointerLock?.();
 });
 $('cameraToolbarToggle')?.addEventListener('click',()=>{actions.classList.remove('open');eye?.setAttribute('aria-pressed','false');});
 const round=$('round'),timer=$('timer'),roundOut=$('hudRound'),timerOut=$('hudV3Timer');
 const sync=()=>{if(roundOut)roundOut.textContent=BOT_SYSTEM_ENABLED?(round?.textContent||'РАУНД'):'СВОБОДНЫЙ ОСМОТР';if(timerOut)timerOut.textContent=BOT_SYSTEM_ENABLED?(timer?.textContent||'00:00'):'БОТЫ ОТКЛЮЧЕНЫ';};
 if(round&&timer){new MutationObserver(sync).observe(round,{childList:true,characterData:true,subtree:true});new MutationObserver(sync).observe(timer,{childList:true,characterData:true,subtree:true});}sync();
 const prev=$('weaponPrev'),next=$('weaponNext'),slots=['rifle','pistol','knife'];
 const cycle=direction=>{const index=slots.indexOf(state.weaponSlot);selectWeapon(slots[(index+direction+slots.length)%slots.length],'touch-arrow');};
 prev?.addEventListener('click',()=>cycle(-1));next?.addEventListener('click',()=>cycle(1));
 const jump=()=>{if(state.cameraMode)return;if(POISON_RIVER_STAGE1_MODE){if(state.started&&!state.playerDead&&motor.jump())gameLogEvent('player-jump',{source:'input',map:MAP_SELECTION});return;}if(state.started&&!state.playerDead&&state.jumpVelocity===0&&camera.position.y<=state.jumpGroundY+.03){state.jumpVelocity=POISON_RIVER_MODE?9.5:6.2;gameLogEvent('player-jump',{source:'input',map:MAP_SELECTION});}};
 $('jumpButton')?.addEventListener('pointerdown',event=>{event.preventDefault();jump();});
 $('cameraRise')?.addEventListener('pointerdown',event=>{event.preventDefault();state.cameraFlyVertical=1;});
 $('cameraDescend')?.addEventListener('pointerdown',event=>{event.preventDefault();state.cameraFlyVertical=-1;});
 for(const id of ['cameraRise','cameraDescend']){const button=$(id);button?.addEventListener('pointerup',()=>{state.cameraFlyVertical=0;});button?.addEventListener('pointercancel',()=>{state.cameraFlyVertical=0;});button?.addEventListener('lostpointercapture',()=>{state.cameraFlyVertical=0;});}
 $('cameraModeQuick')?.addEventListener('click',toggleCameraMode);
 document.addEventListener('keydown',event=>{if(event.code==='KeyJ'||(event.code==='Space'&&!state.cameraMode)){event.preventDefault();jump();}},{passive:false});
 $('cameraPanelClose')?.addEventListener('click',()=>{const panel=$('cameraPlacementPanel');if(!panel)return;panel.hidden=true;$('cameraToolbarToggle')?.setAttribute('aria-expanded','false');window.__SOLO_CAMERA_PANEL_OPEN__=false;if(state.started&&!mobile&&canvas.requestPointerLock){try{canvas.requestPointerLock();}catch{}}});
}

function toggleCameraMode(force){
 if(!state.started||state.playerDead)return false;
 const next=typeof force==='boolean'?force:!state.cameraMode;
 if(next===state.cameraMode)return true;
 state.cameraMode=next;state.cameraFlyVertical=0;state.jumpVelocity=0;state.firing=false;state.fireInputSource='';
 if(next){
  state.playerHitbox?.setEnabled(false);weaponRoot?.setEnabled(false);
  $('cameraFlightControls')?.removeAttribute('hidden');$('cameraRise')?.removeAttribute('hidden');$('cameraDescend')?.removeAttribute('hidden');
  $('cameraModeQuick').textContent='КАМ';$('cameraModeQuick').title='Выключить свободную камеру';$('cameraModeQuick').setAttribute('aria-label','Выключить режим камеры noclip');$('cameraModeQuick').setAttribute('aria-pressed','true');
  gameLogEvent('free-camera-enabled',{position:{x:+camera.position.x.toFixed(2),y:+camera.position.y.toFixed(2),z:+camera.position.z.toFixed(2)}});
 }else{
  const x=Math.max(POISON_RIVER_MODE?-74:-53,Math.min(POISON_RIVER_MODE?74:53,camera.position.x)),z=Math.max(POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?-148:-88):-42,Math.min(POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?148:88):42,camera.position.z));
  camera.position.x=x;camera.position.z=z;
  const floor=POISON_RIVER_MODE?activeMapWalkHeight(x,z):state.jumpGroundY;
  camera.position.y=floor+1.72;state.jumpGroundY=camera.position.y;state.poisonExposureSeconds=0;
  state.playerHitbox?.setEnabled(true);weaponRoot?.setEnabled(true);
  $('cameraFlightControls')?.setAttribute('hidden','');$('cameraRise')?.setAttribute('hidden','');$('cameraDescend')?.setAttribute('hidden','');
  $('cameraModeQuick').textContent='КАМ';$('cameraModeQuick').title='Свободная камера: движение сквозь стены и полёт · F3';$('cameraModeQuick').setAttribute('aria-label','Включить режим камеры noclip');$('cameraModeQuick').setAttribute('aria-pressed','false');
  gameLogEvent('free-camera-disabled',{position:{x:+x.toFixed(2),y:+camera.position.y.toFixed(2),z:+z.toFixed(2)}});
 }
 return true;
}
function updatePlayerToxicWaterExposure(dt){
  if(!POISON_RIVER_MODE||state.cameraMode)return;
  const footY=camera.position.y-1.72;
  if(activeMapWaterAt(camera.position.x,camera.position.z,footY)){
    const exposure=advancePoisonRiverExposure(state.poisonExposureSeconds,dt);state.poisonExposureSeconds=exposure.elapsedSeconds;
    if(exposure.damage>0){const previousHp=state.hp;state.hp=Math.max(0,state.hp-exposure.damage);gameLogEvent('player-toxic-water-damage',{damage:exposure.damage,ticks:exposure.ticks,exposureSeconds:+state.poisonExposureSeconds.toFixed(2),previousHp,remainingHp:state.hp,position:{x:+camera.position.x.toFixed(2),z:+camera.position.z.toFixed(2)}});$('health').textContent='HP '+state.hp;if(state.hp===0)handlePlayerDeath('toxic-water');}
  }else state.poisonExposureSeconds=0;
}
function updatePlayer(dt) {
  if(state.playerDead||!state.started)return;
  if(state.cameraMode){
    const forward=(state.keys.has('KeyW')?1:0)-(state.keys.has('KeyS')?1:0)-state.joy.y-state.gamepadMove.y;
    const strafe=(state.keys.has('KeyD')?1:0)-(state.keys.has('KeyA')?1:0)+state.joy.x+state.gamepadMove.x;
    const len=Math.hypot(forward,strafe)||1,fast=state.keys.has('ShiftLeft')||state.keys.has('ShiftRight');
    const speed=(fast?18:10)*dt,up=(state.keys.has('Space')?1:0)-(state.keys.has('ControlLeft')||state.keys.has('ControlRight')?1:0)+state.cameraFlyVertical;
    const f=cameraForwardOnMap(),right={x:f.z,z:-f.x};
    camera.position.x+=((f.x*forward+right.x*strafe)/len)*speed;
    camera.position.z+=((f.z*forward+right.z*strafe)/len)*speed;
    camera.position.y+=Math.max(-1,Math.min(1,up))*speed*.8;
    camera.position.x=Math.max(POISON_RIVER_MODE?-74:-58,Math.min(POISON_RIVER_MODE?74:58,camera.position.x));
    camera.position.z=Math.max(POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?-148:-92):-48,Math.min(POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?148:92):48,camera.position.z));
    camera.position.y=Math.max(-24,Math.min(POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?18:72):35,camera.position.y));
    state.lastMove={cameraMode:'noclip',speed:fast?18:10,vertical:up,x:+camera.position.x.toFixed(2),y:+camera.position.y.toFixed(2),z:+camera.position.z.toFixed(2)};
    if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));
    return;
  }
  if(POISON_RIVER_STAGE1_MODE){updateStage1Player(dt);return;}
  if(POISON_RIVER_MODE){const floorY=activeMapWalkHeight(camera.position.x,camera.position.z)+1.72;if(state.jumpVelocity!==0){state.jumpVelocity-=26*dt;camera.position.y+=state.jumpVelocity*dt;if(state.jumpVelocity<0&&camera.position.y<=floorY){camera.position.y=floorY;state.jumpVelocity=0;state.jumpGroundY=floorY;}}}else if(state.jumpVelocity!==0||camera.position.y>state.jumpGroundY){state.jumpVelocity-=18*dt;camera.position.y+=state.jumpVelocity*dt;if(camera.position.y<=state.jumpGroundY){camera.position.y=state.jumpGroundY;state.jumpVelocity=0;}}
  const forward=(state.keys.has('KeyW')?1:0)-(state.keys.has('KeyS')?1:0)-state.joy.y-state.gamepadMove.y;
  const strafe=(state.keys.has('KeyD')?1:0)-(state.keys.has('KeyA')?1:0)+state.joy.x+state.gamepadMove.x;
  const len=Math.hypot(forward,strafe)||1,inToxicWater=POISON_RIVER_MODE&&activeMapChannelAt(camera.position.x,camera.position.z),speed=(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight')?6.3:4.6)*(inToxicWater?.55:1)*dt;
  // Use the camera's actual world-space forward vector for movement and the map arrow.
  const forwardDirection=cameraForwardOnMap(),rightDirection={x:forwardDirection.z,z:-forwardDirection.x};
  const movement={x:(forwardDirection.x*forward+rightDirection.x*strafe)/len,z:(forwardDirection.z*forward+rightDirection.z*strafe)/len};
  const before={x:camera.position.x,z:camera.position.z};
  const intended={x:before.x+movement.x*speed,z:before.z+movement.z*speed};let resolved=moveWithAabbCollisions(camera.position,{x:movement.x*speed,z:movement.z*speed},collisionBoxes,.36,1.72,.10,collisionIndex);
  const bridgeLane=POISON_RIVER_MODE&&(POISON_RIVER_STAGE1_MODE?Math.abs(before.x+48)<=2.4&&Math.abs(before.z)<=12&&Math.abs(intended.x+48)<=2.4&&Math.abs(intended.z)<=12:Math.abs(before.x+58)<=2.4&&Math.abs(before.z)<=35&&Math.abs(intended.x+58)<=2.4&&Math.abs(intended.z)<=35);
  const tunnelLane=POISON_RIVER_MODE&&activeMapTunnelAt(before.x,before.z)&&activeMapTunnelAt(intended.x,intended.z);
  if(bridgeLane||tunnelLane)resolved={x:intended.x,z:intended.z,blockedX:false,blockedZ:false,blockedBy:[]};
  if(POISON_RIVER_MODE&&state.jumpVelocity===0&&!activeMapWalkable(resolved.x,resolved.z)&&!activeMapChannelAt(resolved.x,resolved.z)){resolved.x=before.x;resolved.z=before.z;resolved.blockedX=true;resolved.blockedZ=true;}
  camera.position.x=resolved.x;camera.position.z=resolved.z;
  if(POISON_RIVER_MODE&&state.jumpVelocity===0){camera.position.y=activeMapWalkHeight(resolved.x,resolved.z)+1.72;state.jumpGroundY=camera.position.y;}
  updatePlayerToxicWaterExposure(dt);
  state.lastMove={requested:{x:+(movement.x*speed).toFixed(4),z:+(movement.z*speed).toFixed(4)},actual:{x:+(camera.position.x-before.x).toFixed(4),z:+(camera.position.z-before.z).toFixed(4)},blockedX:resolved.blockedX,blockedZ:resolved.blockedZ,blockedBy:resolved.blockedBy};
  if((resolved.blockedX||resolved.blockedZ)&&!state.lastMoveWasBlocked)gameLogEvent('player-collision',state.lastMove);
  state.lastMoveWasBlocked=!!(resolved.blockedX||resolved.blockedZ);
  camera.position.x=Math.max(POISON_RIVER_MODE?-74:-53,Math.min(POISON_RIVER_MODE?74:53,camera.position.x));const mapMinZ=POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?-148:-88):-42,mapMaxZ=POISON_RIVER_MODE?(POISON_RIVER_STAGE1_MODE?148:88):42;camera.position.z=Math.max(mapMinZ,Math.min(mapMaxZ,camera.position.z));
  if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));
}
const motor=createPlayerMotor(),motorEye={x:NaN,y:NaN,z:NaN};
let motorFrame={speed:0,grounded:true,vy:0,offset:0};
const stage1World={
  floor:activeMapWalkHeight,standable:activeMapWalkable,channel:activeMapChannelAt,wet:activeMapWaterAt,
  move(eye,delta){
    const to={x:eye.x+delta.x,z:eye.z+delta.z},deck=Math.abs(eye.y-1.72)<.5;
    const bridgeLane=deck&&Math.abs(eye.x+48)<=1.4&&Math.abs(to.x+48)<=1.4&&Math.abs(eye.z)<=12&&Math.abs(to.z)<=12;
    if(bridgeLane||(activeMapTunnelAt(eye.x,eye.z)&&activeMapTunnelAt(to.x,to.z)))return to;
    return moveWithAabbCollisions(eye,delta,collisionBoxes,.36,1.72,.10,collisionIndex);
  }
};
function updateStage1Player(dt){
  const eye=camera.position;
  // камеру переставили извне (спавн, свободная камера, QA) — начинаем с новой точки
  if(!(Math.hypot(eye.x-motorEye.x,eye.y-motorEye.y,eye.z-motorEye.z)<.01))motor.reset(eye.x,eye.y-1.72,eye.z);
  const forward=(state.keys.has('KeyW')?1:0)-(state.keys.has('KeyS')?1:0)-state.joy.y-state.gamepadMove.y;
  const strafe=(state.keys.has('KeyD')?1:0)-(state.keys.has('KeyA')?1:0)+state.joy.x+state.gamepadMove.x;
  const ahead=cameraForwardOnMap(),side={x:ahead.z,z:-ahead.x};
  const wish={x:ahead.x*forward+side.x*strafe,z:ahead.z*forward+side.z*strafe,sprint:state.keys.has('ShiftLeft')||state.keys.has('ShiftRight')};
  const before={x:motor.state.x,z:motor.state.z};
  motorFrame=motor.update(dt,wish,stage1World);
  const body=motor.state;
  body.x=Math.max(-74,Math.min(74,body.x));body.z=Math.max(-148,Math.min(148,body.z));
  eye.x=motorEye.x=body.x;eye.y=motorEye.y=motorFrame.eyeY;eye.z=motorEye.z=body.z;
  state.jumpVelocity=motorFrame.grounded?0:(motorFrame.vy||-.001);state.jumpGroundY=motorFrame.feet+1.72;
  updatePlayerToxicWaterExposure(dt);
  state.lastMove={requested:{x:+wish.x.toFixed(4),z:+wish.z.toFixed(4)},actual:{x:+(body.x-before.x).toFixed(4),z:+(body.z-before.z).toFixed(4)},blockedX:motorFrame.blocked,blockedZ:motorFrame.blocked,blockedBy:[]};
  if(motorFrame.blocked&&!state.lastMoveWasBlocked)gameLogEvent('player-collision',state.lastMove);
  state.lastMoveWasBlocked=motorFrame.blocked;
  if(state.playerHitbox)state.playerHitbox.position.copyFrom(eye).addInPlace(new BABYLON.Vector3(0,-.38,0));
  scene.metadata?.poisonRiverStage1?.ambience?.updateMovement?.(motorFrame.speed,motorFrame.grounded,eye);
}
async function restoreFullscreenLandscapeAfterReport(){
  if(!mobile)return;
  try{
    // Do not attempt a delayed fullscreen re-entry: browsers require a fresh user gesture.
    if(!document.fullscreenElement)gameLogEvent('report-fullscreen-needs-user-gesture',{reason:'browser-or-system-ui-exited-fullscreen'});
    if(document.fullscreenElement&&screen.orientation?.lock){
      try{await screen.orientation.lock('landscape');gameLogEvent('report-orientation-restored',{orientation:screen.orientation.type||'landscape'});}
      catch(error){gameLogEvent('report-orientation-restore-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
    }
    if(engine){engine.resize();applyRenderScale();}
    refreshViewportAfterRotation();
    const button=$('fullScreen');
    if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Полноэкранный режим активен':'Включить полный экран');}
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
    // The in-game control is one-way: enter or restore fullscreen, never exit it.
    if(!document.fullscreenElement){
      const request=document.documentElement.requestFullscreen?.({navigationUI:'hide'});
      if(request)await request;
    }
    if(document.fullscreenElement&&screen.orientation?.lock){
      try{await screen.orientation.lock('landscape');gameLogEvent('orientation-locked',{orientation:screen.orientation.type||'landscape'});}      catch(error){gameLogEvent('orientation-lock-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
    }else{try{screen.orientation?.unlock?.();}catch(error){}}
    if(engine){engine.resize();applyRenderScale();}
    const button=$('fullScreen');
    if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Выйти из полного экрана':'Полноэкранный режим');}
    gameLogEvent('fullscreen-changed',{active:!!document.fullscreenElement,orientation:screen.orientation?.type||null});
  }catch(error){
    gameLogEvent('fullscreen-error',{name:error?.name||'Error',message:String(error?.message||error).slice(0,180)});
  }
}
function refreshViewportAfterRotation(){
  if(!engine||!canvas)return;
  const viewport=window.visualViewport;
  const width=Math.max(1,Math.round(viewport?.width||window.innerWidth||document.documentElement.clientWidth));
  const height=Math.max(1,Math.round(viewport?.height||window.innerHeight||document.documentElement.clientHeight));
  canvas.style.position='fixed';canvas.style.left='0px';canvas.style.top='0px';
  canvas.style.width=width+'px';canvas.style.height=height+'px';
  engine.resize();applyRenderScale();
  const renderWidth=engine.getRenderWidth(),renderHeight=engine.getRenderHeight();
  gameLogEvent('screen-orientation-changed',{orientation:screen.orientation?.type||null,width,height,cssAspect:+(width/height).toFixed(4),renderWidth,renderHeight,renderAspect:+(renderWidth/renderHeight).toFixed(4),visualViewport:!!viewport});
}
function endRound(won,reason='ROUND COMPLETE'){
  if(state.roundEnding)return;
  if(state.cameraMode)toggleCameraMode(false);
  const endedAt=performance.now();
  state.roundEnding=true;state.roundWinnerAt=endedAt+7000;state.roundEndAt=endedAt+10000;
  // Seven seconds of unobstructed free movement, then a three-second winner card.
  state.playerDead=false;state.started=true;$('weaponBar').hidden=true;$('weaponBar').setAttribute('aria-hidden','true');state.paused=false;state.firing=false;state.reloading=false;
  $('spectatorHud').hidden=true;$('weaponBar').style.display='none';
  const winnerTeam=won?state.playerTeam:(state.playerTeam==='CT'?'T':'CT');
  $('roundWinner').textContent=winnerTeam==='CT'?'COUNTER-TERRORISTS WIN':'TERRORISTS WIN';
  $('roundWinner').dataset.winner=winnerTeam;
  $('roundReason').textContent=reason==='TIME EXPIRED'?'ВРЕМЯ РАУНДА ИСТЕКЛО':reason==='TEAM ELIMINATED'?'КОМАНДА УНИЧТОЖЕНА':reason==='ALL ENEMIES ELIMINATED'?'ВСЕ ПРОТИВНИКИ УСТРАНЕНЫ':reason;
  $('roundCountdown').textContent='СЛЕДУЮЩИЙ РАУНД ЧЕРЕЗ 3';
  state.roundPanelAt=endedAt+7000;
  $('roundEnd').hidden=true;
  gameLogEvent('round-ended',{winner:winnerTeam,playerTeam:state.playerTeam,won,reason,round:state.roundNumber,kills:state.kills});
  startButton.disabled=true;
}
function start() {
  // START is a trusted gesture: unlock audio here, never during boot.
  initializeGameAudio();
  // A real tap on START is the only reliable browser permission for fullscreen.
  // Request it synchronously inside this gesture; never try to force it on page load.
  if(mobile&&!document.fullscreenElement&&document.documentElement.requestFullscreen){
    try{const fullscreenRequest=document.documentElement.requestFullscreen({navigationUI:'hide'});fullscreenRequest?.then(async()=>{if(screen.orientation?.lock){try{await screen.orientation.lock('landscape');gameLogEvent('orientation-locked',{orientation:screen.orientation.type||'landscape'});}catch(error){gameLogEvent('orientation-lock-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}}refreshViewportAfterRotation();gameLogEvent('fullscreen-auto-start',{active:true,orientation:screen.orientation?.type||null});}).catch(error=>gameLogEvent('fullscreen-auto-start-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)}));}
    catch(error){gameLogEvent('fullscreen-auto-start-blocked',{name:error?.name||'Error',message:String(error?.message||error).slice(0,140)});}
  }
  const resuming=state.paused&&!state.playerDead;
  scene.metadata?.poisonRiverStage1?.ambience?.setGamePaused?.(false);
  state.roundEnding=false;$('roundEnd').hidden=true;
  if(state.playerDead){
    state.hp=100;state.poisonExposureSeconds=0;state.weaponAmmo={rifle:RIFLE_MAG_SIZE,pistol:12};state.weaponReserve={rifle:RIFLE_START_RESERVE,pistol:48};state.kills=0;state.roundTime=180;state.simTime=0;state.aiAccumulator=0;state.playerDead=false;state.reloading=false;state.spectatorBotId=null;weaponRoot?.setEnabled(true);$('spectatorHud').hidden=true;$('weaponBar').hidden=true;$('weaponBar').setAttribute('aria-hidden','true');$('weaponBar').style.setProperty('display','none','important');for(const p of state.projectiles)p.mesh.dispose();state.projectiles.length=0;
    worldIntelligenceGameAdapter.reset();
    for(const bot of state.bots){bot.worldBrainLastTargetId=null;bot.poisonExposureSeconds=0;bot.health=100;bot.ammo=30;bot.reserve=90;bot.pistolAmmo=12;bot.pistolReserve=36;bot.reloadUntil=0;bot.fireAt=0;bot.meleeUntil=0;bot.target=null;bot.alive=true;resetBotDeath(bot);bot.root.setEnabled(true);bot.waypoints=bot.baseWaypoints.map(p=>p.slice());bot.routeCompleted=false;bot.index=0;bot.deadAt=0;bot.root.position.set(bot.spawn.x,(POISON_RIVER_MODE?activeMapWalkHeight(bot.spawn.x,bot.spawn.z):0)+bot.floorOffset,bot.spawn.z);bot.jumpOffset=0;bot.jumpVelocity=0;bot.jumpBaseHeight=null;bot.jumpTargetPad=null;bot.root.rotation.set(0,0,0);bot.body.isPickable=true;bot.head.isPickable=true;bot.navPath=[];bot.navIndex=0;bot.navGoal=null;bot.repathAt=0;bot.combatState='patrol';bot.stuckSince=0;bot.lastProgressX=bot.spawn.x;bot.lastProgressZ=bot.spawn.z;bot.lastProgressAt=performance.now();bot.pathFailures=0;bot.coverGoal=null;bot.coverTarget=null;bot.coverUntil=0;bot.coverArrivedAt=0;bot.nextCoverScanAt=0;bot.lastThreatPosition=null;bot.lastThreatAt=0;bot.lastThreatId=null;bot.suppressionThreatId=null;}
    $('health').textContent='HP 100';$('ammo').textContent=state.weaponSlot==='knife'?'MELEE':state.weaponAmmo[state.weaponSlot]+' / '+state.weaponReserve[state.weaponSlot];$('round').textContent=MAP_EDIT_MODE?'РЕДАКТОР':'ROUND '+String(state.roundNumber).padStart(2,'0');$('kills').textContent=MAP_EDIT_MODE?'':'KILLS 0';$('timer').textContent=MAP_EDIT_MODE?'БЕЗ РАУНДА':'03:00';
    status.textContent='Графическое ядро готово. Запусти тестовую сцену.';startButton.textContent='ЗАПУСК';
  }
  if(!resuming){state.spawnProtectedUntil=performance.now()+10000;for(const bot of state.bots.filter(b=>b.team==='ally'&&b.alive)){bot.combatState='guard';bot.target=null;bot.navPath=[];bot.navGoal=null;bot.fieldExploreGoal=null;}applyLearnedRoutesToBots();}
  state.paused=false;state.started=true;$('weaponBar').hidden=true;$('weaponBar').setAttribute('aria-hidden','true');$('weaponBar').style.setProperty('display','none','important');overlay.style.display='none';if($('cameraToolbarToggle'))$('cameraToolbarToggle').hidden=false;
  // Diagnostics are player-controlled from the LOGS button.
  if(!resuming){camera.position.set(playerSpawn.x,(playerSpawn.y||0)+1.72,playerSpawn.z);state.jumpGroundY=camera.position.y;state.jumpVelocity=0;camera.rotation.set(0,state.playerTeam==='CT'?Math.PI:0,0);if(state.playerHitbox)state.playerHitbox.position.copyFrom(camera.position).addInPlace(new BABYLON.Vector3(0,-.38,0));gameLogEvent('player-spawn',{team:state.playerTeam,x:playerSpawn.x,z:playerSpawn.z,protectedMs:10000,alliesGuarding:true});}
  else gameLogEvent('game-resumed',{weapon:state.weaponSlot,position:{x:camera.position.x,z:camera.position.z}});
  // The map editor must keep the real pointer available for DOM controls and map placement.
  // Pointer Lock retargets every pointer event to the canvas, bypassing even top-layer popovers.
  if(MAP_EDIT_MODE){if(document.pointerLockElement)document.exitPointerLock?.();}
  else if(!mobile)canvas.requestPointerLock?.();
}

const GAME_LOG_KEY='solo_engine_v2_gameplay_logs_v1';
const GAME_LOG_BRANCH='feature/solo-engine-v2';
const GAME_LOG_LIMIT=1200;
const GAME_LOG_EVENT_LIMIT=1200;
const GAME_FIELD_ATLAS_KEY='solo_engine_v2_field_atlas_v1';
const FIELD_MAP_ID='wet-ground-street-panorama-v2';
const FIELD_CELL_SIZE=3;
let fieldAtlas={mapId:FIELD_MAP_ID,visitedCells:{},unreachableCells:[],activeRoute:[],routes:[],coverSamples:[],lastPersistAt:0};
let fieldWalkableCells=null,fieldExploreLastPlan=0;
try{const atlas=JSON.parse(localStorage.getItem(GAME_FIELD_ATLAS_KEY)||'null');if(atlas?.mapId===FIELD_MAP_ID){fieldAtlas={...fieldAtlas,...atlas};fieldAtlas.visitedCells=fieldAtlas.visitedCells||{};fieldAtlas.unreachableCells=Array.isArray(fieldAtlas.unreachableCells)?fieldAtlas.unreachableCells:[];fieldAtlas.activeRoute=Array.isArray(fieldAtlas.activeRoute)?fieldAtlas.activeRoute.slice(-700):[];fieldAtlas.routes=Array.isArray(fieldAtlas.routes)?fieldAtlas.routes.slice(-30):[];fieldAtlas.coverSamples=Array.isArray(fieldAtlas.coverSamples)?fieldAtlas.coverSamples.slice(-350):[];fieldAtlas.lastPersistAt=0;}}catch(e){}
const gameLogPageId=globalThis.crypto?.randomUUID?.()||('page-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
let gameLogRecording=false,gameLogUploading=false,gameLogRecords=[],gameLogEvents=[],gameLogFrameMs=[],gameLogRenderMs=[],gameLogStartedAt=0,gameLogSession=null,gameLogLastSample=0,gameLogLastPersist=0;
const issueEventRing=[],issueRuntimeErrors=[],issuePerformanceRing=[];
let issuePerformanceLastSample=0;
let inputTraceInstalled=false;
let gameLogPerf={frames:0,hitches50:0,hitches100:0,hitches250:0,maxFrameMs:0,maxRenderMs:0};
let gameLogDbPromise=null,gameLogPersistPending=false,gameLogPersistAgain=false,gameLogRestoring=false;
function persistFieldAtlas(force=false){const now=performance.now();if(gameLogRecording){fieldAtlas.persistPending=true;return;}if(!force&&now-fieldAtlas.lastPersistAt<7000)return;fieldAtlas.lastPersistAt=now;fieldAtlas.persistPending=false;try{localStorage.setItem(GAME_FIELD_ATLAS_KEY,JSON.stringify({...fieldAtlas,activeRoute:fieldAtlas.activeRoute.slice(-700),routes:fieldAtlas.routes.slice(-30),coverSamples:fieldAtlas.coverSamples.slice(-350)}))}catch(e){console.warn('Field atlas save failed',e);}}
function fieldCellAt(x,z){const ix=Math.max(0,Math.min(35,Math.floor((x+53)/FIELD_CELL_SIZE))),iz=Math.max(0,Math.min(27,Math.floor((z+42)/FIELD_CELL_SIZE)));return {ix,iz,key:ix+','+iz,x:-53+(ix+.5)*FIELD_CELL_SIZE,z:-42+(iz+.5)*FIELD_CELL_SIZE};}
function fieldPointWalkable(x,z,radius=.52){if(POISON_RIVER_MODE&&!activeMapWalkable(x,z))return false;const walkFloor=POISON_RIVER_MODE?activeMapWalkHeight(x,z):0;for(const c of collisionBoxes){if(c.maxY<=walkFloor+.04||c.minY>=walkFloor+1.68)continue;const nx=Math.max(c.minX,Math.min(x,c.maxX)),nz=Math.max(c.minZ,Math.min(z,c.maxZ));const dx=x-nx,dz=z-nz;if(dx*dx+dz*dz<radius*radius)return false;}return true;}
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
 const ms=Math.max(0,dt*1000),renderMs=Math.max(0,state.lastRenderMs||0);
 if(now-issuePerformanceLastSample>=1000){issuePerformanceLastSample=now;appendBoundedLog(issuePerformanceRing,{wall:new Date().toISOString(),frameMs:+ms.toFixed(2),renderMs:+renderMs.toFixed(2),updateMs:+(state.lastUpdateMs||0).toFixed(2),fps:state.fps,drawCalls:engine?._drawCalls?.current??null,p95:Number.isFinite(state.lastP95)?+state.lastP95.toFixed(2):null,scale:state.scale,playing:state.started,activeMeshes:scene?.getActiveMeshes?.().length??null,totalMeshes:scene?.meshes?.length??null,materials:scene?.materials?.length??null,textures:scene?.textures?.length??null,canvas:{width:canvas.width,height:canvas.height}},90);}
 if(!gameLogRecording)return;
 gameLogPerf.frames++;
 if(ms>50)gameLogPerf.hitches50++;if(ms>100)gameLogPerf.hitches100++;if(ms>250)gameLogPerf.hitches250++;
 gameLogPerf.maxFrameMs=Math.max(gameLogPerf.maxFrameMs,ms);gameLogPerf.maxRenderMs=Math.max(gameLogPerf.maxRenderMs,renderMs);
 appendBoundedLog(gameLogFrameMs,+ms.toFixed(2),240);
 appendBoundedLog(gameLogRenderMs,+renderMs.toFixed(2),240);
 if(now-gameLogLastSample<1500)return;gameLogLastSample=now;
 const bots=state.bots.map(b=>({id:b.id,team:b.team,alive:b.alive,hp:b.health,x:+b.root.position.x.toFixed(2),y:+b.root.position.y.toFixed(2),z:+b.root.position.z.toFixed(2),rotation:+b.root.rotation.y.toFixed(3),waypoint:b.index}));
 appendBoundedLog(gameLogRecords,{t:Math.round(now-gameLogStartedAt),wall:new Date().toISOString(),playing:state.started,player:{x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3),yaw:+camera.rotation.y.toFixed(3),pitch:+camera.rotation.x.toFixed(3),hp:state.hp,dead:state.playerDead},weapon:{slot:state.weaponSlot,ammo:state.weaponAmmo[state.weaponSlot],reserve:state.weaponReserve[state.weaponSlot],reloading:state.reloading,firing:state.firing},round:{time:+state.roundTime.toFixed(2),kills:state.kills},bots,projectiles:state.projectiles.length,renderer:{fps:state.fps,scale:state.scale,hardwareScaling:engine.getHardwareScalingLevel(),renderMs:+renderMs.toFixed(2),updateMs:+(state.lastUpdateMs||0).toFixed(2),canvas:{width:canvas.width,height:canvas.height},activeMeshes:scene.getActiveMeshes().length,totalMeshes:scene.meshes.length,mapStats:window.__SOLO_MAP_STATS__||null},ai:{bots:state.bots.map(b=>({id:b.id,team:b.team,state:b.combatState,target:b.target?.kind==='bot'?b.target.bot.id:b.target?.kind||null,navNodes:b.navPath.length-b.navIndex})),aimTargetId:state.aimTargetId},movement:state.lastMove,frameMs:+ms.toFixed(2)},GAME_LOG_LIMIT);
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
function startGameplayLog(){installInputDiagnostics();gameLogRecords=[];gameLogEvents=[];gameLogFrameMs=[];gameLogRenderMs=[];gameLogPerf={frames:0,hitches50:0,hitches100:0,hitches250:0,maxFrameMs:0,maxRenderMs:0};gameLogStartedAt=performance.now();gameLogSession={id:'v2-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),pageId:gameLogPageId,startedAtEpoch:Date.now()};gameLogLastSample=0;gameLogLastPersist=0;gameLogRecording=true;gameLogEvent('recording-start',{sessionId:gameLogSession.id,startedAt:new Date(gameLogSession.startedAtEpoch).toISOString(),userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},mobile});void persistGameLog();$('logsQuick').textContent='■ ЗАПИСЬ';$('logsQuick').title='Запись идёт';updateLogStatus();}
function encodeGameplayLog(value){const bytes=new TextEncoder().encode(value);let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary)}

function updateLogStatus(){
 const el=$('logsStatus');if(!el)return;
 const estimatedBytes=gameLogRecords.length*520+gameLogEvents.length*180+(gameLogFrameMs.length+gameLogRenderMs.length)*8;
 el.textContent=(gameLogRecording?'● ЗАПИСЬ ИДЁТ':'○ ЗАПИСЬ ОСТАНОВЛЕНА')+' · '+gameLogRecords.length+' срезов · '+gameLogEvents.length+' событий · ~'+Math.round(estimatedBytes/1024)+' КБ · '+gameLogPerf.frames+' кадров';
 const start=$('logsStart');if(start)start.textContent=gameLogRecording?'ОСТАНОВИТЬ ЗАПИСЬ':'НАЧАТЬ ЗАПИСЬ';
}
function buildGameplayLogPayload(createdAt=new Date().toISOString()){
 return {app:'SOLO: Wet Ground',build:'2026-11-28-mapoverview11',format:4,session:gameLogSession?.id||null,sessionMeta:gameLogSession,branch:GAME_LOG_BRANCH,createdAt,durationMs:gameLogSession?.pageId===gameLogPageId?Math.max(0,Date.now()-gameLogSession.startedAtEpoch):0,userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},performance:{...gameLogPerf,frameMs:gameLogFrameMs,renderMs:gameLogRenderMs,averageFrameMs:gameLogFrameMs.length?+(gameLogFrameMs.reduce((a,b)=>a+b,0)/gameLogFrameMs.length).toFixed(2):null,averageRenderMs:gameLogRenderMs.length?+(gameLogRenderMs.reduce((a,b)=>a+b,0)/gameLogRenderMs.length).toFixed(2):null},fieldAtlas:{...fieldAtlas,coverage:scene?fieldCoverageStats():null},events:gameLogEvents,records:gameLogRecords};
}
function downloadGameplayLog(){
 const payload=buildGameplayLogPayload(),blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='solo-wet-ground-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 updateLogStatus();
}
function savedGameplayToken(){try{return localStorage.getItem('solo_github_log_token')||''}catch(e){return ''}}
async function stopAndUploadGameplayLog(){
 activateReportPresentation();
 if(gameLogUploading)return;
 gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();
 if(!gameLogRecords.length&&!gameLogEvents.length){$('logsQuick').textContent='● ЛОГИ';return}
 let token=await requestReportToken();if(!token){$('logsQuick').textContent='↻ ПОВТОРИТЬ ОТПРАВКУ';return}
 const reportCreatedAt=new Date().toISOString(),stamp=reportCreatedAt.replace(/[:.]/g,'-'),session='v2-'+Date.now().toString(36),path=datedReportPath('logs',reportDateFolder(reportCreatedAt),stamp+'-'+session+'-game-diagnostics.json');
 const payload=buildGameplayLogPayload(reportCreatedAt);
 gameLogUploading=true;const btn=$('logsQuick');btn.disabled=true;btn.textContent='ОТПРАВКА…';
 try{
  let result=null;
  for(let attempt=0;attempt<2;attempt++){
   try{result=await uploadIssueFile(path,encodeGameplayLog(JSON.stringify(payload)),'Add SOLO: Wet Ground gameplay diagnostics',token);break;}
   catch(error){
    const rejected=/отклонил токен|Contents: Read and write|права \((401|403)\)/i.test(String(error?.message||error));
    if(attempt===0&&rejected){
     token=await requestReportToken();
     if(!token)throw new Error('Новый токен не введён. Логи сохранены в браузере — можно повторить отправку.');
     continue;
    }
    throw error;
   }
  }
  if(!result)throw new Error('GitHub не подтвердил загрузку игровых логов.');
  gameLogRecords=[];gameLogEvents=[];gameLogFrameMs=[];gameLogRenderMs=[];await clearPersistedGameLog();btn.textContent='● ЛОГИ';btn.title='Начать новую запись';updateLogStatus();alert('Логи успешно отправлены в GitHub: '+path);await restoreFullscreenLandscapeAfterReport();
 }catch(error){btn.textContent='↻ ПОВТОРИТЬ ОТПРАВКУ';btn.title='Логи сохранены локально; нажми для повтора';updateLogStatus();console.error('Gameplay log upload failed',error);alert('Не удалось отправить логи: '+error.message+'\nЗапись сохранена в браузере.')}
 finally{gameLogUploading=false;btn.disabled=false}
}

let issueReportBusy=false;
function collectRuntimeTextureAudit(){
 const inventory=scene.textures.map(t=>{
  const size=t.getSize?.()||{},url=String(t.url||t._texture?.url||t.name||'').slice(0,220);  return {name:String(t.name||'').split('/').pop().slice(0,120),url,width:size.width||0,height:size.height||0,ready:!!t.isReady?.(),hasAlpha:!!t.hasAlpha};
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
 return {collision:{system:'swept-aabb-circle',playerRadius:.36,playerHeight:1.72,colliderCount:collisionBoxes.length,nearbyColliderCount:nearbyColliders.length,stage1ProjectileBlockerCount:POISON_RIVER_STAGE1_MODE?(scene.metadata?.poisonRiverStage1WorldRoot?.getChildMeshes(false)||[]).filter(mesh=>mesh.isPickable&&mesh.metadata?.soloProjectileBlocker===true).length:0,stage1UnpickableColliderCount:POISON_RIVER_STAGE1_MODE?((scene.metadata?.poisonRiverStage1WorldRoot?.getChildMeshes(false)||[]).filter(mesh=>mesh.checkCollisions&&!mesh.isPickable).length+(scene.metadata?.poisonRiverStage1Forest?.treeCollisionBoxes?.length||scene.metadata?.poisonRiverStage1?.forest?.treeCollisionBoxes?.length||(scene.metadata?.soloCollisionBoxes||[]).filter(box=>box.name?.startsWith('PR forest tree collider ')).length)):0,lastMove:state.lastMove,colliders:nearbyColliders},camera:{position:{x:+camera.position.x.toFixed(3),y:+camera.position.y.toFixed(3),z:+camera.position.z.toFixed(3)},rotation:{x:+camera.rotation.x.toFixed(4),y:+camera.rotation.y.toFixed(4),z:+camera.rotation.z.toFixed(4)},forward:cameraForwardOnMap(),fov:camera.fov,minZ:camera.minZ,maxZ:camera.maxZ},player:{hp:state.hp,dead:state.playerDead,weapon:state.weaponSlot},centerRay:{hit:!!hit?.hit,mesh:picked?.name||null,distance:hit?.distance??null,point:hit?.pickedPoint?{x:+hit.pickedPoint.x.toFixed(3),y:+hit.pickedPoint.y.toFixed(3),z:+hit.pickedPoint.z.toFixed(3)}:null},nearbyMeshes:visibleMeshes.slice(0,40),bots:state.bots.map(b=>({id:b.id,team:b.team,alive:b.alive,hp:b.health,position:{x:+b.root.position.x.toFixed(2),y:+b.root.position.y.toFixed(2),z:+b.root.position.z.toFixed(2)},state:b.combatState,waypointCount:b.waypoints?.length||0,target:b.target?.kind==='bot'?b.target.bot.id:b.target?.kind||null,navNodes:Math.max(0,(b.navPath?.length||0)-(b.navIndex||0)),goal:b.navGoal?{x:+b.navGoal.x.toFixed(2),z:+b.navGoal.z.toFixed(2)}:null,blocked:!!b.blockedLogged,stuckSince:b.stuckSince||0,pathFailures:b.pathFailures||0,weapon:b.activeWeapon})),input:{gamepad:{index:state.gamepadIndex,id:state.gamepadId,move:state.gamepadMove,look:state.gamepadLook,fire:state.gamepadFire,buttons:state.gamepadButtons},movement:{x:+(state.joy?.x||0).toFixed(2),y:+(state.joy?.y||0).toFixed(2)},look:{x:+(state.look?.x||0).toFixed(2),y:+(state.look?.y||0).toFixed(2)},fireStick:{x:+(state.fireStick?.x||0).toFixed(2),y:+(state.fireStick?.y||0).toFixed(2)},keys:Array.from(state.keys||[]),gamepads},runtime:{visibility:document.visibilityState,online:navigator.onLine,hardwareConcurrency:navigator.hardwareConcurrency||null,deviceMemory:navigator.deviceMemory||null,maxTouchPoints:navigator.maxTouchPoints||0,orientation:screen.orientation?.type||null,viewport:{width:canvas.clientWidth,height:canvas.clientHeight,dpr:devicePixelRatio},engineCaps:{maxTextureSize:caps.maxTextureSize||null,maxCubemapTextureSize:caps.maxCubemapTextureSize||null,maxAnisotropy:caps.maxAnisotropy||null},textures:collectRuntimeTextureAudit()},fieldAtlas:fieldCoverageStats(),scene:{meshCount:scene.meshes.length,materialCount:scene.materials.length,clearColor:scene.clearColor?[Number(scene.clearColor.r.toFixed(3)),Number(scene.clearColor.g.toFixed(3)),Number(scene.clearColor.b.toFixed(3))]:null,fogMode:scene.fogMode,activeCamera:scene.activeCamera?.name||null,mapStats:window.__SOLO_MAP_STATS__||null,meshBreakdown,activeMeshes:scene.getActiveMeshes?.().length??null,particleSystems:scene.particleSystems?.length??0,renderFps:Math.round(engine.getFps?.()||0),engine:{width:engine.getRenderWidth(),height:engine.getRenderHeight(),hardwareScaling:engine.getHardwareScalingLevel()},canvas:{width:canvas.width,height:canvas.height}}};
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
 if(POISON_RIVER_MODE)return{minX:-74,maxX:74,minZ:POISON_RIVER_STAGE1_MODE?-148:-88,maxZ:POISON_RIVER_STAGE1_MODE?148:88,maxY:POISON_RIVER_STAGE1_MODE?18:14};
 // The playable foundation is authoritative; scanning all meshes included the giant sky dome.
 const foundation=scene.getMeshByName('Wet Ground district foundation');
 if(foundation&&!foundation.isDisposed?.()){
  try{foundation.computeWorldMatrix(true);const b=foundation.getBoundingInfo().boundingBox,margin=4;return {minX:b.minimumWorld.x-margin,maxX:b.maximumWorld.x+margin,minZ:b.minimumWorld.z-margin,maxZ:b.maximumWorld.z+margin,maxY:32}}catch{}
 }
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,maxY=0;
 for(const mesh of scene.meshes){
  const name=String(mesh?.name||'');
  if(!mesh||mesh.isDisposed?.()||!mesh.isEnabled()||!mesh.isVisible||mesh.infiniteDistance||/sky|atmosphere|soldier-|bot-|weapon|projectile|viewmodel|rain impact|rainfall/i.test(name)||mesh.isDescendantOf?.(camera))continue;
  try{mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox,a=box.minimumWorld,b=box.maximumWorld;if(!Number.isFinite(a.x+b.x+a.z+b.z))continue;minX=Math.min(minX,a.x);maxX=Math.max(maxX,b.x);minZ=Math.min(minZ,a.z);maxZ=Math.max(maxZ,b.z);maxY=Math.max(maxY,b.y)}catch{}
 }
 if(!Number.isFinite(minX)||maxX-minX<5||maxZ-minZ<5)return {minX:-57,maxX:57,minZ:-46,maxZ:46,maxY:32};
 const pad=Math.max(4,Math.max(maxX-minX,maxZ-minZ)*.05);
 return {minX:minX-pad,maxX:maxX+pad,minZ:minZ-pad,maxZ:maxZ+pad,maxY:Math.min(40,Math.max(0,maxY))};
}
async function renderWithoutSkyAtmosphere(render){
 const skyMeshes=scene.meshes.filter(mesh=>mesh&&!mesh.isDisposed?.()&&(mesh.infiniteDistance||/sky|atmosphere/i.test(mesh.name||'')));
 const previous=skyMeshes.map(mesh=>({mesh,visible:mesh.isVisible}));
 for(const item of previous)item.mesh.isVisible=false;
 try{return await render();}
 finally{for(const item of previous)if(!item.mesh.isDisposed?.())item.mesh.isVisible=item.visible;}
}
async function captureMapOverviewScreenshot(){
 let overviewCamera=null;
 const bounds=getMapOverviewBounds();
 const centerX=(bounds.minX+bounds.maxX)/2,centerZ=(bounds.minZ+bounds.maxZ)/2;
 const spanX=bounds.maxX-bounds.minX,spanZ=bounds.maxZ-bounds.minZ;
 const width=1280,height=960,aspect=width/height;
 const viewHeight=Math.max(spanZ,spanX/aspect,24),viewWidth=viewHeight*aspect;
 const altitude=Math.max(75,bounds.maxY+Math.max(spanX,spanZ)*.6);
 try{
  overviewCamera=new BABYLON.FreeCamera('map-overview-capture-camera',new BABYLON.Vector3(centerX,altitude,centerZ),scene);
  overviewCamera.upVector=new BABYLON.Vector3(0,0,1);overviewCamera.setTarget(new BABYLON.Vector3(centerX,0,centerZ));
  overviewCamera.mode=BABYLON.Camera.ORTHOGRAPHIC_CAMERA;
  overviewCamera.orthoLeft=-viewWidth/2;overviewCamera.orthoRight=viewWidth/2;overviewCamera.orthoTop=viewHeight/2;overviewCamera.orthoBottom=-viewHeight/2;
  overviewCamera.minZ=.1;overviewCamera.maxZ=altitude+Math.max(100,bounds.maxY+100);overviewCamera.layerMask=0x0fffffff;overviewCamera.fovMode=camera.fovMode;
  overviewCamera.computeWorldMatrix(true);
  const create=BABYLON.Tools?.CreateScreenshotUsingRenderTargetAsync;
  if(typeof create!=='function')throw new Error('Babylon render-target screenshot API unavailable');
  const capturePromise=renderWithoutSkyAtmosphere(()=>create(engine,overviewCamera,{width,height},'image/png'));
  let timeoutId;const timeoutPromise=new Promise((_,reject)=>{timeoutId=setTimeout(()=>reject(new Error('Общий снимок превысил лимит 15 секунд; продолжаю сбор 30 зон.')),15000);});
  let url;try{url=await Promise.race([capturePromise,timeoutPromise]);}finally{clearTimeout(timeoutId);}
  if(url&&url.startsWith('data:image/png;base64,')&&url.length>10000)return {base64:url.split(',')[1],bounds:{...bounds,centerX,centerZ,viewWidth,viewHeight},width,height,error:null};
  throw new Error('Overview render returned an empty image');
 }catch(error){
  console.warn('Map overview screenshot skipped; continuing with 30-zone atlas',error);
  return {base64:null,bounds:{...bounds,centerX,centerZ,viewWidth,viewHeight},width,height,error:String(error?.message||error)};
 }finally{try{overviewCamera?.dispose()}catch{}}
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
 return {botMode:{mapAuthoring:MAP_EDIT_MODE,enabled:BOT_SYSTEM_ENABLED,activeBotCount:state.bots.length,botModelsLoaded:(humanBotAssets?.models?.length||0)>0,botAssetModelCount:humanBotAssets?.models?.length||0,botAnimationClips:Object.keys(humanBotAssets?.animations||{}),botAssetsLoadSkipped:!humanBotAssets,botAIEnabled:BOT_SYSTEM_ENABLED,botVisualsEnabled:BOT_VISUALS_ENABLED,botMeshesRendered:BOT_SYSTEM_ENABLED&&BOT_VISUALS_ENABLED},mapStats:window.__SOLO_MAP_STATS__||null,botAssetAudit:window.__SOLO_BOT_ASSET_AUDIT__||null,textureAudit:{count:textureInventory.length,gpuTextureCount:new Set(scene.textures.map(t=>t.getInternalTexture?.()).filter(Boolean)).size,loaded:textureInventory.filter(t=>t.ready).length,notReady:textureInventory.filter(t=>!t.ready).map(t=>t.name),estimatedBytes:Array.from(new Set(scene.textures.map(t=>t.getInternalTexture?.()).filter(Boolean))).reduce((sum,t)=>{const size=t.getSize?.()||{};return sum+Math.round((size.width||0)*(size.height||0)*4*(t.generateMipMaps?1.34:1));},0),duplicateUrls:Array.from(duplicateTextureUrls.entries()).filter(([,count])=>count>1).map(([url,count])=>({url,count})),scannedPbrLoad:window.__SOLO_TEXTURE_AUDIT__||null,inventory:textureInventory},resourceAudit:{tracked:resourceInventory.length,requests:resourceInventory},surfaceAudit:window.__SOLO_MAP_STATS__?.surfaceAudit||null,scene:{meshCount:scene.meshes.length,materialCount:scene.materials.length,textureCount:scene.textures.length},materialUsage:Array.from(materials,([name,v])=>({name,count:v.count,properties:v.example})).sort((a,b)=>b.count-a.count),meshNameGroups:meshKinds,meshSamples,truncatedMeshes:Math.max(0,scene.meshes.length-meshSamples.length)};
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
function chooseMapSnapshotPoints(){
 const slots=readManualCameraLayoutForCapture();
 if(!slots)throw new Error('Сначала вручную расставь все 30 камер для глобального аудита.');
 validateManualCameraLayout(slots);
 return slots.map(slot=>({x:slot.x,z:slot.z,index:slot.id,source:'manual-camera',manualCamera:true}));
}
function getManualCameraSupport(slot){
 const ray=new BABYLON.Ray(new BABYLON.Vector3(slot.x,slot.y+.02,slot.z),new BABYLON.Vector3(0,-1,0),40);
 const surfaceName=/(?:terrain|ground|floor|deck|ramp|roof|platform|perch|road|path)/i;
 const hit=scene.pickWithRay(ray,mesh=>{
  if(!mesh||!mesh.isPickable||!mesh.isEnabled?.()||!mesh.isVisible||mesh.infiniteDistance)return false;
  const name=String(mesh.name||'');
  return (mesh.metadata?.walkableSurface===true||surfaceName.test(name))&&!/collider|trunk|sky|atmosphere|soldier|bot|weapon|projectile|viewmodel|rain/i.test(name);
 });
 if(hit?.hit&&Number.isFinite(hit.pickedPoint?.y))return{surfaceY:hit.pickedPoint.y,surfaceName:hit.pickedMesh?.name||null,source:'scene-raycast'};
 if(POISON_RIVER_MODE){const y=activeMapWalkHeight(slot.x,slot.z);if(Number.isFinite(y))return{surfaceY:y,surfaceName:'Poison River walk-heightfield',source:'map-walk-height'};}
 return{surfaceY:null,surfaceName:null,source:null};
}
async function captureMapAreaContactSheet(points,onProgress=()=>{}){
 const slots=readManualCameraLayoutForCapture();validateManualCameraLayout(slots);
 const tileWidth=320,tileHeight=180,columns=5,rows=6,width=tileWidth*columns,height=tileHeight*rows;
 const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
 const ctx=sheet.getContext('2d');if(!ctx)throw new Error('Не удалось создать контактный лист камер.');
 const tiles=[],images=[],viewmodelWasEnabled=weaponRoot?.isEnabled?.()??true;
 weaponRoot?.setEnabled(false);
 try{
 for(let i=0;i<30;i++){
  const slot=slots[i],x=(i%columns)*tileWidth,y=Math.floor(i/columns)*tileHeight;
  const viewCamera=new BABYLON.FreeCamera('manual-map-camera-'+String(i+1).padStart(2,'0'),new BABYLON.Vector3(slot.x,slot.y,slot.z),scene);
  viewCamera.rotation.set(slot.pitch,slot.yaw,0);viewCamera.fov=camera.fov;viewCamera.minZ=.08;viewCamera.maxZ=650;viewCamera.layerMask=camera.layerMask;viewCamera.computeWorldMatrix(true);
  try{
   const render=BABYLON.Tools.CreateScreenshotUsingRenderTargetAsync(engine,viewCamera,{width:960,height:540},'image/jpeg');
   let timer;let url;try{url=await Promise.race([render,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Тайм-аут съёмки камеры №'+(i+1))),12000);})]);}finally{clearTimeout(timer);}
   if(!url?.startsWith('data:image/jpeg;base64,'))throw new Error('Камера №'+(i+1)+' вернула пустой JPEG.');
   const image=new Image(),ready=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('Не удалось декодировать кадр камеры №'+(i+1)+'.'));});
   image.src=url;await ready;
   ctx.drawImage(image,x,y,tileWidth,tileHeight);
   ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(x+5,y+5,92,22);ctx.fillStyle='#fff';ctx.font='bold 13px sans-serif';ctx.fillText('КАМЕРА '+String(i+1).padStart(2,'0'),x+10,y+21);
   const world={x:+slot.x.toFixed(3),y:+slot.y.toFixed(3),z:+slot.z.toFixed(3)};
   const support=getManualCameraSupport(slot),eyeHeightMeters=Number.isFinite(support.surfaceY)?slot.y-support.surfaceY:null;
   const bounds=getMapOverviewBounds(),insidePlayableMap=slot.x>=bounds.minX&&slot.x<=bounds.maxX&&slot.z>=bounds.minZ&&slot.z<=bounds.maxZ;
   const eyeHeightValid=Number.isFinite(eyeHeightMeters)&&Math.abs(eyeHeightMeters-1.72)<=.18;
   const pose={yaw:+slot.yaw.toFixed(4),pitch:+slot.pitch.toFixed(4),worldY:+slot.y.toFixed(3),surfaceY:Number.isFinite(support.surfaceY)?+support.surfaceY.toFixed(3):null,eyeHeightMeters:Number.isFinite(eyeHeightMeters)?+eyeHeightMeters.toFixed(3):null,supportSurface:support.surfaceName,supportSource:support.source};
   const validation={userPlaced:true,insidePlayableMap,eyeHeightValid,passed:insidePlayableMap&&eyeHeightValid};
   images.push({index:i+1,world,camera:pose,validation,width:960,height:540,format:'image/jpeg',base64:url.split(',')[1]});
   tiles.push({index:i+1,world,camera:pose,validation,tile:{x,y,width:tileWidth,height:tileHeight},capture:'independent-user-positioned-eye-level-render'});
  }finally{viewCamera.dispose();}
  onProgress(i+1,30);
  await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
 }
 }finally{weaponRoot?.setEnabled(viewmodelWasEnabled);}
 const data=sheet.toDataURL('image/jpeg',.9);
 if(!data.startsWith('data:image/jpeg;base64,')||data.length<10000)throw new Error('Контактный лист 30 камер пуст.');
 const cameraAudit={total:30,captured:images.length,manual:true,placement:'exact user-selected world positions and directions; no automatic fallback or zone assignment',nominalPlayerEyeHeightMeters:1.72,validEyeHeightViews:images.filter(item=>item.validation.eyeHeightValid).length,invalidEyeHeightViews:images.filter(item=>!item.validation.eyeHeightValid).map(item=>item.index),allViewsPassed:images.every(item=>item.validation.passed),individualResolution:'960x540',topDownCaptured:false};
 return {base64:data.split(',')[1],width,height,columns,rows,tileWidth,tileHeight,tiles,images,cameraAudit,manualCameraLayout:true,skippedSnapshots:0,method:'30-independent-manual-world-position-render-target-captures'};
}
function setMapOverviewStatus(message,state='info'){
 const status=$('mapOverviewStatus'); if(status){status.textContent=message;status.dataset.state=state;}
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
async function submitMapOverviewReport(){
 activateReportPresentation();
 const btn=$('mapOverviewQuick'),issueBtn=$('issueQuick');
 if(issueReportBusy){setMapOverviewStatus('Другой отчёт уже выполняется. Дождись завершения.','warning');return;}
 issueReportBusy=true;if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true');}
 if(issueBtn){issueBtn.disabled=true;issueBtn.title='Формируется отчёт 30 камер.';}
 let token=savedGameplayToken();
 try{
  if(!token){token=await requestReportToken();if(!token)throw new Error('Отправка отменена: GitHub token не введён.')}
  await paintMapOverviewStatus(btn,'ПРОВЕРКА GITHUB…','Проверяю доступ к ветке отчётов до начала съёмки…');
  await verifyMapReportGitHubAccess(token);
  await paintMapOverviewStatus(btn,'ПРОВЕРКА 30 КАМЕР…','Проверяю 30 выбранных точек, координаты и сохранённые направления…');
  const slots=readManualCameraLayoutForCapture();if(!slots)throw new Error('Пока нет сохранённых камер. Открой панель «КАМЕРЫ» и расставь все 30 точек.');
  validateManualCameraLayout(slots);
  const points=chooseMapSnapshotPoints();
  const baselinePerformanceSamples=issuePerformanceRing.slice(-15),captureStartedAt=performance.now();
  await paintMapOverviewStatus(btn,'СЪЁМКА 0/30…','Снимаю 30 отдельных ракурсов 960×540 с точных сохранённых позиций. Общий вид сверху не используется.');
  const contactSheet=await captureMapAreaContactSheet(points,(done,total)=>{
   if(btn)btn.textContent='СНИМКИ '+done+'/'+total+'…';
   setMapOverviewStatus('Индивидуальные кадры с уровня глаз: '+done+'/'+total+'.','working');
  });
  const captureDurationMs=performance.now()-captureStartedAt,capturePerformanceSamples=issuePerformanceRing.slice(-240);
  if(contactSheet.images.length!==30||contactSheet.tiles.length!==30)throw new Error('Съёмка неполная: '+contactSheet.images.length+'/30.');
  await new Promise(resolve=>setTimeout(resolve,1100));
  const postCapturePerformanceSamples=issuePerformanceRing.slice(-4);
  await paintMapOverviewStatus(btn,'АУДИТ СЦЕНЫ…','Проверяю геометрию, материалы, текстуры, количество объектов и производительность…');
  const viewmodelUrl=await BABYLON.Tools.CreateScreenshotUsingRenderTargetAsync(engine,camera,{width:960,height:540},'image/jpeg');
  if(!viewmodelUrl?.startsWith('data:image/jpeg;base64,'))throw new Error('Не удалось снять отдельный кадр активной вьюмодели.');
  const visualAudit=collectMapVisualAudit(),runtimeAudit=window.__SOLO_RUNTIME_AUDIT__?.()||null,reportCreatedAt=new Date().toISOString(),stamp=reportCreatedAt.replace(/[:.]/g,'-'),id='map-ground-report-'+Date.now().toString(36);
  const reportDate=reportDateFolder(reportCreatedAt),atlasPath=datedReportPath('30',reportDate,stamp+'-'+id+'-ground-views.jpg'),viewmodelPath=datedReportPath('30',reportDate,stamp+'-'+id+'-first-person-viewmodel.jpg'),jsonPath=datedReportPath('30',reportDate,stamp+'-'+id+'.json');
  const imageRecords=contactSheet.images.map(image=>({index:image.index,path:datedReportPath('30',reportDate,stamp+'-'+id+'-zone-'+String(image.index).padStart(2,'0')+'.jpg'),world:image.world,camera:image.camera,validation:image.validation,width:image.width,height:image.height,format:'image/jpeg',uploaded:true}));
  const uploadedPaths=[...imageRecords.map(image=>image.path),atlasPath,viewmodelPath,jsonPath];
  const report={
   app:'SOLO: WG 2.0',build:'2026-12-01-manual-camera-audit-r2',format:7,type:'manual-camera-ground-level-visual-audit',id,createdAt:reportCreatedAt,mapSelection:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL,
   purpose:`Inspect the exact 30 user-positioned first-person camera views on ${ACTIVE_MAP_LABEL}. Preserve each camera's exact world position and direction; measure eye height relative to the nearest walkable surface instead of treating world Y as eye height. Each view is captured as an independent 960x540 JPEG. No top-down overview or automatic replacement camera is used.`,
   pipeline:{version:6,expectedSnapshots:30,capturedSnapshots:contactSheet.images.length,skippedSnapshots:0,uploadedSnapshots:contactSheet.images.length,stages:['github-preflight','manual-camera-layout-validation','30-independent-first-person-captures','active-viewmodel-reference-capture','scene-audit','atomic-git-commit'],complete:true,completedAt:new Date().toISOString(),uploadedFiles:uploadedPaths},
   capture:{kind:'30-user-positioned-first-person-camera-views',format:'image/jpeg',width:960,height:540,nominalPlayerEyeHeightMeters:1.72,placement:'user-selected world positions and directions across '+ACTIVE_MAP_LABEL,cameraAudit:contactSheet.cameraAudit,manualCameraLayout:slots,topDownRequested:false,topDownCaptured:false,topDownUploaded:false},
   viewmodelReference:{path:viewmodelPath,format:'image/jpeg',width:960,height:540,active:runtimeAudit?.viewmodel||null},
   lightingAudit:runtimeAudit?.lighting||null,
   runtimeAudit,
   mapAreaAtlas:{kind:'30-independent-user-positioned-camera-captures',format:'image/jpeg',width:contactSheet.width,height:contactSheet.height,columns:contactSheet.columns,rows:contactSheet.rows,tileWidth:contactSheet.tileWidth,tileHeight:contactSheet.tileHeight,tiles:contactSheet.tiles,imagePath:atlasPath,individualImages:imageRecords,uploaded:true},
   game:{started:state.started,paused:state.paused??false,round:state.roundNumber,team:state.playerTeam,fps:state.fps,scale:state.scale},
   visualAudit,performance:{fps:state.fps,baselineBeforeCapture:baselinePerformanceSamples,captureSamples:capturePerformanceSamples,postCaptureSamples:postCapturePerformanceSamples,captureDurationMs:+captureDurationMs.toFixed(1),frameSamples:state.frameSamples.slice(-240),renderSamples:issuePerformanceRing.slice(-240),lastP95:Number.isFinite(state.lastP95)?state.lastP95:null,renderMs:state.lastRenderMs,updateMs:state.lastUpdateMs},
   render:{engineWidth:engine.getRenderWidth(),engineHeight:engine.getRenderHeight(),canvasWidth:canvas.width,canvasHeight:canvas.height,hardwareScaling:engine.getHardwareScalingLevel(),devicePixelRatio,activeMeshes:scene.getActiveMeshes().length,totalMeshes:scene.meshes.length,resolutionPolicy:'adaptive-mobile-and-desktop-render-scale-min-0.72-mobile'}
  };
  const batchFiles=[...contactSheet.images.map((image,index)=>({path:imageRecords[index].path,base64:image.base64})),{path:atlasPath,base64:contactSheet.base64},{path:viewmodelPath,base64:viewmodelUrl.split(',')[1]},{path:jsonPath,base64:encodeGameplayLog(JSON.stringify(report))}];
  await paintMapOverviewStatus(btn,'ОТПРАВКА 0/'+batchFiles.length+'…','Отправляю 30 JPEG, контактный лист, отдельный кадр вьюмодели и JSON одним Git commit.');
  const batchResult=await uploadMapReportBatch(batchFiles,token,'Add complete 30-view manual camera audit '+id,(done,total,path)=>{
   if(btn)btn.textContent='ОТПРАВКА '+done+'/'+total+'…';
   setMapOverviewStatus('Подготовка файлов '+done+'/'+total+' — '+path.split('/').pop()+'.','working');
  });
  if(gameLogRecording)gameLogEvent('manual-camera-ground-report',{id,jsonPath,atlasPath,capturedSnapshots:30,placement:'user-selected',nominalPlayerEyeHeightMeters:1.72,complete:true});
  const commit=batchResult.commit;
  if(btn){btn.textContent='✓ 30/30 ОТПРАВЛЕНО';btn.title='30 отдельных JPEG 960×540, контактный лист и JSON-манифест отправлены.';}
  setMapOverviewStatus('ГОТОВО: 30/30 отдельных ракурсов отправлены. Commit '+String(commit).slice(0,10)+'.','success');
  alert('Отчёт отправлен в GitHub.\n30 отдельных JPG 960×540\nКонтактный лист 5×6\nJSON с координатами и проверками\n'+jsonPath+'\n'+atlasPath+'\nCommit: '+commit);
  await restoreFullscreenLandscapeAfterReport();
 }catch(error){
  console.error('Manual camera report failed',error);
  if(btn){btn.textContent='↻ ПОВТОРИТЬ ОТЧЁТ 30 КАМЕР';btn.title='Ошибка: '+error.message;}
  setMapOverviewStatus('НЕ ЗАВЕРШЕНО: '+String(error?.message||error).slice(0,180),'error');
  alert('Отчёт не завершён: '+error.message);
 }finally{
  issueReportBusy=false;if(btn){btn.disabled=false;btn.setAttribute('aria-busy','false');}
  if(issueBtn){issueBtn.disabled=false;issueBtn.title='Отметить баг';}
 }
}
async function uploadMapReportBatch(files,token,message,onProgress=()=>{}){
 if(!Array.isArray(files)||!files.length)throw new Error('Пакет визуального отчёта пуст.');
 const api='https://api.github.com/repos/desdesyo/CSS-Bot-Community';
 const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
 let authRetryUsed=false;
 const request=async(url,method='GET',body=null)=>{
  let lastError;
  for(let attempt=0;attempt<4;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
   try{
    const response=await fetch(url,{method,headers,body:body?JSON.stringify(body):undefined,signal:controller.signal});
    const result=await response.json().catch(()=>({}));
    if(response.ok)return result;
    if(response.status===401||response.status===403){
     try{localStorage.removeItem('solo_github_log_token')}catch{}
     if(!authRetryUsed){
      authRetryUsed=true;
      const replacementToken=await requestReportToken();
      if(!replacementToken)throw new Error('Отправка отменена: новый Fine-grained token не введён. Отчёт не удалён.');
      headers.Authorization='Bearer '+replacementToken;
      continue;
     }
     throw new Error('GitHub отклонил и новый токен ('+response.status+'). Проверь, что токен выдан для репозитория CSS-Bot-Community и имеет Contents: Read and write.');
    }
    if(response.status!==408&&response.status!==429&&response.status<500)throw new Error('GitHub API HTTP '+response.status+': '+(result.message||'request rejected'));
    lastError=new Error(result.message||('GitHub временно недоступен: HTTP '+response.status));
   }catch(error){
    if(/отклонил и новый токен|отклонил токен|Contents: Read and write|GitHub API HTTP 4|Отправка отменена/.test(String(error?.message)))throw error;
    lastError=error;
   }finally{clearTimeout(timer);}
   if(attempt<3)await new Promise(resolve=>setTimeout(resolve,500*(2**attempt)));
  }
  throw lastError||new Error('GitHub API request failed');
 };
 const blobs=new Array(files.length);let cursor=0,done=0;
 async function worker(){
  while(true){
   const index=cursor++;if(index>=files.length)return;
   const file=files[index];if(!file.path||typeof file.base64!=='string'||!file.base64.length)throw new Error('Пустой файл отчёта: '+(file.path||index));
   const blob=await request(api+'/git/blobs','POST',{content:file.base64,encoding:'base64'});
   if(!blob.sha)throw new Error('GitHub не вернул SHA для '+file.path);
   blobs[index]={path:file.path,mode:'100644',type:'blob',sha:blob.sha};done++;onProgress(done,files.length,file.path);
  }
 }
 await Promise.all(Array.from({length:Math.min(3,files.length)},worker));
 for(let attempt=0;attempt<3;attempt++){
  const ref=await request(api+'/git/ref/heads/'+GAME_LOG_BRANCH),parentSha=ref.object?.sha;
  if(!parentSha)throw new Error('Не удалось получить HEAD ветки '+GAME_LOG_BRANCH+'.');
  const parent=await request(api+'/git/commits/'+parentSha);
  if(!parent.tree?.sha)throw new Error('У HEAD ветки отчётов отсутствует Git tree.');
  const tree=await request(api+'/git/trees','POST',{base_tree:parent.tree.sha,tree:blobs});
  if(!tree.sha)throw new Error('GitHub не создал Git tree отчёта.');
  const commit=await request(api+'/git/commits','POST',{message,tree:tree.sha,parents:[parentSha]});
  if(!commit.sha)throw new Error('GitHub не создал commit отчёта.');
  try{
   const updated=await request(api+'/git/refs/heads/'+GAME_LOG_BRANCH,'PATCH',{sha:commit.sha,force:false});
   if(updated.object?.sha&&updated.object.sha!==commit.sha)throw new Error('GitHub обновил ветку на неожиданный commit.');
   return {commit:commit.sha,files:files.length};
  }catch(error){if(attempt===2||!/HTTP 409|HTTP 422|fast forward|reference update/i.test(String(error?.message)))throw error;}
 }
 throw new Error('Не удалось безопасно опубликовать отчёт после трёх попыток.');
}
async function uploadIssueFile(path,content,message,token){
 try{return await uploadReportFile({apiUrl:'https://api.github.com/repos/desdesyo/CSS-Bot-Community/contents',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'},path,content,message,branch:GAME_LOG_BRANCH,retries:3,timeoutMs:20000});}
 catch(error){if(/отклонил токен|Contents: Read and write/.test(String(error?.message))){try{localStorage.removeItem('solo_github_log_token')}catch{}}throw error;}
}
function activateReportPresentation(){
  // Called directly from the report button gesture. Never exit fullscreen to show a report.
  try{
    if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
      const request=document.documentElement.requestFullscreen({navigationUI:'hide'});
      request?.then(()=>screen.orientation?.lock?.('landscape').catch?.(()=>{})).catch(error=>gameLogEvent('report-fullscreen-request-blocked',{name:error?.name||'Error'}));
    }else if(document.fullscreenElement&&screen.orientation?.lock){
      const lock=screen.orientation.lock('landscape');
      lock?.catch?.(error=>gameLogEvent('report-orientation-lock-blocked',{name:error?.name||'Error'}));
    }
  }catch(error){gameLogEvent('report-presentation-unavailable',{name:error?.name||'Error',message:String(error?.message||error).slice(0,120)});}
}
function requestReportForm({title='ОТПРАВИТЬ ОТЧЁТ',descriptionLabel='Что именно не так?',placeholder='Опиши проблему…',showDescription=true}={}){
  activateReportPresentation();
  const panel=$('issueReportPanel'),form=$('issueReportForm'),tokenWrap=$('issueReportTokenWrap'),tokenInput=$('issueReportToken'),descriptionInput=$('issueReportDescription'),descriptionLabelEl=$('issueReportDescriptionLabel');
  if(!panel||!form)return Promise.resolve(null);
  const hasToken=!!savedGameplayToken();
  $('issueReportTitle').textContent=title;
  descriptionLabelEl.textContent=descriptionLabel;
  descriptionLabelEl.hidden=!showDescription;
  descriptionInput.hidden=!showDescription;
  descriptionInput.placeholder=placeholder;
  tokenWrap.hidden=hasToken;
  tokenInput.required=!hasToken;
  tokenInput.value='';
  descriptionInput.value='';
  panel.hidden=false;
  (showDescription?descriptionInput:tokenInput).focus({preventScroll:true});
  return new Promise(resolve=>{
    const finish=value=>{panel.hidden=true;form.removeEventListener('submit',submit);$('issueReportCancel').removeEventListener('click',cancel);resolve(value);};
    const cancel=()=>finish(null);
    const submit=event=>{
      event.preventDefault();
      let token=savedGameplayToken();
      if(!token){token=tokenInput.value.trim();if(!token)return;try{localStorage.setItem('solo_github_log_token',token)}catch(error){alert('Не удалось сохранить токен в браузере.');return;}}
      finish({description:descriptionInput.value.trim(),token});
    };
    form.addEventListener('submit',submit);
    $('issueReportCancel').addEventListener('click',cancel);
  });
}
function requestIssueReportDetails(){return requestReportForm({title:'ОТПРАВИТЬ ОТЧЁТ О ПРОБЛЕМЕ',descriptionLabel:'Что именно здесь не так?',placeholder:'Например: невидимая стена, ошибка текстуры, непроходимый проход…'});}
async function requestReportToken(){const saved=savedGameplayToken();if(saved)return saved;const result=await requestReportForm({title:'ДОСТУП К GITHUB',showDescription:false});return result?.token||null;}

async function submitIssueReport(){
 if(issueReportBusy){alert('Сейчас формируется другой отчёт. Дождись завершения обзора или отправки.');return;}
 const details=await requestIssueReportDetails();
 if(!details)return;
 const description=details.description,token=details.token;
 const context=collectIssueSceneContext(),screenshot=await captureIssueScreenshot();
  // A bug marker must not trigger a second 1280x960 GPU render. Top-down and 30-zone
  // captures belong to the dedicated map-overview action, not the lightweight bug report.
  const mapCapture={base64:null,error:'Top-down capture skipped in bug report to keep the live render loop responsive.'};
  const reportCreatedAt=new Date().toISOString(),stamp=reportCreatedAt.replace(/[:.]/g,'-'),id='issue-'+Date.now().toString(36),reportDate=reportDateFolder(reportCreatedAt);
  const jsonPath=datedReportPath('bugs',reportDate,stamp+'-'+id+'.json'),imagePath=screenshot?datedReportPath('screenshots',reportDate,stamp+'-'+id+'.png'):null;
  const topDownPath=null;
 const playingSamples=issuePerformanceRing.filter(s=>s.playing),perfValues=playingSamples.map(s=>s.frameMs),renderValues=playingSamples.map(s=>s.renderMs);const recentPerformance={samples:issuePerformanceRing.slice(-90),sampleCount:issuePerformanceRing.length,averageFrameMs:perfValues.length?+(perfValues.reduce((a,b)=>a+b,0)/perfValues.length).toFixed(2):null,averageRenderMs:renderValues.length?+(renderValues.reduce((a,b)=>a+b,0)/renderValues.length).toFixed(2):null,maxFrameMs:perfValues.length?Math.max(...perfValues):null,maxRenderMs:renderValues.length?Math.max(...renderValues):null,hitches50:perfValues.filter(v=>v>50).length,hitches100:perfValues.filter(v=>v>100).length};
 const report={app:'SOLO: Wet Ground',build:'2026-11-29-map-mode-realmodel1',format:3,type:'player-marked-visual-or-world-issue',id,createdAt:reportCreatedAt,description:description.trim(),userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},game:{started:state.started,paused:state.paused??false,roundTime:+state.roundTime.toFixed(2),kills:state.kills,fps:state.fps,scale:state.scale,round:state.roundNumber,team:state.playerTeam},context,recentEvents:issueEventRing.slice(-100),runtimeErrors:issueRuntimeErrors.slice(-20),recentPerformance,screenshot:{captured:!!screenshot,format:'image/png',path:imagePath,error:screenshot?null:'Canvas screenshot unavailable (WebGL buffer may not be preserved)'},topDownMapScreenshot:{captured:false,format:'image/png',path:null,error:mapCapture.error,worldBounds:null},recentGameplayLog:buildIssueLogAttachment({recording:gameLogRecording,session:gameLogSession,pageId:gameLogPageId,records:gameLogRecords,events:gameLogEvents,performance:{...gameLogPerf,frameMs:gameLogFrameMs,renderMs:gameLogRenderMs}})};
 issueReportBusy=true;const btn=$('issueQuick'),mapBtn=$('mapOverviewQuick');btn.disabled=true;btn.textContent='СБОР…';if(mapBtn){mapBtn.disabled=true;mapBtn.title='Сначала дождись завершения отчёта об ошибке.';setMapOverviewStatus('Собираю отчёт об ошибке. Обзор карты временно заблокирован.','working');}
 try{
  const reportFiles=[{path:jsonPath,base64:encodeGameplayLog(JSON.stringify(report))}];if(screenshot)reportFiles.push({path:imagePath,base64:screenshot});
  const batchResult=await uploadMapReportBatch(reportFiles,token,'Add complete player issue report '+id);
  if(gameLogRecording)gameLogEvent('issue-marker',{id,description:description.trim(),jsonPath,imagePath});
  btn.textContent='✓ ОТПРАВЛЕНО';btn.title='Отчёт отправлен в GitHub';
  alert('Отчёт отправлен в GitHub.\n'+jsonPath+(imagePath?'\n'+imagePath:'\nСнимок экрана не удалось получить; отправлен контекст сцены.')+'\nCommit: '+(batchResult.commit||'ok'));await restoreFullscreenLandscapeAfterReport();
 }catch(error){console.error('Issue report upload failed',error);btn.textContent='↻ ПОВТОРИТЬ ОТЧЁТ';alert('Не удалось отправить отчёт: '+error.message)}
 finally{issueReportBusy=false;btn.disabled=false;if(mapBtn){mapBtn.disabled=false;mapBtn.title='Сделать снимок всей карты сверху и отправить визуальный отчёт';setMapOverviewStatus('Готов к сбору: общий вид, 30 зон и до 3 POV ботов.','info');}}
}


let manualScreenshotFiles=[],manualScreensBusy=false;
const MANUAL_SCREEN_MAX_FILES=10,MANUAL_SCREEN_MAX_BYTES=30*1024*1024,MANUAL_SCREEN_FILE_MAX=8*1024*1024;
function openManualScreensPanel(){
 activateReportPresentation();
 const panel=$('manualScreensPanel');if(!panel)return;
 panel.hidden=false;renderManualScreensList();
}
function closeManualScreensPanel(){
 if(manualScreensBusy)return;
 const panel=$('manualScreensPanel');if(panel)panel.hidden=true;
}
function formatManualScreenSize(bytes){
 return bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+' МБ':Math.max(1,Math.round(bytes/1024))+' КБ';
}
function renderManualScreensList(){
 const list=$('manualScreensList'),send=$('manualScreensSend'),status=$('manualScreensStatus');
 if(!list||!send||!status)return;
 list.replaceChildren();
 if(!manualScreenshotFiles.length){const empty=document.createElement('p');empty.textContent='Файлы ещё не выбраны.';list.append(empty);}
 manualScreenshotFiles.forEach((file,index)=>{
  const row=document.createElement('div');row.className='manual-screen-file';
  const label=document.createElement('span');label.textContent=(index+1)+'. '+file.name+' · '+formatManualScreenSize(file.size);
  const remove=document.createElement('button');remove.type='button';remove.textContent='УБРАТЬ';remove.setAttribute('aria-label','Убрать '+file.name);
  remove.addEventListener('click',()=>{if(manualScreensBusy)return;manualScreenshotFiles.splice(index,1);renderManualScreensList();});
  row.append(label,remove);list.append(row);
 });
 send.disabled=manualScreensBusy||manualScreenshotFiles.length===0;
 if(!manualScreensBusy)status.textContent=manualScreenshotFiles.length
  ?'Прикреплено: '+manualScreenshotFiles.length+'/10 · '+formatManualScreenSize(manualScreenshotFiles.reduce((n,f)=>n+f.size,0))+'. Кнопка отправки активна.'
  :'Можно прикрепить до 10 изображений, общий размер — до 30 МБ.';
}
function handleManualScreensSelection(event){
 const incoming=Array.from(event.target.files||[]);event.target.value='';
 if(!incoming.length)return;
 const accepted=[],rejected=[];
 for(const file of incoming){
  if(!file.type||!file.type.startsWith('image/')){rejected.push(file.name+': не изображение');continue;}
  if(file.size>MANUAL_SCREEN_FILE_MAX){rejected.push(file.name+': больше 8 МБ');continue;}
  if(manualScreenshotFiles.some(old=>old.name===file.name&&old.size===file.size&&old.lastModified===file.lastModified))continue;
  if(manualScreenshotFiles.length+accepted.length>=MANUAL_SCREEN_MAX_FILES){rejected.push(file.name+': лимит 10 файлов');continue;}
  const total=manualScreenshotFiles.reduce((n,f)=>n+f.size,0)+accepted.reduce((n,f)=>n+f.size,0)+file.size;
  if(total>MANUAL_SCREEN_MAX_BYTES){rejected.push(file.name+': превышен общий лимит 30 МБ');continue;}
  accepted.push(file);
 }
 manualScreenshotFiles.push(...accepted);renderManualScreensList();
 if(rejected.length)$('manualScreensStatus').textContent='Не добавлены: '+rejected.join('; ');
}
function readManualScreenshotBase64(file){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(new Error('Не удалось прочитать файл '+file.name));
  reader.onload=()=>{const value=String(reader.result||''),comma=value.indexOf(',');if(comma<0)reject(new Error('Не удалось преобразовать '+file.name));else resolve(value.slice(comma+1));};
  reader.readAsDataURL(file);
 });
}
function safeManualScreenshotName(name,index){
 const extension=(String(name).match(/\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i)||[])[1]?.toLowerCase()||'img';
 const stem=String(name).replace(/\.[^.]*$/,'').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'screenshot';
 return String(index+1).padStart(2,'0')+'-'+stem+'.'+extension;
}
async function sendManualScreenshots(){
 activateReportPresentation();
 if(manualScreensBusy||!manualScreenshotFiles.length)return;
 if(issueReportBusy){$('manualScreensStatus').textContent='Сейчас отправляется другой отчёт. Повтори после его завершения.';return;}
 const files=manualScreenshotFiles.slice(),note=$('manualScreensNote').value.trim();
 let token=await requestReportToken();if(!token)return;
 manualScreensBusy=true;issueReportBusy=true;const send=$('manualScreensSend'),choose=$('manualScreensChoose'),status=$('manualScreensStatus');
 send.disabled=true;choose.disabled=true;send.textContent='ПОДГОТОВКА…';status.textContent='Читаю '+files.length+' изображений…';
 try{
  const reportCreatedAt=new Date().toISOString(),stamp=reportCreatedAt.replace(/[:.]/g,'-'),id='manual-'+Date.now().toString(36),reportDate=reportDateFolder(reportCreatedAt);
  const imageFiles=[];
  for(let i=0;i<files.length;i++){
   const file=files[i];
   if(!file.type.startsWith('image/')||file.size>MANUAL_SCREEN_FILE_MAX)throw new Error('Файл больше не соответствует ограничениям: '+file.name);
   const base64=await readManualScreenshotBase64(file);
   imageFiles.push({path:datedReportPath('screenshots',reportDate,stamp+'-'+id+'/'+safeManualScreenshotName(file.name,i)),base64});
   status.textContent='Подготовлено '+(i+1)+'/'+files.length+' изображений…';
  }
  const manifest={app:'SOLO: Wet Ground',type:'user-selected-screenshots',format:1,id,createdAt:reportCreatedAt,note,userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,dpr:devicePixelRatio},game:{started:state.started,paused:state.paused??false,round:state.roundNumber,team:state.playerTeam,position:camera?{x:+camera.position.x.toFixed(2),y:+camera.position.y.toFixed(2),z:+camera.position.z.toFixed(2)}:null},files:imageFiles.map((file,index)=>({path:file.path,name:files[index].name,type:files[index].type,size:files[index].size}))};
  const manifestPath=datedReportPath('screenshots',reportDate,stamp+'-'+id+'/manifest.json');
  const batch=[...imageFiles,{path:manifestPath,base64:encodeGameplayLog(JSON.stringify(manifest))}];
  send.textContent='ОТПРАВКА 0/'+batch.length;
  const result=await uploadMapReportBatch(batch,token,'Add user-selected screenshots '+id,(done,total,path)=>{
   send.textContent='ОТПРАВКА '+done+'/'+total;
   status.textContent='Загружено '+done+'/'+total+' · '+path.split('/').pop();
  });
  manualScreenshotFiles=[];$('manualScreensNote').value='';renderManualScreensList();
  status.textContent='Успешно отправлено: '+files.length+' изображений и манифест. Commit '+String(result.commit||'').slice(0,10)+'.';
  send.textContent='✓ ОТПРАВЛЕНО';await restoreFullscreenLandscapeAfterReport();
 }catch(error){
  console.error('Manual screenshot upload failed',error);
  if(/отклонил токен|права \((401|403)\)/i.test(String(error?.message)))try{localStorage.removeItem('solo_github_log_token')}catch{}
  status.textContent='Ошибка отправки: '+String(error?.message||error)+' Файлы оставлены для повтора.';
  send.textContent='ПОВТОРИТЬ ОТПРАВКУ';
 }finally{
  manualScreensBusy=false;issueReportBusy=false;choose.disabled=false;send.disabled=manualScreenshotFiles.length===0;
  if(manualScreenshotFiles.length&&send.textContent!=='ПОВТОРИТЬ ОТПРАВКУ')send.textContent='ОТПРАВИТЬ';
 }
}

function toggleGameplayRecording(){if(gameLogUploading)return;if(gameLogRecording){gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();$('logsQuick').textContent='● ЛОГИ';$('logsQuick').title='Запись остановлена. Используй «Отправить в GitHub» для загрузки.';updateLogStatus();}else startGameplayLog();}
function handleGameplayLogs(){if(gameLogUploading)return;if(gameLogRecording){gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();$('logsQuick').textContent='● ЛОГИ';$('logsQuick').title='Запись остановлена. Для отправки нажми отдельную кнопку «ОТПРАВИТЬ В GITHUB» в диагностике.';updateLogStatus();return;}startGameplayLog();$('logsQuick').title='Запись идёт. Нажми ещё раз, чтобы только остановить запись.';}
function showMenuTab(tab){for(const button of document.querySelectorAll('[data-menu-tab]'))button.classList.toggle('active',button.dataset.menuTab===tab);for(const pane of document.querySelectorAll('.menuPane'))pane.classList.toggle('active',pane.id==='pane-'+tab);if(tab==='logs')updateLogStatus();}
function loadMenuSettings(){try{const s=JSON.parse(localStorage.getItem('solo_menu_settings_v1')||'{}');state.lookSensitivity=Math.max(.5,Math.min(2.5,Number(s.sensitivity)||1));const fov=Math.max(65,Math.min(100,Number(s.fov)||80)),showMinimap=CITY_V3_MODE?true:s.minimap!==false;$('lookSensitivity').value=state.lookSensitivity;$('fieldOfView').value=fov;$('showMinimap').checked=showMinimap;$('lookSensitivityValue').textContent=state.lookSensitivity.toFixed(2)+'×';$('fieldOfViewValue').textContent=fov+'°';if(camera)camera.fov=fov*Math.PI/180;$('minimap').style.display=showMinimap?'':'none';if(CITY_V3_MODE&&s.minimap===false){s.minimap=true;localStorage.setItem('solo_menu_settings_v1',JSON.stringify(s));}}catch(e){}}
function saveMenuSettings(){const settings={sensitivity:Number($('lookSensitivity').value),fov:Number($('fieldOfView').value),minimap:$('showMinimap').checked};state.lookSensitivity=settings.sensitivity;$('lookSensitivityValue').textContent=settings.sensitivity.toFixed(2)+'×';$('fieldOfViewValue').textContent=settings.fov+'°';if(camera)camera.fov=settings.fov*Math.PI/180;$('minimap').style.display=settings.minimap?'':'none';try{localStorage.setItem('solo_menu_settings_v1',JSON.stringify(settings))}catch(e){}}
let pendingMapSelection=MAP_SELECTION;
function updateMapBrowser(){
 const names={'poison-river-stage1':'POISON RIVER · STAGE 1'};
 const pending=MAP_OPTIONS.includes(pendingMapSelection)?pendingMapSelection:MAP_SELECTION;
 document.querySelectorAll('[data-map-choice]').forEach(button=>{const selected=button.dataset.mapChoice===pending;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));const stateLabel=button.querySelector('.mapChoiceState');if(stateLabel)stateLabel.textContent=selected?'✓ ВЫБРАНА':'ВЫБРАТЬ';});
 const status=$('mapBrowserStatus');if(status)status.textContent='ВЫБРАНО: '+(names[pending]||'POISON RIVER · STAGE 1')+(pending===MAP_SELECTION?' · ЭТА КАРТА УЖЕ ЗАГРУЖЕНА':' · ПОДТВЕРДИ ЗАПУСК КНОПКОЙ НИЖЕ');
 const apply=$('applyMapChoice');if(apply)apply.disabled=pending===MAP_SELECTION;
 const lead=$('menuLead');if(lead&&POISON_RIVER_MODE)lead.textContent='Лесная промышленная зона. CT удерживают лабораторию на возвышенности, T пытаются захватить серверную в низине. Токсичная река разделяет территорию.';
}
function selectMap(mapId){
 if(!MAP_OPTIONS.includes(mapId))return;
 pendingMapSelection=mapId;
 updateMapBrowser();
}
function applyMapSelection(){
 const mapId=MAP_OPTIONS.includes(pendingMapSelection)?pendingMapSelection:MAP_SELECTION;
 if(mapId===MAP_SELECTION)return;
 try{localStorage.setItem('solo_selected_map_v1',mapId);sessionStorage.setItem('solo_map_browser_return_v1','1');}catch{}
 const url=new URL(location.href);url.searchParams.set('map',mapId);location.assign(url.href);
}
function installMenuControls(){installInputDiagnostics();$('botsOn')?.addEventListener('click',()=>void setBotMode(true));$('botsOff')?.addEventListener('click',()=>void setBotMode(false));updateBotModeMenu();document.querySelectorAll('#weaponLoadout [data-menu-weapon]').forEach(button=>button.addEventListener('click',()=>selectWeapon(button.dataset.menuWeapon,'menu-loadout')));document.querySelectorAll('[data-menu-tab]').forEach(b=>b.addEventListener('click',()=>showMenuTab(b.dataset.menuTab)));const mapBrowser=$('mapBrowser');if(mapBrowser){let gesture=null,suppressClickUntil=0;mapBrowser.addEventListener('pointerdown',event=>{if(event.target.closest('[data-map-choice]'))gesture={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};},{passive:true});mapBrowser.addEventListener('pointermove',event=>{if(!gesture||gesture.id!==event.pointerId)return;if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>10)gesture.moved=true;},{passive:true});mapBrowser.addEventListener('pointerup',event=>{if(gesture&&gesture.id===event.pointerId){if(gesture.moved)suppressClickUntil=performance.now()+800;gesture=null;}},{passive:true});mapBrowser.addEventListener('pointercancel',()=>{gesture=null;suppressClickUntil=performance.now()+800;},{passive:true});mapBrowser.addEventListener('click',event=>{if(!event.target.closest('[data-map-choice]'))return;if(suppressClickUntil&&performance.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();suppressClickUntil=0;}},{capture:true});}document.querySelectorAll('[data-map-choice]').forEach(button=>button.addEventListener('click',()=>selectMap(button.dataset.mapChoice)));$('applyMapChoice')?.addEventListener('click',applyMapSelection);updateMapBrowser();let reopenMaps=false;try{reopenMaps=sessionStorage.getItem('solo_map_browser_return_v1')==='1';sessionStorage.removeItem('solo_map_browser_return_v1');}catch{}if(reopenMaps)showMenuTab('maps');$('lookSensitivity').addEventListener('input',saveMenuSettings);$('fieldOfView').addEventListener('input',saveMenuSettings);$('showMinimap').addEventListener('change',saveMenuSettings);$('logsStart').addEventListener('click',toggleGameplayRecording);$('logsDownload').addEventListener('click',downloadGameplayLog);$('logsUpload').addEventListener('click',()=>{if(gameLogRecording){gameLogEvent('recording-stop',{records:gameLogRecords.length,events:gameLogEvents.length});gameLogRecording=false;persistFieldAtlas(true);void persistGameLog();}void stopAndUploadGameplayLog();});loadMenuSettings();void restoreGameplayLog();updateLogStatus();}
window.addEventListener('error',e=>{const item={wall:new Date().toISOString(),type:'window-error',message:String(e.message||'').slice(0,500),source:String(e.filename||'').slice(-180),line:e.lineno||0,column:e.colno||0,stack:String(e.error?.stack||'').slice(0,1800)};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('window-error',item)});
window.addEventListener('unhandledrejection',e=>{const item={wall:new Date().toISOString(),type:'unhandled-rejection',reason:String(e.reason?.stack||e.reason).slice(0,1800)};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('unhandled-rejection',item)});
window.addEventListener('webglcontextlost',e=>{const item={wall:new Date().toISOString(),type:'webgl-context-lost'};appendBoundedLog(issueRuntimeErrors,item,20);gameLogEvent('webgl-context-lost',{status:'lost'})},true);
window.addEventListener('webglcontextrestored',()=>gameLogEvent('webgl-context-restored'),true);
window.addEventListener('gamepadconnected',e=>{state.gamepadIndex=e.gamepad?.index??null;state.gamepadId=e.gamepad?.id||null;setGamepadHudActive(true);gameLogEvent('gamepad-connected',{id:state.gamepadId,index:state.gamepadIndex,mapping:e.gamepad?.mapping||null,axes:e.gamepad?.axes?.length||0,buttons:e.gamepad?.buttons?.length||0});});
window.addEventListener('gamepaddisconnected',e=>{if(state.gamepadIndex===e.gamepad?.index){state.gamepadIndex=null;state.gamepadId=null;state.gamepadMove.x=state.gamepadMove.y=state.gamepadLook.x=state.gamepadLook.y=0;state.gamepadFire=false;if(state.fireInputSource==='gamepad-trigger'){state.firing=false;state.fireInputSource='';}}state.gamepadButtons=[];setGamepadHudActive(false);gameLogEvent('gamepad-disconnected',{id:e.gamepad?.id||null,index:e.gamepad?.index??null});});
document.addEventListener('visibilitychange',()=>gameLogEvent('visibility',{state:document.visibilityState}));

async function loadWorldForgeRuntimeOverlay(B,scene){
 if(new URLSearchParams(location.search).get('wfRuntime')!=='1')return null;
 try{
  const key='solo_worldforge_runtime_package_'+MAP_SELECTION,id=localStorage.getItem(key);
  if(!id)throw new Error('Для карты '+MAP_SELECTION+' нет опубликованного WorldForge Runtime Package.');
  const [{loadPublishedWorldForgeRuntimeOverlay},{instantiateWorldForgeRuntimePackage}]=await Promise.all([import('./worldforge-runtime-game-bridge.mjs?v=1'),import('./worldforge-runtime-adapter.mjs?v=runtime-consumer-1')]);
  const result=await loadPublishedWorldForgeRuntimeOverlay({BABYLON:B,scene,mapId:MAP_SELECTION,packageId:id,getGeneratedAssetById,instantiateWorldForgeRuntimePackage,shadowGenerator:shadowGen});
  if(!result.loaded)return null;
  const loaded=result.runtime;
  window.__SOLO_WORLDFORGE_RUNTIME__=loaded;window.__SOLO_WORLDFORGE_RUNTIME_ERROR__=null;
  gameLogEvent('worldforge-runtime-overlay-loaded',{mapId:MAP_SELECTION,qa:loaded.qa});
  return loaded;
 }catch(error){
  window.__SOLO_WORLDFORGE_RUNTIME_ERROR__=String(error?.message||error);
  gameLogEvent('worldforge-runtime-overlay-error',{mapId:MAP_SELECTION,message:window.__SOLO_WORLDFORGE_RUNTIME_ERROR__});
  return null;
 }
}

async function boot() {
  try {
    if(!window.BABYLON)throw new Error('Babylon.js CDN недоступен');
    const B=window.BABYLON;
    setLoadProgress(3,'Подготовка графического ядра…');
    engine=new B.Engine(canvas,false,{preserveDrawingBuffer:QA_MODE,stencil:false,antialias:false,powerPreference:'high-performance',audioEngine:false},false);
    state.scale=1;refreshViewportAfterRotation();applyRenderScale();
    setLoadProgress(10,'Графическое ядро готово. Подготовка города…');
    scene=new B.Scene(engine);const perfHud=createPerformanceHud({BABYLON:B,engine,scene,state,canvas,map:MAP_SELECTION,weaponMode:AK74_DIAGNOSTIC_OFF?'legacy rifle (AK-74 skipped)':'AK-74'});scene.skipPointerMovePicking=true;scene.clearColor=POISON_RIVER_STAGE1_MODE?new B.Color4(.49,.435,.5,1):new B.Color4(.055,.055,.105,1);scene.ambientColor=new B.Color3(.18,.16,.20);scene.fogMode=POISON_RIVER_STAGE1_MODE?B.Scene.FOGMODE_NONE:B.Scene.FOGMODE_EXP2;scene.fogDensity=mobile?.0025:.0020;scene.fogColor=new B.Color3(.24,.16,.21);
    scene.imageProcessingConfiguration.toneMappingEnabled=true;
    scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure=POISON_RIVER_MODE?1.08:(mobile?1.02:.94);scene.imageProcessingConfiguration.contrast=POISON_RIVER_MODE?1.04:1.16;
    const sunsetCurves=new B.ColorCurves();
    sunsetCurves.globalHue=20;sunsetCurves.globalDensity=8;sunsetCurves.globalSaturation=8;sunsetCurves.globalExposure=0;
    sunsetCurves.highlightsHue=28;sunsetCurves.highlightsDensity=34;sunsetCurves.highlightsSaturation=22;sunsetCurves.highlightsExposure=8;
    sunsetCurves.midtonesHue=24;sunsetCurves.midtonesDensity=10;sunsetCurves.midtonesSaturation=8;sunsetCurves.midtonesExposure=0;
    sunsetCurves.shadowsHue=220;sunsetCurves.shadowsDensity=22;sunsetCurves.shadowsSaturation=18;sunsetCurves.shadowsExposure=-4;
    scene.imageProcessingConfiguration.colorCurves=sunsetCurves;scene.imageProcessingConfiguration.colorCurvesEnabled=!POISON_RIVER_MODE;
    scene.imageProcessingConfiguration.vignetteEnabled=!POISON_RIVER_MODE;scene.imageProcessingConfiguration.vignetteWeight=.16;scene.imageProcessingConfiguration.vignetteColor=new B.Color4(.015,.02,.055,0);
    scene.environmentIntensity=.92;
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
    camera=new B.UniversalCamera('fps-camera',new B.Vector3(0,1.72,-41),scene);scene.activeCamera=camera;scene.activeCameras=null;camera.layerMask=0x0FFFFFFF;camera.minZ=.08;camera.maxZ=650;camera.fov=1.04;camera.inertia=0;camera.angularSensibility=2400;camera.speed=0;camera.inputs.clear();
    // Mobile edge smoothing without increasing the render resolution or enabling MSAA.
    let mobileFxaa=null;
    if(mobile&&B.FxaaPostProcess){
      try{mobileFxaa=new B.FxaaPostProcess('SOLO mobile FXAA',1.0,camera);window.__SOLO_AA__={mode:'FXAA',samples:1,renderScale:1};}
      catch(error){console.warn('[SOLO] Mobile FXAA unavailable; native 1x rendering retained.',error);window.__SOLO_AA__={mode:'none-fallback',samples:1,renderScale:1};}
    }else window.__SOLO_AA__={mode:'none',samples:1,renderScale:1};

    // The map owns the textured skybox. A second giant solid sphere caused the
    // false black-ceiling look and competed with the horizon gradient.
    const hemi=new B.HemisphericLight(POISON_RIVER_MODE?'summer forest ambient':'warm dusk sky fill',new B.Vector3(0,1,0),scene);hemi.intensity=POISON_RIVER_STAGE1_MODE?.92:POISON_RIVER_MODE?1.02:.78;hemi.diffuse=POISON_RIVER_MODE?new B.Color3(.78,.86,.75):new B.Color3(.55,.43,.46);hemi.groundColor=POISON_RIVER_MODE?new B.Color3(.22,.30,.18):new B.Color3(.12,.12,.19);
    const sun=new B.DirectionalLight(POISON_RIVER_MODE?'summer sunlight':'low orange setting sun',new B.Vector3(-.35,-.82,.3),scene);sun.position=new B.Vector3(-32,68,-24);sun.diffuse=POISON_RIVER_MODE?new B.Color3(1,.94,.78):new B.Color3(1,.43,.19);sun.intensity=POISON_RIVER_MODE?.92:1.12;
    const cityFill=new B.DirectionalLight(POISON_RIVER_MODE?'summer blue-sky bounce':'distant city sky bounce — cool blue dusk',new B.Vector3(.55,-.22,-.3),scene);cityFill.diffuse=POISON_RIVER_MODE?new B.Color3(.40,.56,.68):new B.Color3(.24,.32,.49);cityFill.intensity=POISON_RIVER_MODE?.30:.22;
    if(POISON_RIVER_STAGE1_MODE){
      // сумерки после дождя: низкое тёплое солнце с запада и холодный отсвет неба
      sun.direction.set(.75,-.42,-.42);sun.direction.normalize();sun.position=new B.Vector3(-70,48,40);sun.diffuse=new B.Color3(1,.6,.34);sun.intensity=1.45;
      hemi.diffuse=new B.Color3(.6,.66,.86);hemi.groundColor=new B.Color3(.26,.2,.18);
      cityFill.diffuse=new B.Color3(.36,.43,.72);cityFill.intensity=.34;
    }
    shadowGen=new B.ShadowGenerator(mobile?512:2048,sun);shadowGen.useBlurExponentialShadowMap=!mobile;shadowGen.usePercentageCloserFiltering=!mobile;shadowGen.blurKernel=22;shadowGen.bias=.0003;shadowGen.normalBias=mobile?.02:.014;shadowGen.darkness=.22;
    enemyMaterial=mat('enemy uniform','#596c64',.88);allyMaterial=mat('friendly uniform','#526a83',.88);
    setLoadProgress(16,POISON_RIVER_MODE?'Построение Poison River…':'Построение города и улиц WG 2.0…');
    const mapBuildStats=POISON_RIVER_STAGE1_MODE?buildPoisonRiverStage1Map(B,scene,mobile):POISON_RIVER_MODE?buildPoisonRiverMap(B,scene,mobile):CITY_V3_MODE?await buildWG2CityV3(B,scene,mobile,shadowGen,p=>setLoadProgress(16+p*.55,'Построение нового города WG 2.2…')):await buildWG2Map(B,scene,mobile,shadowGen);if(POISON_RIVER_MODE){const mapRoot=POISON_RIVER_STAGE1_MODE?scene.metadata?.poisonRiverStage1WorldRoot:scene.metadata?.poisonRiverWorldRoot;if(!mapRoot)throw new Error('Poison River world-axis root is missing');camera.parent=mapRoot;for(const bot of state.bots)bot.root.parent=mapRoot;}const worldForgeRuntimeOverlay=POISON_RIVER_STAGE1_MODE?null:await loadWorldForgeRuntimeOverlay(B,scene);if(worldForgeRuntimeOverlay)mapBuildStats.worldForgeRuntimeOverlay=worldForgeRuntimeOverlay.qa;mapBuildStats.qaCameraSlots=30;if(scene.metadata?.wg2)scene.metadata.wg2.qaCameraSlots=30;window.__SOLO_MAP_STATS__=mapBuildStats;window.__SOLO_MAP_MODE__=MAP_SELECTION;
    setLoadProgress(72,'Загрузка освещения и окружения…');
    await environmentReady;setLoadProgress(80,'Подготовка камеры и игровых систем…');
    // GlowLayer performs an additional full-screen render/blur pass. The Redmi-class
    // mobile GPU is already fill/draw-call bound, so preserve emissive materials but
    // skip this expensive post-process on touch devices.
    const glowLayer=mobile?null:new B.GlowLayer('wet quarter emissive glow',scene,{blurKernelSize:32});
    if(glowLayer)glowLayer.intensity=.48;    window.__SOLO_GLOW_LAYER__=glowLayer;
    state.playerHitbox=B.MeshBuilder.CreateCapsule('player-hitbox',{height:1.25,radius:.34,tessellation:8},scene);if(POISON_RIVER_MODE)state.playerHitbox.parent=POISON_RIVER_STAGE1_MODE?scene.metadata.poisonRiverStage1WorldRoot:scene.metadata.poisonRiverWorldRoot;state.playerHitbox.visibility=.001;state.playerHitbox.isVisible=true;state.playerHitbox.alwaysSelectAsActiveMesh=true;state.playerHitbox.isPickable=true;state.playerHitbox.position.copyFrom(camera.position).addInPlace(new B.Vector3(0,-.38,0));
    collisionBoxes=scene.metadata?.soloCollisionBoxes||scene.meshes.filter(m=>m&&m.checkCollisions&&m.isEnabled()&&(m.isVisible||m.metadata?.soloStage1ForestCollider===true)&&!(POISON_RIVER_MODE&&(m.name.startsWith('PR molded plastic crossing container ')||m.name.startsWith('PR container molded rib ')))).map(m=>{m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox,sx=POISON_RIVER_MODE&&!POISON_RIVER_STAGE1_MODE?scene.metadata.poisonRiverWorldRoot.scaling.x:1,sz=POISON_RIVER_MODE&&!POISON_RIVER_STAGE1_MODE?scene.metadata.poisonRiverWorldRoot.scaling.z:1;return {name:m.name,minX:b.minimumWorld.x/sx,maxX:b.maximumWorld.x/sx,minY:b.minimumWorld.y,maxY:b.maximumWorld.y,minZ:b.minimumWorld.z/sz,maxZ:b.maximumWorld.z/sz}});
    collisionIndex=buildCollisionSpatialIndex(collisionBoxes,8);navigationGrid=POISON_RIVER_MODE?buildNavigationGrid(collisionBoxes,.38,1.5,{minX:-74,maxX:74,minZ:POISON_RIVER_STAGE1_MODE?-148:-88,maxZ:POISON_RIVER_STAGE1_MODE?148:88,groundHeightAt:activeMapWalkHeight,isWalkableAt:activeMapWalkable,jumpLinks:POISON_RIVER_STAGE1_MODE?getStage1JumpRoute().links:POISON_RIVER_JUMP_LINKS}):buildNavigationGrid(collisionBoxes,.38,1.5);if(POISON_RIVER_MODE&&!POISON_RIVER_STAGE1_MODE)ensurePoisonRiverCrossingNavigation();
    if(POISON_RIVER_MODE&&!POISON_RIVER_STAGE1_MODE){
      void getLatestCartographyPlan().then(manifest=>{
        if(!manifest){window.__SOLO_CARTOGRAPHY_RUNTIME__={applied:false,reason:'no-cartography-plan'};return;}
        if(!manifest.brief?.features?.river){window.__SOLO_CARTOGRAPHY_RUNTIME__={applied:false,reason:'plan-missing-river-feature'};return;}
        const adapted=adaptWorldForgeNavigationForRuntime(manifest,{minX:-74,maxX:74,minZ:-88,maxZ:88,cellSize:1.5,runtimeGrid:navigationGrid});
        if(!adapted.applied){window.__SOLO_CARTOGRAPHY_RUNTIME__={applied:false,reason:adapted.reason};gameLogEvent('worldforge-navigation-rejected',window.__SOLO_CARTOGRAPHY_RUNTIME__);return;}
        navigationGrid=adapted.grid;ensurePoisonRiverCrossingNavigation();
        window.__SOLO_CARTOGRAPHY_RUNTIME__={applied:true,source:adapted.source,walkable:adapted.grid.walkable.reduce((sum,v)=>sum+v,0),cells:adapted.grid.width*adapted.grid.height};
        void importWorldForgePlacedAssets(BABYLON,scene,manifest,getGeneratedAssetById).then(result=>{window.__SOLO_WORLDFORGE_ASSETS__=result;gameLogEvent('worldforge-assets-applied',result);}).catch(error=>{window.__SOLO_WORLDFORGE_ASSETS__={loaded:0,error:String(error?.message||error)};});
        gameLogEvent('worldforge-navigation-applied',window.__SOLO_CARTOGRAPHY_RUNTIME__);
      }).catch(error=>{window.__SOLO_CARTOGRAPHY_RUNTIME__={applied:false,reason:String(error?.message||error)};});
    }

    const selectedSpawn=getSelectedMapSpawn(state.playerTeam),spawnFootY=selectedSpawn.y||0;
    const spawnCandidates=[selectedSpawn];
    if(POISON_RIVER_MODE){
      // Keep the authored team anchor as the first choice, but never start the
      // player capsule intersecting a nearby prop/collider. Search a compact,
      // deterministic ring on the same spawn apron before falling back.
      for(const radius of [0.8,1.4,2.1,2.8,3.6,4.4]){
        for(let i=0;i<16;i++){
          const angle=i*Math.PI/8,x=selectedSpawn.x+Math.cos(angle)*radius,z=selectedSpawn.z+Math.sin(angle)*radius;
          const y=activeMapWalkHeight(x,z);
          if(Math.abs(y-spawnFootY)<=1.1&&activeMapWalkable(x,z))spawnCandidates.push({x,z,y});
        }
      }
    }
    const safeSpawn=findSafePlayerSpawn(spawnCandidates,collisionBoxes,.36,1.72,spawnFootY)||selectedSpawn;
    const safeSpawnY=POISON_RIVER_MODE?activeMapWalkHeight(safeSpawn.x,safeSpawn.z):spawnFootY;
    playerSpawn={...safeSpawn,y:safeSpawnY};
    camera.position.set(playerSpawn.x,safeSpawnY+1.72,playerSpawn.z);if(Number.isFinite(playerSpawn.yaw))camera.rotation.y=playerSpawn.yaw;
    if(BOT_SYSTEM_ENABLED){
      $('loadState').textContent='Загрузка 3D-бойцов и анимаций…';
      humanBotAssets=await loadHumanBotAssets(B,scene);publishBotAssetAudit();
      buildBots();
    }else{
      // Full bot shutdown: do not download models or create bot entities.      humanBotAssets=null;state.bots.length=0;
      gameLogEvent('bot-system-disabled',{enabled:false,assetsLoaded:false,entitiesCreated:0,aiDisabled:true});
    }
    buildPlayerWeapon();initInput();drawMinimap();
    window.__SOLO_RUNTIME_AUDIT__=(options={})=>{const fmt=(value,digits=2)=>Number.isFinite(value)?Number(value.toFixed(digits)):null;const captureScale=Number(options?.captureScale||1);if(captureScale>1&&captureScale<=4){engine.setHardwareScalingLevel(captureScale);engine.resize();}const sky=scene.getMeshByName('V3 sunset sky atmosphere')||scene.getMeshByName('PR City V3 sunset sky atmosphere')||scene.getMeshByName('PR overcast sky'),vm=weaponViewmodel?.getDiagnostics?.()||null;const followDistance=sky?Math.hypot(sky.position.x-camera.position.x,sky.position.y-camera.position.y,sky.position.z-camera.position.z):null;return {lastMove:state.lastMove,inputKeys:Array.from(state.keys||[]),player:{hp:state.hp,dead:state.playerDead,poisonExposureSeconds:fmt(state.poisonExposureSeconds,2)},playerMotor:{grounded:motor.state.grounded,vy:fmt(motor.state.vy,3),cooldown:fmt(motor.state.cooldown,3),feet:fmt(motor.state.feet,3),vx:fmt(motor.state.vx,3),vz:fmt(motor.state.vz,3)},camera:{x:fmt(camera.position.x,3),y:fmt(camera.position.y,3),z:fmt(camera.position.z,3),mode:state.cameraMode?'noclip':'player',rotation:{x:fmt(camera.rotation.x,3),y:fmt(camera.rotation.y,3),z:fmt(camera.rotation.z,3)},pointerLocked:document.pointerLockElement===canvas,maxZ:camera.maxZ},gameplay:{playerTeam:state.playerTeam,started:state.started,paused:state.paused,cameraMode:state.cameraMode,botAIEnabled:BOT_SYSTEM_ENABLED,mapEditMode:MAP_EDIT_MODE,round:state.roundNumber,simTime:fmt(state.simTime,2),fps:state.fps,lastUpdateMs:fmt(state.lastUpdateMs||0,2),lastRenderMs:fmt(state.lastRenderMs||0,2),aiAccumulator:fmt(state.aiAccumulator,3)},collision:{colliderCount:collisionBoxes.length,stage1ProjectileBlockerCount:POISON_RIVER_STAGE1_MODE?(scene.metadata?.poisonRiverStage1WorldRoot?.getChildMeshes(false)||[]).filter(mesh=>mesh.isPickable&&mesh.metadata?.soloProjectileBlocker===true).length:0,stage1UnpickableColliderCount:POISON_RIVER_STAGE1_MODE?((scene.metadata?.poisonRiverStage1WorldRoot?.getChildMeshes(false)||[]).filter(mesh=>mesh.checkCollisions&&!mesh.isPickable).length+(scene.metadata?.poisonRiverStage1Forest?.treeCollisionBoxes?.length||0)):0},bots:state.bots.map(bot=>({id:bot.id,team:bot.team,faction:bot.faction,role:bot.role,alive:bot.alive,combatState:bot.combatState,target:bot.target?.kind||null,position:{x:fmt(bot.root?.position?.x,2),z:fmt(bot.root?.position?.z,2)},goal:bot.navGoal?{x:fmt(bot.navGoal.x,2),z:fmt(bot.navGoal.z,2)}:null,routeCompleted:!!bot.routeCompleted,waypointIndex:bot.index,waypointCount:bot.waypoints?.length||0,navPathLength:bot.navPath?.length||0,navIndex:bot.navIndex||0,pathFailures:bot.pathFailures||0,blockedLogged:!!bot.blockedLogged})),sky:{exists:!!sky,enabled:!!sky?.isEnabled?.(),followDistance,texture:sky?.material?.emissiveTexture?.name||(sky?.material?.getClassName?.()==='ShaderMaterial'?'procedural-shader-atmosphere':null)},viewmodel:vm,ak74MeshCount:ak74Viewmodel?.root?.getChildMeshes(false).length||0,botAssetAudit:window.__SOLO_BOT_ASSET_AUDIT__||null,lighting:scene.lights.map(light=>({name:light.name,type:light.getClassName?.()||'unknown',intensity:Number.isFinite(light.intensity)?fmt(light.intensity,3):null,diffuse:light.diffuse?{r:fmt(light.diffuse.r,3),g:fmt(light.diffuse.g,3),b:fmt(light.diffuse.b,3)}:null})),mapMode:window.__SOLO_MAP_MODE__||null,qaCameraSlots:30,scene:{meshCount:scene.meshes.length,activeMeshes:scene.getActiveMeshes().length,clearColor:[fmt(scene.clearColor?.r,3),fmt(scene.clearColor?.g,3),fmt(scene.clearColor?.b,3)],fogMode:scene.fogMode,renderFps:Math.round(engine.getFps?.()||0),engine:{width:engine.getRenderWidth(),height:engine.getRenderHeight(),hardwareScaling:engine.getHardwareScalingLevel()},glInfo:engine.getGlInfo?.()||null}};};
    if(QA_MODE){
      // Камера для снимков: свободная (по умолчанию) или постановка игрока в точку (walk).
      window.__SOLO_SET_QA_CAMERA__=view=>{state.cameraMode=!!view&&!view.walk;if(view){if(view.x!==undefined)camera.position.set(view.x,view.y,view.z);camera.rotationQuaternion=null;camera.rotation.set(view.pitch||0,view.yaw||0,0);}weaponViewmodel?.root?.setEnabled?.(!view||!!view.walk);};
      // QA-only buffer preservation lets the test read the latest WebGL frame directly without Chromium's compositor.
      window.__SOLO_CAPTURE_QA_SCREENSHOT__=async({mimeType='image/jpeg'}={})=>{
        if(!QA_MODE||!engine.getRenderingCanvas()?.toDataURL)throw new Error('QA canvas capture is unavailable');
        await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
        const type=mimeType==='image/png'?'image/png':'image/jpeg';
        const dataUrl=canvas.toDataURL(type);
        if(typeof dataUrl!=='string'||!dataUrl.startsWith('data:'+type+';base64,'))throw new Error('QA canvas returned an invalid image data URL');
        return dataUrl;
      };
      const isolateTraversalTestBot=bot=>{if(bot.jumpTestSavedState)return;bot.jumpTestSavedState={properties:{...bot},position:bot.root.position.clone(),rotation:bot.root.rotation.clone(),rootEnabled:bot.root.isEnabled(),bodyPickable:bot.body.isPickable,headPickable:bot.head.isPickable};bot.jumpTestSavedOthers=state.bots.filter(other=>other!==bot).map(other=>({bot:other,alive:other.alive,enabled:other.root.isEnabled()}));for(const saved of bot.jumpTestSavedOthers){saved.bot.alive=false;saved.bot.root.setEnabled(false);}};
      const restoreTraversalTestBot=bot=>{for(const saved of bot.jumpTestSavedOthers||[]){saved.bot.alive=saved.alive;saved.bot.root.setEnabled(saved.enabled);}const saved=bot.jumpTestSavedState;if(saved){Object.assign(bot,saved.properties);bot.root.position.copyFrom(saved.position);bot.root.rotation.copyFrom(saved.rotation);bot.root.setEnabled(saved.rootEnabled);bot.body.isPickable=saved.bodyPickable;bot.head.isPickable=saved.headPickable;delete bot.jumpTestActive;delete bot.jumpTestSavedState;delete bot.jumpTestSavedOthers;delete bot.jumpTestLandings;gameLogEvent('bot-bridge-test-state-restored',{botId:bot.id,alive:bot.alive,health:bot.health,position:{x:+bot.root.position.x.toFixed(2),z:+bot.root.position.z.toFixed(2)}});}else{if(Number.isFinite(bot.jumpTestOriginalSpeed)){bot.speed=bot.jumpTestOriginalSpeed;bot.jumpTestOriginalSpeed=null;}bot.jumpTestSavedOthers=null;}};
      window.__SOLO_BOT_TEST_HOOK__={
         advancePlayerToxicWater:(steps=22,stepSeconds=.05)=>{const count=Math.max(1,Math.min(240,Math.floor(Number(steps)||1))),dt=Math.max(.005,Math.min(.05,Number(stepSeconds)||.05));for(let i=0;i<count;i++)updatePlayerToxicWaterExposure(dt);return{hp:state.hp,dead:state.playerDead,poisonExposureSeconds:state.poisonExposureSeconds};},
        testPlayerToxicWater:()=>{if(!POISON_RIVER_MODE||!state.started)throw new Error('Start the Poison River round before the player hazard test');const p=POISON_RIVER_STAGE1_MODE?getStage1WaterProbe():poisonRiverChannelToWorld(0,0),floor=activeMapWalkHeight(p.x,p.z),water=activeMapWaterAt(p.x,p.z,floor);if(!water)throw new Error('QA water position is not inside the toxic river: '+JSON.stringify({p,floor,water}));state.keys.clear();state.joy.x=0;state.joy.y=0;state.cameraMode=false;state.jumpVelocity=0;state.hp=100;state.playerDead=false;state.poisonExposureSeconds=0;state.spawnProtectedUntil=0;state.spectatorBotId=null;camera.position.set(p.x,floor+1.72,p.z);state.jumpGroundY=camera.position.y;$('health').textContent='HP 100';gameLogEvent('qa-player-toxic-water-entry',{x:p.x,z:p.z,footY:floor});return{position:p,footY:floor,water,expectedDamage:[12,16,20,24,28]};},
         restorePlayerAfterHazard:()=>{state.hp=100;state.playerDead=false;state.poisonExposureSeconds=0;state.spawnProtectedUntil=0;state.spectatorBotId=null;state.cameraMode=false;state.jumpVelocity=0;state.keys.clear();camera.position.set(playerSpawn.x,activeMapWalkHeight(playerSpawn.x,playerSpawn.z)+1.72,playerSpawn.z);state.jumpGroundY=camera.position.y;$('health').textContent='HP 100';return{hp:state.hp,dead:state.playerDead,position:{x:camera.position.x,z:camera.position.z}};},
        botWeaponStatus:()=>state.bots.map(bot=>{
          const holder=bot.weapons?.rifle,muzzle=bot.weapons?.muzzles?.rifle;
          holder?.computeWorldMatrix(true);muzzle?.computeWorldMatrix(true);bot.rightHand?.computeWorldMatrix(true);
          const hand=bot.rightHand?.getAbsolutePosition?.(),weapon=holder?.getAbsolutePosition?.(),point=muzzle?.getAbsolutePosition?.();
          const leftNode=bot.rig?.leftHand;leftNode?.computeWorldMatrix(true);
          const leftHand=leftNode?.getAbsolutePosition?.();
          const support=bot.weapons?.supportHandPosition&&holder?BABYLON.Vector3.TransformCoordinates(bot.weapons.supportHandPosition,holder.getWorldMatrix()):null;
          const supportHandDistance=leftHand&&support?BABYLON.Vector3.Distance(leftHand,support):null;
          const handDistance=hand&&weapon?BABYLON.Vector3.Distance(hand,weapon):null;
          const muzzleDistance=point&&holder?BABYLON.Vector3.Distance(holder.getAbsolutePosition(),point):null;
          const forward=holder?BABYLON.Vector3.TransformNormal(new BABYLON.Vector3(0,0,1),holder.getWorldMatrix()).normalize():null;
          const facing=new BABYLON.Vector3(Math.sin(bot.root.rotation.y),0,Math.cos(bot.root.rotation.y));
          const inverse=bot.root.getWorldMatrix().clone().invert(),rightLocal=hand?BABYLON.Vector3.TransformCoordinates(hand,inverse):null,leftLocal=leftHand?BABYLON.Vector3.TransformCoordinates(leftHand,inverse):null,handSpan=rightLocal&&leftLocal?leftLocal.subtract(rightLocal):null;
          return{id:bot.id,weaponModel:holder?.metadata?.weaponModel||'fallback',meshCount:holder?.getChildMeshes(false).length||0,rightHand:!!bot.rightHand,leftHand:!!bot.rig?.leftHand,handDistance,supportHandDistance,muzzleDistance,muzzlePosition:point?{x:point.x,y:point.y,z:point.z}:null,muzzleAnchorLocal:muzzle?{x:muzzle.position.x,y:muzzle.position.y,z:muzzle.position.z}:null,muzzleForwardDot:forward?BABYLON.Vector3.Dot(forward,facing):null,rootYaw:bot.root.rotation.y,handSpanForwardDot:handSpan?BABYLON.Vector3.Dot(handSpan.normalize(),new BABYLON.Vector3(0,0,1)):null,supportHandIK:!!bot.weapons?.supportHandIK,supportHandIKError:bot.weapons?.supportHandIKError??null,gripMountOffset:bot.weapons?.gripMountOffset??null,supportHandIKDebug:bot.weapons?.supportHandIKDebug??null,gripScale:bot.weapons?.gripScale??null,supportAnchor:bot.weapons?.supportHandPosition?{x:bot.weapons.supportHandPosition.x,y:bot.weapons.supportHandPosition.y,z:bot.weapons.supportHandPosition.z}:null,holderPosition:holder?{x:holder.position.x,y:holder.position.y,z:holder.position.z}:null};
        }),
        testBotDeath:(headshot=false)=>{
          const bot=state.bots.find(candidate=>candidate.alive&&candidate.team==='enemy');
          if(!bot||!state.started)throw new Error('Start a round with a living enemy before the death test');
          // Isolate the exact gameplay threshold: one bot starts at 100 HP and
          // dies after exactly 100 cumulative damage, not an artificial overkill.
          bot.health=100;bot.lastHitHeadshot=Boolean(headshot);
          damageBot(bot,60,true);const hpAfterFirstHit=bot.health;
          if(hpAfterFirstHit!==40||!bot.alive)throw new Error('Bot HP did not decrease by the first 60 damage: '+JSON.stringify({id:bot.id,hp:hpAfterFirstHit,alive:bot.alive}));
          bot.lastHitHeadshot=Boolean(headshot);damageBot(bot,40,true);
          return {id:bot.id,hpAfterFirstHit,hpAfterLethalHit:bot.health,alive:bot.alive,ragdoll:Boolean(bot.ragdoll),ragdollAttempted:Boolean(bot.ragdollAttempted),ragdollFailure:bot.ragdollFailure||null,x:bot.root.position.x,y:bot.root.position.y,z:bot.root.position.z,yaw:bot.root.rotation.y};
        },
        botDeathStatus:(advance=0,hold=false)=>{
          if(hold&&state.roundEnding)state.roundEndAt=performance.now()+600000;
          for(let i=0;i<Math.min(600,Math.round(advance*60));i++)updateBotRagdolls(1/60);
          return state.bots.filter(bot=>!bot.alive&&bot.ragdoll).map(bot=>({id:bot.id,asleep:bot.ragdoll.sim.asleep,seconds:bot.ragdoll.sim.time,particles:bot.ragdoll.sim.particles}));
        },
        testNextRound:()=>{if(state.roundEnding)state.roundEndAt=performance.now();},
        testWorldIntelligenceShadow:()=>{
          const liveBots=state.bots.filter(bot=>bot.alive);
          const liveTeams=[...new Set(liveBots.map(bot=>bot.team))].map(value=>({value,members:liveBots.filter(bot=>bot.team===value)})).sort((a,b)=>b.members.length-a.members.length);
          let qaBots=liveBots,team=liveTeams.find(item=>item.members.length>=3),enemy=team?liveBots.find(bot=>bot.team!==team.value):null,source="live-babylon-bots";
          if(!team||!enemy){
            const base=liveBots[0]||state.bots[0];if(!base)throw new Error('No bot available for shadow-coordination QA');
            const p=base.root?.position||{x:0,z:0};
            qaBots=[
              {id:"qa-ally-1",team:"ally",role:"entry",alive:true,root:{position:{x:p.x,z:p.z}}},
              {id:"qa-ally-2",team:"ally",role:"support",alive:true,root:{position:{x:p.x+2,z:p.z+2}}},
              {id:"qa-ally-3",team:"ally",role:"anchor",alive:true,root:{position:{x:p.x+4,z:p.z+4}}},
              {id:"qa-enemy-1",team:"enemy",role:"entry",alive:true,root:{position:{x:p.x+10,z:p.z}}}
            ];
            team={value:"ally",members:qaBots.filter(bot=>bot.team==="ally")};enemy=qaBots.find(bot=>bot.team==="enemy");source="synthetic-fallback";
          }
          const saved=qaBots.map(bot=>({bot,lastThreatPosition:bot.lastThreatPosition?{...bot.lastThreatPosition}:null,lastThreatAt:bot.lastThreatAt,lastThreatId:bot.lastThreatId,worldTacticalTask:bot.worldTacticalTask,worldTacticalTarget:bot.worldTacticalTarget?{...bot.worldTacticalTarget}:null}));
          const now=Math.max(performance.now()/1000,worldIntelligenceGameAdapter.lastFrameTime);
          let result=null;
          try{
            worldIntelligenceGameAdapter.beginFrame(qaBots,now);
            const assignments=[];
            for(const bot of team.members){
              const selection=worldIntelligenceGameAdapter.selectVisibleTarget(bot,[{kind:'bot',bot:enemy,position:enemy.root.position}],qaBots,now);
              if(selection?.teamAssignment){const p=bot.root.position,t=selection.teamAssignment.target,legacy=bot.navGoal;assignments.push({id:bot.id,task:selection.teamAssignment.task,target:t,position:{x:p.x,z:p.z},distanceToAssignedTarget:+Math.hypot(p.x-t.x,p.z-t.z).toFixed(2),legacyNavAlignment:legacy?+Math.hypot(legacy.x-t.x,legacy.z-t.z).toFixed(2):null});}
            }
            const coordinator=worldIntelligenceGameAdapter.teamCoordinators.get(team.value);
            result={source,team:team.value,leaderId:coordinator?.getLeader(team.value)||null,assignments};
          }finally{
            for(const item of saved){item.bot.lastThreatPosition=item.lastThreatPosition;item.bot.lastThreatAt=item.lastThreatAt;item.bot.lastThreatId=item.lastThreatId;item.bot.worldTacticalTask=item.worldTacticalTask;item.bot.worldTacticalTarget=item.worldTacticalTarget;}
            worldIntelligenceGameAdapter.reset();
          }
          return result;
        },
        testJumpTraversal:()=>{if(!POISON_RIVER_MODE||!state.started)throw new Error('Start the Poison River round before the jump test');for(const candidate of state.bots){candidate.jumpTestActive=false;restoreTraversalTestBot(candidate);}const bot=state.bots.find(b=>b.alive);if(!bot)throw new Error('No live bot available');isolateTraversalTestBot(bot);if(POISON_RIVER_STAGE1_MODE){bot.jumpTestOriginalSpeed=bot.speed;bot.speed=6.3;}const jumpRoute=POISON_RIVER_STAGE1_MODE?getStage1JumpRoute():null,start=POISON_RIVER_STAGE1_MODE?jumpRoute.start:POISON_RIVER_JUMP_LINKS[0][0],end=POISON_RIVER_STAGE1_MODE?jumpRoute.end:POISON_RIVER_JUMP_LINKS.at(-1)[1];bot.alive=true;bot.health=100000;bot.deadAt=0;bot.target=null;bot.root.setEnabled(true);bot.body.isPickable=true;bot.head.isPickable=true;bot.pathFailures=0;bot.blockedLogged=false;bot.stuckSince=0;bot.lastProgressX=start.x;bot.lastProgressZ=start.z;bot.lastProgressAt=performance.now();bot.root.position.set(start.x,activeMapWalkHeight(start.x,start.z)+(bot.floorOffset||0),start.z);bot.navPath=[...activeMapJumpPlatforms().map(p=>({x:p.x,z:p.z})),end];bot.navIndex=0;bot.navGoal=null;bot.repathAt=0;bot.combatState='explore';bot.target=null;bot.jumpOffset=0;bot.jumpVelocity=0;bot.jumpBaseHeight=null;bot.jumpTargetPad=null;bot.jumpTestActive=true;bot.jumpTestLandings=0;gameLogEvent('bot-jump-test-start',{botId:bot.id,route:bot.navPath});return{botId:bot.id,route:bot.navPath};},
        jumpTraversalStatus:()=>{const bot=state.bots.find(b=>b.jumpTestActive);if(!bot)return null;const finished=bot.navPath.length===0&&bot.jumpOffset===0&&Math.hypot(bot.root.position.x-activeMapJumpLinks().at(-1)[1].x,bot.root.position.z-activeMapJumpLinks().at(-1)[1].z)<1;if(finished)restoreTraversalTestBot(bot);return{botId:bot.id,x:bot.root.position.x,y:bot.root.position.y,z:bot.root.position.z,landings:bot.jumpTestLandings||0,jumpOffset:bot.jumpOffset,jumpTargetPad:bot.jumpTargetPad,navIndex:bot.navIndex,pathFailures:bot.pathFailures||0,blocked:!!bot.blockedLogged,remainingWaypoints:Math.max(0,bot.navPath.length-bot.navIndex),finished};},
        testBridgeTraversal:()=>{if(!POISON_RIVER_MODE||!state.started)throw new Error('Start the Poison River round before the bridge test');for(const candidate of state.bots){candidate.jumpTestActive=false;restoreTraversalTestBot(candidate);}const bot=state.bots.find(b=>b.alive);if(!bot)throw new Error('No live bot available');isolateTraversalTestBot(bot);const bridgeRoute=POISON_RIVER_STAGE1_MODE?getStage1BridgeRoute():{from:{x:-58,z:-32},to:{x:-58,z:32}},from=bridgeRoute.from,to=bridgeRoute.to,plannedPath=findPathAStar(from,to,navigationGrid,.38,1.5);bot.alive=true;bot.health=100000;bot.deadAt=0;bot.target=null;bot.root.setEnabled(true);bot.body.isPickable=true;bot.head.isPickable=true;bot.pathFailures=0;bot.blockedLogged=false;bot.stuckSince=0;bot.lastProgressX=from.x;bot.lastProgressZ=from.z;bot.lastProgressAt=performance.now();bot.const initialBotPosition={x:bot.root.position.x,z:bot.root.position.z};root.position.set(from.x,activeMapWalkHeight(from.x,from.z)+(bot.floorOffset||0),from.z);bot.lastMoveAudit=null;bot.lastBlockedMoveAudit=null;bot.lastNoProgressMoveAudit=null;bot.navPath=plannedPath;bot.navIndex=0;bot.navGoal={x:to.x,z:to.z};bot.repathAt=performance.now()+2200;bot.combatState='explore';bot.target=null;bot.jumpOffset=0;bot.jumpVelocity=0;bot.jumpBaseHeight=null;bot.jumpTargetPad=null;bot.jumpTestActive=true;gameLogEvent('bot-bridge-test-start',{botId:bot.id,from,to,pathNodes:plannedPath.length,navigation:window.__SOLO_NAV_AUDIT__});const grid=navigationGrid,gridSamples=(POISON_RIVER_STAGE1_MODE?[-12,-8,-4,0,4,8,12]:[-32,-24,-18,-12,-6,0,6,12,18,24,32]).map(z=>{const ix=Math.round((from.x-grid.minX)/grid.cellSize),iz=Math.round((z-grid.minZ)/grid.cellSize),gx=grid.minX+ix*grid.cellSize,gz=grid.minZ+iz*grid.cellSize,index=iz*grid.width+ix;return{requestedZ:z,gridX:gx,gridZ:gz,gridWalkable:grid.walkable[index]===1,terrainWalkable:activeMapWalkable(gx,gz),floor:activeMapWalkHeight(gx,gz)};}),nearbyColliders=collisionBoxes.filter(c=>c.minX<=from.x+2&&c.maxX>=from.x-2&&c.minZ<=5&&c.maxZ>=-5&&c.maxY>.04&&c.minY<1.68).map(c=>({name:c.name,minX:c.minX,maxX:c.maxX,minZ:c.minZ,maxZ:c.maxZ,minY:c.minY,maxY:c.maxY}));return{botId:bot.id,from,to,initialBotPosition,pathLength:plannedPath.length,pathStart:plannedPath[0]||null,pathEnd:plannedPath[plannedPath.length-1]||null,pathPreview:plannedPath.slice(0,8),gridSamples,nearbyColliders,nearbyIndexColliders:queryCollisionSpatialIndex(collisionIndex,from.x-.4,from.x+.4,-4.5,-3.5).map(c=>({name:c.name,minX:c.minX,maxX:c.maxX,minZ:c.minZ,maxZ:c.maxZ,minY:c.minY,maxY:c.maxY})),collisionIndex:{minX:collisionIndex?.minX,minZ:collisionIndex?.minZ,cellSize:collisionIndex?.cellSize,columns:collisionIndex?.columns,rows:collisionIndex?.rows},navigation:window.__SOLO_NAV_AUDIT__};},
         bridgeTraversalStatus:()=>{const bot=state.bots.find(b=>b.jumpTestActive);if(!bot)return null;const end=POISON_RIVER_STAGE1_MODE?getStage1BridgeRoute().to:{x:-58,z:32},finished=bot.navPath.length===0&&Math.hypot(bot.root.position.x-end.x,bot.root.position.z-end.z)<1&&!(bot.pathFailures||0)&&!bot.blockedLogged,traversalPosition={x:bot.root.position.x,z:bot.root.position.z};if(finished)restoreTraversalTestBot(bot);const restoredState=finished?{alive:bot.alive,health:bot.health,x:bot.root.position.x,z:bot.root.position.z,enabled:bot.root.isEnabled()}:null;return{botId:bot.id,x:traversalPosition.x,z:traversalPosition.z,remainingWaypoints:Math.max(0,bot.navPath.length-bot.navIndex),navIndex:bot.navIndex,navPathLength:bot.navPath.length,lastWaypoint:bot.navPath[Math.min(bot.navIndex,Math.max(0,bot.navPath.length-1))]||null,navGoal:bot.navGoal||null,lastMoveAudit:bot.lastMoveAudit||null,lastBlockedMoveAudit:bot.lastBlockedMoveAudit||null,lastNoProgressMoveAudit:bot.lastNoProgressMoveAudit||null,pathFailures:bot.pathFailures||0,blocked:!!bot.blockedLogged,finished,restoredState};},
        step:(steps=1,stepSeconds=.05)=>{
          const count=Math.max(1,Math.min(240,Math.floor(Number(steps)||1)));
          const dt=Math.max(.005,Math.min(.05,Number(stepSeconds)||.05));
          let advanced=0;
          for(let i=0;i<count;i++){
            if(!state.started||!BOT_SYSTEM_ENABLED||MAP_EDIT_MODE)break;
            state.aiAccumulator+=dt;
            const aiTick=mobile?.32:.16;
            // QA traversal hooks inject a deterministic waypoint chain. Do not let the
            // tactical planner replace that chain while the isolated bot is crossing.
            const scriptedTraversal=state.bots.some(bot=>bot.jumpTestActive);
            if(!scriptedTraversal&&state.aiAccumulator>=aiTick){state.aiAccumulator%=aiTick;updateBotAI();}
            // The QA hook fast-forwards simulation time synchronously. Refresh the
            // wall-clock watchdog for isolated scripted traversals; route stalls are
            // still detected by the smoke runner's per-batch position delta.
            for(const bot of state.bots)if(bot.jumpTestActive){bot.lastProgressAt=performance.now();bot.stuckSince=0;}
            updateBotMotion(dt);
            updateBotRagdolls(dt);
            state.simTime+=dt;
            advanced++;
          }
          return {advanced,simTime:state.simTime,bots:state.bots.filter(bot=>bot.jumpTestActive).map(bot=>({id:bot.id,x:bot.root.position.x,z:bot.root.position.z,navIndex:bot.navIndex,remainingWaypoints:Math.max(0,bot.navPath.length-bot.navIndex),jumpOffset:bot.jumpOffset,landings:bot.jumpTestLandings||0,pathFailures:bot.pathFailures||0}))};
        }
      };
    }
    setLoadProgress(92,'Почти готово…');
    window.addEventListener('resize',refreshViewportAfterRotation,{passive:true});
    window.addEventListener('orientationchange',()=>requestAnimationFrame(()=>requestAnimationFrame(refreshViewportAfterRotation)),{passive:true});
    window.visualViewport?.addEventListener?.('resize',refreshViewportAfterRotation,{passive:true});
    window.visualViewport?.addEventListener?.('scroll',refreshViewportAfterRotation,{passive:true});
    window.addEventListener('pageshow',refreshViewportAfterRotation,{passive:true});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)requestAnimationFrame(refreshViewportAfterRotation);});
    screen.orientation?.addEventListener?.('change',refreshViewportAfterRotation);
    document.addEventListener('fullscreenchange',()=>{
      const button=$('fullScreen');
      if(button){const active=!!document.fullscreenElement;button.textContent=active?'⤢':'⛶';button.setAttribute('aria-label',active?'Выйти из полного экрана':'Полноэкранный режим');}
      requestAnimationFrame(refreshViewportAfterRotation);
    });
    setLoadProgress(100,'Загрузка завершена.');
    if(MAP_EDIT_MODE){document.body.classList.add('map-edit-mode');$('round').textContent='РЕДАКТОР';$('timer').textContent='БЕЗ РАУНДА';$('ammo').textContent='';$('kills').textContent='';$('team').textContent='MAP EDITOR';$('bottom').textContent='WASD — движение · мышь — обзор · ESC — курсор · РЕДАКТОР КАРТЫ';$('gamepadHint').textContent='РЕЖИМ КАРТЫ · ЛЕВЫЙ СТИК — ДВИЖЕНИЕ · ПРАВЫЙ — ОБЗОР';$('weaponBar').hidden=true;$('weaponName').hidden=true;$('reload').hidden=true;$('fire').hidden=true;$('spectatorHud').hidden=true;} const readyOverlay=$('overlay');if(readyOverlay){readyOverlay.dataset.engineState='ready';readyOverlay.classList.remove('is-loading','is-error');readyOverlay.style.display='flex';} $('start').disabled=false;$('loadState').textContent=MAP_EDIT_MODE?'РЕДАКТОР КАРТЫ · БОТЫ: 0 · AI: OFF':(BOT_SYSTEM_ENABLED?'БОТЫ ВКЛЮЧЕНЫ · '+state.bots.length+' БОЙЦОВ':'БОТЫ ОТКЛЮЧЕНЫ');if(MAP_EDIT_MODE){$('teamSelect').hidden=true;$('modeHint').textContent='РЕЖИМ ОСМОТРА КАРТЫ · 0 БОТОВ · 0 AI-ОБНОВЛЕНИЙ';$('menuLead').textContent='Свободный осмотр WG 2.0 без раундов, стрельбы, ботов и фонового AI.';$('start').textContent='НАЧАТЬ ОСМОТР';}else{updateBotModeMenu();} $('quality').textContent=(mobile?'MOBILE PROFILE · NATIVE CSS 1× · ':'DESKTOP PROFILE · ')+(window.__SOLO_AA__?.mode==='FXAA'?'FXAA · ':'MSAA OFF · ')+(POISON_RIVER_MODE?'POISON RIVER':(CITY_V3_MODE?'CITY REBUILD V3':'STABLE WG2'));installMenuControls();initManualCameraTools();initProblemPointTools();installHudV3();
    $('selectCT').addEventListener('click',()=>setPlayerTeam('CT'));$('selectT').addEventListener('click',()=>setPlayerTeam('T'));$('start').addEventListener('click',start);
    let last=performance.now();
    document.addEventListener('visibilitychange',()=>{
      last=performance.now();state.sampleAt=last;state.frameSamples.length=0;
      if(document.visibilityState!=='visible')$('fps').textContent='— FPS';
    });
    engine.runRenderLoop(()=>{
      const now=performance.now(),rawDt=Math.max(0,(now-last)/1000),dt=Math.min(.05,rawDt);last=now;
      if(state.started&&BOT_SYSTEM_ENABLED)sampleBotWalkLocations(now);
      const updateStarted=performance.now();
      syncStage1Weapon();
      pollGamepadInput(dt);
      if(state.started&&state.roundEnding){
        updatePlayer(dt);
      }else if(state.started) {
        updatePlayer(dt);weaponViewmodel?.update(dt,Math.max(Math.hypot(state.joy.x,state.joy.y),Math.hypot(state.gamepadMove.x,state.gamepadMove.y),state.keys.has('KeyW')||state.keys.has('KeyA')||state.keys.has('KeyS')||state.keys.has('KeyD')?1:0,(state.keys.has('ShiftLeft')||state.keys.has('ShiftRight'))?1.25:0));resolvePlayerMeleeImpact();updateBulletPhysics(dt);if(ak74Viewmodel)ak74Viewmodel.update(dt,{speed:motorFrame.speed,grounded:motorFrame.grounded,vy:motorFrame.vy,dip:motorFrame.offset});if(BOT_SYSTEM_ENABLED){updateBotMotion(dt);updateAimAssist(dt);state.aiAccumulator+=dt;state.roundTime-=dt;}state.simTime+=dt;
        if(!MAP_EDIT_MODE&&state.firing&&now-state.lastShot>=105)fire();
        if(now-state.lastHud>=250){
          $('timer').textContent=String(Math.max(0,Math.ceil(state.roundTime/60))).padStart(2,'0')+':'+String(Math.max(0,Math.ceil(state.roundTime%60))).padStart(2,'0');
          const shieldSeconds=Math.max(0,Math.ceil((state.spawnProtectedUntil-now)/1000));$('safeStatus').textContent=shieldSeconds>0?'SAFE '+shieldSeconds:'';$('safeStatus').style.display=shieldSeconds>0?'inline-flex':'none';
          state.lastHud=now;
        }
        // No bot mode means true free roam: skip AI ticks, round rules and spectator takeover.
        if(BOT_SYSTEM_ENABLED&&!MAP_EDIT_MODE){
          if(state.roundTime<=0)endRound(state.playerTeam==='CT','TIME EXPIRED');
          const aiTick=mobile?.32:.16;
          if(state.aiAccumulator>=aiTick){state.aiAccumulator%=aiTick;updateBotAI()}
          const enemyBots=state.bots.filter(b=>b.team==='enemy');
          if(enemyBots.length>0&&enemyBots.every(b=>!b.alive))endRound(true,'ALL ENEMIES ELIMINATED');
          if(state.playerDead&&!aliveAllies().length&&!state.roundEnding)endRound(false,'TEAM ELIMINATED');
          if(state.playerDead)updateSpectatorCamera();
        }
      }
      if(!state.paused)updateBotRagdolls(dt);
      state.lastUpdateMs=performance.now()-updateStarted;
      if(state.roundEnding&&$('roundEnd').hidden&&now>=state.roundWinnerAt)$('roundEnd').hidden=false;
      if(state.roundEnding){const seconds=Math.max(0,Math.ceil((state.roundEndAt-now)/1000));$('roundCountdown').textContent=seconds>0?'СЛЕДУЮЩИЙ РАУНД ЧЕРЕЗ '+seconds:'ЗАГРУЗКА СЛЕДУЮЩЕГО РАУНДА';if(now>=state.roundEndAt){state.roundEnding=false;state.playerDead=true;state.roundNumber++;$('roundEnd').hidden=true;start();}}
      if(state.started&&now-state.minimapAt>=120){drawMinimap();state.minimapAt=now;}
      captureGameplayLog(rawDt,now);
      const frameIntervalMs=rawDt*1000;
      if(document.visibilityState==='visible'&&frameIntervalMs>0&&Number.isFinite(frameIntervalMs)){
        // Keep long visible-tab gaps in the measurement: dropping them inflated FPS.
        state.frameSamples.push(frameIntervalMs);
        if(frameIntervalMs>250){state.browserStalls++;if(frameIntervalMs>=1000)gameLogEvent('browser-frame-stall',{gapMs:Math.round(frameIntervalMs),visibility:document.visibilityState});}
      }else if(document.visibilityState!=='visible'){
        // A background-tab throttle is not gameplay FPS. Never leave a stale value on screen.
        state.frameSamples.length=0;state.sampleAt=now;$('fps').textContent='— FPS';
      }
      if(document.visibilityState==='visible'&&now-state.sampleAt>=2000){
        const elapsedMs=now-state.sampleAt;
        const metrics=summarizeFrameIntervals(state.frameSamples,elapsedMs);
        if(metrics){
          state.lastP50=metrics.p50Ms;state.lastP95=metrics.p95Ms;state.lastP99=metrics.p99Ms;
          const steadySamples=state.frameSamples.filter(value=>value<=250);
          const steadyMetrics=summarizeFrameIntervals(steadySamples,steadySamples.reduce((sum,value)=>sum+value,0));
          // Adaptive quality responds to ordinary frame cadence, not a tab-resume hitch.
          const governorP95=steadyMetrics?.p95Ms??metrics.p95Ms;
          const fallbackAction=mobile?updateMobileFallback(state,{p95:governorP95,scale:state.scale,minScale:RESOLUTION_POLICY.floor}):null;if(fallbackAction==='disable-shadows'){scene.shadowsEnabled=false;gameLogEvent('adaptive-shadow-fallback',{action:fallbackAction,p95:+governorP95.toFixed(2),resolution:renderResolution()});}else if(fallbackAction==='restore-shadows'){scene.shadowsEnabled=true;gameLogEvent('adaptive-shadow-fallback',{action:fallbackAction,p95:+governorP95.toFixed(2),resolution:renderResolution()});}
          if(DYNAMIC_RESOLUTION&&POISON_RIVER_STAGE1_MODE&&state.started&&steadySamples.length){const scale=nextRenderScale(resolutionMemory,{medianMs:medianOf(steadySamples),scale:state.scale});if(scale!==state.scale){state.scale=scale;applyRenderScale();gameLogEvent('adaptive-resolution',{scale,resolution:renderResolution()});}}
          state.fps=Math.round(metrics.averageFps);
          $('fps').textContent=state.fps+' FPS';
          const resolution=renderResolution();$('quality').textContent=(mobile?'MOBILE':'DESKTOP')+' · '+resolution.width+'×'+resolution.height+' · SCALE '+Math.round(state.scale*100)+'% · P95 '+Math.round(metrics.p95Ms)+'ms · 1% low '+Math.round(metrics.onePercentLowFps)+' FPS · update '+state.lastUpdateMs.toFixed(1)+'ms / render JS '+state.lastRenderMs.toFixed(1)+'ms'+(state.shadowsDisabled?' · SHADOWS OFF':'');
        }else $('fps').textContent='— FPS';
        state.frameSamples.length=0;state.sampleAt=now;
      }
      const renderStarted=performance.now();scene.render();state.lastRenderMs=performance.now()-renderStarted;perfHud?.update(now);
    });
  } catch(error) { console.error(error);const failedOverlay=$('overlay');if(failedOverlay){failedOverlay.dataset.engineState='error';failedOverlay.classList.remove('is-loading');failedOverlay.classList.add('is-error');}status.textContent='Ошибка запуска: '+error.message;$('quality').textContent='ENGINE ERROR'; }
}
if(!window.__SOLO_BOOT_PROMISE__)window.__SOLO_BOOT_PROMISE__=boot();