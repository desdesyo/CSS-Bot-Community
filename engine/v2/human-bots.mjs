import { createCharacterAnimationState, updateCharacterAnimationState, writeCharacterBonePoseOffset } from "./character-animation.mjs?v=20270102-actions-r1";
// Real skinned military characters and shared Biped motion clips.
// Source: CodeLove Rigged Professions + Character Animations (MIT); see ASSET_CREDITS.md.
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
const MODEL_ROOT = "https://models.codelove.in/models/";
const ANIMATION_ROOT = "https://models.codelove.in/animations/";

// LoadAssetContainerAsync returns an AssetContainer; AnimationGroup objects are inside animationGroups.
export function extractAnimationGroup(container) {
  const groups = Array.isArray(container?.animationGroups) ? container.animationGroups : [];
  return groups.find(group => typeof group?.clone === "function") || null;
}

export async function loadHumanBotAssets(B, scene) {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('assets') === 'skip') return { models: [], animations: {}, failedModels: [], failedAnimations: [], assetSources:{models:MODEL_ROOT,animations:ANIMATION_ROOT}, skipped:true };
  if (!B.SceneLoader || !B.SceneLoader.LoadAssetContainerAsync) {
    console.warn("[SOLO] Babylon glTF loader unavailable; using built-in soldier models.");
    return { models: [], animations: {}, failedModels: [], failedAnimations: [], skipped:true };
  }
  // The rigged GLBs are hosted by their MIT-licensed source collection. Keep the
  // model and skeleton-clip roots separate; local procedural fallbacks remain active
  // if the upstream host is unavailable or CORS/network policy blocks a request.
  const ASSET_TIMEOUT_MS = 30000;
  const load = (rootUrl, file) => new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("Asset timeout after " + ASSET_TIMEOUT_MS + "ms: " + file + " (" + rootUrl + file + ")"));
    }, ASSET_TIMEOUT_MS);
    B.SceneLoader.LoadAssetContainerAsync(rootUrl, file, scene).then(value => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      console.info("[SOLO] Loaded soldier asset", file);
      resolve(value);
    }, error => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(file + " from " + rootUrl + ": " + (error?.message || error)));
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
          results[index] = { status: "fulfilled", value: await load(entries[index][1], entries[index][2]) };
        } catch (reason) {
          results[index] = { status: "rejected", reason };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker));
    return results;
  };
  const modelResults = await loadBatch(MODEL_FILES.map((file, index) => [index, MODEL_ROOT, file]), 2);
  const failedModels = modelResults
    .map((result, index) => result.status === "rejected" ? MODEL_FILES[index] + ": " + result.reason?.message : null)
    .filter(Boolean);
  // Soldier GLBs are optional runtime enhancements. A missing asset must never
  // prevent the map/menu from starting; createHumanBot supplies a local fallback.
  const models = modelResults.filter(result => result.status === "fulfilled").map(result => result.value);
  if (failedModels.length) console.warn("[SOLO] Soldier GLBs unavailable; using local fallback for missing models:", failedModels);
  if (!models.length) console.warn("[SOLO] No soldier GLBs found; all bots will use the built-in low-poly soldier.");

  const animations = {};
  const clipEntries = Object.entries(CLIPS).map(([name, file]) => [name, ANIMATION_ROOT, file]);
  const clipResults = await loadBatch(clipEntries, 2).then(results => results.map((result, index) => result.status === "fulfilled" ? { status: "fulfilled", value: [clipEntries[index][0], result.value] } : result));
  const failedAnimations = [];
  for (const result of clipResults) {
    if (result.status === "fulfilled") {
      const [name, container] = result.value;
      const group = extractAnimationGroup(container);
      if (group) animations[name] = group;
      else console.warn("Optional soldier animation container has no cloneable AnimationGroup:", name, container);
    } else { failedAnimations.push(result.reason?.message || String(result.reason)); console.warn("Optional soldier animation unavailable:", result.reason); }
  }
  // Partial model packs are valid: createHumanBot uses the built-in fallback per missing slot.
  console.info("[SOLO] Rigged asset load summary", {models:models.length, expectedModels:MODEL_FILES.length, animations:Object.keys(animations), failedModels:failedModels.length, failedAnimations:failedAnimations.length});
  return { models, animations, failedModels, failedAnimations, assetSources:{models:MODEL_ROOT,animations:ANIMATION_ROOT} };
}

export function computeGroundingOffset(modelMinY, groundY = 0.035) { return Number.isFinite(modelMinY) ? groundY - modelMinY : groundY; }

// Covers both "RightHand" rigs and 3ds Max biped names such as "Bip01 R Hand".
export const BOT_RIGHT_HAND=/right.?hand|hand.?r$|\bR[ _]Hand$/i;
export const BOT_LEFT_HAND=/left.?hand|hand.?l$|\bL[ _]Hand$/i;

