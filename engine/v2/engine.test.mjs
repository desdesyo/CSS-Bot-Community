// Full gameplay, mobile HUD and surface-overlap regression suite.
import test from 'node:test';
// Regression coverage for the wet-asphalt carriageway / cobblestone sidewalk split.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { buildIssueLogAttachment } from './gameplay-log-session.mjs';
import { summarizeFrameIntervals } from './engine-frame-metrics.mjs';
import { readPointerDelta } from './camera-look-input.mjs';
import { partitionSurfaceRects } from './surface-grid.mjs';
import { adaptiveScale, moveToward, createTeamRoster, cameraRelativeMovement, minimapArrowCanvasAngle, findPathAStar, TEAM_SPAWNS, BOMB_SITE, aimCandidateScore, getPlayerSpawn, advancePatrolIndex, selectNextLivingBot, configureBotVisuals, buildCollisionSpatialIndex, queryCollisionSpatialIndex, buildNavigationGrid } from './engine-core.mjs';
import { createSiteHoldRoute, getBotTacticalRole, getBotCombatPlan } from './bot-tactics.mjs';
import { chooseBotCoverPosition } from './bot-cover.mjs';
import { selectSquadSuppressionTarget } from './bot-suppression.mjs';



test('Poison River Stage 1 is the only selectable and bootable release map', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /import \{ buildWG2CityV3 \} from '\.\/wg2-city-v3\.mjs/);
  assert.match(engine, /const MAP_OPTIONS=\['poison-river-stage1'\]/);
  assert.match(engine, /const MAP_SELECTION='poison-river-stage1'/);
  assert.doesNotMatch(engine, /const requestedMap=/);
  assert.match(engine, /const POISON_RIVER_MODE=POISON_RIVER_STAGE1_MODE/);
  assert.match(engine, /const MAP_EDIT_MODE=false/);
  assert.match(engine, /const CITY_V3_MODE=MAP_SELECTION==='city-v3'/);
  assert.match(engine, /POISON_RIVER_MODE\?buildPoisonRiverMap/);
  assert.match(engine, /jumpLinks:/);
  assert.match(engine, /bot-jump-start/);
  assert.match(engine, /player-jump/);
  assert.match(engine, /window\.__SOLO_MAP_MODE__=MAP_SELECTION/);
  assert.match(engine, /solo_selected_map_v1/);
});

test('Babylon runtime and glTF loader prefer self-hosted release assets before CDN fallbacks', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf("'./vendor/babylon.js'") < html.indexOf("'https://cdn.babylonjs.com/babylon.js'"));
  assert.ok(html.indexOf("'./vendor/babylonjs.loaders.min.js'") < html.indexOf("'https://cdn.babylonjs.com/loaders/babylonjs.loaders.min.js'"));
});

test('City V3 sunset sky cannot be clipped by the camera far plane', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const map=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.ok(engine.includes('camera.maxZ=650'));
 assert.ok(engine.includes('window.__SOLO_RUNTIME_AUDIT__'));
 assert.ok(engine.includes('initialPointerLockPending=true'));
 assert.ok(engine.includes('ignoreNextPointerLockMove=true'));
 assert.ok(engine.includes('camera.rotation.x=0'));
 assert.ok(map.includes('skyMaterial.disableDepthWrite=true'));
 assert.ok(map.includes('scene.onBeforeRenderObservable.add(followCamera);followCamera()'));
});
test('mobile landscape menu keeps the complete start action inside a scroll-safe viewport', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.ok(html.includes('id="mobile-landscape-menu-fit"'));
 assert.ok(html.includes('max-height:calc(100dvh - 8px)!important;overflow-y:auto!important'));
 assert.ok(html.includes('#menuButtons button{min-height:28px!important'));
});

test('issue report keeps a bounded always-on diagnostic ring without requiring recording', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const issueEventRing=\[\],issueRuntimeErrors=\[\],issuePerformanceRing=\[\]/);
  assert.match(engine, /appendBoundedLog\(issueEventRing,event,120\)/);
  assert.match(engine, /appendBoundedLog\(issuePerformanceRing,[\s\S]*?,90\)/);
  assert.match(engine, /recentEvents:issueEventRing\.slice\(-100\)/);
  assert.match(engine, /runtimeErrors:issueRuntimeErrors\.slice\(-20\)/);
  assert.match(engine, /recentPerformance/);
  assert.match(engine, /function installMenuControls\(\)\{installInputDiagnostics\(\);\$\('botsOn'\)\?\.addEventListener\('click',\(\)=>void setBotMode\(true\)\);\$\('botsOff'\)\?\.addEventListener\('click',\(\)=>void setBotMode\(false\)\);updateBotModeMenu\(\);document\.querySelectorAll/);
});

test('issue report prioritizes nearby collision geometry and captures AI/gamepad diagnostics', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /nearbyColliders=collisionBoxes\.map/);
  assert.match(engine, /\.slice\(0,24\)\.map\(\(\{c,d\}\)/);
  assert.match(engine, /nearbyMeshes:visibleMeshes\.slice\(0,40\)/);
  assert.match(engine, /state:b\.combatState,target:b\.target/);
  assert.match(engine, /pathFailures:b\.pathFailures/);
  assert.match(engine, /navigator\.getGamepads/);
  assert.match(engine, /fieldAtlas:fieldCoverageStats\(\)/);
  assert.match(engine, /engineCaps:\{maxTextureSize/);
  assert.match(engine, /textures:collectRuntimeTextureAudit\(\)/);
});



test('camera look preserves all coalesced touch samples without dropping movement', () => {
  const previous = { x: 10, y: 20 };
  const event = {
    clientX: 18, clientY: 26,
    getCoalescedEvents: () => [
      { clientX: 12, clientY: 21 },
      { clientX: 15, clientY: 24 },
      { clientX: 18, clientY: 26 }
    ]
  };
  assert.deepEqual(readPointerDelta(event, previous), {
    dx: 8, dy: 6, last: { x: 18, y: 26 }
  });
});

test('camera look falls back to the parent pointer event when coalescing is unavailable', () => {
  assert.deepEqual(readPointerDelta({ clientX: 7, clientY: 4 }, { x: 2, y: 9 }), {
    dx: 5, dy: -5, last: { x: 7, y: 4 }
  });
});

test('camera look ignores malformed samples and still reaches the final pointer position', () => {
  const event = {
    clientX: 9, clientY: 3,
    getCoalescedEvents: () => [{ clientX: NaN, clientY: 2 }, { clientX: 5, clientY: 5 }]
  };
  assert.deepEqual(readPointerDelta(event, { x: 1, y: 1 }), {
    dx: 8, dy: 2, last: { x: 9, y: 3 }
  });
});

test('issue diagnostics record touch movement and camera swipe deltas with throttling', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /gameLogEvent\('movement-stick'/);
  assert.match(engine, /gameLogEvent\('look-swipe'/);
  assert.match(engine, /lastStickTrace>120/);
  assert.match(engine, /lastLookTrace>120/);
  assert.match(engine, /gamepad-connected/);
  assert.match(engine, /build:'2026-11-29-map-mode-realmodel1'/);
});

test('issue report never attaches a restored gameplay segment from a previous page', () => {
  const oldSession = { id:'old-session', pageId:'previous-page', startedAtEpoch:1000 };
  const attachment = buildIssueLogAttachment({
    recording:false,
    session:oldSession,
    pageId:'current-page',
    records:[{ wall:'2026-11-28T05:37:53.000Z' }],
    events:[{ type:'old-event' }],
    performance:{ frames:999, frameMs:[16] }
  });
  assert.equal(attachment.attached,false);
  assert.equal(attachment.reason,'no-active-recording-in-current-page');
  assert.deepEqual(attachment.records,[]);
  assert.deepEqual(attachment.events,[]);
  assert.equal(attachment.performance,null);
});

test('issue report attaches only the active recording from this page and bounds its payload', () => {
  const session = { id:'fresh-session', pageId:'current-page', startedAtEpoch:Date.now()-5000 };
  const records = Array.from({length:45},(_,i)=>({i}));
  const events = Array.from({length:55},(_,i)=>({i}));
  const frameMs = Array.from({length:140},(_,i)=>i);
  const attachment = buildIssueLogAttachment({
    recording:true, session, pageId:'current-page', records, events,
    performance:{frames:200,frameMs,renderMs:frameMs}
  });
  assert.equal(attachment.attached,true);
  assert.equal(attachment.sessionId,'fresh-session');
  assert.equal(attachment.source,'active-current-page');
  assert.deepEqual(attachment.records,records.slice(-30));
  assert.deepEqual(attachment.events,events.slice(-40));
  assert.deepEqual(attachment.performance.frameMs,frameMs.slice(-120));
  assert.deepEqual(attachment.performance.renderMs,frameMs.slice(-120));
  assert.ok(attachment.durationMs>=5000);
});

test('adaptive resolution reduces load on a slow mobile frame budget', () => {
  assert.ok(Math.abs(adaptiveScale(55, .9, true) - .84) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(12, .9, true) - .925) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .75, true) - .72) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(12, .99, true) - 1) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .73, true) - .72) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .72, true) - .72) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .8, true, .9) - .9) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .95, true, .9) - .9) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(55, .95, true, 1.1) - 1) < 1e-9);
});
test('desktop profile has independent scale bounds', () => {
  assert.ok(Math.abs(adaptiveScale(40, 1, false) - .94) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(8, 1, false) - 1.025) < 1e-9);
  assert.ok(Math.abs(adaptiveScale(8, 1.34, false) - 1.35) < 1e-9);
});
test('agent movement is speed-bounded and reports arrival', () => {
  assert.deepEqual(moveToward({x:0,z:0},{x:3,z:4},2,1), {x:1.2,z:1.6,arrived:false});
  assert.deepEqual(moveToward({x:0,z:0},{x:1,z:0},2,1), {x:1,z:0,arrived:true});
  assert.deepEqual(moveToward({x:2,z:2},{x:2,z:2},2,1), {x:2,z:2,arrived:true});
});

test('CT player receives five allies and faces six opponents (6v6)', () => {
  const roster = createTeamRoster('CT');
  assert.equal(roster.length, 11);
  assert.equal(roster.filter(([, team]) => team === 'ally').length, 5);
  assert.equal(roster.filter(([, team]) => team === 'enemy').length, 6);
  assert.equal(new Set(roster.map(([id]) => id)).size, 11);
});
test('T player receives five allies and faces six opponents (6v6)', () => {
  const roster = createTeamRoster('T');
  assert.equal(roster.length, 11);
  assert.equal(roster.filter(([, team]) => team === 'ally').length, 5);
  assert.equal(roster.filter(([, team]) => team === 'enemy').length, 6);
  assert.equal(new Set(roster.map(([id]) => id)).size, 11);
});
test('roster rejects unsupported team values', () => {
  assert.throws(() => createTeamRoster('spectator'), /CT or T/);
});

test('camera-relative forward movement matches Babylon camera direction', () => {
  assert.ok(Math.abs(cameraRelativeMovement(0,1,0).z - 1) < 1e-9);
  assert.ok(Math.abs(cameraRelativeMovement(Math.PI,1,0).z + 1) < 1e-9);
  assert.ok(Math.abs(cameraRelativeMovement(0,0,1).x - 1) < 1e-9);
  assert.ok(Math.abs(cameraRelativeMovement(Math.PI,0,1).x + 1) < 1e-9);
});

test('minimap arrow points in the same direction as the camera on all four axes',()=>{
  const cases=[
    [{x:0,z:1},Math.PI],   // world south / map down
    [{x:0,z:-1},0],        // world north / map up
    [{x:1,z:0},Math.PI/2], // world east / map right
    [{x:-1,z:0},-Math.PI/2]
  ];
  for(const [forward,expected] of cases)assert.ok(Math.abs(minimapArrowCanvasAngle(forward)-expected)<1e-9);
  for(const yaw of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){
    const forward=cameraRelativeMovement(yaw,1,0);
    const angle=minimapArrowCanvasAngle(forward);
    const screenX=Math.sin(angle),screenY=-Math.cos(angle);
    assert.ok(Math.abs(screenX-forward.x)<1e-9&&Math.abs(screenY-forward.z)<1e-9);
  }
});


import { moveWithAabbCollisions } from './engine-core.mjs';

test('player collision stops movement at a wall without tunnelling', () => {
  const wall = [{ name:'wall', minX:-5, maxX:5, minY:0, maxY:4, minZ:2, maxZ:2.5 }];
  const result = moveWithAabbCollisions({x:0,y:1.72,z:0},{x:0,z:5},wall,.36,1.72,.1);
  assert.ok(result.z < 1.65);
  assert.equal(result.blockedZ,true);
  assert.deepEqual(result.blockedBy,['wall']);
});
test('bot eye-height collision uses the same wall volume as player collision', () => {
  const wall = [{ name:'building facade', minX:-5, maxX:5, minY:0, maxY:4.4, minZ:2, maxZ:2.5 }];
  const result = moveWithAabbCollisions({x:0,y:1.72,z:0},{x:0,z:5},wall,.38,1.72,.07);
  assert.ok(result.z < 1.65);
  assert.equal(result.blockedZ,true);
  assert.deepEqual(result.blockedBy,['building facade']);
});
test('player collision slides along a wall', () => {
  const wall = [{ name:'wall', minX:-5, maxX:5, minY:0, maxY:4, minZ:2, maxZ:2.5 }];
  const result = moveWithAabbCollisions({x:0,y:1.72,z:0},{x:2,z:3},wall,.36,1.72,.1);
  assert.ok(result.z < 1.65);
  assert.ok(result.x > 1.9);
  assert.equal(result.blockedZ,true);
});

test('player can escape a pre-existing overlap with a solid wall',()=>{
  const wall=[{name:'overlapped wall',minX:-5,maxX:5,minY:0,maxY:4,minZ:2,maxZ:2.5}];
  const result=moveWithAabbCollisions({x:0,y:1.72,z:2.2},{x:0,z:-1},wall,.36,1.72,.1);
  assert.ok(result.z<1.65,JSON.stringify(result));
});
test('player cannot move deeper into a collider while recovering from overlap',()=>{
  const wall=[{name:'overlapped wall',minX:-5,maxX:5,minY:0,maxY:4,minZ:2,maxZ:2.5}];
  const result=moveWithAabbCollisions({x:0,y:1.72,z:2.1},{x:0,z:.3},wall,.36,1.72,.1);
  assert.equal(result.z,2.1);
  assert.equal(result.blockedZ,true);
});
test('player does not collide with objects outside standing height', () => {
  const overhead = [{ name:'beam', minX:-5, maxX:5, minY:3, maxY:4, minZ:1, maxZ:2 }];
  const result = moveWithAabbCollisions({x:0,y:1.72,z:0},{x:0,z:3},overhead,.36,1.72,.1);
  assert.ok(Math.abs(result.z-3)<1e-9);
  assert.equal(result.blockedZ,false);
});


import { findSafePlayerSpawn } from './engine-core.mjs';

test('safe spawn avoids the central partition that previously trapped the player', () => {
  const partition = [{name:'partition',minX:-1,maxX:1,minY:0,maxY:4.4,minZ:21,maxZ:39}];
  const spawn = findSafePlayerSpawn([{x:0,z:38},{x:0,z:-41}], partition);
  assert.deepEqual(spawn, {x:0,z:-41});
});
test('safe spawn ignores overhead-only geometry', () => {
  const beam = [{name:'beam',minX:-2,maxX:2,minY:3,minY:3,maxY:4,minZ:-42,maxZ:-40}];
  assert.deepEqual(findSafePlayerSpawn([{x:0,z:-41}], beam), {x:0,z:-41});
});
test('safe spawn returns null when all candidates overlap solid geometry', () => {
  const wall = [{name:'wall',minX:-5,maxX:5,minY:0,maxY:4,minZ:-42,maxZ:-40}];
  assert.equal(findSafePlayerSpawn([{x:0,z:-41}], wall), null);
});


test('bot pathfinding routes around solid walls instead of crossing them', () => {
  const wall = [{name:'partition',minX:-2,maxX:2,minY:0,maxY:4.4,minZ:4,maxZ:6}];
  const path = findPathAStar({x:0,z:0},{x:0,z:10},wall,.38,1.5);
  assert.ok(path.length > 1);
  for (const point of path) {
    const nearestX=Math.max(-2,Math.min(point.x,2));
    const nearestZ=Math.max(4,Math.min(point.z,6));
    const dx=point.x-nearestX,dz=point.z-nearestZ;
    assert.ok(dx*dx+dz*dz >= .48*.48 || point.z===10, 'path node intersects wall');
  }
});

