import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs?v=winding-r2';
import { mapRagdollBones, fromTo, refreshChain, rotateBone, worldPosition } from './bot-ragdoll.mjs?v=20270102-fall-r3';

const AK74_ASSET='./assets/ak74/ak74-classic-01.glb?v=modeler-v1';
const sceneCache=new WeakMap();
const rotateForward=p=>({x:p[2],y:p[1],z:-p[0]});
const bounds=positions=>{
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3)for(let axis=0;axis<3;axis++){
    min[axis]=Math.min(min[axis],positions[i+axis]);
    max[axis]=Math.max(max[axis],positions[i+axis]);
  }
  return{min,max};
};
function partPoint(part,atMinX=false,atMaxX=false){
  const b=bounds(part.positions);
  return[atMinX?b.min[0]:atMaxX?b.max[0]:(b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,(b.min[2]+b.max[2])/2];
}
async function loadSceneAsset(B,scene){
  let promise=sceneCache.get(scene);
  if(!promise){
    promise=fetch(new URL(AK74_ASSET,import.meta.url)).then(response=>{
      if(!response.ok)throw new Error('AK-74 GLB HTTP '+response.status);
      return response.arrayBuffer();
    }).then(buffer=>{
      const parts=parseAK74Glb(buffer);
      const grip=parts.find(part=>part.name==='pistol_grip');
      const muzzle=parts.find(part=>part.name==='muzzle_brake');
      const handguard=parts.find(part=>part.name==='lower_handguard');
      if(!grip||!muzzle||!handguard)throw new Error('AK-74 GLB is missing the grip, handguard or muzzle anchor');
      const merged=new Map();
      for(const part of parts){
        const key=ak74PartGroup(part.name)+'|'+(part.metal?'metal':'matte');
        let data=merged.get(key);
        if(!data)merged.set(key,data={positions:[],normals:[],colors:[],indices:[]});
        const first=data.positions.length/3;
        data.positions.push(...part.positions);data.normals.push(...part.normals);data.colors.push(...part.colors);
        for(const index of part.indices)data.indices.push(first+index);
      }
      return{merged,gripPoint:partPoint(grip),muzzlePoint:partPoint(muzzle,true),supportHandPoint:partPoint(handguard,false,true)};
    }).catch(error=>{sceneCache.delete(scene);throw error;});
    sceneCache.set(scene,promise);
  }
  return promise;
}

/** Adds the same Modeler GLB used by the player's AK-74 to one bot's hand holder. */
export async function attachBotAK74(B,scene,holder,id){
  if(!B?.Mesh||!B?.VertexData||!holder)throw new TypeError('Babylon scene and bot weapon holder are required');
  const asset=await loadSceneAsset(B,scene);
  const root=new B.TransformNode('bot-ak74-'+id,scene);
  root.parent=holder;root.rotation.y=Math.PI/2;
  const grip=rotateForward(asset.gripPoint);
  root.position.set(-grip.x,-grip.y,-grip.z);
  const materials={
    metal:new B.PBRMaterial('bot AK-74 steel shared',scene),
    matte:new B.PBRMaterial('bot AK-74 wood and polymer shared',scene)
  };
  materials.metal.albedoColor=B.Color3.White();materials.metal.metallic=.6;materials.metal.roughness=.46;materials.metal.backFaceCulling=true;
  materials.matte.albedoColor=B.Color3.White();materials.matte.metallic=0;materials.matte.roughness=.42;materials.matte.backFaceCulling=true;
  for(const [key,data] of asset.merged){
    const mesh=new B.Mesh('bot-ak74-'+id+'-'+key,scene);
    const geometry=new B.VertexData();Object.assign(geometry,data);geometry.applyToMesh(mesh,true);
    mesh.parent=root;mesh.material=key.endsWith('|metal')?materials.metal:materials.matte;
    mesh.useVertexColors=true;mesh.hasVertexAlpha=false;mesh.isPickable=false;mesh.receiveShadows=false;
  }
  const muzzle=rotateForward([
    asset.muzzlePoint[0]-asset.gripPoint[0],
    asset.muzzlePoint[1]-asset.gripPoint[1],
    asset.muzzlePoint[2]-asset.gripPoint[2]
  ]);
  root.metadata={weaponModel:'ak74-classic-01.glb',weaponModelSource:'shared-player-ak74-asset',gripAnchor:'pistol_grip',muzzleAnchor:'muzzle_brake'};
  const support=rotateForward([asset.supportHandPoint[0]-asset.gripPoint[0],asset.supportHandPoint[1]-asset.gripPoint[1],asset.supportHandPoint[2]-asset.gripPoint[2]]);
  return{root,muzzlePosition:new B.Vector3(muzzle.x,muzzle.y,muzzle.z),supportHandPosition:new B.Vector3(support.x,support.y,support.z),metadata:root.metadata};
}


const armCache=new WeakMap();
function armNodes(rig){
  if(!rig?.skeleton)return null;
  let nodes=armCache.get(rig);
  if(!nodes){
    const transforms=new Map();
    for(const bone of rig.skeleton.bones){const node=bone.getTransformNode?.();if(node)transforms.set(bone.name,node);}
    const names=mapRagdollBones([...transforms.keys()]);
    nodes={};for(const [part,name] of Object.entries(names))nodes[part]=transforms.get(name);
    armCache.set(rig,nodes);
  }
  return nodes;
}

// Grip position relative to the base of the neck: in front of the right side of the chest.
export const GRIP_FROM_NECK=Object.freeze([.08,-.24,.15]);

/** Hold the rifle level and pointing forward in front of the chest; it follows the torso bob only. */
export function syncBotAK74Grip(B,bot){
  const holder=bot?.weapons?.rifle,root=bot?.root;
  if(!B?.Vector3||!B?.Quaternion||!holder||!root)return false;
  const neck=armNodes(bot.rig)?.neck;
  let position=new B.Vector3(.12,1.22,.2);
  if(neck){
    root.computeWorldMatrix(true);refreshChain(neck,root);
    const local=B.Vector3.TransformCoordinates(neck.getAbsolutePosition(),root.getWorldMatrix().clone().invert());
    position=local.add(new B.Vector3(...GRIP_FROM_NECK));
  }
  holder.position.copyFrom(position);
  holder.rotationQuaternion=B.Quaternion.RotationAxis(B.Axis.X,-(bot.weaponKick||0));
  holder.computeWorldMatrix(true);
  return true;
}

/** Two-bone IK by rotation only: bones are never moved, so the skinned arm cannot stretch. */
function reachArm(B,root,upper,fore,hand,target,pole){
  refreshChain(hand,root);
  const shoulder=worldPosition(upper),elbow=worldPosition(fore),wrist=worldPosition(hand);
  const l1=B.Vector3.Distance(shoulder,elbow),l2=B.Vector3.Distance(elbow,wrist);
  const delta=target.subtract(shoulder),distance=delta.length();
  const reach=Math.max(Math.abs(l1-l2)+.01,Math.min(l1+l2-.005,distance)),axis=delta.scale(1/Math.max(distance,1e-6));
  let bend=pole.subtract(axis.scale(B.Vector3.Dot(pole,axis)));
  if(bend.lengthSquared()<1e-6)bend=B.Vector3.Cross(axis,B.Axis.X);
  bend.normalize();
  const cos=Math.max(-1,Math.min(1,(l1*l1+reach*reach-l2*l2)/(2*l1*reach)));
  const newElbow=shoulder.add(axis.scale(l1*cos)).add(bend.scale(l1*Math.sqrt(1-cos*cos)));
  rotateBone(B,root,upper,fromTo(B,elbow.subtract(shoulder),newElbow.subtract(shoulder)));
  refreshChain(hand,root);
  const movedElbow=worldPosition(fore);
  rotateBone(B,root,fore,fromTo(B,worldPosition(hand).subtract(movedElbow),shoulder.add(axis.scale(reach)).subtract(movedElbow)));
  refreshChain(hand,root);
  return B.Vector3.Distance(worldPosition(hand),target);
}

/** Right hand on the pistol grip, left hand under the handguard. */
export function poseBotArms(B,bot){
  const nodes=armNodes(bot?.rig),holder=bot?.weapons?.rifle,support=bot?.weapons?.supportHandPosition,root=bot?.root;
  const done=value=>{if(bot?.weapons)bot.weapons.supportHandIK=value;return value;};
  if(!nodes||!holder||!support||!root)return done(false);
  if(!['shoulderL','elbowL','handL','shoulderR','elbowR','handR'].every(part=>nodes[part]))return done(false);
  holder.computeWorldMatrix(true);
  const world=holder.getWorldMatrix(),frame=root.getWorldMatrix();
  const at=v=>B.Vector3.TransformCoordinates(v,world),aim=(x,y,z)=>B.Vector3.TransformNormal(new B.Vector3(x,y,z),frame);
  // The wrist bone sits a little behind and outside the palm that holds the weapon.
  reachArm(B,root,nodes.shoulderR,nodes.elbowR,nodes.handR,at(new B.Vector3(.04,-.01,-.06)),aim(.6,-1,-.3));
  bot.weapons.supportHandIKError=reachArm(B,root,nodes.shoulderL,nodes.elbowL,nodes.handL,at(new B.Vector3(support.x-.04,support.y-.03,support.z-.03)),aim(-.6,-1,0));
  return done(bot.weapons.supportHandIKError<.08);
}
