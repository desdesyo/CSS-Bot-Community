import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs';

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
function partPoint(part,atMinX=false){
  const b=bounds(part.positions);
  return[atMinX?b.min[0]:(b.min[0]+b.max[0])/2,(b.min[1]+b.max[1])/2,(b.min[2]+b.max[2])/2];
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
      return{merged,gripPoint:partPoint(grip),muzzlePoint:partPoint(muzzle,true),supportHandPoint:partPoint(handguard)};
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


/** Align the AK-74 to the live animated hand anchors in bot-root space. */
export function syncBotAK74Grip(B,bot){
  const holder=bot?.weapons?.rifle,right=bot?.rightHand,left=bot?.rig?.leftHand,root=bot?.root;
  const support=bot?.weapons?.supportHandPosition;
  if(!B?.Vector3||!B?.Quaternion||!holder||!right||!left||!root||!support)return false;
  root.computeWorldMatrix(true);
  right.computeWorldMatrix(true);
  left.computeWorldMatrix(true);
  const inverse=root.getWorldMatrix().clone().invert(),bones=bot?.rig?.poseBones||[];
  const leftUpper=bones.find(item=>/\bl[ _]upperarm\b|left.*upper.?arm/.test(item.name))?.node;
  const rightUpper=bones.find(item=>/\br[ _]upperarm\b|right.*upper.?arm/.test(item.name))?.node;
  if(!leftUpper||!rightUpper)return false;
  leftUpper.computeWorldMatrix(true);rightUpper.computeWorldMatrix(true);
  const leftShoulder=B.Vector3.TransformCoordinates(leftUpper.getAbsolutePosition(),inverse);
  const rightShoulder=B.Vector3.TransformCoordinates(rightUpper.getAbsolutePosition(),inverse);
  const chest=leftShoulder.add(rightShoulder).scale(.5);
  chest.y-=.055;chest.z+=.08;
  if(!Number.isFinite(bot.weapons.gripScale)){
    bot.weapons.gripScale=1;
    holder.scaling.setAll(1);
  }
  holder.position.copyFrom(chest);
  const recoil=B.Quaternion.RotationAxis(B.Axis.X,-(bot.weaponKick||0));
  holder.rotationQuaternion=recoil;
  holder.computeWorldMatrix(true);
  return true;
}


function worldRotation(B,node){
  node.computeWorldMatrix(true);
  const scale=new B.Vector3(),rotation=new B.Quaternion(),position=new B.Vector3();
  node.getWorldMatrix().decompose(scale,rotation,position);
  return rotation;
}
function rotateBoneToward(B,node,from,to){
  if(from.lengthSquared()<1e-8||to.lengthSquared()<1e-8)return false;
  const a=from.normalize(),b=to.normalize(),dot=B.Scalar.Clamp(B.Vector3.Dot(a,b),-1,1);
  const axis=B.Vector3.Cross(a,b);
  if(axis.lengthSquared()<1e-8&&dot>.99999)return true;
  const fallback=Math.abs(a.y)<.9?B.Axis.Y:B.Axis.X;
  const delta=axis.lengthSquared()>1e-8
    ?B.Quaternion.RotationAxis(axis.normalize(),Math.acos(dot))
    :B.Quaternion.RotationAxis(B.Vector3.Cross(a,fallback).normalize(),Math.PI);
  const parentRotation=node.parent?worldRotation(B,node.parent):B.Quaternion.Identity();
  const currentWorld=worldRotation(B,node);
  const desiredWorld=delta.multiply(currentWorld);
  node.rotationQuaternion=parentRotation.conjugate().multiply(desiredWorld).normalize();
  node.computeWorldMatrix(true);
  return true;
}

/** IK the support arm onto the forward handguard anchor after the locomotion clip. */
function solveTwoBoneIK(B,upper,fore,hand,target){
  upper.computeWorldMatrix(true);fore.computeWorldMatrix(true);hand.computeWorldMatrix(true);
  const shoulder=upper.getAbsolutePosition().clone(),elbow=fore.getAbsolutePosition().clone(),end=hand.getAbsolutePosition().clone();
  const l1=B.Vector3.Distance(shoulder,elbow),l2=B.Vector3.Distance(elbow,end);
  const delta=target.subtract(shoulder),distance=delta.length(),max=l1+l2-.01,min=Math.abs(l1-l2)+.01;
  const reach=B.Scalar.Clamp(distance,min,max),axis=delta.scale(1/Math.max(distance,1e-6));
  const reachable=shoulder.add(axis.scale(reach));
  const bend=elbow.subtract(shoulder),projected=bend.subtract(axis.scale(B.Vector3.Dot(bend,axis)));
  if(projected.lengthSquared()<1e-6)projected.copyFrom(B.Vector3.Cross(axis,Math.abs(axis.y)<.9?B.Axis.Y:B.Axis.X));
  const bendDir=projected.normalize(),cos=B.Scalar.Clamp((l1*l1+reach*reach-l2*l2)/(2*l1*reach),-1,1);
  const desiredElbow=shoulder.add(axis.scale(l1*cos)).add(bendDir.scale(l1*Math.sqrt(Math.max(0,1-cos*cos))));
  const parentInverse=upper.getWorldMatrix().clone().invert();
  fore.position.copyFrom(B.Vector3.TransformCoordinates(desiredElbow,parentInverse));
  fore.computeWorldMatrix(true);
  const foreInverse=fore.getWorldMatrix().clone().invert();
  hand.position.copyFrom(B.Vector3.TransformCoordinates(reachable,foreInverse));
  hand.computeWorldMatrix(true);
  return {error:B.Vector3.Distance(hand.getAbsolutePosition(),target),reachableError:B.Vector3.Distance(hand.getAbsolutePosition(),reachable),upperLength:l1,foreLength:l2,targetDistance:distance};
}

/** Solve both arms onto the AK-74 grip and handguard after each animated pose. */
export function poseBotSupportHand(B,bot){
  const bones=bot?.rig?.poseBones||[],root=bot?.root,holder=bot?.weapons?.rifle,support=bot?.weapons?.supportHandPosition;
  const find=(pattern)=>bones.find(item=>pattern.test(item.name))?.node;
  const lu=find(/\bl[ _]upperarm\b|left.*upper.?arm/),lf=find(/\bl[ _]forearm\b|left.*forearm/);
  const ru=find(/\br[ _]upperarm\b|right.*upper.?arm/),rf=find(/\br[ _]forearm\b|right.*forearm/);
  const lh=bot?.rig?.leftHand,rh=bot?.rightHand;
  if(!B?.Vector3||!root||!holder||!support||!lu||!lf||!ru||!rf||!lh||!rh){if(bot?.weapons)bot.weapons.supportHandIK=false;return false;}
  holder.computeWorldMatrix(true);
  const grip=holder.getAbsolutePosition().clone();
  const handguard=B.Vector3.TransformCoordinates(support,holder.getWorldMatrix());
  const right=solveTwoBoneIK(B,ru,rf,rh,grip),left=solveTwoBoneIK(B,lu,lf,lh,handguard);
  bot.weapons.rightHandIKError=right.error;
  bot.weapons.supportHandIKError=left.error;
  bot.weapons.supportHandIKDebug={right,left};
  bot.weapons.supportHandIK=right.error<.06&&left.error<.06;
  return bot.weapons.supportHandIK;
}