test('bot pathfinding returns a direct target in open space', () => {
  const path = findPathAStar({x:-10,z:-10},{x:-4,z:-4},[],.38,1.5);
  assert.deepEqual(path.at(-1),{x:-4,z:-4});
  assert.ok(path.length <= 3);
});

test('T and CT landing zones are mirrored, separated and correctly placed around the bombsite', () => {
  assert.equal(TEAM_SPAWNS.T.length, 6);
  assert.equal(TEAM_SPAWNS.CT.length, 6);
  assert.ok(TEAM_SPAWNS.T.every(([,z]) => z < 0));
  assert.ok(TEAM_SPAWNS.CT.every(([,z]) => z > 0));
  assert.ok(TEAM_SPAWNS.CT.slice(0,5).every(([,z]) => z >= 38), 'CT bots must spawn outside the biosecure south wall');
  assert.deepEqual(getPlayerSpawn('CT'), {x:0,z:36});
  assert.ok(Math.abs(TEAM_SPAWNS.T[5][1] - TEAM_SPAWNS.CT[5][1]) > 70);
  assert.ok(Math.abs(TEAM_SPAWNS.CT[5][1] - BOMB_SITE.z) < Math.abs(TEAM_SPAWNS.T[5][1] - BOMB_SITE.z));
});
test('roster places six opponents at the opposite faction landing zone and five allies with the player', () => {
  const ct = createTeamRoster('CT');
  const t = createTeamRoster('T');
  for (const [id, role, x, z] of ct.filter(([,role])=>role==='enemy')) assert.ok(TEAM_SPAWNS.T.some(([sx,sz])=>sx===x&&sz===z));
  for (const [id, role, x, z] of ct.filter(([,role])=>role==='ally')) assert.ok(TEAM_SPAWNS.CT.some(([sx,sz])=>sx===x&&sz===z));
  for (const [id, role, x, z] of t.filter(([,role])=>role==='enemy')) assert.ok(TEAM_SPAWNS.CT.some(([sx,sz])=>sx===x&&sz===z));
  for (const [id, role, x, z] of t.filter(([,role])=>role==='ally')) assert.ok(TEAM_SPAWNS.T.some(([sx,sz])=>sx===x&&sz===z));
});

test('aim assist prioritizes a nearby enemy almost on the crosshair over a distant one', () => {
  const near = aimCandidateScore(0.045, 5);
  const far = aimCandidateScore(0.005, 28);
  assert.ok(near < far);
  assert.ok(aimCandidateScore(0.02, 8) < aimCandidateScore(0.02, 25));
  assert.equal(aimCandidateScore(-1, 5), Infinity);
});


test('default CT deployment is inside the CT base, not at the enemy T spawn', () => {
  assert.deepEqual(getPlayerSpawn('CT'), {x:0,z:36});
  assert.deepEqual(getPlayerSpawn('T'), {x:0,z:-40});
  const ct=getPlayerSpawn('CT');
  const nearestEnemy=Math.min(...TEAM_SPAWNS.T.map(([x,z])=>Math.hypot(x-ct.x,z-ct.z)));
  assert.ok(nearestEnemy>65, 'enemy deployment must be far from CT player spawn');
});
test('each player deployment is colocated with five allied spawn slots', () => {
  for(const team of ['CT','T']){
    const player=getPlayerSpawn(team);
    const allies=TEAM_SPAWNS[team].slice(0,5);
    assert.ok(allies.every(([x,z])=>Math.hypot(x-player.x,z-player.z)<12));
  }
});
test('spawn compounds keep both factions separated by a long approach', () => {
  const ct=getPlayerSpawn('CT'),t=getPlayerSpawn('T');
  assert.ok(Math.hypot(ct.x-t.x,ct.z-t.z)>=76);
});


test('renderer explicitly binds the FPS camera and initializes the minimap before the match', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('scene.activeCamera=camera;scene.activeCameras=null;camera.layerMask=0x0FFFFFFF'));
  assert.ok(engine.includes('buildPlayerWeapon();initInput();drawMinimap();'));
 assert.match(engine,/let BOT_SYSTEM_ENABLED=POISON_RIVER_STAGE1_MODE\?true:\(\(\)=>\{try\{return localStorage\.getItem\('solo_bots_enabled_v1'\)!=='false'\}catch\{return true\}\}\)\(\)/);
  assert.match(engine, /if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
});
test('mobile HUD controls stay above the look touch surface', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const mapModule = await import('./wet-ground-map.mjs');
  assert.equal(typeof mapModule.buildWetGroundMap, 'function');
  const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
  const rule = selector => css.match(new RegExp(selector + '\\{([^}]*)\\}'));
  const actions = rule('#actions')?.[1] ?? '';
  const touch = rule('#touch')?.[1] ?? '';
  const look = rule('#look')?.[1] ?? '';
  const weaponBar = rule('#weaponBar')?.[1] ?? '';
  const overlay = rule('#overlay')?.[1] ?? '';
  assert.match(actions, /z-index:12/);
  assert.match(touch, /z-index:5/);
  assert.match(look, /top:84px/);
  assert.match(look, /bottom:102px/);
  assert.match(weaponBar, /display:none/);
  assert.match(overlay, /z-index:20/);
});

test('start menu and in-round HUD expose the three compact weapon categories', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /id="weaponLoadout"/);
  assert.match(html, /data-menu-weapon="knife"/);
  assert.match(html, /data-menu-weapon="pistol"/);
  assert.match(html, /data-menu-weapon="rifle"/);
  assert.equal((html.match(/data-menu-weapon=/g) || []).length, 3);
  assert.match(html, /id="weaponBar" hidden aria-hidden="true" role="group" aria-label="Выбор оружия"/);
  assert.match(html, /data-weapon="rifle"/);
  assert.match(html, /data-weapon="pistol"/);
  assert.match(html, /data-weapon="knife"/);
  assert.match(html, /#weaponBar\{display:none!important\}/);
  assert.match(engine, /#weaponLoadout \[data-menu-weapon\]/);
  assert.doesNotMatch(engine, /Digit1'\)selectWeapon/);
  assert.doesNotMatch(engine, /gamepad-a|gamepad-b|gamepad-y/);
});

test('player bullets use center-screen hitscan and tracer projectiles cannot double-damage', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /function resolvePlayerHitscan\(slot\)/);
  assert.match(engine, /camera\.getForwardRay\(120\)/);
  assert.match(engine, /resolvePlayerHitscan\(slot\);[\s\S]*spawnProjectile\(origin,ray\.direction,'ally',[^;]*,'player',0\)/);
  assert.match(engine, /p\.damage>0/);
  assert.match(engine, /gameLogEvent\('shot-hit'/);
  assert.match(engine, /gameLogEvent\('shot-miss'/);
});

test('knife attacks clear firearm recoil and use a dedicated melee swing', async () => {
  const viewmodel = await readFile(new URL('./weapon-viewmodel.mjs', import.meta.url), 'utf8');
  assert.match(viewmodel, /selected === 'knife'[\s\S]*recoil = 0; fireT = 0; shotFlash = 0/);
  assert.match(viewmodel, /meleeT = 1; meleeHitPending = true/);
  assert.match(viewmodel, /if \(slot==='knife'\)[\s\S]*recoil=0;fireT=0;shotFlash=0/);
});

test('uploaded tactical artwork is used for the cinematic menu and loading screen', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const artwork = await readFile(new URL('./assets/solo-menu-cover.jpeg', import.meta.url));
  assert.ok(artwork.byteLength > 100000);
  assert.ok(html.includes('solo-menu-cover.jpeg'));
  assert.ok(html.includes('id="overlay" class="is-loading"'));
  assert.ok(html.includes('#overlay.is-loading'));
  assert.ok(html.includes('#overlay::before'));
  assert.ok(engine.includes("classList.remove('is-loading','is-error')"));
});

test('SOLO menu exposes working play, settings and diagnostics panels with local log export', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /data-menu-tab="play"/);
  assert.match(html, /data-menu-tab="settings"/);
  assert.match(html, /data-menu-tab="logs"/);
  assert.match(html, /id="lookSensitivity"/);
  assert.match(html, /id="fieldOfView"/);
  assert.match(html, /id="showMinimap"/);
  assert.match(html, /id="logsStart"/);
  assert.match(html, /id="logsDownload"/);
  assert.match(html, /id="logsUpload"/);
  assert.match(engine, /function showMenuTab\(tab\)/);
  assert.match(engine, /function installMenuControls\(\)/);
  assert.match(engine, /function downloadGameplayLog\(\)/);
  assert.match(engine, /function buildGameplayLogPayload\(createdAt=/);
  assert.match(engine, /build:'2026-11-29-map-mode-realmodel1'/);
  assert.match(engine, /localStorage\.setItem\('solo_menu_settings_v1'/);
  assert.match(engine, /function startGameplayLog\(\)/);
  assert.match(engine, /function stopAndUploadGameplayLog\(\)/);
  assert.match(engine, /localStorage\.getItem\('solo_github_log_token'\)/);
  assert.doesNotMatch(engine, /fieldDeveloper\.developerRole='field-developer'/);
});

test('WG 2.0 is the active clean-sheet rainy city map', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /buildWG2Map\(B,scene,mobile,shadowGen\)/);
  assert.match(engine, /const MAP_EDIT_MODE=false/);
  assert.match(map, /WG2 segmented granite curb/);
  assert.match(map, /flat asphalt roof deck/);
  assert.match(map, /low parapet front/);
  assert.match(map, /Detroit detached garage masonry shell/);
  assert.match(map, /Detroit rear service alley pavement/);
  assert.match(map, /Detroit weathered picket fence/);
  assert.match(map, /Detroit horizontal clapboard siding albedo/);
  assert.match(map, /const clapboard = makeMat\(/);
  assert.match(map, /const porchPaint = makeMat\(/);
  assert.match(map, /kind==='siding'/);
  assert.match(map, /radial voussoir/);
  assert.match(map, /WG2 wet district planar reflections/);
  assert.match(map, /WG2 dusk sky dome/);
  assert.match(map, /WG2 wet granite setts/);
  assert.match(map, /WG2 rain-polished asphalt/);
  assert.match(html, /WG 2\.0/);
});

test('WG2 game excludes geometry authoring while manual QA cameras remain in-game', async () => {
   const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
   const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
   const workbench = await readFile(new URL('./map-workbench.html', import.meta.url), 'utf8');
   assert.match(engine, /const MAP_EDIT_MODE=false/);
   assert.match(engine, /let BOT_SYSTEM_ENABLED=/);
   assert.match(engine, /if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
   assert.match(engine, /humanBotAssets=null;state\.bots\.length=0/);
   assert.match(engine, /if\(state\.started&&BOT_SYSTEM_ENABLED\)/);
   assert.match(engine, /if\(BOT_SYSTEM_ENABLED&&!MAP_EDIT_MODE\)\{[\s\S]*?updateBotAI\(\)[\s\S]*?updateSpectatorCamera\(\)/);
   assert.match(engine, /botAssetsLoadSkipped:!humanBotAssets/);
   assert.match(engine, /botAIEnabled:BOT_SYSTEM_ENABLED/);
   assert.match(engine, /type:'manual-camera-ground-level-visual-audit'/);
   assert.match(engine, /function initManualCameraTools\(\)/);
  assert.match(engine, /event\.code==='F6'/);
  assert.match(engine, /document\.exitPointerLock\?\.\(\)/);
   assert.match(html, /id="cameraPlacementPanel"/);
   assert.match(engine, /botAssetsLoadSkipped:!humanBotAssets/);
   assert.doesNotMatch(engine, /mapEditor|MAP_EDITOR_STORAGE_KEY|initMapEditor|createMapEditorObject/);
   assert.doesNotMatch(html, /mapEditLaunch|mapEditorPanel|mapEditorTool|mapEditorPlace/);
   assert.match(workbench, /WET GROUND \/ MAP WORKBENCH/);
   assert.match(workbench, /id="editor"/);
   assert.doesNotMatch(html, /6 × 6 · 1 игрок/);
 });
test('latest WG2 photo report requirements are implemented in the active map source', async () => {
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 const docs=await readFile(new URL('../../docs/WG2_BASELINE_AND_AGENT_RULES.md',import.meta.url),'utf8');
 assert.match(map,/WG2 real water ripple albedo/);
 assert.match(map,/WG2 water micro-ripple normal/);
 assert.match(map,/edge=1\+\.105\*Math\.sin/);
 assert.match(map,/WG2 six-sided lantern glass globe/);
 assert.match(map,/carved arched window drip moulding/);
 assert.match(map,/carved stone door arch/);
 assert.match(map,/flat asphalt roof deck/);
  assert.match(map,/Detroit detached garage masonry shell/);
  assert.match(map,/Detroit rear service alley pavement/);
 assert.match(map,/WG2 layered rain-wet leaf cluster/);
 assert.match(map,/boundaryColliderCount:4/);
 assert.match(map,/drawCityLayer\(432/);
 assert.match(docs,/latest GitHub report \(2026-11-29\)/);
 assert.match(docs,/Never rely on the sky dome itself to stop movement/);
 assert.match(docs,/Procedural geometry is an acceptable interim fallback/);
});

test('WG 2.0 module parses and exports its independent builder', async () => {
  const module = await import('./wg2-map.mjs');
  assert.equal(typeof module.buildWG2Map, 'function');
});

test('WG 2.0 builds real wall openings and preserves the CT/T approach corridor', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /opening lintel/);
  assert.match(map, /recessed timber door/);
  assert.match(map, /deep rain glass/);
  assert.doesNotMatch(map, /archPortal\('WG2 west lane arched gateway'/);
  assert.doesNotMatch(map, /archPortal\('WG2 east lane arched gateway'/);
  assert.match(map, /archPortals:0/);
  assert.match(map, /soloCollisionBoxes=colliders/);
  assert.match(map, /Invisible city boundary west/);
  assert.match(map, /Invisible city boundary north/);
  assert.match(map, /addBoundaryCollider/);
  assert.doesNotMatch(map, /WG2 distant perimeter masonry/);
  assert.doesNotMatch(map, /WG2 far perimeter masonry/);
  assert.match(map, /puddleSites/);
  assert.match(map, /WG2 fine blue-hour rain/);
});

test('missing soldier GLBs never block startup and each missing model gets a local fallback', async () => {
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.match(bots, /const MODEL_FILES = \[/);
  assert.match(bots, /const models = modelResults\.filter\(result => result\.status === "fulfilled"\)/);
  assert.match(bots, /Partial model packs are valid/);
  assert.match(bots, /if \(!source\)/);
  assert.match(bots, /fallback-torso|fallback-head/);
  assert.doesNotMatch(bots, /Не удалось загрузить обязательные 3D-модели бойцов/);
  assert.doesNotMatch(bots, /models\.length !== MODEL_FILES\.length/);
});


test('Wet Ground district has curved masonry bridges, a walkable service tunnel and layered roof architecture', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /curved stone arch intrados/);
  assert.match(map, /bridge arch voussoir/);
  assert.match(map, /west service tunnel worn stone floor/);
  assert.match(map, /service tunnel carved stone portal arch/);
  assert.match(map, /pitched slate roof plane/);
  assert.match(map, /roof ventilation curb/);
  assert.match(map, /continuous curved limestone arcade arch/);
  assert.match(map, /cobblestone variable roughness map/);
  assert.match(map, /expanding rain impact ring/);
  assert.match(map, /onBeforeRenderObservable/);
  assert.match(map, /loadScannedPbr/);
  assert.match(map, /cobblestone_pavement/);
  assert.match(map, /stone_wall/);
  assert.match(map, /worn_brick_wall/);
  assert.match(map, /plastered_wall_05/);
  assert.match(map, /mobile\?'1k':'2k'/);
});
test('Wet Ground is a connected multi-street district, not a single spawn alley', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /FULL DISTRICT EXTENSION/);
  assert.match(map, /south district cross street/);
  assert.match(map, /north district cross street/);
  assert.match(map, /canal bank east-west market connector/);
  assert.match(map, /quarterBuilding\('cross-street corner tenement'/);
  assert.match(map, /west market court worn cobblestone/);
  assert.match(map, /market court fountain stone basin/);
  assert.match(map, /old quarter enamel street sign/);
  assert.match(map, /mesh\.position\.x=cx-dz/);
  assert.match(map, /mesh\.position\.z=cz\+dx/);
  assert.match(map, /mesh\.rotation\.y\+=Math\.PI\/2/);
});

test('photographic facade PBR maps load before static material freezing and preserve procedural fallbacks', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  const relief = map.indexOf('for(const [material,kind] of [[plaster');
  const scanned = map.indexOf("loadScannedPbr(plaster,'plastered_wall_05'");
  assert.ok(relief > 0 && scanned > relief, 'scanned maps must be attached after generated fallback relief');
  assert.match(map, /bind\('ambientTexture','ao',false\)/);
  assert.match(map, /await Promise\.all\(pendingTextureLoads\)/);
  assert.match(map, /fallback\.dispose\?\.\(\)/);
  assert.doesNotMatch(map, /material\.unfreeze\?\.\(\)/);
  assert.match(map, /weathered slate roof shingle albedo/);
  assert.match(map, /overlapping slate roof tile/);
  assert.match(map, /slate roof course seam/);
  assert.match(map, /plane\.rotation\.z=-sideSign\*\.19/);
  assert.match(map, /const tileY=h\+\.34\+\(w\*\.255-Math\.abs\(tileX-x\)\)\*\.193\+\.13/);
  assert.match(map, /weathered dark timber doors/);
});

