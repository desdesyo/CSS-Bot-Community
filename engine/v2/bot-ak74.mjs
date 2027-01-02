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

/** Pose the bot rifle from both animated hand anchors: right hand owns the pistol grip,
 * left hand defines the handguard direction. The holder remains in bot-root space so
 * its muzzle, hit origin and rifle all share the same transform. */
export function syncBotAK74Grip(B,bot){
  const holder=bot?.weapons?.rifle,right=bot?.rightHand,left=bot?.rig?.leftHand,root=bot?.root;
  const support=bot?.weapons?.supportHandPosition;
  if(!B?.Vector3||!B?.Quaternion||!holder||!right||!left||!root||!support)return false;
  root.computeWorldMatrix(true);right.computeWorldMatrix(true);left.computeWorldMatrix(true);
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
  // Calibrate the imported weapon once from the first valid two-hand pose. Never
  // resize it per frame: animation changes hand span, but the rifle must stay rigid.
  if(!Number.isFinite(bot.weapons.gripScale)){
    bot.weapons.gripScale=B.Scalar.Clamp(desiredLength/sourceLength,.85,1.15);
    holder.scaling.setAll(bot.weapons.gripScale);
  }
  holder.position.copyFrom(rightLocal);
  const recoil=B.Quaternion.RotationAxis(B.Axis.X,-(bot.weaponKick||0));
  rotation.multiplyInPlace(recoil);
  holder.rotationQuaternion=rotation;
  return true;
}