export function classifyBotHitZone(mesh) {
  if(!mesh)return null;
  if(mesh.metadata?.botHitZone==='head'||mesh.metadata?.botHitZone==='body')return mesh.metadata.botHitZone;
  const materials=[mesh.material,...(mesh.material?.subMaterials||[])].filter(Boolean);
  const label=[mesh.name,...materials.map(material=>material.name)].filter(Boolean).join(' ').toLowerCase();
  if(label.includes('head')||label.includes('helmet'))return 'head';
  if(label.includes('torso')||label.includes('body')||label.includes('chest'))return 'body';
  return null;
}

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
    const body=B.MeshBuilder.CreateCapsule("body-"+id,{height:1.32,radius:.28,tessellation:8},scene);
    body.parent=root;body.position.y=.83;body.visibility=0;body.isVisible=true;body.isPickable=true;
    const head=B.MeshBuilder.CreateSphere("head-"+id,{diameter:.36,segments:8},scene);
    head.parent=root;head.position.y=1.68;head.visibility=0;head.isVisible=true;head.isPickable=true;
    return {body,head,rig:{root,skeleton:null,animationGroups:{},current:"",rightHand:null,leftHand:null,animationState:createCharacterAnimationState(),poseBones:[],poseOverlayApplied:[],poseOverlayCount:0,poseScratch:{x:0,y:0,z:0}},floorOffset:.035};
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
    if (BOT_RIGHT_HAND.test(name)) { rightHand=node; }
    if (BOT_LEFT_HAND.test(name)) { leftHand=node; }
  }
  for (const [name,node] of boneByName) {
    if (!rightHand && BOT_RIGHT_HAND.test(name)) rightHand=node;
    if (!leftHand && BOT_LEFT_HAND.test(name)) leftHand=node;
  }

  const tintedMaterials = new Set();
  for (const node of instance.rootNodes) {
    for (const mesh of node.getChildMeshes?.(false) || []) {
      const hitZone=classifyBotHitZone(mesh);mesh.isPickable=hitZone==='head';if(hitZone)mesh.metadata={...(mesh.metadata||{}),botId:id,botHitZone:hitZone};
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
  const body = B.MeshBuilder.CreateCapsule("body-" + id,{height:1.32,radius:.28,tessellation:10},scene);
  body.parent=root;body.position.y=.83;body.visibility=0;body.isVisible=true;body.isPickable=true;
  const head = B.MeshBuilder.CreateSphere("head-" + id,{diameter:.36,segments:10},scene);
  head.parent=root;head.position.y=1.68;head.visibility=0;head.isVisible=true;head.isPickable=true;


  const poseBones=skeleton.bones.map(bone=>({name:String(bone.name||"").toLowerCase(),node:bone.getTransformNode?.()})).filter(item=>item.node?.rotation);
  const rig = { B, root, scene, skeleton, animationGroups, current:"", rightHand, leftHand, animationState:createCharacterAnimationState(), poseBones, poseOverlayApplied:[], poseOverlayCount:0, poseScratch:{x:0,y:0,z:0} };
  registerCharacterAnimationRig(scene,rig);
  setAnimation(rig,"idle");
  return { body, head, rig, floorOffset };
}


const characterAnimationScenes=new WeakMap();
function restoreCharacterPoseOverlay(rig){
  for(let i=0;i<(rig?.poseOverlayCount||0);i++){
    const item=rig.poseOverlayApplied[i],r=item?.node?.rotation;
    if(item?.quaternion&&item.node?.rotationQuaternion){
      const inverse=item.quaternion.clone();inverse.invertInPlace();item.node.rotationQuaternion.multiplyInPlace(inverse);
    }else if(r)r.set(r.x-item.x,r.y-item.y,r.z-item.z);
  }
  if(rig)rig.poseOverlayCount=0;
}
function registerCharacterAnimationRig(scene,rig){
  if(!scene?.onBeforeAnimationsObservable||!scene?.onBeforeRenderObservable||!rig?.poseBones?.length)return;
  let entry=characterAnimationScenes.get(scene);
  if(!entry){
    const rigs=new Set();
    scene.onBeforeAnimationsObservable.add(()=>{for(const item of rigs)restoreCharacterPoseOverlay(item);});
    scene.onBeforeRenderObservable.add(()=>{
      for(const item of rigs){
        if(item.current==="dead"||item.deathPose||item.hitReaction)continue;
        const state=item.animationState;
        if(!state||state.crouch<.001&&state.airborne<.001&&state.firing<.001&&state.reloading<.001&&state.landing<.001)continue;
        let count=0;
        for(const bone of item.poseBones){
          const node=bone.node,r=node?.rotation;if(!r)continue;
          const offset=writeCharacterBonePoseOffset(state,bone.name,item.poseScratch);
          if(Math.abs(offset.x)+Math.abs(offset.y)+Math.abs(offset.z)<1e-5)continue;
          let saved=item.poseOverlayApplied[count];
          if(!saved)saved=item.poseOverlayApplied[count]={node:null,x:0,y:0,z:0,quaternion:null};
          saved.node=node;saved.x=offset.x;saved.y=offset.y;saved.z=offset.z;saved.quaternion=null;
          if(node.rotationQuaternion&&item.B?.Quaternion){
            const delta=item.B.Quaternion.FromEulerAngles(offset.x,offset.y,offset.z);
            node.rotationQuaternion.multiplyInPlace(delta);saved.quaternion=delta.clone();
          }else r.set(r.x+offset.x,r.y+offset.y,r.z+offset.z);
          count++;
        }
        item.poseOverlayCount=count;
      }
    });
    entry={rigs};characterAnimationScenes.set(scene,entry);
  }
  entry.rigs.add(rig);
}
export function updateHumanBotAnimation(rig,dt,input={}){
  if(!rig?.animationState)return null;
  return updateCharacterAnimationState(rig.animationState,dt,input);
}

function setAnimation(rig,name) {
  if (!rig || rig.current === name || !rig.animationGroups[name]) return;
  for (const group of Object.values(rig.animationGroups)) group.stop();
  rig.animationGroups[name].start(true);
  rig.current = name;
}

export function animateHumanBot(rig,moving=true,running=false) {
  setAnimation(rig,running ? "run" : moving ? "walk" : "idle");
}

export function stopHumanBot(rig) {
  if (!rig) return;
  restoreCharacterPoseOverlay(rig);
  for (const group of Object.values(rig.animationGroups)) group.stop();
  rig.current = "dead";
}