test('Wet Ground renderer enables image-based reflections for physically based materials', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /CubeTexture\.CreateFromPrefilteredData/);
  assert.match(engine, /environmentSpecular\.env/);
  assert.match(engine, /cobblestone_street_night_1k\.hdr/);
  assert.match(engine, /HDRCubeTexture/);
  assert.match(engine, /onLoadObservable/);
  assert.match(engine, /scene\.environmentIntensity=mobile\?\.62:\.88/);
});

test('Wet Ground uses physical PBR materials and real planar wet-surface reflections on mobile and desktop', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(map, /new B\.PBRMaterial\(name, scene\)/);
  assert.match(map, /new B\.MirrorTexture\('rain-soaked street planar reflections'/);
  assert.match(map, /cobble\.reflectionTexture=wetMirror/);
  assert.match(map, /water\.reflectionTexture=wetMirror/);
  assert.match(map, /puddle\.reflectionTexture=wetMirror/);
  assert.match(map, /mobile\?256:768/);
  assert.match(map, /old quarter clock tower shaft/);
  assert.match(map, /night market stall counter/);
  assert.match(engine, /TONEMAPPING_ACES/);
  assert.match(engine, /GlowLayer\('wet quarter emissive glow'/);
  assert.match(engine, /distant city sky bounce/);
});

test('night scene treats the external glTF loader as optional and announces the local soldier fallback', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.match(html, /OPTIONAL GLTF SUPPORT/);
  assert.match(html, /glTF loader unavailable; built-in soldier models will be used/);
  assert.match(bots, /Babylon glTF loader unavailable; using built-in soldier models/);
  assert.match(bots, /if \(!source\)/);
});


test('FPS telemetry uses wall-clock throughput and counts visible-tab stalls', () => {
  const result=summarizeFrameIntervals([16.67,16.67,300],333.34);
  assert.ok(result);
  assert.equal(result.frameCount,3);
  assert.ok(Math.abs(result.averageFps-(3*1000/333.34))<.001);
  assert.equal(result.p99Ms,300);
  assert.ok(Math.abs(result.onePercentLowFps-(1000/300))<.001);
});
test('FPS telemetry reports stable 60, 30 and 20 FPS cadences', () => {
  assert.equal(Math.round(summarizeFrameIntervals(Array(120).fill(1000/60),2000).averageFps),60);
  assert.equal(Math.round(summarizeFrameIntervals(Array(60).fill(1000/30),2000).averageFps),30);
  assert.equal(Math.round(summarizeFrameIntervals(Array(40).fill(50),2000).averageFps),20);
});
test('FPS telemetry rejects empty and invalid sample windows', () => {
  assert.equal(summarizeFrameIntervals([],2000),null);
  assert.equal(summarizeFrameIntervals([16.7],0),null);
  assert.equal(summarizeFrameIntervals([0,-1,NaN,Infinity],2000),null);
});

test('mobile gameplay render preserves native scale and uses shadow-only fallback', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('renderPixelRatio=mobile?Math.min(Math.max(1,window.devicePixelRatio||1),3)'));
  assert.ok(engine.includes('setHardwareScalingLevel(1/(state.scale*renderPixelRatio))'));
  assert.ok(!engine.includes('minimumMobileRenderScale'));
  assert.ok(!engine.includes('1280/width,720/height'));
  assert.ok(engine.includes('updateMobileFallback(state,{p95:governorP95,scale:state.scale,minScale:RESOLUTION_POLICY.floor})'));
  assert.ok(engine.includes('nextRenderScale, RESOLUTION_POLICY'));
  assert.ok(!engine.includes('adaptiveScale(p95,state.scale'));
  assert.ok(!engine.includes('state.scale=next'));
  assert.ok(engine.includes('const resolution=renderResolution()'));
  assert.match(engine, /new B\.Engine\(canvas,false,\{preserveDrawingBuffer:QA_MODE,stencil:false,antialias:false/);
  assert.ok(engine.includes('},false);'));
  assert.ok(engine.includes('state.scale=1;refreshViewportAfterRotation();applyRenderScale()'));
});
test('frame telemetry includes visible stalls, resets on tab visibility changes and keeps render CPU time separate', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /state\.frameSamples\.push\(frameIntervalMs\)/);
  assert.doesNotMatch(engine, /frameIntervalMs<=250/);
  assert.match(engine, /browser-frame-stall/);
  assert.match(engine, /summarizeFrameIntervals\(state\.frameSamples,elapsedMs\)/);
  assert.match(engine, /state\.fps=Math\.round\(metrics\.averageFps\)/);
  assert.match(engine, /document\.addEventListener\('visibilitychange',\(\)=>\{/);
  assert.match(engine, /state\.frameSamples\.length=0/);
  assert.match(engine, /state\.lastRenderMs\.toFixed\(1\)/);
});
test('mobile viewport is resynchronized after visual viewport, orientation and page visibility changes', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const viewport=window\.visualViewport/);
  assert.match(engine, /canvas\.style\.width=width\+'px';canvas\.style\.height=height\+'px'/);
  assert.match(engine, /window\.visualViewport\?\.addEventListener\?\.\('resize'/);
  assert.match(engine, /window\.visualViewport\?\.addEventListener\?\.\('scroll'/);
  assert.match(engine, /window\.addEventListener\('pageshow'/);
  assert.match(engine, /document\.addEventListener\('visibilitychange'/);
});

test('soldier GLB textures use trilinear filtering and anisotropic sampling with resolution diagnostics', async () => {
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.match(bots, /TRILINEAR_SAMPLINGMODE/);
  assert.match(bots, /anisotropicFilteringLevel=Math\.min\(isMobile\?8:16/);
  assert.match(bots, /Soldier GLB texture quality/);
  assert.match(bots, /width:size\.width\|\|0,height:size\.height\|\|0/);
});

test('first-person carbine loads a pinned CC0 detailed GLB with a procedural fallback', async () => {
 const weapon=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(weapon,/https:\/\/tevy\.dev\/models\/assault-rifle\/v1\//);
 assert.match(weapon,/lod1\.glb/);
 assert.match(weapon,/SceneLoader\.ImportMeshAsync/);
 assert.match(weapon,/realisticRifleLoaded/);
 assert.match(weapon,/return \{ root, rifle:realRifle/);
 assert.match(weapon,/procedural fallback remains active/);
});

test('first-person weapons have detailed PBR microtextures rather than flat untextured materials', async () => {
  const weapon = await readFile(new URL('./weapon-viewmodel.mjs', import.meta.url), 'utf8');
  assert.match(weapon, /makeSurface\('woven combat fabric','fabric'\)/);
  assert.match(weapon, /makeSurface\('reinforced weapon polymer','polymer'\)/);
  assert.match(weapon, /makeSurface\('brushed parkerized steel','metal'\)/);
  assert.match(weapon, /material\.albedoTexture=surface\.albedo/);
  assert.match(weapon, /material\.bumpTexture=surface\.normal/);
  assert.match(weapon, /anisotropicFilteringLevel=Math\.min\(mobile\?8:16/);
});

test('Wet Ground has visibly distinct asymmetric routes and reflection settings tuned for wet surfaces', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /diagonal market cut-through/);
  assert.match(map, /east loading court wet stone/);
  assert.match(map, /tram shelter roof/);
  assert.match(map, /wetMirror\.mirrorPlane=new B\.Plane\(0,1,0,-\.025\)/);
  assert.match(map, /wetMirror\.level=mobile\?\.5:\.64/);
  assert.match(map, /m\.roughness=roughness/);
});


test('gameplay diagnostics keep synchronous serialization and storage out of frame/event hot paths', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const captureStart = engine.indexOf('function captureGameplayLog(');
  const captureEnd = engine.indexOf('function installInputDiagnostics(', captureStart);
  const eventStart = engine.indexOf('function gameLogEvent(');
  const eventEnd = engine.indexOf('function captureGameplayLog(', eventStart);
  const capture = engine.slice(captureStart, captureEnd);
  const event = engine.slice(eventStart, eventEnd);
  assert.ok(captureStart >= 0 && captureEnd > captureStart);
  assert.ok(eventStart >= 0 && eventEnd > eventStart);
  for (const hotPath of [capture, event]) {
    assert.equal(hotPath.includes('JSON.stringify'), false);
    assert.equal(hotPath.includes('localStorage.setItem'), false);
    assert.equal(hotPath.includes('new Blob'), false);
  }
  assert.equal(engine.includes('indexedDB.open'), true);
  assert.equal(engine.includes('now-gameLogLastPersist>10000'), true);
});

test('field atlas persistence is deferred while gameplay diagnostics are recording', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const start = engine.indexOf('function persistFieldAtlas(');
  const end = engine.indexOf('function fieldCellAt(', start);
  const persist = engine.slice(start, end);
  assert.equal(persist.includes('if(gameLogRecording){fieldAtlas.persistPending=true;return;}'), true);
});

test('Wet Ground adds grounded street interiors and outer rainy landscape without blocking routes', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /label\+' shop rear interior wall'/);
  assert.match(map, /label\+' stocked wall shelf'/);
  assert.match(map, /north rain-soaked terrain shoulder/);
  assert.match(map, /dense wet street tree canopy/);
  assert.match(map, /rain-worn roadside boulder/);
});

test('Wet Ground primary facades face into the playable street and contain real window/door openings', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /front==='west'\?1:-1/);
  assert.match(map, /facade masonry pier/);
  assert.match(map, /deep-set window glass/);
  assert.match(map, /recessed timber entrance door/);
  assert.match(map, /wrought iron balcony rail/);
  assert.match(map, /projecting horizontal floor band/);
});

test('both player spawn zones have authored high-detail street fragments and facade PBR relief', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /makeFacadeRelief/);
  assert.match(map, /material\.bumpTexture=maps\.normal/);
  assert.match(map, /material\.roughnessTexture=maps\.rough/);
  assert.match(map, /buildSpawnFragment\('CT',36,-8\.93,14\.43/);
  assert.match(map, /buildSpawnFragment\('T',-37\.5,-6\.93,8\.43/);
  assert.match(map, /illuminated fascia/);
  assert.match(map, /rain awning canopy/);
  assert.match(map, /deep storefront glass/);
  assert.match(map, /worn zebra crossing stripe/);
  assert.match(map, /warm spawn streetlight/);
  assert.match(map, /CT parked rain-dark sedan/);
  assert.match(map, /bicycle '\+wheelName\+' wheel/);
  assert.match(map, /overhead bundled power cable/);
});

test('field atlas invalidates routes from the previous abstract Wet Ground layout', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /FIELD_MAP_ID='wet-ground-street-panorama-v2'/);
});


test('patrol routes advance cyclically instead of pinning bots at the final waypoint', () => {
  assert.equal(advancePatrolIndex(0, 7), 1);
  assert.equal(advancePatrolIndex(6, 7), 0);
  assert.equal(advancePatrolIndex(4, 0), 0);
});

test('spectator cycling selects only living allies and wraps in both directions', () => {
  const bots=[{id:7,alive:true},{id:8,alive:false},{id:9,alive:true},{id:10,alive:true}];
  assert.equal(selectNextLivingBot(bots,7,1).id,9);
  assert.equal(selectNextLivingBot(bots,9,1).id,10);
  assert.equal(selectNextLivingBot(bots,10,1).id,7);
  assert.equal(selectNextLivingBot(bots,7,-1).id,10);
  assert.equal(selectNextLivingBot(bots.filter(b=>!b.alive),7,1),null);
});

test('spatial collision index returns only nearby blockers without duplicates', () => {
  const boxes=[
    {name:'near',minX:-1,maxX:1,minZ:-1,maxZ:1},
    {name:'far',minX:40,maxX:42,minZ:40,maxZ:42},
    {name:'edge',minX:7,maxX:9,minZ:0,maxZ:2}
  ];
  const index=buildCollisionSpatialIndex(boxes,8);
  const found=queryCollisionSpatialIndex(index,-2,8,-2,3);
  assert.deepEqual(found.map(b=>b.name).sort(),['edge','near']);
});


test('navigation grid spatial broadphase preserves exact walkability with dense collider fields',()=>{
  const colliders=Array.from({length:400},(_,i)=>{
    const x=-10+(i%20),z=-10+Math.floor(i/20);
    return{name:'tree '+i,minX:x-.25,maxX:x+.25,minY:0,maxY:6.2,minZ:z-.25,maxZ:z+.25};
  });
  colliders.push({name:'overhead',minX:-.3,maxX:.3,minY:2.2,maxY:4,minZ:-.3,maxZ:.3},{name:'ground decal',minX:-.3,maxX:.3,minY:-.1,maxY:.02,minZ:-.3,maxZ:.3});
  const options={minX:-12,maxX:12,minZ:-12,maxZ:12,groundHeightAt:()=>0,isWalkableAt:(x,z)=>Math.hypot(x,z)>1.2};
  const radius=.38,cellSize=.8,grid=buildNavigationGrid(colliders,radius,cellSize,options),expected=[];
  for(let z=0;z<grid.height;z++)for(let x=0;x<grid.width;x++){
    const px=options.minX+x*cellSize,pz=options.minZ+z*cellSize;let clear=options.isWalkableAt(px,pz,0);
    if(clear)for(const b of colliders){
      if(b.maxY<=.04||b.minY>=1.68)continue;
      const nx=Math.max(b.minX,Math.min(px,b.maxX)),nz=Math.max(b.minZ,Math.min(pz,b.maxZ));
      const dx=px-nx,dz=pz-nz;
      if(dx*dx+dz*dz<(radius+.10)*(radius+.10)){clear=false;break;}
    }
    expected.push(clear?1:0);
  }
  assert.deepEqual([...grid.walkable],expected);
});
 
test('mobile scene batches late-authored static map details without dropping dynamic effects', async () => {
  const source = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(source, /lateStaticStart/);
  assert.match(source, /late static batch/);
  assert.match(source, /expanding rain impact ring/);
  assert.match(source, /wetMirror\.renderList=scene\.meshes\.filter/);
});
test('bot movement passes eye height to the collision solver', async () => {
  const source = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(source, /moveWithAabbCollisions\(\{x:startX,y:botFloor\+1\.72\+bot\.jumpOffset,z:startZ\}/);
});
test('spectator and timed round result UI exists in the shipped page', async () => {
  const source = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  for (const id of ['spectatorHud','spectatorLabel','spectatorPrev','spectatorNext','roundEnd','roundWinner','roundReason','roundCountdown']) assert.match(source, new RegExp('id="'+id+'"'));
});

test('round transition preserves player and bot state and resets only the round timer', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /state\.roundWinnerAt=endedAt\+7000;state\.roundEndAt=endedAt\+10000/);
  assert.match(engine, /if\(state\.roundEnding&&\$\('roundEnd'\)\.hidden&&now>=state\.roundWinnerAt\)\$\('roundEnd'\)\.hidden=false/);
  const transition = engine.match(/if\(now>=state\.roundEndAt\)\{([^}]+)\}/)?.[1] || '';
  assert.match(transition, /state\.roundEnding=false/);
  assert.match(transition, /state\.roundTime=180/);
  assert.match(transition, /state\.roundNumber\+\+/);
  assert.doesNotMatch(transition, /start\(\)|state\.hp\s*=|weaponAmmo\s*=|weaponReserve\s*=|bot\.health\s*=|bot\.alive\s*=|bot\.root\.position/);
});


