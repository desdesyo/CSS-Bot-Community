/** Claude Stage 1 prototype adapter for the existing SOLO Babylon.js game scene. */
import * as L from './poison-river-layout.mjs?v=stage1-mountain-r5';
import { buildTerrain, buildRiver, buildSourceStream, buildOvercastSky } from './poison-river-stage1.mjs?v=stage1-autumn-r6';
import { buildCrossings } from './poison-river-crossings.mjs?v=stage1-mountain-r5';
import { buildTactics } from './poison-river-tactics-view.mjs';
import { applyNaturalGround } from './poison-river-ground.mjs?v=stage1-autumn-r6';
import { buildBackdrop } from './poison-river-backdrop.mjs';
import { buildBuildings } from './poison-river-buildings-view.mjs';
import { buildStage1Forest } from './poison-river-stage1-forest.mjs?v=stage1-forest-visibility-r5';
import { buildStage1Environment, setupTunnelAndFlashlight } from './poison-river-stage1-environment.mjs?v=stage1-flashlight-audit-r3';
import { installStage1Ambience } from './poison-river-stage1-audio.mjs?v=stage1-audio-lifecycle-r1';
import { buildStage1StoryProps } from './poison-river-stage1-story-props.mjs';
import { batchStage1Map, drawGroundLast } from './poison-river-batching.mjs';
import * as T from './poison-river-tactics.mjs';
export const POISON_RIVER_STAGE1_ID='poison-river-stage1';
const zoneCenter=(name)=>{const z=L.ZONES[name];return L.planToWorld((z.u0+z.u1)/2,(z.v0+z.v1)/2);};
export function getStage1Spawn(team){if(team!=='T'&&team!=='CT')throw new TypeError('Stage 1 spawn team must be T or CT');const p=zoneCenter(team);return Object.freeze({x:p.x,z:p.z,y:L.walkHeight(p.x,p.z),yaw:team==='CT'?Math.PI:0});}
export function getStage1Objective(name){if(name!=='A'&&name!=='B')throw new TypeError('Stage 1 objective must be A or B');const p=zoneCenter(name);return Object.freeze({x:p.x,z:p.z,radius:9});}
export const sampleStage1WalkHeight=(x,z)=>L.walkHeight(x,z);
export const isStage1Walkable=(x,z)=>L.isWalkableAt(x,z);
export const isStage1ChannelAt=(x,z)=>x<L.RIVER.endX&&Math.abs(z-L.riverCentreZ(x))<L.riverHalfWidth(x);
export const isStage1WaterAt=(x,z,footY=0)=>L.isToxicWater(x,z,footY);
export const isStage1TunnelAt=(x,z)=>L.inTunnelCut(x,z,-.1);
export function getStage1JumpRoute(){const c=L.CROSSINGS.cubes,x=L.planToWorld(c.u,1000).x,platforms=[...L.CUBES].sort((a,b)=>a.z-b.z).map(p=>({...p,halfWidth:p.size/2,halfDepth:p.size/2})),start={x,z:c.z0-.5},end={x,z:c.z1+.5},nodes=[start,...platforms,end];return{start,end,platforms,links:nodes.slice(1).map((p,i)=>[nodes[i],p])};}
export function findStage1JumpPadAt(x,z,margin=.35){if(!Number.isFinite(x+z))return -1;return L.CUBES.findIndex(p=>Math.abs(x-p.x)<=Math.max(.05,p.size/2-margin)&&Math.abs(z-p.z)<=Math.max(.05,p.size/2-margin));}
export function getStage1WaterProbe(){const x=0,z=L.riverCentreZ(0);return{x,z,y:L.walkHeight(x,z)};}
export function getStage1BridgeRoute(){const c=L.CROSSINGS.bridge,x=L.planToWorld(c.u,1000).x;return{from:{x,z:c.z0-2},to:{x,z:c.z1+2}};}
export function getStage1TunnelRoute(){const c=L.CROSSINGS.tunnel,x=L.planToWorld(c.u,1000).x;return{from:{x,z:c.z0-2},to:{x,z:c.z1+2}};}
export function findStage1Route(from,to,allow=['bridge','tunnel','cubes']){const route=T.findRoute(from,to,allow);return route?.points?.map(p=>[p.x,p.z])||null;}
export function buildPoisonRiverStage1Map(B,scene,mobile=false){
 if(!B?.MeshBuilder||!scene)throw new TypeError('Babylon.js scene is required for Poison River Stage 1');
 const sky=buildOvercastSky(B,scene,mobile);
 const root=new B.TransformNode('poison-river-stage1-world-root',scene),firstMesh=scene.meshes.length;
 const terrain=buildTerrain(B,scene,{step:mobile?1.15:.75,margin:12}),water=buildRiver(B,scene),sourceStream=buildSourceStream(B,scene);
 buildCrossings(B,scene);buildTactics(B,scene,{overlay:false});
 buildBuildings(B,scene,{A:L.ELEVATIONS.A,B:L.ELEVATIONS.B});
 buildBackdrop(B,scene);
 applyNaturalGround(B,scene,terrain,mobile);
 const forest=buildStage1Forest(B,scene,mobile);
 const storyProps=buildStage1StoryProps(B,scene,mobile);
 const created=scene.meshes.slice(firstMesh),solid=/PR (?:bridge (?:rail post|upper handrail|lower handrail|longitudinal bearer|cross bearer|timber pile)|tunnel (?:side wall|portal pier)|chemical cube (?:body|corner rib|front band|rear band|left band|right band|lid)|cover |building collider |T damaged arrival pickup (?:lower chassis|cabin shell)|CT assault preparation van (?:lower chassis|cabin shell)|T evidence equipment crate .* body|CT assault equipment crate .* body|T evidence briefing table top|T checkpoint concrete footing|forest tree collider|forest rock collider)/i;
 const projectileSolid=/PR (?:bridge (?:deck plank|end threshold|rail post|upper handrail|lower handrail|longitudinal bearer|cross bearer|timber pile)|tunnel (?:walk floor|side wall|portal pier|inner concrete vault|earth-covered crown|arched portal|portal footing)|chemical cube (?:body|corner rib|front band|rear band|left band|right band|lid|filler ring|filler cap)|cover |building collider |forest rock collider)/i;
 for(const mesh of created){mesh.parent=root;mesh.checkCollisions=solid.test(mesh.name);mesh.isPickable=(mesh.checkCollisions&&!mesh.metadata?.soloStage1ForestCollider)||projectileSolid.test(mesh.name);if(mesh.isPickable)mesh.metadata={...(mesh.metadata||{}),soloProjectileBlocker:true};if(mesh!==terrain&&mesh!==water)mesh.receiveShadows=!mobile;}
 storyProps.collisionProxyCount=created.filter(m=>m.checkCollisions&&/PR (?:T damaged arrival pickup|CT assault preparation van|T evidence equipment crate|CT assault equipment crate|T evidence briefing table top|T checkpoint concrete footing)/i.test(m.name)).length;
 // Snapshot visible collision meshes once; forest trunk blockers stay as data, not hundreds of invisible scene meshes.
 scene.metadata=scene.metadata||{};
 const meshCollisionBoxes=scene.meshes.filter(m=>m&&m.checkCollisions&&m.isEnabled()&&m.isVisible).map(m=>{
  m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;
  return{name:m.name,minX:b.minimumWorld.x,maxX:b.maximumWorld.x,minY:b.minimumWorld.y,maxY:b.maximumWorld.y,minZ:b.minimumWorld.z,maxZ:b.maximumWorld.z};
 });
 scene.metadata.soloCollisionBoxes=[...meshCollisionBoxes,...(forest?.treeCollisionBoxes||[])];
 for(const mesh of created)mesh.freezeWorldMatrix?.();
 const batching=batchStage1Map(B,scene,created,root);drawGroundLast(B,scene);
 const environment=buildStage1Environment(B,scene,mobile);
 const tunnelLighting=environment?setupTunnelAndFlashlight(B,scene):null;
 const ambience=installStage1Ambience(scene);
 root.metadata={mapId:POISON_RIVER_STAGE1_ID,source:'claude/poison-river-build',coordinateSystem:'Babylon XYZ; author plan mapped by poison-river-layout.mjs',meshCount:created.length,batching,forestCollisionBoxes:forest?.treeCollisionBoxes||[],forestColliderCount:forest?.treeCollisionBoxes?.length||0};
 // Keep the forest audit attached to the live world root as well as the map summary.
 // Runtime QA reads the same collision source used by the movement solver.
 scene.metadata.poisonRiverStage1Forest=forest;
 scene.metadata.poisonRiverStage1WorldRoot=root;
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiverStage1WorldRoot=root;
 scene.metadata.poisonRiverStage1={mapId:POISON_RIVER_STAGE1_ID,meshCount:created.length,terrain:terrain.name,water:water.name,sky:sky.style,environment,tunnelLighting,ambience,sourceStream,forest,storyProps,spawnAnchors:{T:getStage1Spawn('T'),CT:getStage1Spawn('CT')},objectives:{A:getStage1Objective('A'),B:getStage1Objective('B')},routes:Object.keys(T.ROUTES)};
 return {...scene.metadata.poisonRiverStage1,ready:true};
}
