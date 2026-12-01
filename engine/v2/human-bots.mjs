import {createCharacterAnimationState,updateCharacterAnimationState,writeCharacterBonePoseOffset} from "./character-animation.mjs";
// Real skinned military characters and shared Biped motion clips.
// Source models: CodeLove Rigged Professions (MIT); see ASSET_CREDITS.md.
const MODEL_FILES = [
  "military-male-01.glb",
  "military-male-02.glb",
  "military-male-03.glb",
  "military-male-04.glb",
  "military-female-01.glb",
  "military-female-02.glb"
];
const CLIPS = {
  idle: "m_idle_neutral_01.glb",
  walk: "m_walk_neutral_01.glb",
  run: "m_run_neutral_01.glb"
};

// LoadAssetContainerAsync returns an AssetContainer; AnimationGroup objects are inside animationGroups.
export function extractAnimationGroup(container) {
  const groups = Array.isArray(container?.animationGroups) ? container.animationGroups : [];
  return groups.find(group => typeof group?.clone === "function") || null;
}

export async function loadHumanBotAssets(B, scene) {
  if (!B.SceneLoader || !B.SceneLoader.LoadAssetContainerAsync) {
    console.warn("[SOLO] Babylon glTF loader unavailable; using built-in soldier models.");
    return { models: [], animations: {} };
  }
  // Resolve against this module, not document.location: GitHub Pages may serve the
  // game through redirects or nested routes while the GLB pack stays beside this module.
  const assetRoot = new URL("./assets/", import.meta.url).href;
  const ASSET_TIMEOUT_MS = 90000;
  const load = (file) => new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("Asset timeout after " + ASSET_TIMEOUT_MS + "ms: " + file + " (" + assetRoot + file + ")"));
    }, ASSET_TIMEOUT_MS);
    B.SceneLoader.LoadAssetContainerAsync(assetRoot, file, scene).then(value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      console.info("[SOLO] Loaded soldier asset", file);
      resolve(value);
    }, error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(file + " from " + assetRoot + ": " + (error?.message || error)));
    });
  });
  // Limit concurrent GLB parsing to two. Six simultaneous skinned imports compete
  // for mobile memory/CPU and previously all hit the short 12-second deadline.
  const loadBatch = async (entries, concurrency = 2) => {
    const results = new Array(entries.length);
    let next = 0;
    const worker = async () => {
      while (true) {
        const index = next++;
        if (index >= entries.length) return;
        try {
          results[index] = { status: "fulfilled", value: await load(entries[index][1]) };
        } catch (reason) {
          results[index] = { status: "rejected", reason };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker));
    return results;
  };
  const modelResults = await loadBatch(MODEL_FILES.map((file, index) => [index, file]), 2);
  const failedModels = modelResults
    .map((result, index) => result.status === "rejected" ? MODEL_FILES[index] + ": " + result.reason?.message : null)
    .filter(Boolean);
  // Soldier GLBs are optional runtime enhancements. A missing asset must never
  // prevent the map/menu from starting; createHumanBot supplies a local fallback.
  const models = modelResults.filter(result => result.status === "fulfilled").map(result => result.value);
  if (failedModels.length) console.warn("[SOLO] Soldier GLBs unavailable; using local fallback for missing models:", failedModels);
  if (!models.length) console.warn("[SOLO] No soldier GLBs found; all bots will use the built-in low-poly soldier.");

  const animations = {};
  const clipEntries = Object.entries(CLIPS);
  const clipResults = await loadBatch(clipEntries, 2).then(results => results.map((result, index) => result.status === "fulfilled" ? { status: "fulfilled", value: [clipEntries[index][0], result.value] } : result));
  for (const result of clipResults) {
    if (result.status === "fulfilled") {
      const [name, container] = result.value;
      const group = extractAnimationGroup(container);
      if (group) animations[name] = group;
      else console.warn("Optional soldier animation container has no cloneable AnimationGroup:", name, container);
    } else console.warn("Optional soldier animation unavailable:", result.reason);
  }
  // Partial model packs are valid: createHumanBot uses the built-in fallback per missing slot.
  return { models, animations };
}