test('map batches rendered wall colliders but preserves individual gameplay AABBs', async () => {
  const source = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(source, /scene\.metadata\.soloCollisionBoxes=gameplayColliders/);
  assert.match(source, /Wet Ground wall collision batch/);
  assert.match(source, /mesh\.checkCollisions=false;mesh\.isPickable=true/);
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /scene\.metadata\?\.soloCollisionBoxes/);
});


test('bot route assignment distributes a team across authored lanes deterministically', async () => {
  const source = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(source, /routeSet\[\(id-1\)%routeSet\.length\]/);
  assert.match(source, /Spread soldiers across distinct authored lanes/);
  assert.match(source, /const steer=avoidLength/);
});
test('mobile bot hand-to-weapon synchronization is throttled, not disabled', async () => {
  const source = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(source, /now>\s*=\s*\(bot\.handSyncAt\|\|0\)/);
  assert.match(source, /bot\.handSyncAt=now\+\(mobile\?55:30\)/);
});
test('bug reports include final map batching counters', async () => {
  const source = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(source, /window\.__SOLO_MAP_STATS__=mapBuildStats/);
  assert.match(source, /mapStats:window\.__SOLO_MAP_STATS__\|\|null/);
});


test('player collision uses spatial broadphase and preserves full-array collision results', () => {
  const walls=[
    {name:'near wall',minX:-2,maxX:2,minY:0,maxY:4,minZ:2,maxZ:2.5},
    {name:'far wall',minX:30,maxX:35,minY:0,maxY:4,minZ:30,maxZ:35}
  ];
  const index=buildCollisionSpatialIndex(walls,8);
  const start={x:0,y:1.72,z:0},move={x:0,z:5};
  const baseline=moveWithAabbCollisions(start,move,walls,.36,1.72,.1);
  const broadphase=moveWithAabbCollisions(start,move,walls,.36,1.72,.1,index);
  assert.deepEqual(broadphase,baseline);
  assert.ok(broadphase.z<1.65);
  assert.deepEqual(broadphase.blockedBy,['near wall']);
});


test('rain impact rings are oriented parallel to the ground and CT sedan clears the barricade', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /ring\.position\.set\(x,\.105,z\);ring\.rotation\.x=Math\.PI\/2/);
  assert.match(map, /makeSpawnCar\(label\+' parked rain-dark sedan',22\.0,at\(1\.8\)/);
});
test('spectator eye is offset ahead of the bot face and issue diagnostics exclude camera-owned meshes', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /camera\.position\.set\(bot\.root\.position\.x\+Math\.sin\(yaw\)\*\.26/);
  assert.match(engine, /m\.name!=='player-hitbox'&&!m\.isDescendantOf\?\.\(camera\)/);
  assert.match(engine, /mesh\.name==='player-hitbox'\|\|mesh\.isDescendantOf\?\.\(camera\)/);
});


test('issue reports split viewmodel, soldier and world mesh counts for performance diagnosis', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /meshBreakdown=\{viewmodel:0,soldierModels:0,botWeapons:0,world:0\}/);
  assert.match(engine, /activeMeshes:scene\.getActiveMeshes\?\.\(\)\.length/);
  assert.match(engine, /renderFps:Math\.round\(engine\.getFps\?\.\(\)\|\|0\)/);
});


test('mobile performance profile preserves reflection resolution while amortizing planar reflection renders', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.ok(map.includes('new B.Vector2(mobile?256:768,mobile?256:768)'));
  assert.ok(map.includes('wetMirror.refreshRate=mobile?48:2'));
  assert.ok(map.includes('wetMirror.level=mobile?.5:.64'));
});

test('HUD text updates are throttled without changing gameplay simulation or render scale', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('if(now-state.lastHud>=250)'));
  assert.ok(engine.includes('state.lastHud=now'));
  assert.ok(engine.includes('state.lastUpdateMs=performance.now()-updateStarted'));
  assert.ok(engine.includes('updateMs:+(state.lastUpdateMs||0).toFixed(2)'));
});


test('mobile performance release invalidates cached engine and wet-map modules', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /engine\.js\?v=[^'"]+/);
  assert.ok(engine.includes('./wg2-map.mjs?v=wg2-city-backdrop-3d-20261129'));
});



test('30-camera audit uses only user-placed points on the new map; no legacy camera coordinates are prefilled', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 assert.doesNotMatch(engine, /WG2_APPROVED_VIEWS|applyWG2ApprovedView|source:'approved'/);
 assert.match(engine, /const next=manualCameraSlots\.findIndex\(slot=>slot===null\)/);
 assert.match(engine, /layout:'user-audited-30-camera-points'/);
 assert.match(engine, /function validateManualCameraLayout\(slots\)/);
});
test('projectiles use correctly proportioned silver metal rounds and metal impacts emit short-lived sparks', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 assert.match(engine, /silver-combat-projectile-material/);
 assert.match(engine, /height:\.023,diameterTop:\.0057,diameterBottom:\.0057/);
 assert.match(engine, /function isMetalImpactSurface\(mesh\)/);
 assert.match(engine, /function spawnMetalImpactSparks\(point,normal,velocity\)/);
 assert.match(engine, /isMetalImpactSurface\(hit\.pickedMesh\)\)spawnMetalImpactSparks/);
 assert.match(engine, /metalImpactSparks\[i\]/);
});
test('30-camera report captures exact user-placed eye-level views instead of cropping a top-down image', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /id="cameraToolbarToggle"/);
  assert.match(html, /id="cameraToolbarToggle" hidden/);
  assert.match(html, /z-index:9999!important/);
  assert.ok(engine.includes("if($('cameraToolbarToggle'))$('cameraToolbarToggle').hidden=false;"));
  assert.ok(engine.includes("$('cameraToolbarToggle').hidden=true;"));
  assert.match(html, /id="cameraPlacementPanel"/);
  assert.match(html, /id="cameraPlacementSelect"/);
  assert.match(html, /id="cameraPlaceHere"/);
  assert.match(html, /id="cameraReport"/);
  assert.match(html, /id="mapOverviewQuick"/);
  assert.match(engine, /MANUAL_CAMERA_STORAGE_KEY='solo_wg2_manual_camera_layout_v1'/);
  assert.match(engine, /layout:'user-audited-30-camera-points'/);
  assert.match(engine, /function initManualCameraTools\(\)/);
  assert.match(engine, /function saveCurrentManualCamera\(\)/);
  assert.ok(engine.includes('setTimeout(()=>URL.revokeObjectURL(url),1500)'));
  assert.match(engine, /function validateManualCameraLayout\(slots\)/);
  assert.match(engine, /function readManualCameraLayoutForCapture\(\)/);
  assert.match(engine, /function getManualCameraPlacementError\(id,x,z,y\)/);
  assert.match(engine, /CreateScreenshotUsingRenderTargetAsync\(engine,viewCamera,\{width:960,height:540\},'image\/jpeg'\)/);
  assert.match(engine, /capture:'independent-user-positioned-eye-level-render'/);
  assert.match(engine, /type:'manual-camera-ground-level-visual-audit'/);
  assert.match(engine, /topDownCaptured:false/);
  assert.match(engine, /viewmodelReference:\{path:viewmodelPath/);
  assert.match(engine, /lightingAudit:runtimeAudit\?\.lighting/);
  assert.match(engine, /lighting:scene\.lights\.map/);
  assert.match(engine, /async function uploadMapReportBatch\(files,token,message,onProgress=\(\)=>\{\}\)/);
  const report = engine.slice(engine.indexOf('async function submitMapOverviewReport(){'),engine.indexOf('async function uploadMapReportBatch'));
  assert.ok(report.includes('validateManualCameraLayout(slots)'));
  assert.ok(report.includes('captureMapAreaContactSheet(points'));
  assert.ok(report.includes('individualImages:imageRecords'));
  assert.ok(!report.includes('captureMapOverviewScreenshot()'));
  assert.ok(!report.includes('captureBotCameraViews('));
 });
test('soldier GLBs load from the MIT source roots with a 30-second timeout and bounded concurrency', async () => {
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.ok(bots.includes('https://models.codelove.in/models/'));
  assert.ok(bots.includes('https://models.codelove.in/animations/'));
  assert.ok(bots.includes('assetSources:{models:MODEL_ROOT,animations:ANIMATION_ROOT}'));
  assert.ok(bots.includes('const ASSET_TIMEOUT_MS = 30000'));
  assert.ok(bots.includes('loadBatch(MODEL_FILES.map((file, index) => [index, MODEL_ROOT, file]), 2)'));
  assert.ok(bots.includes('loadBatch(clipEntries, 2)'));
  assert.ok(bots.includes('failedAnimations'));
  assert.ok(bots.includes('Math.min(concurrency, entries.length)'));
  assert.ok(!bots.includes(')), 12000)'));
});

test('engine cache-busts the corrected soldier asset loader module', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('./human-bots.mjs?v=20270102-actions-r1'));
  assert.ok(engine.includes('./weapon-viewmodel.mjs?v=20261229-muzzle-flash-r1'));
  assert.ok(engine.includes('botAssetAudit:window.__SOLO_BOT_ASSET_AUDIT__||null'));
});


test('HTML loads the GLB-loader-fix engine module without stale mobile cache', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /engine\.js\?v=[^'"]+/);
});


test('Babylon AssetContainer is unwrapped to an AnimationGroup before cloning', async () => {
  const { extractAnimationGroup } = await import('./human-bots.mjs');
  const animationGroup = { clone() {} };
  assert.equal(extractAnimationGroup({ animationGroups: [animationGroup] }), animationGroup);
  assert.equal(extractAnimationGroup({ animationGroups: [] }), null);
  assert.equal(extractAnimationGroup(null), null);
  assert.equal(extractAnimationGroup({ clone() {} }), null);
});

test('soldier animation cloning rejects AssetContainers and malformed values safely', async () => {
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.ok(bots.includes('const group = extractAnimationGroup(container)'));
  assert.ok(bots.includes('typeof sourceGroup?.clone !== "function"'));
  assert.ok(bots.includes('Object.entries(assets.animations || {})'));
});

test('soldier animation fix invalidates both HTML and engine module caches', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /engine\.js\?v=[^'"]+/);
  assert.ok(engine.includes('./human-bots.mjs?v=20270102-actions-r1'));
  assert.ok(engine.includes('./weapon-viewmodel.mjs?v=20261229-muzzle-flash-r1'));
});


test('soldier GLB roots are grounded from measured mesh bounds', async () => {
  const { computeGroundingOffset } = await import('./human-bots.mjs');
  assert.ok(Math.abs(computeGroundingOffset(-0.72) - 0.755) < 1e-9);
  assert.ok(Math.abs(computeGroundingOffset(0) - 0.035) < 1e-9);
  assert.ok(Math.abs(computeGroundingOffset(Number.NaN) - 0.035) < 1e-9);
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(bots, /mesh\.isDescendantOf\(root\)/);
  assert.match(bots, /const floorOffset = computeGroundingOffset\(modelMinY\)/);
  assert.match(engine, /root\.position\.set\(x,\(POISON_RIVER_MODE\?activeMapWalkHeight\(x,z\):0\)\+human\.floorOffset,z\)/);
});

test('movement stick does not pointer-capture the first touch and keeps independent multi-touch controls reachable', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 assert.match(engine, /stick\.addEventListener\('pointerdown',[\s\S]*?e\.preventDefault\(\);\}\);/);
 assert.doesNotMatch(engine, /stick\.setPointerCapture/);
 assert.match(engine, /window\.addEventListener\('pointermove',e=>\{if\(e\.pointerId!==stickId\)/);
 assert.match(engine, /window\.addEventListener\('pointerup',resetStick\)/);
 assert.match(engine, /window\.addEventListener\('pointermove',e=>\{if\(state\.playerDead\|\|e\.pointerId!==lookId\)/);
 assert.match(html, /#actions\{z-index:40!important;pointer-events:auto!important\}/);
 assert.match(html, /#reload\{z-index:40!important\}/);
});
test('weapon selector is outside the HUD stacking context so it can receive a second touch above look', async () => {
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 const hudStart=html.indexOf('<div id="hud">'),hudEnd=html.indexOf('</div>'+String.fromCharCode(10)+'<div id="weaponBar"',hudStart),bar=html.indexOf('<div id="weaponBar"');
 assert.ok(hudStart>=0&&hudEnd>hudStart&&bar>hudEnd);
 assert.match(html, /<span id="ammo">24 \/ 168<\/span>/);
});
test('mobile weapon selection uses previous/next controls and keeps the three-button strip hidden', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 const hud = await readFile(new URL('./hud-v3.css', import.meta.url), 'utf8');
 assert.match(engine, /const RIFLE_MAG_SIZE=POISON_RIVER_STAGE1_MODE\?30:24,RIFLE_START_RESERVE=POISON_RIVER_STAGE1_MODE\?180:168/);
 assert.match(engine, /weaponAmmo:\{rifle:RIFLE_MAG_SIZE,pistol:12\}, weaponReserve:\{rifle:RIFLE_START_RESERVE,pistol:48\}/);
 assert.match(engine, /const slot=state\.weaponSlot,max=slot==='rifle'\?RIFLE_MAG_SIZE:12/);
 assert.match(engine, /state\.weaponAmmo=\{rifle:RIFLE_MAG_SIZE,pistol:12\};state\.weaponReserve=\{rifle:RIFLE_START_RESERVE,pistol:48\}/);
 assert.match(html, /id="weaponPrev"/);
 assert.match(html, /id="weaponNext"/);
 assert.match(engine, /selectWeapon\(slots\[\(index\+direction\+slots\.length\)%slots\.length\],'touch-arrow'\)/);
 assert.match(engine, /weaponBar\.hidden=true/);
 assert.doesNotMatch(engine, /\$\('weaponBar'\)\.hidden=false/);
 assert.match(hud, /#weaponBar\{display:none!important;visibility:hidden!important/);
});
test('mobile HUD buttons activate on a second touch while the movement stick is held', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 assert.match(engine, /document\.addEventListener\('pointerdown',e=>\{[\s\S]*?e\.pointerType!=='touch'/);
 assert.match(engine, /const button=e\.target\.closest\?\.\('button'\)/);
 assert.match(engine, /touchActionTimes\.set\(button,performance\.now\(\)\)/);
 assert.match(engine, /touchActionTimes\.get\(button\)/);
 assert.match(engine, /button\.click\(\)/);
 assert.match(engine, /e\.stopImmediatePropagation\(\)/);
 assert.match(engine, /button\.id==='fire'\|\|button\.matches\('\[data-weapon\]'\)/);
});
test('FIRE touch pointer starts camera tracking at the finger, not button center', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /fireLast=\{x:e\.clientX,y:e\.clientY\}/);
  assert.doesNotMatch(engine, /fireLast=\{x:r\.left\+r\.width\/2,y:r\.top\+r\.height\/2\}/);
  assert.match(engine, /Math\.abs\(dx\)>.75\|\|Math\.abs\(dy\)>.75/);
});

test('mobile camera swipe has a larger touch zone and higher angular response', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /camera\.rotation\.y\+=dx\*\.0095\*state\.lookSensitivity/);
  assert.match(engine, /camera\.rotation\.x\+dy\*\.0095\*state\.lookSensitivity/);
  assert.match(html, /#look\{position:absolute;right:0;top:84px;bottom:102px;width:70%;pointer-events:auto;touch-action:none\}/);
  assert.match(html, /engine\.js\?v=[^'"]+/);
});

test('mobile thumb controls remain anchored to the lower corners', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /#stick\{left:22px!important;bottom:max\(22px,env\(safe-area-inset-bottom\)\)!important\}/);
  assert.match(html, /#fire\{right:18px!important\}/);
  assert.doesNotMatch(html, /#fire\{right:clamp\(76px/);
  assert.match(html, /engine\.js\?v=[^'"]+/);
});

test('manual camera save keeps the success confirmation after advancing to the next slot', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const save = engine.slice(engine.indexOf('function saveCurrentManualCamera'), engine.indexOf('function skipManualCamera'));
 assert.ok(save.indexOf('updateManualCameraSelection();') < save.indexOf("setManualCameraStatus('✓ Камера №"));
 assert.doesNotMatch(save, /button\.dataset\.saved/);
});
test('manual camera placement accepts any valid user-selected point on the playable map without grid ownership', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const validation = engine.slice(engine.indexOf('function getManualCameraPlacementError'), engine.indexOf('function setManualCameraStatus'));
 assert.match(validation, /Number\.isFinite/);
 assert.match(validation, /Camera IDs are labels only/);
 assert.match(validation, /return null/);
 assert.doesNotMatch(validation, /getManualCameraZone\(|5×6 grid cell|MANUAL_CAMERA_ZONE_RADIUS/);
 const save = engine.slice(engine.indexOf('function saveCurrentManualCamera'), engine.indexOf('function skipManualCamera'));
 assert.match(save, /manualCameraSlots\[id-1\]=slot/);
 assert.match(save, /manual-camera-saved/);
 assert.match(save, /Камера №/);
 assert.match(save, /return true/);
 assert.match(engine, /save\.dataset\.saved=slot&&!slot\.skipped\?'true':'false'/);
});
test('manual camera placement button is explicitly labelled and describes user-selected audit points', async () => {
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 assert.match(html, /id="cameraPlaceHere" class="camera-save"[^>]*>● 01<\/button>/);
 assert.match(html, /Все 30 номеров — только метки/);
 assert.match(html, /id="cameraPlaceHere" class="camera-save"/);
 assert.match(html, /ПОЛНЫЙ АУДИТ · 30 КАМЕР/);
});
test('minimap projection uses the active playable-world bounds with uniform world X/Z scale', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 assert.match(engine, /function createMinimapProjection\(width,height,pad,bounds\)/);
 assert.match(engine, /getMapOverviewBounds\(\)/);
 assert.match(engine, /const projection=createMinimapProjection\(width,height,pad,bounds\)/);
 assert.match(engine, /px:x=>left\+\(x-minX\)\*scale/);
 assert.match(engine, /py:z=>top\+\(z-minZ\)\*scale/);
 assert.match(engine, /Draw only collision geometry from the active world/);
 assert.match(engine, /forwardDirection=cameraForwardOnMap\(\)/);
});
test('loading-screen fullscreen is bound before asynchronous engine/CDN loading begins', async () => {
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 const bootstrap = html.slice(html.indexOf('const loadingFullscreenButton'), html.indexOf('const loadScript=', html.indexOf('const loadingFullscreenButton')));
 assert.match(bootstrap, /loadingFullscreenButton\?\.addEventListener\('click'/);
 assert.match(bootstrap, /document\.documentElement\.requestFullscreen/);
 assert.ok(bootstrap.indexOf('addEventListener') < bootstrap.indexOf('requestFullscreen'));
 assert.ok(html.indexOf('const loadingFullscreenButton') < html.indexOf('await loadFirst'));
 assert.match(bootstrap, /fullscreenchange/);
});

test('player movement and minimap arrow share the camera world-forward vector', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /function cameraForwardOnMap\(\)/);
  assert.match(engine, /camera\.getDirection\(BABYLON\.Axis\.Z\)/);
  assert.match(engine, /ctx\.rotate\(minimapArrowCanvasAngle\(forward\)\)/);
  assert.match(engine, /forwardDirection=cameraForwardOnMap\(\),rightDirection=/);
});

test('reflection pass draws only merged static world batches, not animated actors or viewmodels', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /const isStaticBatch=name\.startsWith\('Wet Ground merged material '/);
  assert.match(map, /Wet Ground late static batch/);
  assert.match(map, /Wet Ground wall collision batch/);
  assert.match(map, /if\(!isStaticBatch\)return false/);
});

test('CT allies spawn outside the south biosecure wall and use its aligned entrance', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const core = await readFile(new URL('./engine-core.mjs', import.meta.url), 'utf8');
  assert.match(core, /CT: Object\.freeze\(\[\[-8,38\],\[-4,38\],\[0,39\],\[4,38\],\[8,38\],\[0,36\]\]\)/);
  assert.match(engine, /\[\[-8,38\],\[-5,36\],\[-2\.8,34\],\[-1\.2,32\],\[-1\.2,27\],\[-1\.2,23\]\]/);
});

test('CT parked sedan no longer intersects the biosecure exterior wall', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /makeSpawnCar\(label\+' parked rain-dark sedan',22\.0,at\(1\.8\)/);
  assert.doesNotMatch(map, /makeSpawnCar\(label\+' parked rain-dark sedan',8\.15/);
});

test('main street arcades stay on side lanes rather than the main avenue', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /const arcadeSites=\[\[-31,-16,'west'\],\[31,16,'east'\]\]/);
  assert.doesNotMatch(map, /const arcadeSites=\[\[-11,5/);
});

test('SOLO:WG launcher icon is based on the actual loading-screen cover, not the abstract S mark', async () => {
  const icon = await readFile(new URL('./icons/solo-wg.svg', import.meta.url), 'utf8');
  const manifest = await readFile(new URL('./manifest.webmanifest', import.meta.url), 'utf8');
  assert.match(icon, /\.\.\/assets\/solo-menu-cover\.jpeg/);
  assert.match(manifest, /"name": "SOLO:WG"/);
  assert.match(manifest, /"short_name": "SOLO:WG"/);
});


test('mobile wet reflections preserve texture resolution while reducing refresh work', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /new B\.Vector2\(mobile\?256:768,mobile\?256:768\)/);
  assert.match(map, /wetMirror\.refreshRate=mobile\?48:2/);
});


