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
  const inverse=root.getWorldMatrix().clone().invert();
  const rightLocal=B.Vector3.TransformCoordinates(right.getAbsolutePosition(),inverse);
  const leftLocal=B.Vector3.TransformCoordinates(left.getAbsolutePosition(),inverse);
  const desired=leftLocal.subtract(rightLocal),source=support.clone();
  const sourceLength=source.length(),desiredLength=desired.length();
  if(sourceLength<1e-4||desiredLength<1e-4)return false;
  const from=source.scale(1/sourceLength),to=desired.scale(1/desiredLength);
  const axis=B.Vector3.Cross(from,to),dot=B.Scalar.Clamp(B.Vector3.Dot(from,to),-1,1);
  let rotation;
  if(axis.lengthSquared()>1e-8)rotation=B.Quaternion.RotationAxis(axis.normalize(),Math.acos(dot));
  else if(dot<0)rotation=B.Quaternion.RotationAxis(B.Axis.Y,Math.PI);
  else rotation=B.Quaternion.Identity();
  if(!Number.isFinite(bot.weapons.gripScale)){
    bot.weapons.gripScale=B.Scalar.Clamp(desiredLength/sourceLength,.85,1.15);
    holder.scaling.setAll(bot.weapons.gripScale);
  }
  holder.position.copyFrom(rightLocal);
  const recoil=B.Quaternion.RotationAxis(B.Axis.X,-(bot.weaponKick||0));
  rotation.multiplyInPlace(recoil);
  holder.rotationQuaternion=rotation;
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
export function poseBotSupportHand(B,bot){
  const rig=bot?.rig,root=bot?.root,right=bot?.rightHand,left=rig?.leftHand,support=bot?.weapons?.supportHandPosition;
  const bones=rig?.poseBones||[];
  const upper=bones.find(item=>/\\bl[ _]upperarm\\b|left.*upper.?arm/.test(item.name))?.node;
  const fore=bones.find(item=>/\\bl[ _]forearm\\b|left.*forearm/.test(item.name))?.node;
  if(!B?.Vector3||!B?.Quaternion||!root||!right||!left||!support||!upper||!fore){if(bot?.weapons)bot.weapons.supportHandIK=false;return false;}
  root.computeWorldMatrix(true);right.computeWorldMatrix(true);
  const yaw=root.rotation.y||0,forward=new B.Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const rightAxis=new B.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
  const scale=Number.isFinite(bot.weapons.gripScale)?bot.weapons.gripScale:1;
  const target=right.getAbsolutePosition().add(forward.scale(support.z*scale)).add(rightAxis.scale(support.x*scale)).add(B.Axis.Y.scale(support.y*scale));
  upper.computeWorldMatrix(true);fore.computeWorldMatrix(true);left.computeWorldMatrix(true);
  const shoulder=upper.getAbsolutePosition().clone(),elbow=fore.getAbsolutePosition().clone(),hand=left.getAbsolutePosition().clone();
  const upperLength=B.Vector3.Distance(shoulder,elbow),foreLength=B.Vector3.Distance(elbow,hand);
  if(upperLength<.05||foreLength<.05)return false;
  const toTarget=target.subtract(shoulder),distance=toTarget.length();
  const minReach=Math.abs(upperLength-foreLength)+.005,maxReach=upperLength+foreLength-.005;
  const reach=B.Scalar.Clamp(distance,minReach,maxReach),axis=toTarget.scale(1/Math.max(distance,1e-6));
  const bend=elbow.subtract(shoulder),projected=bend.subtract(axis.scale(B.Vector3.Dot(bend,axis)));
  if(projected.lengthSquared()<1e-6)projected.copyFrom(B.Vector3.Cross(axis,Math.abs(axis.y)<.9?B.Axis.Y:B.Axis.X));
  const bendDir=projected.normalize();
  const cosine=B.Scalar.Clamp((upperLength*upperLength+reach*reach-foreLength*foreLength)/(2*upperLength*reach),-1,1);
  const desiredElbow=shoulder.add(axis.scale(upperLength*cosine)).add(bendDir.scale(upperLength*Math.sqrt(Math.max(0,1-cosine*cosine))));
  if(!rotateBoneToward(B,upper,elbow.subtract(shoulder),desiredElbow.subtract(shoulder))){bot.weapons.supportHandIK=false;return false;}
  fore.computeWorldMatrix(true);left.computeWorldMatrix(true);
  const newElbow=fore.getAbsolutePosition().clone(),newHand=left.getAbsolutePosition().clone();
  const passed=rotateBoneToward(B,fore,newHand.subtract(newElbow),target.subtract(newElbow));
  bot.weapons.supportHandIK=passed;\n  return passed;
}