export function computeGroundingOffset(modelMinY, groundY = 0.035) { return Number.isFinite(modelMinY) ? groundY - modelMinY : groundY; }

export function createHumanBot(B, scene, shadowGen, root, team, id, assets, isMobile = false) {
  const source = assets.models?.length ? assets.models[(id - 1) % assets.models.length] : null;
  if (!source) {
    // Self-contained fallback: no network dependency, no external GLB, no boot failure.
    const uniform = new B.StandardMaterial("fallback-uniform-" + id, scene);
    uniform.diffuseColor = team === "enemy" ? new B.Color3(.30,.34,.29) : new B.Color3(.22,.31,.42);
    uniform.specularColor = new B.Color3(.12,.12,.12);
    const dark = new B.StandardMaterial("fallback-gear-" + id, scene);
    dark.diffuseColor = new B.Color3(.075,.085,.08);
    const skin = new B.StandardMaterial("fallback-skin-" + id, scene);
    skin.diffuseColor = new B.Color3(.48,.36,.29);
    const part=(name,mesh,material,x,y,z)=>{mesh.name=name+"-"+id;mesh.parent=root;mesh.position.set(x,y,z);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=!isMobile;return mesh;};
    part("fallback-torso",B.MeshBuilder.CreateCapsule("fallback-torso",{height:1.0,radius:.29,tessellation:6},scene),uniform,0,1.03,0);
    part("fallback-vest",B.MeshBuilder.CreateBox("fallback-vest",{width:.53,height:.55,depth:.22},scene),dark,0,1.05,-.015);
    part("fallback-head",B.MeshBuilder.CreateSphere("fallback-head",{diameter:.31,segments:8},scene),skin,0,1.72,0);
    part("fallback-helmet",B.MeshBuilder.CreateSphere("fallback-helmet",{diameter:.37,segments:8},scene),dark,0,1.84,0);
    for(const side of [-1,1]){
      part("fallback-arm",B.MeshBuilder.CreateCapsule("fallback-arm",{height:.72,radius:.105,tessellation:6},scene),uniform,side*.36,1.08,0).rotation.z=side*.16;
      part("fallback-leg",B.MeshBuilder.CreateCapsule("fallback-leg",{height:.78,radius:.13,tessellation:6},scene),dark,side*.15,.43,0);
      part("fallback-boot",B.MeshBuilder.CreateBox("fallback-boot",{width:.22,height:.12,depth:.34},scene),dark,side*.15,.08,.07);
    }
    const body=B.MeshBuilder.CreateCapsule("body-"+id,{height:1.45,radius:.31,tessellation:8},scene);
    body.parent=root;body.position.y=.91;body.visibility=0;body.isVisible=true;body.isPickable=true;
    const head=B.MeshBuilder.CreateSphere("head-"+id,{diameter:.36,segments:8},scene);
    head.parent=root;head.position.y=1.68;head.visibility=0;head.isVisible=true;head.isPickable=true;
    const rig={root,scene,skeleton:null,animationGroups:{},current:"",rightHand:null,leftHand:null,animationState:createCharacterAnimationState(),deathBones:[],poseOverlayApplied:[]};
    return {body,head,rig,floorOffset:.035};
  }
  const instance = source.instantiateModelsToScene(
    name => "soldier-" + id + "-" + name,
    true
  );
  for (const node of instance.rootNodes) node.parent = root;
  // Align each imported GLB by its actual lowest mesh bound; model exports may
  // use different origins and otherwise place feet below the textured ground.
  let modelMinY = Infinity;
  for (const mesh of scene.meshes) {
    if (!mesh || !mesh.isDescendantOf || !mesh.isDescendantOf(root) || !(mesh.getTotalVertices() > 0)) continue;
    mesh.computeWorldMatrix(true);
    const bounds = mesh.getBoundingInfo()?.boundingBox;
    if (Number.isFinite(bounds?.minimumWorld?.y)) modelMinY = Math.min(modelMinY, bounds.minimumWorld.y);
  }
  const floorOffset = computeGroundingOffset(modelMinY);
  if (id === 1) console.info("[SOLO] Soldier ground alignment", { modelMinY, floorOffset });

  const nodeByName = new Map();
  for (const node of instance.rootNodes) {
    nodeByName.set(node.name,node);
    for (const child of node.getDescendants(false)) nodeByName.set(child.name,child);
  }
  const skeleton = instance.skeletons[0];
  if (!skeleton) throw new Error("Soldier model has no humanoid skeleton: " + MODEL_FILES[(id-1)%assets.models.length]);
  const boneByName = new Map();
  for (const bone of skeleton.bones) {
    const transform = bone.getTransformNode?.();
    if (transform) boneByName.set(bone.name,transform);
  }
  let rightHand = null, leftHand = null;
  for (const [name,node] of nodeByName) {
    if (/right.?hand|hand.?r|mixamorig:RightHand/i.test(name)) { rightHand=node; }
    if (/left.?hand|hand.?l|mixamorig:LeftHand/i.test(name)) { leftHand=node; }
  }
  for (const [name,node] of boneByName) {
    if (!rightHand && /right.?hand|hand.?r|mixamorig:RightHand/i.test(name)) rightHand=node;
    if (!leftHand && /left.?hand|hand.?l|mixamorig:LeftHand/i.test(name)) leftHand=node;
  }

  const tintedMaterials = new Set();
  for (const node of instance.rootNodes) {
    for (const mesh of node.getChildMeshes?.(false) || []) {
      mesh.isPickable = false;
      mesh.receiveShadows = !isMobile;
      // Skinned shadow casters are disproportionately expensive on mobile GPUs.
      if (!isMobile && shadowGen && mesh.getTotalVertices() > 100) shadowGen.addShadowCaster(mesh);
      const meshMaterials=[mesh.material,...(mesh.material?.subMaterials||[])].filter(Boolean);
      for(const material of meshMaterials){
        if(material?.albedoColor && !tintedMaterials.has(material)){
          tintedMaterials.add(material);
          const tint=team==="enemy"?new B.Color3(1.0,.94,.88):new B.Color3(.86,.94,1.0);
          material.albedoColor=material.albedoColor.multiply(tint);
        }
        // Preserve source GLB texture resolution while improving oblique detail.
        const textureSlots=["albedoTexture","bumpTexture","metallicTexture","ambientTexture","emissiveTexture","opacityTexture","lightmapTexture"];
        for(const slot of textureSlots){
          const texture=material?.[slot];
          if(!texture)continue;
          texture.anisotropicFilteringLevel=Math.min(isMobile?8:16,scene.getEngine().getCaps().maxAnisotropy||1);
          if(texture.updateSamplingMode)texture.updateSamplingMode(B.Texture.TRILINEAR_SAMPLINGMODE);
        }
      }
    }
    if (node.getChildMeshes) {
      node.isPickable = false;
    }
  }

  // Report embedded texture dimensions so source quality can be distinguished from GPU scaling.
  if(id===1){
    const textureReport=[];
    for(const node of instance.rootNodes)for(const mesh of node.getChildMeshes?.(false)||[]){
      for(const material of [mesh.material,...(mesh.material?.subMaterials||[])].filter(Boolean)){
        const tex=material.albedoTexture;
        if(tex){const size=tex.getSize?.()||{};textureReport.push({material:material.name,width:size.width||0,height:size.height||0,anisotropy:tex.anisotropicFilteringLevel||1});}
      }
    }
    console.info("[SOLO] Soldier GLB texture quality",textureReport);
  }

  const animationGroups = {};
  for (const [name,sourceGroup] of Object.entries(assets.animations || {})) {
    if (typeof sourceGroup?.clone !== "function") {
      console.warn("Skipping invalid soldier AnimationGroup:", name, sourceGroup);
      continue;
    }
    let mappedTargets = 0;
    const group = sourceGroup.clone(
      "soldier-" + id + "-" + name,
      target => {
        const mapped = nodeByName.get(target?.name) || boneByName.get(target?.name);
        if (mapped) mappedTargets++;
        return mapped || target;
      }
    );
    if (!mappedTargets) { group.dispose(); continue; }
    animationGroups[name] = group;
  }
  const body = B.MeshBuilder.CreateCapsule("body-" + id,{height:1.45,radius:.31,tessellation:10},scene);
  body.parent=root;body.position.y=.91;body.visibility=0;body.isVisible=true;body.isPickable=true;
  const head = B.MeshBuilder.CreateSphere("head-" + id,{diameter:.36,segments:10},scene);
  head.parent=root;head.position.y=1.68;head.visibility=0;head.isVisible=true;head.isPickable=true;

  const deathBones=skeleton.bones.map(bone=>({name:String(bone.name||"").toLowerCase(),node:bone.getTransformNode?.()})).filter(item=>item.node?.rotation);
  const rig = { root, scene, skeleton, animationGroups, current:"", rightHand, leftHand, deathBones, deathPose:null, animationState:createCharacterAnimationState(), poseOverlayApplied:[], poseOverlayCount:0, poseScratch:{x:0,y:0,z:0} };
  installCharacterPoseOverlay(scene,rig);
  setAnimation(rig,"idle");
  return { body, head, rig, floorOffset };
}


