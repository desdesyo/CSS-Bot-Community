// Full gameplay, mobile HUD and surface-overlap regression suite.
import test from 'node:test';
// Regression coverage for the wet-asphalt carriageway / cobblestone sidewalk split.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { buildIssueLogAttachment } from './gameplay-log-session.mjs';
import { partitionSurfaceRects } from './surface-grid.mjs';
import { adaptiveScale, moveToward, createTeamRoster, cameraRelativeMovement, findPathAStar, TEAM_SPAWNS, BOMB_SITE, aimCandidateScore, getPlayerSpawn, advancePatrolIndex, selectNextLivingBot, configureBotVisuals, buildCollisionSpatialIndex, queryCollisionSpatialIndex } from './engine-core.mjs';

function hasVersionedEngineBootstrap(html) {
  return /import\(['"]\.\/engine\.js\?v=[^'"]+['"]\)/.test(html);
}
function hasVersionedLocalModule(source, modulePath) {
  return source.includes(`from '${modulePath}?v=`)
    || source.includes(`from "${modulePath}?v=`)
    || source.includes(`import('./${modulePath.replace(/^\.\//, '')}?v=`)
    || source.includes(`import("./${modulePath.replace(/^\.\//, '')}?v=`);
}



test('issue report keeps a bounded always-on diagnostic ring without requiring recording', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const issueEventRing=\[\],issueRuntimeErrors=\[\],issuePerformanceRing=\[\]/);
  assert.match(engine, /appendBoundedLog\(issueEventRing,event,120\)/);
  assert.match(engine, /appendBoundedLog\(issuePerformanceRing,[\s\S]*?,90\)/);
  assert.match(engine, /recentEvents:issueEventRing\.slice\(-100\)/);
  assert.match(engine, /runtimeErrors:issueRuntimeErrors\.slice\(-20\)/);
  assert.match(engine, /recentPerformance/);
  assert.match(engine, /installInputDiagnostics\(\);const playMode=\$\('modePlay'\),inspectMode=\$\('modeInspect'\);[\s\S]*?document\.querySelectorAll/);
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


