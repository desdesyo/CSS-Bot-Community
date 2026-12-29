/** Claude Stage 1 prototype adapter for the existing SOLO Babylon.js game scene. */
import * as L from './poison-river-layout.mjs';
import { buildTerrain, buildRiver } from './poison-river-stage1.mjs';
import { buildCrossings } from './poison-river-crossings.mjs';
import { buildTactics } from './poison-river-tactics-view.mjs';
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
export function findStage1Route(from,to,allow=['bridge','tunnel','cubes']){const route=T.findRoute(from,to,allow);return route?.points?.map(p=>[p.x,p.z])||null;}
export function buildPoisonRiverStage1Map(B,scene,mobile=false){
 if(!B?.MeshBuilder||!scene)throw new TypeError('Babylon.js scene is required for Poison River Stage 1');
 const root=new B.TransformNode('poison-river-stage1-world-root',scene),firstMesh=scene.meshes.length;
 const terrain=buildTerrain(B,scene,{step:mobile?1.15:.75,margin:12}),water=buildRiver(B,scene);
 buildCrossings(B,scene);buildTactics(B,scene,{overlay:false});
 const created=scene.meshes.slice(firstMesh),solid=/PR (?:bridge (?:rail post|upper handrail|lower handrail|longitudinal bearer|cross bearer|timber pile)|tunnel (?:side wall|portal pier|arched portal|inner concrete vault|mountain cap)|chemical cube (?:body|corner rib|front band|rear band|left band|right band|lid)|cover )/i;
 for(const mesh of created){mesh.parent=root;mesh.checkCollisions=solid.test(mesh.name);mesh.isPickable=false;if(mesh!==terrain&&mesh!==water)mesh.receiveShadows=!mobile;}
 root.metadata={mapId:POISON_RIVER_STAGE1_ID,source:'claude/poison-river-build',coordinateSystem:'Babylon XYZ; author plan mapped by poison-river-layout.mjs',meshCount:created.length};
 scene.metadata=scene.metadata||{};scene.metadata.poisonRiverStage1WorldRoot=root;
 scene.metadata.poisonRiverStage1={mapId:POISON_RIVER_STAGE1_ID,meshCount:created.length,terrain:terrain.name,water:water.name,spawnAnchors:{T:getStage1Spawn('T'),CT:getStage1Spawn('CT')},objectives:{A:getStage1Objective('A'),B:getStage1Objective('B')},routes:Object.keys(T.ROUTES)};
 return {...scene.metadata.poisonRiverStage1,ready:true};
}