test('bot separation uses a wider formation radius to prevent doorway queues', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /if\(separation<1\.8\)/);
  assert.match(engine, /const strength=\(1\.8-separation\)\/1\.8/);
  assert.match(engine, /Math\.min\(2\.2,avoidLength\*2\.1\)\*dt/);
});

test('bot path failure counters reset after real movement progress', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /if\(progress>\.18\)\{[^}]*bot\.pathFailures=0;/);
});


test('mobile landscape report toolbar stays compact and clear of touch sticks and HUD', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /mobile-landscape-hud-fix/);
  assert.match(html, /orientation:landscape/);
  assert.ok(html.includes('#actions button{min-width:0;padding:4px 6px;font-size:8px'));
  assert.ok(html.includes('#minimap{top:48px;left:8px;width:92px;height:92px}'));
  assert.match(html, /aria-label="Отметить баг"/);
  assert.ok(engine.includes('screen.orientation?.unlock?.();'));
  assert.match(engine, /orientationchange/);
  assert.match(engine, /navigationUI:'hide'/);
  assert.match(engine, /fullscreenchange/);
});

test('cobblestone maps use mipmaps and anisotropic filtering to prevent oblique-angle aliasing', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.ok(map.includes("photographic irregular wet cobblestone albedo', {width:size,height:size}, scene, true, B.Texture.TRILINEAR_SAMPLINGMODE"));
  assert.ok(map.includes("cobblestone variable roughness map',{width:mobile?512:1024,height:mobile?512:1024},scene,true,B.Texture.TRILINEAR_SAMPLINGMODE"));
  assert.ok(map.includes("cobblestone micro normal',{width:normalSize,height:normalSize},scene,true,B.Texture.TRILINEAR_SAMPLINGMODE"));
  assert.ok(map.includes('cobbleTex.anisotropicFilteringLevel=mobile?8:16'));
  assert.ok(map.includes('normalTex.anisotropicFilteringLevel=mobile?8:16'));
});


test('mobile landscape report controls never occupy the movement-stick safe zone', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('mobile-report-controls-safezone-v2'));
  assert.ok(html.includes('#mapOverviewQuick{top:72px!important;right:8px!important;left:auto!important;bottom:auto!important'));
  assert.ok(html.includes('#mapOverviewStatus{top:101px!important;right:8px!important;left:auto!important;bottom:auto!important'));
  assert.ok(html.includes('#stick{left:22px!important;bottom:max(22px,env(safe-area-inset-bottom))!important'));
});
test('mobile START requests fullscreen and attempts landscape orientation', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const start = engine.slice(engine.indexOf('function start()'), engine.indexOf('function start()') + 2200);
  assert.ok(start.includes('document.documentElement.requestFullscreen'));
  assert.ok(start.includes("screen.orientation.lock('landscape')"));
  assert.ok(start.includes('refreshViewportAfterRotation()'));
});

test('mobile game requests landscape orientation after entering fullscreen and has no portrait-only HUD layout', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /screen\.orientation\.lock\('landscape'\)/);
  assert.doesNotMatch(engine, /screen\.orientation\?\.unlock\?\.\(\);\}catch\(error\)\{\}\s*;?refreshViewportAfterRotation/);
  assert.doesNotMatch(html, /orientation:\s*portrait/);
  assert.doesNotMatch(html, /@media\s*\([^)]*orientation:\s*portrait\)/);
});

test('WG 2.0 uses deterministic local pixel textures and builds before scene activation', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(map, /export async function buildWG2Map/);
  assert.match(map, /createImageData\(size,size\)/);
  assert.match(map, /putImageData\(image,0,0\)/);
  assert.match(map, /pixel albedo/);
  assert.doesNotMatch(map, /dl\.polyhaven\.org/);
  assert.match(engine, /await buildWG2Map\(B,scene,mobile,shadowGen\)/);
});

test('late map batching includes static parented props and reports how many source meshes were absorbed', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(map, /if\(mesh\.parent\|\|mesh\.material\.alpha/);
  assert.match(map, /lateMergedSourceMeshCount\+=parts\.length/);
  assert.match(map, /potentialZFightPairs/);
  assert.match(map, /potentialZFightPairCount/);
});

test('mobile rendering skips the expensive full-screen glow pass and waits for the HDR decision', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const glowLayer=mobile\?null:new B\.GlowLayer/);
  assert.match(engine, /await environmentReady/);
  assert.match(engine, /fallback-timeout/);
});

test('runtime diagnostics include complete texture inventory, duplicate URLs and load timing', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /duplicateTextureUrls/);
  assert.match(engine, /resourceAudit/);
  assert.match(engine, /scannedPbrLoad:window\.__SOLO_TEXTURE_AUDIT__/);
  assert.match(engine, /surfaceAudit:window\.__SOLO_MAP_STATS__\?\.surfaceAudit/);
});

test('engine boot is guarded so duplicate module imports cannot create a second scene', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /if\(!window\.__SOLO_BOOT_PROMISE__\)window\.__SOLO_BOOT_PROMISE__=boot\(\)/);
  assert.match(engine, /await buildWG2Map/);
});

test('player-provided screenshots are the visual review path; no capture mode is required', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.doesNotMatch(engine, /MAP_CAPTURE_MODE/);
  assert.doesNotMatch(engine, /__SOLO_CAPTURE_API__/);
  assert.match(engine, /2026-11-29-map-mode-realmodel1/);
});