function restoreCharacterPoseOverlay(rig){
  if(!rig?.poseOverlayApplied?.length)return;
  for(let i=0;i<(rig.poseOverlayCount||0);i++){
    const item=rig.poseOverlayApplied[i],r=item?.node?.rotation;
    if(!r)continue;
    r.set(r.x-item.offset.x,r.y-item.offset.y,r.z-item.offset.z);
  }
  rig.poseOverlayCount=0;
}
function installCharacterPoseOverlay(scene,rig){
  if(!scene?.onBeforeAnimationsObservable||!scene?.onBeforeRenderObservable||!rig?.deathBones?.length)return;
  scene.onBeforeAnimationsObservable.add(()=>restoreCharacterPoseOverlay(rig));
  scene.onBeforeRenderObservable.add(()=>{
    const state=rig.animationState;
    if(rig.hitReaction||rig.deathPose||!state)return;
    if(state.crouch<.001&&state.airborne<.001&&state.firing<.001&&state.reloading<.001&&state.landing<.001)return;
    let count=0;
    for(const bone of rig.deathBones){
      const node=bone.node,r=node?.rotation;
      if(!r)continue;
      const offset=writeCharacterBonePoseOffset(state,bone.name,rig.poseScratch);
      if(Math.abs(offset.x)+Math.abs(offset.y)+Math.abs(offset.z)<1e-5)continue;
      r.set(r.x+offset.x,r.y+offset.y,r.z+offset.z);
      let item=rig.poseOverlayApplied[count];
      if(!item)item=rig.poseOverlayApplied[count]={node:null,offset:{x:0,y:0,z:0}};
      item.node=node;item.offset.x=offset.x;item.offset.y=offset.y;item.offset.z=offset.z;
      count++;
    }
    rig.poseOverlayCount=count;
  });
}