test('issue diagnostics record touch movement and camera swipe deltas with throttling', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /gameLogEvent\('movement-stick'/);
  assert.match(engine, /gameLogEvent\('look-swipe'/);
  assert.match(engine, /lastStickTrace>120/);
  assert.match(engine, /lastLookTrace>120/);
  assert.match(engine, /gamepad-connected/);
  assert.match(engine, /build:'2026-11-30-wg2-mobile-gpu-diagnostics-r21'/);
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

test('mobile render scale is fixed at native CSS-pixel 1x and never blurs through adaptive downscaling', () => {
  assert.equal(adaptiveScale(55, .9, true), 1);
  assert.equal(adaptiveScale(12, .72, true), 1);
  assert.equal(adaptiveScale(250, 1, true), 1);
  assert.equal(adaptiveScale(12, 1, true), 1);
});
test('mobile engine starts and reports a fixed native CSS-pixel render target', async () => {
  const source=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(source,/const renderPixelRatio=1/);
  assert.match(source,/scale:1,/);
  assert.match(source,/resolutionPolicy:mobile\?'native-css-1x-fixed'/);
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
  assert.ok(TEAM_SPAWNS.CT.every(([x,z]) => x < -7.7 && x > -12.95 && z > 30), 'CT slots must remain on the west sidewalk forecourt');
  assert.deepEqual(getPlayerSpawn('CT'), {x:-10.3,z:37});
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
  assert.deepEqual(getPlayerSpawn('CT'), {x:-10.3,z:37});
  assert.deepEqual(getPlayerSpawn('T'), {x:10.3,z:-37});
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
  assert.match(engine, /const BOT_SYSTEM_ENABLED=false/);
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
  assert.match(weaponBar, /z-index:13/);
  assert.match(overlay, /z-index:20/);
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
  assert.match(engine, /function buildGameplayLogPayload\(\)/);
  assert.match(engine, /build:'2026-11-30-wg2-mobile-gpu-diagnostics-r21'/);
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
  assert.match(engine, /buildWG2Map\(B,scene,mobile,shadowGen,\(progress\)=>/);
  assert.match(engine, /MAP_EDIT_MODE=new URLSearchParams\(location\.search\)\.get\('mode'\)==='edit'/);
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

test('WG2 runtime globally disables bot assets, entities, movement and AI; map edit is an explicit mode', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /MAP_EDIT_MODE=new URLSearchParams\(location\.search\)\.get\('mode'\)==='edit'/);
  assert.match(engine, /const BOT_SYSTEM_ENABLED=false/);
  assert.match(engine, /if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
  assert.match(engine, /humanBotAssets=null;state\.bots\.length=0/);
  assert.match(engine, /if\(state\.started&&BOT_SYSTEM_ENABLED\)/);
  assert.match(engine, /if\(!MAP_EDIT_MODE\)\{[\s\S]*?updateBotAI\(\)/);
  assert.match(engine, /botAssetsLoadSkipped:!BOT_SYSTEM_ENABLED/);
  assert.match(engine, /botAIEnabled:BOT_SYSTEM_ENABLED/);
  assert.match(engine, /topDownCaptured:false,topDownUploaded:false,excludedByUser:true/);
  assert.match(engine, /botCameraViews:\{kind:'disabled-by-design'/);
  assert.match(html, /id="mapEditLaunch"/);
  assert.match(html, /id="mapEditorPanel"/);
  assert.match(html, /id="mapEditorTool"/);
  assert.match(html, /id="mapEditorPlace"/);
  assert.match(engine, /function initMapEditor\(\)/);
  assert.match(engine, /function createMapEditorObject\(record\)/);
  assert.match(engine, /function persistMapEditorObjects\(\)/);
  assert.match(engine, /function exportMapEditorObjects\(\)/);
  assert.match(engine, /localStorage\.setItem\(MAP_EDITOR_STORAGE_KEY/);
  assert.match(engine, /engine\.getRenderWidth\(\)\/Math\.max\(1,rect\.width\)/);
  assert.doesNotMatch(html, /6 × 6 · 1 игрок/);
});
test('latest WG2 photo report requirements are implemented in the active map source', async () => {
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 const docs=await readFile(new URL('../../docs/WG2_BASELINE_AND_AGENT_RULES.md',import.meta.url),'utf8');
 assert.match(map,/WG2 real water ripple albedo/);
 assert.match(map,/WG2 water micro-ripple normal/);
 assert.match(map,/edge=1\+\.19\*Math\.sin/);
 assert.match(map,/WG2 six-sided lantern glass globe/);
 assert.match(map,/carved arched window drip moulding/);
 assert.match(map,/carved stone door arch/);
 assert.match(map,/flat asphalt roof deck/);
  assert.match(map,/Detroit detached garage masonry shell/);
  assert.match(map,/Detroit rear service alley pavement/);
 assert.match(map,/WG2 Detroit cutout foliage leaf card/);
 assert.match(map,/WG2 individual rain-wet leaf atlas/);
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
  assert.match(map, /archPortal\('Detroit west service-alley stone arch'/);
  assert.match(map, /archPortal\('Detroit east service-alley stone arch'/);
  assert.match(map, /archPortals:archPortalCount/);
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


test('mobile rendering uses native CSS pixel ratio without MSAA or implicit DPR scaling', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const renderPixelRatio=1/);
  assert.match(engine, /function applyRenderScale\(\)\{if\(engine\)engine\.setHardwareScalingLevel\(1\/\(state\.scale\*renderPixelRatio\)\);\}/);
  assert.match(engine, /new B\.Engine\(canvas,false,\{preserveDrawingBuffer:false,stencil:false,antialias:false/);
  assert.match(engine, /state\.scale=next;applyRenderScale\(\)/);
});

test('experimental octree query is forced to safe baseline until visible-scene validation passes', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const REQUESTED_SCENE_INDEX_MODE=new URLSearchParams/);
  assert.match(engine, /const WG2_SCENE_INDEX_MODE='baseline'/);
  assert.doesNotMatch(engine, /createOrUpdateSelectionOctree/);
  assert.match(engine, /disabled-after-zero-active-mesh-regression/);
});

test('viewport synchronization is installed before asynchronous map construction', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const install = engine.indexOf("installEngineViewportSync();applyRenderScale();syncEngineViewport('engine-created')");
  const mapBuild = engine.indexOf('await buildWG2Map');
  assert.ok(install > 0 && mapBuild > install);
  assert.match(engine, /new ResizeObserver/);
  assert.match(engine, /stableFrames>=2/);
  assert.match(engine, /frames>=120/);
  assert.match(engine, /render-viewport-aspect-mismatch/);
});

test('optional HDR environment loading never blocks playable boot', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.doesNotMatch(engine, /await environmentReady/);
  assert.match(engine, /environment-ready/);
  assert.match(engine, /fallback-timeout/);
});

test('mobile GLB model imports use bounded parallel workers', async () => {
  const models = await readFile(new URL('./wg2-model-library.mjs', import.meta.url), 'utf8');
  assert.match(models, /const worker=async\(\)=>\{while\(true\)/);
  assert.match(models, /Promise\.all\(Array\.from\(\{length:Math\.min\(3,wanted\.length\)\}/);
  assert.match(models, /WG2 model import timed out after 10000 ms/);
});

test('mobile launch smoke test rejects blank world and render-target orientation mismatch', async () => {
  const smoke = await readFile(new URL('./launch-smoke.mjs', import.meta.url), 'utf8');
  assert.match(smoke, /worldActiveMeshes>0/);
  assert.match(smoke, /sceneProfile\?\.mode !== 'baseline'/);
  assert.match(smoke, /Math\.abs\(viewport\.cssAspect-viewport\.renderAspect\)>0\.08/);
  assert.match(smoke, /width: 915, height: 412/);
});

test('map report refuses to upload captures when the live world has no active geometry', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /Отчёт отменён: карта не отрисовывает мировые объекты/);
  assert.match(engine, /url\.length<12000/);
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
 assert.ok(weapon.includes("assets/wg2-models/assault-rifle/lod1.glb"));
 assert.ok(!weapon.includes("https://tevy.dev/models/assault-rifle/v1/"));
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

test('sun disc stays small and centered in the street-facing sky', async () => {
 const map=await readFile(new URL('./wet-ground-map.mjs',import.meta.url),'utf8');
 assert.match(map,/sunCenterX=512,sunCenterY=286,sunGlowRadius=58,sunDiscRadius=7/);
 assert.match(map,/arc\(sunCenterX,sunCenterY,sunDiscRadius/);
 assert.doesNotMatch(map,/arc\(760,286,35/);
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

test('Wet Ground bridge mouths are wide, visible, and have continuous road approaches', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /low pale stone bridge parapet/);
  assert.match(map, /north bridge road approach/);
  assert.match(map, /south bridge road approach/);
  assert.match(map, /\[\[-40\.5,25\],\[-10,4\],\[10,4\],\[40\.5,25\]\]/);
  assert.match(map, /barrier\.isVisible=true/);
  assert.doesNotMatch(map, /bridge side parapet',railX,\.72,0,\.32,\.82/);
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

test('Wet Ground central avenue continues over the canal on a real bridge', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /\[\[-20,'west'\],\[0,'main'\],\[20,'east'\]\]/);
  assert.match(map, /\[\[-40\.5,25\],\[-10,4\],\[10,4\],\[40\.5,25\]\]/);
  assert.match(map, /label\+' north bridge road approach'/);
  assert.match(map, /label\+' south bridge road approach'/);
  assert.match(map, /riverCrossings:\[-20,0,20\]/);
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


test('mobile scene batches late-authored static map details without dropping dynamic effects', async () => {
  const source = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(source, /lateStaticStart/);
  assert.match(source, /late static batch/);
  assert.match(source, /expanding rain impact ring/);
  assert.match(source, /wetMirror\.renderList=scene\.meshes\.filter/);
});
test('bot movement passes eye height to the collision solver', async () => {
  const source = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(source, /moveWithAabbCollisions\(\{x:startX,y:1\.72,z:startZ\}/);
});
test('spectator and timed round result UI exists in the shipped page', async () => {
  const source = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  for (const id of ['spectatorHud','spectatorLabel','spectatorPrev','spectatorNext','roundEnd','roundWinner','roundReason','roundCountdown']) assert.match(source, new RegExp('id="'+id+'"'));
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
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
  assert.ok(hasVersionedLocalModule(engine, './wg2-map.mjs'), 'WG2 map import must carry a cache version');
});



test('WG2 static architecture uses spatial batches and detailed city frontage geometry', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /staticBatchCellSize=36/);
  assert.match(map, /Math\.floor\(center\.x\/staticBatchCellSize\)/);
  assert.match(map, /Math\.floor\(center\.z\/staticBatchCellSize\)/);
  assert.match(map, /mesh\.freezeWorldMatrix\(\)/);
  assert.match(map, /cityApronTexture:true/);
  assert.match(map, /WG2 distant city projecting masonry corner pier/);
  assert.match(map, /WG2 industrial sawtooth roof monitor/);
});

test('30-view map report captures separate ground-level images and excludes the top-down overview', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /id="mapOverviewQuick"/);
  assert.match(html, /id="mapOverviewStatus"/);
  assert.match(html, /ОТПРАВИТЬ 30 СНИМКОВ/);
  assert.match(engine, /user explicitly excluded the top-down overview; no overhead capture is performed or uploaded/);
  assert.ok(html.includes('#mapOverviewQuick{position:fixed;left:12px;top:172px'));
  assert.ok(html.includes('#mapOverviewStatus{position:fixed;left:12px;top:214px'));
  assert.match(engine, /function setMapOverviewStatus\(/);
  assert.match(engine, /onProgress\(i\+1,points\.length\)/);
  assert.match(engine, /async function findMapReportCameraPosition\(/);
  assert.match(engine, /async function findMapReportCameraPose\(/);
  assert.match(engine, /mesh\.intersects\(ray,false\)/);
  assert.match(engine, /sideClearanceMeters:manualMode\?null:\+pose\.sideClearanceMeters\.toFixed\(1\)/);
  assert.match(engine, /function captureMapAreaContactSheet\(points,onProgress=\(\)=>\{\}\)/);
  assert.match(engine, /manualMode\?'user-approved-exact-camera-pose':'independent-ground-level-render-target'/);
  assert.match(engine, /manualMode\?'exact-saved-user-yaw-and-pitch':'world-aabb-and-triangle-raycast-8-direction-zone-locked'/);
  assert.match(engine, /create\(engine,viewCamera,\{width:960,height:540\},'image\/jpeg'\)/);
  assert.match(engine, /captureMetrics\.cameraPoseMs/);
  assert.match(engine, /captureMetrics\.screenshotMs/);
  assert.match(engine, /captureMetrics\.imageDecodeMs/);
  assert.match(engine, /captureExcludedFromGameplayRecording:true/);
  assert.match(engine, /expectedSnapshots:30,capturedSnapshots:contactSheet\.images\.length,skippedSnapshots:contactSheet\.skippedSnapshots,uploadedSnapshots:0/);
  assert.match(engine, /topDownCaptured:false,topDownUploaded:false,excludedByUser:true/);
  assert.match(engine, /uploadMapReportBatch\(batchFiles,token/);
  assert.match(engine, /uploadedSnapshots\+\+/);
  assert.match(engine, /const GAME_LOG_BRANCH='main'/);
  assert.match(engine, /atomic-git-commit/);
  assert.match(engine, /git\/blobs/);
  assert.match(engine, /report\.pipeline\.complete=true/);
  assert.match(engine, /mapAreaAtlas:.*individualImages:imageRecords/);
  const reportStart=engine.indexOf('async function submitMapOverviewReport(');
  const reportEnd=engine.indexOf('async function uploadIssueFile(',reportStart);
  const report=engine.slice(reportStart,reportEnd);
  assert.ok(reportStart>=0&&reportEnd>reportStart);
  assert.doesNotMatch(report,/captureMapOverviewScreenshot\(/);
  assert.doesNotMatch(report,/overviewPath/);
  assert.doesNotMatch(engine, /captureMapOverviewScreenshot/);
  assert.match(engine, /map-ground-level-visual-audit/);
  assert.ok(engine.includes("$('logsQuick').addEventListener('click',handleGameplayLogs)"));
  assert.doesNotMatch(report,/startGameplayLog\(\)/);
  assert.doesNotMatch(report,/gameplayLogPath/);
  assert.doesNotMatch(report,/gameLogRecording/);
  assert.ok(engine.includes('if(mapAuditCapturing)return;'));
  assert.match(engine, /Independent 30-view audit; gameplay logs are collected separately/);
  assert.match(engine, /topDownMapScreenshot:\{captured:false,format:'image\/png',path:null,error:mapCapture\.error,worldBounds:null\}/);
  assert.match(engine, /Top-down capture skipped in bug report to keep the live render loop responsive/);
  assert.match(engine, /function collectMapVisualAudit\(\)/);
  assert.match(engine, /materialUsage/);
  assert.match(engine, /type:'map-ground-level-visual-audit'/);
  assert.ok(engine.includes('modelAudit:window.__SOLO_WG2_AUDIT__||null'));
  assert.match(engine, /jsonPath='logs\/30\//);
  assert.match(engine, /atlasPath='logs\/30\//);
});

test('main menu presents two explicit vertically ordered game-mode choices', async () => {
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
  assert.match(html,/id="modeChoices"/);
  assert.match(html,/id="modePlay"/);
  assert.match(html,/id="modeInspect"/);
  assert.match(html,/#modeChoices\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html,/@media\(max-width:520px\)\{#modeChoices\{grid-template-columns:1fr/);
  assert.match(engine,/playMode\.setAttribute\('aria-pressed',String\(!MAP_EDIT_MODE\)\)/);
  assert.match(engine,/inspectMode\.setAttribute\('aria-pressed',String\(MAP_EDIT_MODE\)\)/);
  assert.match(engine,/function switchMenuMode\(editMode\)/);
});

test('soldier GLBs use module-relative URLs, a 90-second timeout and bounded two-at-a-time loading', async () => {
  const bots = await readFile(new URL('./human-bots.mjs', import.meta.url), 'utf8');
  assert.ok(bots.includes('new URL("./assets/", import.meta.url).href'));
  assert.ok(bots.includes('const ASSET_TIMEOUT_MS = 90000'));
  assert.ok(bots.includes('loadBatch(MODEL_FILES.map((file, index) => [index, file]), 2)'));
  assert.ok(bots.includes('Math.min(concurrency, entries.length)'));
  assert.ok(!bots.includes(')), 12000)'));
});

test('engine cache-busts the corrected soldier asset loader module', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('./human-bots.mjs?v=20261129-glb-fallback3'));
});


test('HTML loads the GLB-loader-fix engine module without stale mobile cache', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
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
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
  assert.ok(engine.includes('./human-bots.mjs?v=20261129-glb-fallback3'));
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
  assert.match(engine, /root\.position\.set\(x,human\.floorOffset,z\)/);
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
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
});

test('mobile thumb controls remain anchored to the lower corners', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /#stick\{left:22px!important;bottom:max\(22px,env\(safe-area-inset-bottom\)\)!important\}/);
  assert.match(html, /#fire\{right:18px!important\}/);
  assert.doesNotMatch(html, /#fire\{right:clamp\(76px/);
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
});

test('player movement and minimap arrow share the camera world-forward vector', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /function cameraForwardOnMap\(\)/);
  assert.match(engine, /camera\.getDirection\(BABYLON\.Axis\.Z\)/);
  assert.match(engine, /ctx\.rotate\(Math\.atan2\(forward\.x,-forward\.z\)\)/);
  assert.match(engine, /forwardDirection=cameraForwardOnMap\(\),rightDirection=/);
});

test('reflection pass draws only merged static world batches, not animated actors or viewmodels', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /const isStaticBatch=name\.startsWith\('Wet Ground merged material '/);
  assert.match(map, /Wet Ground late static batch/);
  assert.match(map, /Wet Ground wall collision batch/);
  assert.match(map, /if\(!isStaticBatch\)return false/);
});

test('wet asphalt carriageways and cobblestone pedestrian sidewalks use distinct materials', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /rain-darkened fine aggregate road asphalt/);
  assert.match(map, /main rain-darkened asphalt street',0,0,10\.4,82,\.025,asphalt/);
  assert.match(map, /raised irregular cobblestone pedestrian sidewalk',x,0,1\.35,82,\.07,cobble/);
  assert.match(map, /outer wet cobblestone pedestrian sidewalk',x,0,2\.1,82,\.07,cobble/);
  assert.match(map, /asphalt\.roughnessTexture=asphaltRough/);
  assert.match(map, /asphalt\.clearCoat\.intensity=mobile\?\.28:\.46/);
});

test('cobblestone floor UVs preserve world-scale stone proportions and avoid stretched plank-like roads', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /const tileSize=material===cobble\?2\.4:material===stone\?3\.2:0/);
  assert.match(map, /uv\[i\]\*=w\/tileSize;uv\[i\+1\]\*=d\/tileSize/);
  assert.match(map, /cobblestone_pavement channels independently/);
  assert.match(map, /cobbleTex\.uScale=1;cobbleTex\.vScale=1/);
});

test('CT allies spawn outside the south biosecure wall and use its aligned entrance', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const core = await readFile(new URL('./engine-core.mjs', import.meta.url), 'utf8');
  assert.match(core, /CT: Object\.freeze\(\[\[-11\.6,35\],\[-9,35\],\[-11\.6,37\],\[-9,37\],\[-10\.3,39\],\[-10\.3,37\]\]\)/);
  assert.match(core, /T: Object\.freeze\(\[\[9,-35\],\[11\.6,-35\],\[9,-37\],\[11\.6,-37\],\[10\.3,-39\],\[10\.3,-37\]\]\)/);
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
  assert.match(engine, /await buildWG2Map\(B,scene,mobile,shadowGen,\(progress\)=>/);
});

test('late map batching includes static parented props and reports how many source meshes were absorbed', async () => {
  const map = await readFile(new URL('./wet-ground-map.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(map, /if\(mesh\.parent\|\|mesh\.material\.alpha/);
  assert.match(map, /lateMergedSourceMeshCount\+=parts\.length/);
  assert.match(map, /potentialZFightPairs/);
  assert.match(map, /potentialZFightPairCount/);
});

test('mobile rendering skips the expensive full-screen glow pass and never blocks boot on optional HDR', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const glowLayer=mobile\?null:new B\.GlowLayer/);
  assert.doesNotMatch(engine, /await environmentReady/);
  assert.match(engine, /environment-ready/);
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
  assert.match(engine, /2026-11-30-wg2-mobile-gpu-diagnostics-r21/);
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
 assert.match(engine,/if\(rising\(0\)\)selectWeapon\('rifle'/);
 assert.match(engine,/buttons\[7\].value/);
 assert.match(engine,/pollGamepadInput\(dt\);\s*if\(state\.started\)\s*\{\s*updatePlayer\(dt\)/);
 assert.match(engine,/state\.gamepadMove\.y/);
 assert.match(engine,/gamepad-input-active/);
});

test('WG 2.0 fully disables bot assets, entities, movement, AI and spectator gameplay', async () => {
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/const BOT_SYSTEM_ENABLED=false/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED\)\{[\s\S]*?humanBotAssets=await loadHumanBotAssets\(B,scene\);[\s\S]*?buildBots\(\)/);
 assert.match(engine,/if\(!BOT_SYSTEM_ENABLED\)\{[\s\S]*?humanBotAssets=null;state\.bots\.length=0;[\s\S]*?aiDisabled:true/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED\)\{updateBotMotion\(dt\);state\.aiAccumulator\+=dt;state\.roundTime-=dt;\}/);
 assert.match(engine,/if\(BOT_SYSTEM_ENABLED\)\{[\s\S]*?updateBotAI\(\)[\s\S]*?updateSpectatorCamera\(\)/);
 assert.match(engine,/activeBotCount:state\.bots\.length,botModelsLoaded:!!humanBotAssets,botAssetsLoadSkipped:!BOT_SYSTEM_ENABLED,botAIEnabled:BOT_SYSTEM_ENABLED/);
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

test('mobile menu uses modern cool-toned buttons and a taller scrollable card', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/button\{border:1px solid rgba\(139,184,190/);
 assert.match(html,/#start\{background:linear-gradient\(180deg,#278b91,#17616d\)/);
 assert.match(html,/#card\{max-height:min\(82dvh,760px\)!important/);
 assert.match(html,/#overlay\{align-items:center!important/);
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
test('graffiti-eye toggle hides diagnostic controls but keeps fullscreen and pause available', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/id="eyeToggle"/);
 assert.match(html,/body\.hud-clean #logsQuick/);
 assert.match(html,/body\.hud-clean #issueQuick/);
 assert.match(html,/body\.hud-clean #mapOverviewQuick/);
 assert.match(html,/id="fullScreen"/);
 assert.match(html,/id="pause"/);
 assert.match(html,/classList\.toggle\('hud-clean'\)/);
});
test('HUD engine cache key invalidates the prior mobile page module', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
});

test('diagnostics eye also hides recording menu and quality overlay, with map report below action row', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/body\.hud-clean #quality/);
 assert.match(html,/body\.hud-clean #pane-logs/);
 assert.match(html,/data-menu-tab="logs"/);
 assert.match(html,/#mapOverviewQuick\{top:70px!important/);
 assert.match(html,/#mapOverviewStatus\{top:100px!important/);
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
});

test('orange joystick glow is a luminous underlayer visible through translucent blue-gray stick shells', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/#stick::before,#fire::before\{content:"";position:absolute;z-index:0/);
 assert.match(html,/radial-gradient\(circle,rgba\(255,151,48,.98\) 0%,rgba\(255,126,24,.84\)/);
 assert.match(html,/#stick,#fire\{isolation:isolate;overflow:hidden\}/);
 assert.match(html,/#nub\{z-index:1;background:rgba\(139,174,194,.34\)/);
 assert.match(html,/#fireNub\{z-index:1;background:rgba\(143,180,199,.32\)/);
 assert.match(html,/@keyframes hud-ember-pulse/);
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
});


test('WG 2.0 restores the orange sunset sky, distant skyline and lower-corner touch controls', async () => {
 const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
 assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
 assert.ok(html.includes('#stick{position:absolute;left:22px;bottom:max(22px,env(safe-area-inset-bottom))'));
 assert.ok(html.includes('#fire{position:absolute;right:18px;bottom:max(24px,env(safe-area-inset-bottom))'));
 assert.ok(engine.includes('colorCurvesEnabled=true'));
 assert.ok(engine.includes('low orange setting sun'));
 assert.ok(hasVersionedLocalModule(engine, './wg2-map.mjs'), 'WG2 map import must carry a cache version');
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
 assert.match(map,/cityPanorama:true,cityBackdrop3D:true,[\s\S]*?cityBackdropBuildingCount/);
 assert.match(map,/CreateSphere\('WG2 dusk sky dome',\{diameter:260/);
 assert.match(map,/WG2 distant city lit window/);
});


test('WG2 Detroit deployment slots are on covered sidewalk forecourts, never in the road lane', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  const core=await readFile(new URL('./engine-core.mjs',import.meta.url),'utf8');
  assert.match(core,/T: Object\.freeze\(\[\[9,-35\],\[11\.6,-35\],\[9,-37\],\[11\.6,-37\],\[10\.3,-39\],\[10\.3,-37\]\]\)/);
  assert.match(core,/CT: Object\.freeze\(\[\[-11\.6,35\],\[-9,35\],\[-11\.6,37\],\[-9,37\],\[-10\.3,39\],\[-10\.3,37\]\]\)/);
  assert.match(map,/covered deployment forecourt/);
  assert.match(map,/\['CT',-1,37\],\['T',1,-37\]/);
  assert.match(map,/forecourt canopy roof/);
  assert.match(map,/brick planter screen/);
});
test('WG2 removes unexplained road arcs and identifies the Detroit riverfront backdrop', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(map,/WG2 rain impact ripple/);
  assert.match(map,/Detroit Renaissance Center-inspired glass tower/);
  assert.match(map,/Detroit Penobscot-inspired Art Deco tower/);
  assert.match(map,/Detroit Guardian-inspired masonry tower/);
  assert.match(map,/detroitSkyline:true/);
  assert.match(map,/puddleRippleMode:'animated-normal-map'/);
});

// Keep the published sunset scene and touch-layout checks in the standard engine CI path.


test('road and sidewalk surfaces are partitioned without overlapping texture layers', async () => {
 const map=await readFile(new URL('./wet-ground-map.mjs',import.meta.url),'utf8');
 assert.match(map,/partitionSurfaceRects/);
 assert.match(map,/Wet Ground unified asphalt road network/);
 assert.match(map,/Wet Ground unified cobblestone sidewalk network/);
 assert.match(map,/buildSurfaceMesh\('Wet Ground unified cobblestone sidewalk network',sidewalkRects,cobble,asphaltRects/);
 assert.match(map,/surfaceAudit:\{horizontalSurfaceCount/);
});

test('cobblestone albedo, roughness and normal maps share the same stone grid', async () => {
 const map=await readFile(new URL('./wet-ground-map.mjs',import.meta.url),'utf8');
 assert.match(map,/const cobbleRows=mobile\?26:42,cobbleCols=mobile\?18:28/);
 assert.match(map,/const rows=cobbleRows,cols=cobbleCols/);
 assert.match(map,/roughRows=cobbleRows,roughCols=cobbleCols/);
 assert.match(map,/normalRows=cobbleRows,normalCols=cobbleCols/);
 assert.match(map,/let normalSeed=/);
 assert.doesNotMatch(map,/loadScannedPbr\(cobble,/);
});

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
 assert.match(engine,/bot\.root\.position\.set\(bot\.spawn\.x,bot\.floorOffset,bot\.spawn\.z\)/);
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
 assert.match(engine,/pollGamepadInput\(dt\);\s*if\(state\.started\)/);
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


test('WG2 runtime is bot-free and exposes a dedicated map-authoring route', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /const BOT_SYSTEM_ENABLED=false/);
  assert.match(engine, /if\(!BOT_SYSTEM_ENABLED\)\{state\.bots\.length=0;return;\}/);
  assert.match(engine, /if\(MAP_EDIT_MODE\)return;/);
  assert.match(engine, /if\(state\.started&&BOT_SYSTEM_ENABLED\)/);
  assert.match(engine, /botAssetsLoadSkipped:!BOT_SYSTEM_ENABLED/);
  assert.match(html, /id="mapEditLaunch"/);
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
  assert.doesNotMatch(html, /6 × 6 · 1 игрок/);
});

test('WG2 rain materials prioritize visible puddles over broad asphalt glare', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /rain-polished asphalt','#27333d',\.42,\.025,\{coat:\.28/);
  assert.match(map, /standing rain water','#385366',\.055,\.035,\{coat:1/);
  assert.match(map, /waterGrad\.addColorStop\(\.5,'#849eac'\)/);
  assert.match(map, /puddleMat\.bumpTexture\.level=mobile\?\.42:\.58/);
  assert.match(map, /sunCenterX=512,sunCenterY=250,sunGlowRadius=142/);
  assert.match(map, /drawCityLayer\(432/);
  assert.match(map, /smooth rounded body shell.*tessellation:32/);
  assert.match(map, /rounded roof cabin.*tessellation:28/);
  assert.match(map, /rounded tire.*tessellation:32/);
  assert.match(map, /rounded timber bench seat slat/);
  assert.match(map, /rounded timber bench back slat/);
});


test('WG2 standing water stays visibly distinct and has animated micro-ripple normals', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /waterGrad\.addColorStop\(\.5,'#849eac'\)/);
  assert.match(map, /Math\.sin\(x\*\.16\+Math\.sin\(y\*\.052\)\*1\.9\)\*\.17/);
  assert.match(map, /puddleMat\.bumpTexture\.level=mobile\?\.42:\.58/);
  assert.match(map, /waterFlow=\(waterFlow\+dt\*\.06\)%1/);
  assert.match(map, /puddleRippleMode:'animated-normal-map'/);
});

test('WG2 Detroit trees use imported CC0 Beech and Aspen GLB models', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  assert.match(map,/european_beech/);
  assert.match(map,/aspen/);
  assert.match(map,/treeFoliageMode:'tevy-european-beech-aspen-glb'/);
  assert.match(map,/importedTrees:importedTreeCount/);
});
test('WG2 Detroit utility poles use imported transformer pole GLBs', async () => {
  const map=await readFile(new URL('./wg2-map.mjs',import.meta.url),'utf8');
  assert.match(map,/Detroit pole transformer canister/);
  assert.match(map,/Detroit primary utility crossarm/);
  assert.match(map,/Detroit glazed porcelain insulator/);
  assert.match(map,/transformer_utility_pole/);
  assert.match(map,/importedUtilityPoles:importedPoleCount/);
  assert.match(map,/utilityPoleDetail:'tevy-transformer-utility-pole-glb'/);
});


test('WG2 boot exposes loading stages and a visible stall warning', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(html, /id="loadMonitor"/);
  assert.match(html, /id="loadFill"/);
  assert.match(html, /id="loadDetail"/);
  assert.match(engine, /stalled>=20/);
  assert.match(engine, /progress\.index/);
  assert.match(engine, /stopLoadMonitor\('ready'\)/);
});


test('WG2 11:15 visual fixes remove floating facade overlays and join the backdrop to a continuous city apron', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  const library = await readFile(new URL('./wg2-model-library.mjs', import.meta.url), 'utf8');
  assert.match(map, /WG2 continuous rain-dark foundation',0,0,250,250/);
  assert.match(map, /WG2 outer city east-west connector/);
  assert.match(map, /WG2 outer city north-south connector/);
  assert.match(map, /x:side\*90/);
  assert.match(map, /x\+side\*\.98/);
  assert.match(map, /z\+wheelZ\+\.405/);
  assert.match(map, /z:side\*90/);
  assert.doesNotMatch(map, /WG2 imported Poly Haven Detroit/);
  assert.doesNotMatch(map, /WG2 imported industrial roller shutter/);
  assert.doesNotMatch(library, /modular_urban_apartments_facade/);
  assert.doesNotMatch(library, /modular_factory_facade/);
  assert.doesNotMatch(library, /rollershutter_window_03/);
});

test('WG2 mobile profile avoids planar reflection and batches static tubes', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(map, /if\(B\.MirrorTexture&&!mobile\)/);
  assert.match(map, /staticMeshes\.push\(q\);return q;/);
  assert.match(map, /mobile\?36:360/);
  assert.match(engine, /antialias:false/);
  assert.match(engine, /const renderPixelRatio=1/);
  assert.match(engine, /shadowGen=mobile\?null:new B\.ShadowGenerator\(2048,sun\)/);
  assert.match(engine, /fogColor=new B\.Color3\(\.25,\.18,\.15\)/);
});


test('WG2 report snapshots use playable movement bounds instead of the oversized decorative city foundation', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const pipeline = await readFile(new URL('./map-report-pipeline.mjs', import.meta.url), 'utf8');
  assert.match(engine, /source:'playable-movement-bounds'/);
  assert.match(engine, /minX:-51,maxX:51,minZ:-40,maxZ:40/);
  assert.doesNotMatch(engine, /Wet Ground district foundation/);
  assert.match(pipeline, /column\+\.5/);
});

test('WG2 fullscreen control is available from the initial loading screen and UI buttons are compact but touch-friendly', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const fullscreenAt = html.indexOf('<button id="startFullscreen"');
  const loadAt = html.indexOf('<p id="loadState">');
  assert.ok(fullscreenAt > 0 && fullscreenAt < loadAt, 'fullscreen button must appear before loading status');
  assert.match(html, /#menuUtility\{display:flex/);
  assert.match(html, /#cameraToolbarToggle\{min-height:36px!important/);
  assert.match(html, /\.camera-toolbar-controls button\{min-height:38px!important/);
  assert.match(html, /@media\(pointer:coarse\)[\s\S]*?#cameraToolbarToggle\{min-height:40px!important/);
  assert.match(html, /#menuButtons\{gap:6px/);
  assert.doesNotMatch(html, /<div id="menuButtons"><button id="startFullscreen"/);
});

test('WG2 gold fullscreen control is visible and functional before district construction finishes', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const buttonAt = html.indexOf('id="startFullscreen"');
  const bootstrapAt = html.indexOf("import('./engine.js?v=");
  assert.ok(buttonAt > 0 && buttonAt < bootstrapAt, 'fullscreen control must exist before engine import');
  assert.match(html, /#card\{position:relative\}/);
  assert.match(html, /#menuUtility\{position:absolute;top:9px;right:9px/);
  assert.match(html, /#startFullscreen\{font-family:system-ui,sans-serif;font-size:28px/);
  assert.match(html, /id="startFullscreen"[^>]*>⛶<\/button>/);
  assert.match(html, /button\.addEventListener\('click',async\(\)=>\{try\{/);
  assert.match(html, /fullscreenchange/);
  assert.match(html, /#overlay\.is-loading #menuUtility\{display:flex!important/);
  assert.doesNotMatch(engine, /\$\('startFullscreen'\)\.addEventListener/);
  assert.match(engine, /\$\('fullScreen'\)\.addEventListener\('click',toggleFullscreen\)/);
});

test('WG2 loading screen contains real line breaks, not visible backslash-n text', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /\\n/);
  assert.match(html, /<p id="loadState">[\s\S]*?<div id="loadMonitor"/);
  assert.match(html, /#loadState\{font-size:12px;margin:8px 0\}\s*#loadMonitor/);
});


test('WG2 screenshot bounds fall back safely when a stale or incomplete engine cache passes invalid values', async () => {
  const pipeline = await readFile(new URL('./map-report-pipeline.mjs', import.meta.url), 'utf8');
  assert.match(pipeline, /safe-playable-bounds-fallback/);
  assert.match(pipeline, /PLAYABLE_REPORT_BOUNDS/);
  assert.match(pipeline, /bounds=resolveMapSnapshotBounds\(bounds\)/);
  const { buildMapSnapshotGrid, validateMapSnapshotPoints } = await import('./map-report-pipeline.mjs');
  const points = buildMapSnapshotGrid(undefined);
  assert.equal(points.length, 30);
  assert.equal(validateMapSnapshotPoints(points, null), true);
  assert.ok(points.every(p => p.x >= -51 && p.x <= 51 && p.z >= -40 && p.z <= 40));
});

test('WG2 puddle shorelines have larger multi-frequency asymmetry, not smooth oval discs', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(map, /tessellation:mobile\?64:96/);
  assert.match(map, /\.19\*Math\.sin\(a\*2\+phase\)/);
  assert.match(map, /\.105\*Math\.sin\(a\*5-phase\*\.7\)/);
  assert.match(engine, /editor natural broken shoreline water patch/);
  assert.match(engine, /\.19\*Math\.sin\(a\*2\+\.8\)/);
});

test('WG2 loading assets are cache-busted after fixing the visible literal slash-n artifact', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.ok(hasVersionedEngineBootstrap(html), 'HTML must load a versioned engine entrypoint');
  assert.ok(hasVersionedLocalModule(engine, './wg2-map.mjs'), 'WG2 map import must carry a cache version');
  assert.doesNotMatch(html, /\\\\n/);
});

test('WG2.1 camera capture is cell-locked and fails closed when no valid street view exists', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const pipeline = await readFile(new URL('./map-report-pipeline.mjs', import.meta.url), 'utf8');
  assert.match(engine, /getMapSnapshotZoneBounds/);
  assert.match(engine, /for\(const radius of \[2\.5,5,7\.5,10,11\.5\]\)/);
  assert.match(engine, /safe street-facing pose in zone|no-safe-street-facing-pose-in-zone/);
  assert.match(engine, /pose\.positionClear\|\|!pose\.accepted/);
  assert.match(engine, /heightAboveGround:manualMode\?null:1\.72/);
  assert.match(pipeline, /SNAPSHOT_COLUMNS=5,SNAPSHOT_ROWS=6/);
  assert.match(pipeline, /candidate\.positionClear===false/);
  assert.match(pipeline, /minForwardMeters=14,minSideMeters=1\.2/);
});
test('WG2.1 street geometry contains passable service alley arches and dimensional shopfronts', async () => {
  const map = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');
  assert.match(map, /archPortal\('Detroit west service-alley stone arch'/);
  assert.match(map, /archPortal\('Detroit east service-alley stone arch'/);
  assert.match(map, /archPortals:archPortalCount/);
  assert.match(map, /recessed shop entrance door/);
  assert.match(map, /upper window recessed shadow/);
  assert.match(map, /rooftop HVAC housing/);
});

test('WG2.1 camera framing validates the full street-view cone and LOD-hidden props',async()=>{
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/measureMapReportViewConeClearance/);
 assert.match(engine,/viewConeClearanceMeters<10/);
 assert.match(engine,/isMapReportCaptureOccluder/);
 assert.match(engine,/WG2 imported source /);
 assert.match(engine,/minViewConeClearanceMeters:10/);
});


test('WG2 manual camera layout provides advisory zones, free placement and numbered persistent minimap markers', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(engine, /MANUAL_CAMERA_STORAGE_KEY='solo_wg2_manual_camera_layout_v1'/);
  assert.match(engine, /function createAdvisoryCameraZones\(/);
  assert.match(engine, /function saveCurrentManualCamera\(/);
  assert.match(engine, /function skipManualCamera\(/);
  assert.match(engine, /function goToManualCamera\(/);
  assert.match(engine, /manualCameraSlots\.map\(\(slot,index\)=>slot\?\{id:index\+1,\.\.\.slot\}:null\)/);
  assert.match(engine, /ctx\.fillText\(String\(index\+1\),sx,sy/);
  assert.match(engine, /if\(!slot\|\|slot\.skipped\)continue/);
  assert.match(html, /id="cameraPlaceHere"/);
  assert.match(html, /id="cameraToolbarToggle"/);
  assert.match(html, /id="cameraToolbarControls" class="camera-toolbar-controls" hidden/);
  assert.match(html, /id="cameraStepLeft"/);
  assert.match(html, /id="cameraStepRight"/);
  assert.match(html, /class="camera-launch-arrow"/);
  assert.match(engine, /selectedManualCameraId=Math\.max\(1,selectedManualCameraId-1\)/);
  assert.match(engine, /selectedManualCameraId=Math\.min\(30,selectedManualCameraId\+1\)/);
  assert.match(engine, /numberButton\.textContent=String\(selectedManualCameraId\)\.padStart\(2,'0'\)/);
  assert.match(engine, /заменить точку и направление/);
  assert.match(html, /id="cameraPlacementSelect"/);
  assert.match(html, /id="cameraSkip"/);
  assert.match(html, /id="cameraGoTo"/);
  assert.match(html, /Зелёные круги — только ориентиры/);
});


test('WG2 manual camera reports use exact user poses and never apply advisory-zone rejection', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /function readManualCameraLayoutForCapture\(/);
  assert.match(engine, /initMapEditor\(\);if\(!MAP_EDIT_MODE\)restoreManualCameraSlots\(\)/);
  assert.match(engine, /if\(MAP_EDIT_MODE\)\{\s*const zonePoints=/);
  assert.match(engine, /if\(!manualMode\)validateMapSnapshotPoints\(points,getMapOverviewBounds\(\)\)/);
  assert.match(engine, /viewCamera\.rotation\.set\(pitch,yaw,0\)/);
  assert.match(engine, /user-approved-exact-camera-pose/);
  assert.match(engine, /user-skipped-slot/);
  assert.match(engine, /zoneValidation:'not-applied-user-selected-camera-positions-and-directions'/);
  assert.match(engine, /Сначала установи или пропусти номера камер/);
});

test('mobile performance reports include draw calls, render targets and the real render target size', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /drawCalls:sceneInstrumentation\?\.drawCallsCounter\?\.current\?\?null/);
  assert.match(engine, /renderTargetsMs:sceneInstrumentation\?\.renderTargetsRenderTimeCounter\?\.current\?\?null/);
  assert.match(engine, /renderWidth:engine\?\.getRenderWidth\?\.\(\)\?\?null/);
  assert.match(engine, /targetFrameMs:mobile\?25:16\.7/);
  assert.match(engine, /gpuTimerAvailable:gpuFrameTimeMs!==null/);
});


test('30-view capture is excluded from gameplay FPS sampling and adaptive render scaling', async () => {
  const engine = await readFile(new URL('./engine.js', import.meta.url), 'utf8');
  assert.match(engine, /const gameplayPerformanceBeforeCapture=\{\.\.\.collectPerformanceAudit\(\),samplePhase:'pre-30-view-capture',captureExcluded:true\}/);
  assert.match(engine, /performanceAudit:gameplayPerformanceBeforeCapture/);
  assert.match(engine, /if\(mapAuditCapturing\)\{\s*const captureFrameMs=/);
  assert.match(engine, /state\.frameSamples\.push\(frameTime\);state\.performanceSamples\.push/);
  assert.match(engine, /mapAuditFrameSampleCount\+\+/);
  assert.match(engine, /mapAuditCapturing=false;state\.frameSamples\.length=0;state\.performanceSamples\.length=0/);
  assert.match(engine, /activeTriangles:Math\.floor\(activeIndices\/3\)/);
  assert.match(engine, /activeMaterialFeatures/);
  assert.match(engine, /gpuTextureCount:a\.gpuTextureCount/);
});