test('small shop and spawn signs share one pre-baked atlas instead of individual dynamic textures', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /shared storefront and street-sign atlas/);
  assert.match(map, /const signAtlasLabels=\['GROCERY','CAFE','PHARMACY','REPAIRS','ПРОДУКТЫ','МАСТЕРСКАЯ','ПЕКАРНЯ','АТЕЛЬЕ','АПТЕКА','КАФЕ','ЦВЕТЫ','МАГАЗИН'\]/);
  assert.match(map, /signAtlasTexture\.clone\(\)/);
  assert.match(map, /texture\.uScale=\.25;texture\.vScale=\.25/);
  assert.match(map, /makeSignAtlasMaterial\(label/);
  assert.doesNotMatch(map, /new B\.DynamicTexture\('street sign '\+label/);
  assert.doesNotMatch(map, /new B\.DynamicTexture\('legible storefront sign '\+label/);
  assert.match(map, /signAtlas:\{gpuAtlasTextures:1,slots:signAtlasLabels\.length/);
});

test('gamepad input is polled every render frame and maps standard axes and buttons', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/function gamepadAxis\(value\)/);
 assert.match(engine,/function pollGamepadInput\(dt\)/);
 assert.match(engine,/navigator\.getGamepads\(\)/);
 assert.match(engine,/state\.gamepadMove\.x=read\(0\);state\.gamepadMove\.y=read\(1\)/);
 assert.match(engine,/state\.gamepadLook\.x=read\(2\);state\.gamepadLook\.y=read\(3\)/);
 assert.match(engine,/if\(rising\(2\)\)reload\(\)/);
 assert.doesNotMatch(engine,/if\(rising\(0\)\)selectWeapon/);
 assert.match(engine,/buttons\[7\].value/);
 assert.match(engine,/engine\.runRenderLoop\(\(\)=>\{[\s\S]*?pollGamepadInput\(dt\);\s*if\(state\.started&&state\.roundEnding\)\{\s*updatePlayer\(dt\);\s*\}else if\(state\.started\)\s*\{\s*updatePlayer\(dt\)/);
 assert.match(engine,/state\.gamepadMove\.y/);
 assert.match(engine,/gamepad-input-active/);
});

test('WG 2.0 bot mode is selectable, visible and gates bot AI at runtime', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(engine,/let BOT_SYSTEM_ENABLED=POISON_RIVER_STAGE1_MODE\?true:\(\(\)=>\{try\{return localStorage\.getItem\('solo_bots_enabled_v1'\)!=='false'\}catch\{return true\}\}\)\(\)/);
 assert.match(engine,/const BOT_VISUALS_ENABLED=true/);
 assert.match(engine,/async function setBotMode\(enabled\)/);
 assert.match(engine,/if\(state\.started\|\|state\.paused\|\|state\.playerDead\|\|MAP_EDIT_MODE\|\|POISON_RIVER_STAGE1_MODE\)return false/);
 assert.match(engine,/const locked=state\.started\|\|state\.paused\|\|state\.playerDead\|\|POISON_RIVER_STAGE1_MODE/);
 assert.match(engine,/function updateBotModeMenu\(\)/);
 assert.match(engine,/if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED\)\{[\s\S]*?humanBotAssets=await loadHumanBotAssets\(B,scene\);[\s\S]*?buildBots\(\)/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED\)\{updateBotMotion\(dt\);(?:updateAimAssist\(dt\);)?state\.aiAccumulator\+=dt;state\.roundTime-=dt;\}/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED&&!MAP_EDIT_MODE\)\{[\s\S]*?updateBotAI\(\)[\s\S]*?updateSpectatorCamera\(\)/);
 assert.match(engine,/botAIEnabled:BOT_SYSTEM_ENABLED/);
 assert.match(engine,/botVisualsEnabled:BOT_VISUALS_ENABLED/);
 assert.match(html,/id="botsOff"/);
 assert.match(html,/id="botsOn"/);
});
test('bot visual suppression preserves invisible pickable hitboxes and hides render meshes', () => {
 const body={isVisible:true,visibility:0,isPickable:true};
 const head={isVisible:true,visibility:0,isPickable:true};
 const bodyMesh={isVisible:true,visibility:1,isPickable:false,receiveShadows:true};
 const weaponMesh={isVisible:true,visibility:1,isPickable:false,receiveShadows:true};
 const result=configureBotVisuals([body,head,bodyMesh,weaponMesh],[body,head],false);
 assert.deepEqual(result,{visible:0,hidden:2});
 for(const hitbox of [body,head]){assert.equal(hitbox.isVisible,true);assert.equal(hitbox.visibility,0);assert.equal(hitbox.isPickable,true);}
 for(const mesh of [bodyMesh,weaponMesh]){assert.equal(mesh.isVisible,false);assert.equal(mesh.visibility,0);assert.equal(mesh.isPickable,false);assert.equal(mesh.receiveShadows,false);}
 const visible=configureBotVisuals([bodyMesh],[body,head],true);
 assert.deepEqual(visible,{visible:1,hidden:0});
 assert.equal(bodyMesh.isVisible,true);assert.equal(bodyMesh.visibility,1);
});

test('mobile portrait menu keeps modern buttons and a compact bottom-anchored card', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/button\{border:1px solid rgba\(139,184,190/);
 assert.match(html,/#start\{background:linear-gradient\(180deg,#278b91,#17616d\)/);
 assert.match(html,/#card\{width:100%;max-height:min\(72dvh,620px\)!important;overflow:hidden!important;overscroll-behavior:none/);
 assert.match(html,/#overlay\{align-items:flex-end;justify-content:center/);
});

test('mobile HUD uses the orange-lit translucent blue sticks and preserves stick hit areas', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/#stick\{border:1\.5px solid rgba\(255,145,48,.98\)!important;background:rgba\(112,151,173,.22\)!important/);
 assert.match(html,/#nub\{z-index:1;background:rgba\(139,174,194,.34\)/);
 assert.match(html,/#fire\{background:rgba\(91,126,148,.25\)!important/);
 assert.match(html,/--hud-orange:#ff861f/);
 assert.match(html,/width:118px;height:118px/);
 assert.match(html,/width:46px;height:46px/);
});
test('compact HUD has a single-line stat row, minimap above health and armor bars, and no top-left game title', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.doesNotMatch(html,/<div id="brand">/);
 assert.match(html,/#stats\{display:flex!important;flex-wrap:nowrap!important/);
 assert.match(html,/#minimap\{top:39px!important/);
 assert.match(html,/<div id="playerBars"/);
 assert.match(html,/<span>ЗДОРОВЬЕ<\/span>/);
 assert.match(html,/<span>БРОНЯ<\/span>/);
 assert.match(html,/id="hpFill"/);
 assert.match(html,/id="armorFill"/);
});
test('HUD v3 eye toggle opens the diagnostic tools panel without hiding its controls', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(html,/id="eyeToggle"/);
 assert.match(html,/id="logsQuick"/);
 assert.match(html,/id="issueQuick"/);
 assert.match(html,/id="fullScreen"/);
 assert.match(html,/id="pause"/);
 assert.doesNotMatch(html,/hud-clean/);
 assert.match(engine,/actions\.classList\.toggle\('open',open\)/);
});
test('HUD engine cache key invalidates the prior mobile page module', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html, /engine\.js\?v=[^'"]+/);
});

test('HUD v3 keeps the map report controls in the field tools panel', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/hud-clean/);
 assert.match(html,/data-menu-tab="logs"/);
 assert.match(html,/#mapOverviewQuick\{top:70px!important/);
 assert.match(html,/#mapOverviewStatus\{top:100px!important/);
 assert.match(engine,/\['mapOverviewQuick','logsQuick','issueQuick','cameraToolbarToggle','problemPointQuick','manualScreensQuick'\]/);
 assert.match(engine,/const cameraMode=\$\('cameraModeQuick'\);if\(cameraMode\)tools\.append\(cameraMode\)/);
 assert.match(html,/id="cameraModeQuick"/);
 assert.match(html, /engine\.js\?v=[^'"]+/);
});

test('orange joystick glow is a luminous underlayer visible through translucent blue-gray stick shells', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/#stick::before,#fire::before\{content:"";position:absolute;z-index:0/);
 assert.match(html,/radial-gradient\(circle,rgba\(255,151,48,.98\) 0%,rgba\(255,126,24,.84\)/);
 assert.match(html,/#stick,#fire\{isolation:isolate;overflow:hidden\}/);
 assert.match(html,/#nub\{z-index:1;background:rgba\(139,174,194,.34\)/);
 assert.match(html,/#fireNub\{z-index:1;background:rgba\(143,180,199,.32\)/);
 assert.match(html,/@keyframes hud-ember-pulse/);
 assert.match(html, /engine\.js\?v=[^'"]+/);
});


test('WG 2.0 restores the orange sunset sky, distant skyline and lower-corner touch controls', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 assert.match(html, /await import\('\.\/engine\.js\?v=[^']+'\)/);
 assert.ok(html.includes('#stick{position:absolute;left:22px;bottom:max(22px,env(safe-area-inset-bottom))'));
 assert.ok(html.includes('#fire{position:absolute;right:18px;bottom:max(24px,env(safe-area-inset-bottom))'));
 assert.ok(engine.includes('colorCurvesEnabled=!POISON_RIVER_MODE'));
 assert.ok(engine.includes('low orange setting sun'));
 assert.ok(engine.includes("wg2-map.mjs?v=wg2-city-backdrop-3d-20261129"));
 assert.ok(map.includes('const sunCenterX=512,sunCenterY=250,sunGlowRadius=142'));
 assert.ok(map.includes("skyGradient.addColorStop(.93,'#ffb36d')"));
 assert.ok(map.includes('drawCityLayer(476,3107'));
 assert.ok(map.includes('WG2 dusk sky dome'));
});

test('WG2 city continuation uses real 3D background geometry beyond the playable block', async () => {
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 assert.match(map,/WG2 3D surrounding city district building/);
 assert.match(map,/WG2 distant industrial warehouse/);
 assert.match(map,/const cityBackdropBuildingCount=cityBlocks\.length/);
 assert.match(map,/cityPanorama:true,cityBackdrop3D:true,cityBackdropBuildingCount/);
 assert.match(map,/CreateSphere\('WG2 dusk sky dome',\{diameter:260/);
 assert.match(map,/WG2 distant city lit window/);
});

// Keep the published sunset scene and touch-layout checks in the standard engine CI path.


test('surface grid removes overlapping road cells and cuts sidewalk crossings', () => {
 const roads=[{x:0,z:0,w:10,d:10,y:.03},{x:0,z:0,w:4,d:4,y:.04}];
 const roadCells=partitionSurfaceRects(roads);
 const area=roadCells.reduce((sum,c)=>sum+(c.x1-c.x0)*(c.z1-c.z0),0);
 assert.equal(area,100);
 assert.ok(roadCells.some(c=>c.x0<0&&c.x1>0&&c.z0<0&&c.z1>0&&c.y===.04));
 for(let i=0;i<roadCells.length;i++)for(let j=i+1;j<roadCells.length;j++){
  const a=roadCells[i],b=roadCells[j];
  assert.ok(Math.min(a.x1,b.x1)<=Math.max(a.x0,b.x0)+1e-8 || Math.min(a.z1,b.z1)<=Math.max(a.z0,b.z0)+1e-8);
 }
 const sidewalk=partitionSurfaceRects([{x:0,z:0,w:2,d:10,y:.07}],[{x:0,z:0,w:2,d:2,y:.03}]);
 assert.equal(sidewalk.reduce((sum,c)=>sum+(c.x1-c.x0)*(c.z1-c.z0),0),16);
});

test('mobile controls retain absolute lower-corner placement and orange glow', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/#stick,#fire\{isolation:isolate;overflow:hidden\}/);
 assert.doesNotMatch(html,/#stick,#fire\{position:relative/);
 assert.match(html,/#stick\{left:22px!important;bottom:max\(22px,env\(safe-area-inset-bottom\)\)!important\}/);
 assert.match(html,/#fire\{right:18px!important\}/);
 assert.match(html,/#stick::before,#fire::before/);
});

test('bot round reset preserves the model-derived floor offset', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/spawn:\{x,z\},floorOffset:human\.floorOffset/);
  assert.match(engine,/bot\.root\.position\.set\(bot\.spawn\.x,\(POISON_RIVER_MODE\?activeMapWalkHeight\(bot\.spawn\.x,bot\.spawn\.z\):0\)\+bot\.floorOffset,bot\.spawn\.z\)/);
});


test('bots do not walk in place when a wall blocks movement and CT lanes fit the portal', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/const actualMove=Math\.hypot\(resolved\.x-startX,resolved\.z-startZ\)/);
 assert.match(engine,/animateHumanBot\(bot\.rig,actualMove>\.02,bot\.speed>2\.7&&actualMove>\.02\)/);
 assert.match(engine,/if\(\(resolved\.blockedX\|\|resolved\.blockedZ\)&&avoidLength>\.001\)/);
 assert.match(engine,/\[-1\.2,32\],\[-1\.2,27\],\[-1\.2,23\]/);
 assert.match(engine,/\[1\.2,32\],\[1\.2,27\],\[1\.2,23\]/);
});


test('gamepad connection swaps touch controls for an on-screen control legend', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(html,/body\.gamepad-connected #touch\{display:none!important\}/);
 assert.match(html,/id="gamepadHint" hidden/);
 assert.match(engine,/function setGamepadHudActive\(active\)/);
 assert.match(engine,/pollGamepadInput\(dt\);\s*if\(state\.started&&state\.roundEnding\)\{\s*updatePlayer\(dt\);\s*\}else if\(state\.started\)/);
 assert.match(engine,/setGamepadHudActive\(true\)/);
 assert.match(engine,/setGamepadHudActive\(false\)/);
});

test('health and armor bars sit below the minimap and the map has no decorative text labels', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(html,/#playerBars\{top:160px;width:88px\}/);
 assert.match(html,/<span id="armorValue">0<\/span>/);
 assert.doesNotMatch(engine,/fillText\('(WET GROUND|BIOSECURE \/ SERVER|MAP)'/);
});


test('WG2 game excludes geometry editing but exposes the independent 30-camera QA tool', async () => {
   const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
   const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
   assert.match(engine, /let BOT_SYSTEM_ENABLED=/);
   assert.match(engine, /if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
   assert.match(engine, /if\(state\.started&&BOT_SYSTEM_ENABLED\)/);
   assert.match(engine, /botAssetsLoadSkipped:!humanBotAssets/);
   assert.match(engine, /const MAP_EDIT_MODE=false/);
   assert.doesNotMatch(html, /mapEditLaunch|mapEditorPanel/);
   assert.match(html, /id="cameraPlacementPanel"/);
   assert.match(html, /id="cameraToolbarToggle"/);
   assert.match(engine, /function initManualCameraTools\(\)/);
   assert.match(html, /engine\.js\?v=[^'"]+/);
   assert.doesNotMatch(html, /6 × 6 · 1 игрок/);
 });
test('WG2 rain materials prioritize visible puddles over broad asphalt glare', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /rain-polished asphalt','#27333d',\.42,\.025,\{coat:\.28/);
  assert.match(map, /standing rain water','#385366',\.055,\.035,\{coat:1/);
  assert.match(map, /waterGrad\.addColorStop\(\.5,'#526b7a'\)/);
  assert.match(map, /puddleMat\.bumpTexture\.level=mobile\?\.2:\.3/);
  assert.match(map, /sunCenterX=512,sunCenterY=250,sunGlowRadius=142/);
  assert.match(map, /drawCityLayer\(432/);
  assert.match(map, /smooth rounded body shell.*tessellation:32/);
  assert.match(map, /rounded roof cabin.*tessellation:28/);
  assert.match(map, /rounded tire.*tessellation:32/);
  assert.match(map, /rounded timber bench seat slat/);
  assert.match(map, /rounded timber bench back slat/);
});


test('first-person hands use articulated palms, segmented fingers and an opposing thumb grip', async () => {
 const weapon=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(weapon,/left anatomical palm/);
 assert.match(weapon,/right anatomical palm/);
 assert.match(weapon,/left proximal finger segment/);
 assert.match(weapon,/right distal finger segment/);
 assert.match(weapon,/opposing thumb/);
 assert.match(weapon,/rightArm\.position\.set\(\.26,-\.28,\.075\)/);
 assert.match(weapon,/leftWrist\.position\.set\(\.22,\.13,\.29\)/);
 assert.match(weapon,/armPart\('left forearm sleeve',leftElbow,\[0,0,0\],\[\.22,\.13,\.29\]/);
 assert.match(weapon,/const triggerCurl=knifeActive\?-.12\*slash:reloadActive\?\.16\*reloadWave:\.62/);
});
test('default rifle uses the accepted four-view MP5A3 R4 and keeps legacy M4 opt-in only', async () => {
 const weapon=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(weapon,/createMP5A3R4Meshes/);
 assert.match(weapon,/MP5A3 R4 in-game viewmodel/);
 assert.match(weapon,/get\('rifle'\)!=='legacy-m4-preview'/);
 assert.match(weapon,/mp5a3-r4-default/);
 assert.match(weapon,/mp5MagazinePivot/);
});
test('9mm pistol viewmodel has a detailed service frame, ejection port, grip texture and pistol reload pose', async () => {
 const weapon=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(weapon,/pistol polymer frame/);
 assert.match(weapon,/pistol ejection-port recess/);
 assert.match(weapon,/pistol barrel crown/);
 assert.match(weapon,/pistol slide-stop lever/);
 assert.match(weapon,/pistol grip stipple/);
 assert.match(weapon,/reloadWeapon==='pistol'\?-.82:-.58/);
 assert.match(weapon,/pistolSlide\.position\.z=Math\.max/);
});
test('camera position and heading markers are visible only while the manual camera panel is open', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const start=engine.indexOf('if(window.__SOLO_CAMERA_PANEL_OPEN__){\n    for(let index=0;index<manualCameraSlots.length');
 const end=engine.indexOf('  const x=px(camera.position.x)',start);
 assert.ok(start>=0&&end>start);
 const markers=engine.slice(start,end);
 assert.match(markers,/Math\.sin\(slot\.yaw\)/);
 assert.match(markers,/Math\.cos\(slot\.yaw\)/);
});


test('minimap heading arrow uses the world-to-canvas direction transform', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const core = await readFile(new URL('./engine-core.mjs', import.meta.url), 'utf8');
 assert.match(engine, /ctx\.rotate\(minimapArrowCanvasAngle\(forward\)\)/);
 assert.match(core, /return Math\.atan2\(x,-z\)/);
 assert.doesNotMatch(engine, /ctx\.rotate\(Math\.atan2\(forward\.x,forward\.z\)\)/);
});
test('manual camera slots are labels, not fixed 5x6 map zones', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const validation=engine.slice(engine.indexOf('function getManualCameraPlacementError'),engine.indexOf('function setManualCameraStatus'));
 assert.match(validation,/Number\(id\)<1/);
 assert.doesNotMatch(validation,/getMapOverviewBounds|bounds\.min|Math\.abs|1\.72/);
 const draw=engine.slice(engine.indexOf('function drawMinimap'),engine.indexOf('function gamepadAxis'));
 assert.doesNotMatch(draw,/cellW|cellD|column=index%5|row=Math\.floor/);
});
test('manual camera audit measures eye height above the actual support surface and cannot pass invalid views',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const capture=engine.slice(engine.indexOf('function getManualCameraSupport'),engine.indexOf('function setMapOverviewStatus'));
 assert.match(capture,/scene\.pickWithRay/);
 assert.match(capture,/slot\.y-support\.surfaceY/);
 assert.match(capture,/passed:insidePlayableMap&&eyeHeightValid/);
 assert.doesNotMatch(capture,/eyeHeightValid:Math\.abs\(slot\.y-1\.72\)/);
 assert.match(capture,/validEyeHeightViews/);
 assert.match(engine,/nominalPlayerEyeHeightMeters:1\.72/);
});
test('manual camera and problem marker data are isolated by the selected map',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/solo_manual_camera_layout_'\+MAP_SELECTION/);
 assert.match(engine,/solo_problem_points_'\+MAP_SELECTION/);
 assert.match(engine,/logs\/map-problem-points\/'\+MAP_SELECTION\+'\.json/);
 assert.match(engine,/map:MAP_SELECTION,mapLabel:ACTIVE_MAP_LABEL/);
 assert.match(engine,/anchor\.download=MAP_SELECTION\+'-manual-cameras-30\.json'/);
 assert.match(engine,/poisonRiverLayout/);
});
test('Poison River runtime and geometry imports bust stale browser caches',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const index=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const workbench=await readFile(new URL('./poison-river-workbench.html',import.meta.url),'utf8');
 const blueprint=await readFile(new URL('./poison-river-stage1-blueprint.mjs',import.meta.url),'utf8');
 assert.match(engine,/engine-core\.mjs\?v=20261201-ramp-arrow-escape-r2/);
 assert.match(engine,/poison-river-worldforge\.mjs\?v=worldforge-iteration-01-r53/);
 assert.match(engine,/state\.poisonExposureSeconds=0/);
 assert.match(engine,/player-toxic-water-damage/);
 assert.match(engine,/bot-toxic-water-damage/);
 assert.match(engine,/classifyBotHitZone/);
 assert.match(engine,/isBotMeshDescendant/);
 assert.match(engine,/updateAimAssist\(dt\)/);
 assert.match(engine,/faction:z<0\?'T':'CT'/);
 assert.match(engine,/headshot\?100:34/);
 assert.match(engine,/right mountain tunnel/);
 assert.match(index,/engine\.js\?v=20270102-ak74-fixed-mount-r3/);
 assert.match(workbench,/poison-river-worldforge\.mjs\?v=blueprint-iteration-01-r7&iteration=01/);
 assert.ok(blueprint.includes('logs/IMG_20261205_193101.jpg'),"the authoritative blueprint register must retain the user's topology reference");
 assert.match(blueprint,/role: 'topology-reference'/);
 assert.match(blueprint,/explicitOverride: true/);
 assert.match(blueprint,/role: 'primary-top-down-grid-plan'/);
 assert.match(workbench,/iteration=01/);
});
test('Stage 1 forest grounds spruce trunks and keeps trees visible near site edges',async()=>{
 const forest=await readFile(new URL('./poison-river-stage1-forest.mjs',import.meta.url),'utf8');
 assert.match(forest,/trunk\.position\.y=3\.9;trunk\.bakeCurrentTransformIntoVertices\(\)/);
 assert.match(forest,/L\.zoneDistance\(n,x,z\)<14/);
 assert.match(forest,/L\.zoneDistance\(n,x,z\)<16/);
 assert.match(forest,/placementClearance:\{spawn:14,site:16,trail:4\.8,river:9,sourceStream:5\}/);
 assert.match(forest,/woodlandDistribution:\{edgeBand:20,sideBoundary:58,endBoundary:118,randomScatter:\.07,minTreeSpacing:4\.2,rockScaleMin:\.75,rockScaleRange:1\.15\}/);
 assert.match(forest,/rankedTreeSamples/);
 assert.match(forest,/rankedRockSamples/);
});
test('Stage 1 installs exactly one flashlight and exposes its audit hook',async()=>{
 const runtime=await readFile(new URL('./poison-river-stage1-runtime.mjs',import.meta.url),'utf8');
 const environment=await readFile(new URL('./poison-river-stage1-environment.mjs',import.meta.url),'utf8');
 assert.match(runtime,/poison-river-stage1-environment\.mjs\?v=stage1-flashlight-wired-r4/);
 // A second call would stack two lights and two buttons, and the touch button would switch only one.
 assert.equal((runtime+environment).match(/(?<!function )setupTunnelAndFlashlight\(B,scene\)/g).length,1);
 assert.match(environment,/window\.__SOLO_FLASHLIGHT_AUDIT__=flashlightAudit/);
});
test('Stage 1 QA camera clears rotation quaternion before applying Euler view angles',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/camera\.rotationQuaternion=null;camera\.rotation\.set\(view\.pitch\|\|0,view\.yaw\|\|0,0\)/);
});
test('Stage 1 runtime entry imports the cache-busted forest/flashlight runtime module',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/poison-river-stage1-runtime\.mjs\?v=stage1-flashlight-wired-r11/);
});
test('Stage 1 forest audit reads canonical blockers and verifies real spatial render batches', async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const forest=await readFile(new URL('./poison-river-stage1-forest.mjs',import.meta.url),'utf8');
 assert.match(engine,/poisonRiverStage1Forest\?\.treeCollisionBoxes\?\.length\|\|scene\.metadata\?\.poisonRiverStage1\?\.forest\?\.treeCollisionBoxes\?\.length/);
 assert.match(engine,/soloCollisionBoxes\|\|\[\]\)\.filter\(box=>box\.name\?\.startsWith\('PR forest tree collider '\)\)\.length/);
 assert.match(forest,/renderTotals/);
 assert.match(forest,/treeInstances:/);
 assert.match(forest,/shrubInstances:/);
 assert.match(forest,/rockInstances:renderAudit\.filter\(m=>m\.kind\.startsWith\('low-poly-rock-'\)\)/);
 assert.match(forest,/visibleMeshes:/);
 assert.match(forest,/thinInstanceCount/);
});
test('Stage 1 flashlight exposes a runtime audit and removes it on scene disposal',async()=>{
 const environment=await readFile(new URL('./poison-river-stage1-environment.mjs',import.meta.url),'utf8');
 assert.match(environment,/window\.__SOLO_FLASHLIGHT_AUDIT__=flashlightAudit/);
 assert.match(environment,/includedMeshCount/);
 assert.match(environment,/tunnelMeshes/);
 assert.match(environment,/delete window\.__SOLO_FLASHLIGHT_AUDIT__/);
});
test('Stage 1 QA screenshots use Babylon RenderTarget instead of Chromium canvas capture',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const smoke=await readFile(new URL('../../tools/poison-river-main-runtime-smoke.mjs',import.meta.url),'utf8');
 assert.match(engine,/__SOLO_CAPTURE_QA_SCREENSHOT__/);
 assert.match(engine,/preserveDrawingBuffer:QA_MODE/);
 assert.match(engine,/canvas\.toDataURL\(type\)/);
 assert.match(smoke,/captureRuntimeScreenshot/);
 assert.doesNotMatch(smoke,/page\.screenshot\(/);
});
test('camera save records eye height and keeps the selected slot active for replacement', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const save=engine.slice(engine.indexOf('function saveCurrentManualCamera'),engine.indexOf('function skipManualCamera'));
 assert.match(save,/y=\+camera\.position\.y\.toFixed\(3\)/);
 assert.match(save,/getManualCameraPlacementError\(id,x,z,y\)/);
 assert.doesNotMatch(save,/selectedManualCameraId=next\+1/);
});
test('walking does not alter the weapon grip pose', async () => {
 const weapon=await readFile(new URL('./weapon-viewmodel.mjs',import.meta.url),'utf8');
 const start=weapon.indexOf('// Keep both hands locked to the weapon while walking');
 const end=weapon.indexOf('for(let i=0;i<4;i++){',start);
 const pose=weapon.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.doesNotMatch(pose,/moving|gait|crossGait|sideSway|sprintT/);
 assert.match(pose,/leftWrist\.rotation\.x=reloadActive/);
 assert.match(pose,/rightWrist\.rotation\.x=knifeActive/);
});
test('camera panel explains navigation, JSON export and the 30-view report', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/К ТОЧКЕ/);
 assert.match(html,/СКАЧАТЬ ТОЧКИ/);
 assert.match(html,/ФОТООТЧЁТ · 30/);
 assert.match(html,/одной срочной проблемы используй отдельную кнопку баг-отчёта/);
 assert.match(html,/camera-action-help/);
});


test('problem points are independent of manual cameras, numbered 1–5, and require a description', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
 const points = engine.slice(engine.indexOf("const PROBLEM_POINTS_KEY"), engine.indexOf("function createMinimapProjection"));
 assert.match(points, /Array\(5\)\.fill\(null\)/);
 assert.match(points, /findIndex\(p=>!p\)/);
 assert.match(points, /if\(!description\.trim\(\)\)/);
 assert.match(points, /x:\+camera\.position\.x/);
 assert.match(points, /y:\+camera\.position\.y/);
 assert.match(points, /z:\+camera\.position\.z/);
 assert.match(points, /yaw:\+camera\.rotation\.y/);
 assert.match(points, /pitch:\+camera\.rotation\.x/);
 assert.match(points, /PROBLEM_POINTS_PATH='logs\/map-problem-points\/active\.json'/);
 assert.match(points, /loadProblemPointsFromGitHub/);
  assert.match(points, /datedReportPath\('points',date/);
  assert.match(points, /type:'map-problem-point-event'/);
  assert.match(points, /uploadMapReportBatch\(files,token,'Update active map problem points/);
  assert.match(engine, /import \{ reportDateFolder, datedReportPath \} from '\.\/report-storage\.mjs'/);
 assert.match(points, /ПРИНЯТЬ И УДАЛИТЬ/);
 assert.match(engine, /initManualCameraTools\(\);initProblemPointTools\(\)/);
 assert.match(html, /id="problemPointQuick"/);
 assert.match(html, /ПРОБЛЕМНЫЕ ЗОНЫ · МАКСИМУМ 5/);
 assert.match(html, /#renderCanvas\{z-index:0!important\}/);
 assert.match(html, /#actions\{position:fixed!important;z-index:20!important;isolation:isolate!important;transform:translateZ\(0\);pointer-events:auto!important\}/);
});
test('problem point numbers are drawn on the minimap and do not depend on camera panel slots', async () => {
 const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
 const marker = engine.slice(engine.indexOf('function drawProblemPointMarkers'), engine.indexOf('function setProblemPointsStatus'));
 const minimap = engine.slice(engine.indexOf('function drawMinimap'), engine.indexOf('function gamepadAxis'));
 assert.match(marker, /ctx\.fillText\(String\(p\.id\),x,y\)/);
 assert.match(minimap, /drawProblemPointMarkers\(ctx,px,py\)/);
 assert.match(engine, /problemPoints\[p\.id-1\]=null/);
});
test('manual screenshot sharing is separate from bug reports and sends only user-selected images', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(html,/id="manualScreensQuick"/);
 assert.match(html,/id="manualScreensPanel"[^>]*hidden/);
 assert.match(html,/id="manualScreensInput" type="file" accept="image\/\*" multiple/);
 assert.match(html,/id="manualScreensSend" type="button" disabled/);
 assert.match(engine,/\$\('manualScreensQuick'\)\.addEventListener\('click',openManualScreensPanel\)/);
 assert.match(engine,/function handleManualScreensSelection/);
 assert.match(engine,/MANUAL_SCREEN_MAX_FILES=10/);
 assert.match(engine,/MANUAL_SCREEN_MAX_BYTES=30\*1024\*1024/);
 assert.match(engine,/async function sendManualScreenshots\(\)/);
 assert.match(engine,/uploadMapReportBatch\(batch,token,'Add user-selected screenshots '/);
 assert.match(engine,/type:'user-selected-screenshots'/);
 const manualSend=engine.slice(engine.indexOf('async function sendManualScreenshots'),engine.indexOf('function toggleGameplayRecording'));
 assert.ok(manualSend.length>0);
 assert.doesNotMatch(manualSend,/captureIssueScreenshot/);
});


test('daily mobile HUD, camera controls and grounded Poison River spawns are wired', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const hud=await readFile(new URL('./hud-v3.css',import.meta.url),'utf8');
 assert.match(engine,/if\(POISON_RIVER_STAGE1_MODE\)return getStage1Spawn\(team\)/);
 assert.match(engine,/const anchor=POISON_RIVER_SPEC\.spawnAnchors\[team\];const x=anchor\.x,z=anchor\.z;return\{x,z,y:activeMapWalkHeight\(x,z\)\}/);
 assert.match(engine,/const anchor=POISON_RIVER_SPEC\.spawnAnchors\[team\];const x=anchor\.x,z=anchor\.z;return\{x,z,y:activeMapWalkHeight\(x,z\)\}/);
 assert.doesNotMatch(engine,/z:59,y:5\.12/);
 assert.match(engine,/function installHudV3\(\)/);
 assert.match(engine,/installHudV3\(\)/);
 assert.match(engine,/event\.code==='KeyJ'/);
 assert.doesNotMatch(engine,/findIndex\(\(item,index\)=>index>=id&&item===null\)/);
 assert.match(html,/id="hudV3Top"/);
 assert.match(html,/id="hudV3Tools"/);
 assert.match(html,/id="weaponPrev"/);
 assert.match(html,/id="weaponNext"/);
 assert.match(html,/id="jumpButton"/);
 assert.match(html,/id="issueReportPanel"/);
 assert.match(hud,/#actions\.open\{display:grid!important\}/);
});


test('standalone map workbench loads Babylon UMD as a global and exposes the UV texture audit', async () => {
 const workbench=await readFile(new URL('./map-workbench.html',import.meta.url),'utf8');
 assert.match(workbench,/<script src="https:\/\/cdn\.babylonjs\.com\/babylon\.js"><\/script>/);
 assert.match(workbench,/const BABYLON=window\.BABYLON/);
 assert.match(workbench,/typeof BABYLON\?\.Engine!=='function'/);
 assert.doesNotMatch(workbench,/import \* as BABYLON from 'https:\/\/cdn\.babylonjs\.com\/babylon\.js'/);
 assert.match(workbench,/analyzeTextureOverlaps/);
});


test('HUD diagnostics toggle has a single owner and does not hide report controls',async()=>{
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/eye\.addEventListener\(['\"]click['\"],[^)]*hud-clean/);
 assert.match(engine,/actions\.classList\.toggle\('open',open\);eye\.setAttribute\('aria-pressed',String\(open\)\);eye\.setAttribute\('aria-label',open\?/);
});


test('2026-12-01 mobile report, camera panel, weapon strip and HUD regressions stay fixed', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const hud=await readFile(new URL('./hud-v3.css',import.meta.url),'utf8');
 assert.equal(engine.includes('state.performanceSamples.slice'),false);
 assert.ok(engine.includes('renderSamples:issuePerformanceRing.slice(-240)'));
 const goTo=engine.slice(engine.indexOf('function goToManualCamera'),engine.indexOf('function exportManualCameraSlots'));
 assert.ok(goTo.includes("const panel=$('cameraPlacementPanel');if(panel)panel.hidden=true;"));
 assert.ok(goTo.includes("window.__SOLO_CAMERA_PANEL_OPEN__=false"));
 assert.ok(engine.includes("weaponBar.hidden=true"));
 assert.ok(engine.includes("weaponBar.style.setProperty('display','none','important')"));
 assert.ok(engine.includes('activeMeshes:scene?.getActiveMeshes?.().length'));
 assert.ok(engine.includes('baselineBeforeCapture:baselinePerformanceSamples'));
 assert.ok(engine.includes('captureSamples:capturePerformanceSamples'));
 assert.ok(engine.includes('postCaptureSamples:postCapturePerformanceSamples'));
 assert.ok(engine.includes('captureDurationMs:+captureDurationMs.toFixed(1)'));
 assert.ok(engine.includes('lastP95'));
 assert.ok(html.includes('aria-label="Счёт команд и время раунда"'));
 assert.ok(html.includes('id="hudScoreT">0'));
 assert.ok(html.includes('id="hudScoreCT">0'));
 assert.ok(hud.includes('#weaponBar{display:none!important;visibility:hidden!important'));
 assert.ok(hud.includes('rgba(49,76,91,.67)'));
 assert.ok(hud.includes('rgba(28,48,60,.67)'));
 assert.match(html, /engine\.js\?v=[^'"]+/);
 assert.match(html, /hud-v3\.css\?v=[^'"]+/);
});


test('HUD repair r2 keeps the FPS rail, ammo counter and weapon controls in their approved positions', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const css = await readFile(new URL('./hud-v3.css', import.meta.url), 'utf8');
  assert.match(engine, /const eye=\$\('eyeToggle'\),fps=\$\('fps'\),full=\$\('fullScreen'\),pause=\$\('pause'\),ammo=\$\('ammo'\)/);
  assert.match(engine, /if\(eye\)tools\.append\(eye\);if\(ammo\)tools\.append\(ammo\)/);
  assert.match(css, /#hudV3Tools #fps\{grid-column:3;grid-row:1/);
  assert.match(css, /#hudV3Tools #fullScreen\{grid-column:1;grid-row:1\}/);
  assert.match(css, /#hudV3Tools #pause\{grid-column:2;grid-row:1\}/);
  assert.match(css, /#hudV3Tools #eyeToggle\{grid-column:3;grid-row:2/);
  assert.match(css, /#hudV3Tools #cameraModeQuick\{grid-column:1!important;grid-row:2!important/);
  assert.match(css, /#hudV3Tools #ammo\{\s*display:block!important;grid-column:3;grid-row:3;/);
  assert.match(css, /grid-template-columns:42px 30px 58px/);
  assert.match(css, /#hudV3Tools #fps\{[^}]*width:58px!important/);
  assert.match(css, /#overlay\{z-index:100000!important\}/);
  assert.match(css, /#hudV3Tools\{\s*position:fixed!important;\s*z-index:34!important/);
  assert.match(css, /#weaponPrev,#weaponNext\{\s*left:22px!important;\s*bottom:/);
  assert.match(css, /#weaponNext\{left:calc\(22px \+ 118px - 34px\)!important\}/);
  assert.match(html, /hud-v3\.css\?v=20261205-noclip-camera-r1/);
  assert.match(html, /engine\.js\?v=20270102-ak74-fixed-mount-r3/);
});


test('bot site-hold sectors are deterministic and distribute all six soldiers instead of stacking at one point', () => {
  for (const faction of ['T','CT']) {
    const routes = Array.from({length:6},(_,index)=>createSiteHoldRoute(faction,index+1,BOMB_SITE));
    const anchors = routes.map(route=>route[0]);
    assert.equal(new Set(anchors.map(point=>point.x+','+point.z)).size,6);
    assert.ok(routes.every(route=>route.length===3&&route.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.z))));
    assert.ok(anchors.every(point=>point.x>=-12&&point.x<=12&&point.z>=14&&point.z<=32));
    assert.equal(new Set(Array.from({length:6},(_,index)=>getBotTacticalRole(faction,index+1))).size,6);
  }
});

test('T and CT receive different site sectors and allied bot IDs map to stable roster slots', () => {
  for(let id=1;id<=6;id++){
    const t=createSiteHoldRoute('T',id,BOMB_SITE)[0];
    const ct=createSiteHoldRoute('CT',id,BOMB_SITE)[0];
    assert.notDeepEqual(t,ct);
  }
  assert.equal(getBotTacticalRole('T',7),getBotTacticalRole('T',1));
  assert.equal(getBotTacticalRole('CT',11),getBotTacticalRole('CT',5));
});

test('completed ingress routes transition both factions to role-specific site patrols', async () => {
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(engine,/role:getBotTacticalRole\(z<0\?'T':'CT',id\)/);
  assert.match(engine,/bot\.waypoints=createSiteHoldRoute\(bot\.faction,bot\.id,ACTIVE_BOMB_SITE\)/);
  assert.match(engine,/phase:'site-hold',role:bot\.role,anchor:bot\.waypoints\[0\]/);
  assert.doesNotMatch(engine,/bot\.waypoints=\[\[-4,20\],\[-4,26\],\[4,26\],\[4,20\]\]/);
});


test('bot combat plans create role-specific spacing and flanking decisions', () => {
  const position={x:0,z:0},target={x:0,z:24};
  const support=getBotCombatPlan('support',position,target,1);
  const anchor=getBotCombatPlan('west-anchor',position,target,1);
  const entryLeft=getBotCombatPlan('entry-left',position,target,1);
  const entryRight=getBotCombatPlan('entry-right',position,target,1);
  assert.equal(support.preferredDistance,18);
  assert.equal(anchor.preferredDistance,15);
  assert.equal(support.mode,'approach');
  assert.equal(getBotCombatPlan('west-anchor',{x:0,z:19},target,1).mode,'reposition');
  assert.ok(entryLeft.flankBias<0);
  assert.ok(entryRight.flankBias>0);
  assert.notDeepEqual(entryLeft.goal,entryRight.goal);
  assert.equal(getBotCombatPlan('entry-center',{x:0,z:12},target,1).mode,'engage');
});


test('UI acceptance enables the opt-in deterministic bot simulation hook',async()=>{
 const smoke=await readFile(new URL('../../tools/ui-smoke.mjs',import.meta.url),'utf8');
 assert.match(smoke,/index\.html\?qa=1/);
});

test('bot QA stepping is opt-in and exposes deterministic movement diagnostics', async () => {
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(engine,/const QA_MODE = new URLSearchParams\(location\.search\)\.get\('qa'\) === '1'/);
  assert.match(engine,/if\(QA_MODE\)\{[\s\S]*?window\.__SOLO_BOT_TEST_HOOK__/);
  assert.match(engine,/updateBotMotion\(dt\)/);
  assert.match(engine,/navPathLength:bot\.navPath\?\.length\|\|0/);
  assert.match(engine,/Math\.min\(240,Math\.floor\(Number\(steps\)\|\|1\)\)/);
  assert.match(engine,/simTime:fmt\(state\.simTime,2\),fps:state\.fps,lastUpdateMs/);
});


test('bot cover decisions require occlusion, reachability and deterministic scoring',()=>{
 const selected=chooseBotCoverPosition({position:{x:0,z:0},target:{x:0,z:12},candidates:[{id:'open',x:0,z:4},{id:'blocked-path',x:2,z:5},{id:'cover-west',x:-2,z:5},{id:'cover-east',x:2,z:5.5}],hasLineOfSight:p=>p.id==='open',isReachable:p=>p.id!=='blocked-path'});
 assert.equal(selected.id,'cover-west');assert.ok(selected.travelDistance>0);assert.equal(selected.targetDistance,Math.hypot(2,7));
});
test('runtime sends critically wounded bots to validated cover and retains a short last-seen target',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');assert.match(engine,/function findBotCoverPlan\(bot,target\)/);assert.match(engine,/bot\.health<=48&&now>=bot\.nextCoverScanAt/);assert.match(engine,/bot\.coverTarget&&now<bot\.coverUntil/);assert.match(engine,/hasBotLineOfSight\(new BABYLON\.Vector3\(point\.x,1\.48,point\.z\),targetAim\)/);assert.match(engine,/gameLogEvent\('bot-cover-selected'/);assert.match(engine,/bot\.combatState='cover'/);
});


test('squad suppression uses only recent allied damage reports and emits a bounded firing state',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/function damageBot\(bot,damage,credit=false,sourceId=null\)/);
 assert.match(engine,/bot\.lastThreatPosition=\{x:source\.root\.position\.x/);
 assert.match(engine,/damageBot\(bot,isBotHeadHit\(hit\.pickedMesh,bot\)\?Math\.max\(100,p\.damage\*2\):p\.damage,p\.ownerId==='player',p\.ownerId\)/);
 assert.match(engine,/selectSquadSuppressionTarget\(\{bot:/);
 assert.match(engine,/if\(!chosen&&!bot\.coverGoal\)/);
 assert.match(engine,/bot\.combatState='suppress'/);
 assert.match(engine,/gameLogEvent\('bot-suppressive-fire'/);
 assert.match(engine,/bot\.lastThreatPosition=null;bot\.lastThreatAt=0;bot\.lastThreatId=null/);
 const result=selectSquadSuppressionTarget({bot:{team:'ally',position:{x:0,z:0}},now:1000,teammates:[{id:2,team:'ally',alive:true,lastThreatAt:500,lastThreatPosition:{x:4,z:5},lastThreatId:8}]});
 assert.equal(result.threatId,8);
});


test('Legacy Poison River geometry stays covered but is no longer a selectable release map',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const map=await readFile(new URL('./poison-river-worldforge.mjs',import.meta.url),'utf8');
 assert.match(engine,/buildPoisonRiverMap/);
 assert.match(engine,/const POISON_RIVER_MODE=POISON_RIVER_STAGE1_MODE/);
 assert.match(engine,/samplePoisonRiverWalkHeight/);
 assert.match(engine,/jumpPadAt\(goal\.x,goal\.z\)/);
 assert.match(html,/data-map-choice="poison-river-stage1"/);
  assert.doesNotMatch(html,/data-map-choice="(?:city-v3|stable-wg2|poison-river)"/);
 assert.match(map,/molded plastic crossing container/);
 assert.match(map,/buildSweepGeometry/);
 assert.match(map,/PR molded plastic crossing container/);
});



test('Poison River matches the 5 Dec author drawing axes: CT/B above Z=0 and T/A below Z=0',async()=>{
 const {POISON_RIVER_SPEC}=await import('./poison-river-worldforge.mjs');
 assert.deepEqual(POISON_RIVER_SPEC.spawnAnchors,{T:{x:-45,z:-70,elevation:.2},CT:{x:45,z:70,elevation:.35}});
 assert.deepEqual([POISON_RIVER_SPEC.objectives.B.x,POISON_RIVER_SPEC.objectives.B.z],[-35,42]);
 assert.deepEqual([POISON_RIVER_SPEC.objectives.A.x,POISON_RIVER_SPEC.objectives.A.z],[35,-42]);
  assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.z<0&&POISON_RIVER_SPEC.objectives.A.z<0);
  assert.ok(POISON_RIVER_SPEC.spawnAnchors.T.z-POISON_RIVER_SPEC.spawnAnchors.T.x<0&&POISON_RIVER_SPEC.objectives.A.z-POISON_RIVER_SPEC.objectives.A.x<0);
  assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.z>0&&POISON_RIVER_SPEC.objectives.B.z>0);
  assert.ok(POISON_RIVER_SPEC.spawnAnchors.CT.z-POISON_RIVER_SPEC.spawnAnchors.CT.x>0&&POISON_RIVER_SPEC.objectives.B.z-POISON_RIVER_SPEC.objectives.B.x>0);
 assert.equal(POISON_RIVER_SPEC.mapRotationDegrees,0);
 assert.equal(POISON_RIVER_SPEC.orientation,'X-width-1000m_Y-length-2000m_Z-height');
 assert.equal(POISON_RIVER_SPEC.river.axis,'east-west');
 assert.equal(POISON_RIVER_SPEC.terrain.largeMountains,false);
 assert.equal(POISON_RIVER_SPEC.terrain.localTunnelBerm,4.2);
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>x.walkFloor),[0,0,0]);
 assert.deepEqual(POISON_RIVER_SPEC.crossings.map(x=>[x.x,x.z]),[[-58,0],[0,0],[58,0]]);
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/const anchor=POISON_RIVER_SPEC\.spawnAnchors\[team\]/);
 assert.match(engine,/poisonSlots\(playerTeam\)\.slice\(1,6\)/);
 assert.match(engine,/spawnRoute=POISON_RIVER_MODE\?\[\[x,z\],\.\.\.route\.slice\(1\)\]:route/);
 assert.match(engine,/getSelectedMapSpawn\(state\.playerTeam\)/);
});


test('Poison River runtime imports the authored jump-link graph used by navigation initialization',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const {POISON_RIVER_JUMP_LINKS,POISON_RIVER_JUMP_PLATFORMS}=await import('./poison-river-worldforge.mjs');
 const mapImport=engine.split('\\n').find(line=>line.includes("from './poison-river-worldforge.mjs?"));
 assert.ok(mapImport?.includes('POISON_RIVER_JUMP_LINKS'),'runtime must import the jump-link graph from the WorldForge Poison River map module');
 assert.match(engine,/jumpLinks:POISON_RIVER_STAGE1_MODE\?getStage1JumpRoute\(\)\.links:POISON_RIVER_JUMP_LINKS/);
 assert.equal(POISON_RIVER_JUMP_PLATFORMS.length,4);
 assert.equal(POISON_RIVER_JUMP_LINKS.length,5);
 assert.ok(mapImport?.includes('isPoisonRiverWalkableAt'),'runtime must import the Poison River walkability predicate');
 assert.match(engine,/return !POISON_RIVER_MODE\|\|\(POISON_RIVER_STAGE1_MODE\?isStage1Walkable\(x,z\):isPoisonRiverWalkableAt\(x,z\)\)/);
 assert.match(engine,/activeMapTunnelAt\(startX,startZ\)/);
 assert.equal(typeof (await import('./poison-river-worldforge.mjs')).isPoisonRiverWalkableAt,'function');
});



test('Stage 1 solid meshes stay pickable while tree trunks use compact collision AABBs',async()=>{
 const runtime=await readFile(new URL('./poison-river-stage1-runtime.mjs',import.meta.url),'utf8');
 const forest=await readFile(new URL('./poison-river-stage1-forest.mjs',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(runtime,/mesh\.isPickable=\(mesh\.checkCollisions&&!mesh\.metadata\?\.soloStage1ForestCollider\)\|\|projectileSolid\.test\(mesh\.name\)/);
 assert.match(runtime,/projectileSolid=\/PR \(\?:bridge \(\?:deck plank/);
 assert.match(runtime,/soloProjectileBlocker:true/);
 assert.match(forest,/treeCollisionBoxes=planTreeCollisionBoxes\(plan\.trees\)/);
 assert.match(forest,/export function planTreeCollisionBoxes\(trees\)/);
 assert.match(runtime,/scene\.metadata\.soloCollisionBoxes=\[\.\.\.meshCollisionBoxes,\.\.\.\(forest\?\.treeCollisionBoxes\|\|\[\]\)\]/);
 assert.match(engine,/scene\.metadata\?\.soloCollisionBoxes\|\|scene\.meshes\.filter/);
 assert.match(engine,/m\.metadata\?\.soloProjectileBlocker===true/);
 assert.match(engine,/stage1UnpickableColliderCount/);
 assert.match(engine,/poisonRiverStage1Forest\?\.treeCollisionBoxes\?\.length\|\|0/);
});

test('Claude Stage 1 is wired into the live game with one hostile bot and the authored AK-74 viewmodel',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const runtime=await import('./poison-river-stage1-runtime.mjs');
 const ak=await import('./ak74-asset.mjs');
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(engine,/POISON_RIVER_STAGE1_MODE\?buildPoisonRiverStage1Map/);
 assert.match(engine,/makeBot\(1,'enemy',spawn\.x,spawn\.z,route\);return/);
 assert.match(engine,/createAK74Viewmodel\(BABYLON,scene,camera\)/);
 const viewmodel=await readFile(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');
 assert.match(viewmodel,/assets\/ak74\/ak74-classic-01\.glb/);
 assert.match(viewmodel,/flash\.position\.set\(\.\.\.MUZZLE\)/);
 assert.match(engine,/AK-74 · 5\.45×39/);
 assert.match(engine,/POISON_RIVER_STAGE1_MODE\s*&&\s*team!=='CT'/);
 assert.match(engine,/tButton\.disabled=true/);
 assert.match(engine,/playerTeam:state\.playerTeam/);
 assert.match(engine,/ak74MeshCount:ak74Viewmodel/);
 assert.match(engine,/waypointCount:b\.waypoints\?\.length\|\|0/);
 assert.match(engine,/clearColor:\[fmt\(scene\.clearColor\?\.r,3\),fmt\(scene\.clearColor\?\.g,3\),fmt\(scene\.clearColor\?\.b,3\)\],fogMode:scene\.fogMode/);
 assert.match(engine,/renderFps:Math\.round\(engine\.getFps\?\.\(\)\|\|0\),engine:\{width:engine\.getRenderWidth\(\),height:engine\.getRenderHeight\(\),hardwareScaling:engine\.getHardwareScalingLevel\(\)\}/);
 assert.match(engine,/glInfo:engine\.getGlInfo\?\.\(\)\|\|null/);
 assert.equal(typeof runtime.buildPoisonRiverStage1Map,'function');
 const tSpawn=runtime.getStage1Spawn('T'),ctSpawn=runtime.getStage1Spawn('CT');
 assert.ok(Number.isFinite(tSpawn.x+tSpawn.y+tSpawn.z));
 assert.ok(Number.isFinite(ctSpawn.x+ctSpawn.y+ctSpawn.z));
 assert.ok(runtime.isStage1Walkable(tSpawn.x,tSpawn.z));
 assert.ok(runtime.isStage1Walkable(ctSpawn.x,ctSpawn.z));
 assert.ok(runtime.findStage1Route('T','CT',['bridge'])?.length>1);
 const jump=runtime.getStage1JumpRoute();assert.equal(jump.platforms.length,4);assert.equal(jump.links.length,5);assert.ok(runtime.findStage1JumpPadAt(jump.platforms[0].x,jump.platforms[0].z)>=0);
 assert.ok(runtime.isStage1WaterAt(runtime.getStage1WaterProbe().x,runtime.getStage1WaterProbe().z,runtime.getStage1WaterProbe().y));
 assert.equal(typeof ak.parseAK74Glb,'function');
 assert.match(html,/data-map-choice="poison-river-stage1"/);
});

test('City V3 always restores its minimap and publishes road/building features for the radar',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const city=await readFile(new URL('./wg2-city-v3.mjs',import.meta.url),'utf8');
 assert.match(engine,/CITY_V3_MODE\?true:s\.minimap!==false/);
 assert.match(engine,/scene\.metadata\?\.wg2\?\.minimapFeatures/);
 assert.match(city,/minimapMarkers:true/);
 assert.match(city,/kind:'road'/);
 assert.match(city,/kind:'building'/);
});


test('Poison River runtime validates the user blueprint before importing cartographer assets',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.ok(engine.indexOf('adaptWorldForgeNavigationForRuntime(manifest')<engine.indexOf('importWorldForgePlacedAssets(BABYLON,scene,manifest'));
 assert.match(engine,/worldforge-navigation-rejected/);
});


test('WorldForge Poison River has three distinct passages sharing height zero',async()=>{
 const map=await import('./poison-river-worldforge.mjs');
 for(const pad of map.POISON_RIVER_JUMP_PLATFORMS){
  assert.ok(Math.abs(map.samplePoisonRiverWalkHeight(pad.x,pad.z))<.001);
  assert.equal(map.isPoisonRiverWalkableAt(pad.x,pad.z),true);
  assert.equal(map.isPoisonRiverWaterAt(pad.x,pad.z,0),false);
 }
 const bridge={x:-58,z:0};
 assert.ok(Math.abs(map.samplePoisonRiverWalkHeight(bridge.x,bridge.z))<.02);
 assert.equal(map.isPoisonRiverWaterAt(bridge.x,bridge.z,0),false);
 const tunnel={x:58,z:0};
 assert.ok(Math.abs(map.samplePoisonRiverWalkHeight(tunnel.x,tunnel.z))<.02);
 assert.equal(map.isPoisonRiverTunnelAt(tunnel.x,tunnel.z),true);
 assert.equal(map.isPoisonRiverWaterAt(tunnel.x,tunnel.z,0),false);
 assert.equal(map.POISON_RIVER_SPEC.crossings.length,3);
});


test('bot AK-74 fixed right-hand mount and left support IK run after the skeletal pose',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.ok(engine.includes("import { attachBotAK74, poseBotSupportHand, syncBotAK74Grip }"));
 assert.ok(engine.includes("syncBotAK74Grip(BABYLON,botGripState);poseBotSupportHand(BABYLON,botGripState)"));
 assert.ok(engine.includes("root.onDisposeObservable.add(()=>scene.onBeforeRenderObservable.remove(gripSync))"));
});