function setAnimation(rig,name) {
  if (!rig || rig.hitReaction || rig.current === name || !rig.animationGroups[name]) return;
  for (const group of Object.values(rig.animationGroups)) group.stop();
  rig.animationGroups[name].start(true);
  rig.current = name;
}

export function animateHumanBot(rig,moving=true,running=false) {
  setAnimation(rig,running ? "run" : moving ? "walk" : "idle");
}

export function updateHumanBotAnimation(rig,dt,input={}){
  if(!rig)return null;
  return updateCharacterAnimationState(rig.animationState,dt,input);
}
export function beginHumanBotHitReaction(rig,region="chest",incoming={x:0,y:0,z:1},duration=.34) {
  if(!rig||rig.current==="dead")return;
  restoreCharacterPoseOverlay(rig);
  const resume=rig.current||"idle";
  for(const group of Object.values(rig.animationGroups||{}))group.stop();
  const targets=[];
  for(const bone of rig.deathBones||[]){
    const n=bone.name,node=bone.node,base=node.rotation.clone();
    let target={x:0,y:0,z:0};
    if(region==="head"){
      if(/head/.test(n))target.x=.24;
      else if(/neck/.test(n))target.x=.14;
    }else if(region==="chest"){
      if(/spine|chest/.test(n))target.x=-.18;
      else if(/upperarm|shoulder/.test(n))target.z=/left/.test(n)?.08:-.08;
    }else if(region==="abdomen"){
      if(/spine|chest/.test(n))target.x=-.22;
      else if(/forearm|lowerarm/.test(n))target.x=-.42;
      else if(/upperarm|shoulder|arm/.test(n))target.z=/left/.test(n)?.24:-.24;
    }else if(region.includes("arm")){
      if(/upperarm|shoulder|arm/.test(n))target.z=region==="left-arm"?.38:-.38;
      else if(/forearm|lowerarm/.test(n))target.x=-.28;
    }else if(region.includes("leg")||region==="foot"){
      if(/upleg|thigh/.test(n))target.x=.24;
      else if(/leg|calf|knee/.test(n))target.x=-.30;
    }else if(/spine|chest/.test(n))target.x=.12;
    if(target.x||target.y||target.z)targets.push({node,base,target});
  }
  rig.hitReaction={targets,resume,elapsed:0,duration:Math.max(.12,duration),incoming:{x:incoming.x||0,y:incoming.y||0,z:incoming.z||0}};
  rig.current="hit-reaction";
}
export function updateHumanBotHitReaction(rig,dt) {
  const reaction=rig?.hitReaction;
  if(!reaction)return;
  reaction.elapsed+=Math.max(0,Math.min(.05,dt||0));
  const progress=Math.min(1,reaction.elapsed/reaction.duration);
  const envelope=Math.sin(progress*Math.PI)*(1-progress*.25);
  for(const item of reaction.targets){
    item.node.rotation.set(item.base.x+item.target.x*envelope,item.base.y+item.target.y*envelope,item.base.z+item.target.z*envelope);
  }
  if(progress>=1){
    for(const item of reaction.targets)item.node.rotation.copyFrom(item.base);
    rig.hitReaction=null;rig.current="";
    setAnimation(rig,reaction.resume);
  }
}
export function beginHumanBotDeath(rig,region="chest",incoming={x:0,y:0,z:1}) {
  if(!rig)return;
  restoreCharacterPoseOverlay(rig);
  for(const group of Object.values(rig.animationGroups||{}))group.stop();
  rig.hitReaction=null;
  const head=region==="head",abdomen=region==="abdomen";
  const targets=[];
  for(const bone of rig.deathBones||[]){
    const n=bone.name,node=bone.node,base=node.rotation.clone();
    let target={x:0,y:0,z:0};
    if(/head/.test(n))target.x=head ? .48 : .10;
    else if(/neck/.test(n))target.x=head ? .34 : abdomen ? -.10 : .08;
    else if(/spine|chest/.test(n))target.x=abdomen ? -.22 : head ? .12 : .16;
    else if(/forearm|lowerarm/.test(n))target.x=abdomen ? -.82 : head ? .12 : -.18;
    else if(/upperarm|shoulder|arm/.test(n))target.z=/left/.test(n)?(abdomen ? .48 : .32):(abdomen ? -.48 : -.32);
    else if(/upleg|thigh/.test(n))target.x=.12;
    else if(/leg|calf|knee/.test(n))target.x=.34;
    if(target.x||target.y||target.z)targets.push({node,base,target});
  }
  rig.deathPose={targets,region,incoming:{x:incoming.x||0,y:incoming.y||0,z:incoming.z||0}};
  rig.current="dead";
}
export function animateHumanBotDeath(rig,progress=1) {
  if(!rig?.deathPose)return;
  const t=Math.max(0,Math.min(1,progress));
  const eased=t*t*(3-2*t);
  for(const item of rig.deathPose.targets){
    item.node.rotation.set(item.base.x+item.target.x*eased,item.base.y+item.target.y*eased,item.base.z+item.target.z*eased);
  }
}
export function resetHumanBot(rig) {
  if(!rig)return;
  restoreCharacterPoseOverlay(rig);
  rig.animationState=createCharacterAnimationState();
  for(const item of rig.deathPose?.targets||[])item.node.rotation.copyFrom(item.base);
  rig.deathPose=null;
  rig.hitReaction=null;
  rig.current="";
  setAnimation(rig,"idle");
}
export function stopHumanBot(rig) {
  beginHumanBotDeath(rig,"chest",{x:0,y:0,z:1});
}
