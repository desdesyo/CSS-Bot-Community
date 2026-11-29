// Runtime loader for the real, locally bundled WG2 environment models.
// Assets are fetched and verified during the Pages build; gameplay never depends on a third-party CDN.
const MOBILE_MODEL_RENDER_DISTANCE=Object.freeze({street_lamp_01:62,modular_street_seating:42,family_sedan:72,estate_car:72,european_beech:68,aspen:68,transformer_utility_pole:82,apartment_block:150,factory_hall:150,waste_bin:38});
export function getWG2ModelRenderDistance(id,mobile=true){return mobile?(MOBILE_MODEL_RENDER_DISTANCE[id]??90):Infinity;}
export function shouldRenderWG2Model(id,distance,mobile=true){return !mobile||!Number.isFinite(distance)||distance<=getWG2ModelRenderDistance(id,mobile);}
export async function loadWG2ModelLibrary(B, scene, mobile = false, shadowGen = null, onProgress = () => {}) {
  const empty = { available: [], instanceCount: 0, place: () => null, has: () => false };
  if (!B.SceneLoader?.ImportMeshAsync) return empty;
  let manifest;
  try {
    const response = await fetch(new URL('./assets/wg2-models/manifest.json', import.meta.url), { cache: 'no-store' });
    if (!response.ok) throw new Error('WG2 model manifest HTTP ' + response.status);
    manifest = await response.json();
  } catch (error) {
    console.warn('[WG2] Bundled model manifest unavailable; procedural fallbacks remain active.', error);
    return empty;
  }

  const definitions = new Map((manifest.assets || []).map(asset => [asset.id, asset]));
  const loaded = new Map(),mobileLodInstances=[];
  const wanted = mobile
    ? ['street_lamp_01', 'modular_street_seating', 'family_sedan', 'estate_car', 'european_beech', 'aspen', 'transformer_utility_pole', 'apartment_block', 'factory_hall', 'waste_bin']
     : ['street_lamp_01', 'street_lamp_02', 'modular_street_seating', 'family_sedan', 'estate_car', 'european_beech', 'aspen', 'transformer_utility_pole', 'apartment_block', 'factory_hall', 'waste_bin'];
  let completed=0;
  onProgress({phase:'manifest',total:wanted.length});
  for (const id of wanted) {
    const definition = definitions.get(id);
    if (!definition?.file) continue;
    onProgress({phase:'model',id,index:completed+1,total:wanted.length,status:'loading'});
    try {
      const rootUrl = new URL('./assets/wg2-models/' + id + '/', import.meta.url).href;
      const importPromise = B.SceneLoader.ImportMeshAsync(null, rootUrl, definition.file, scene);
      let importTimedOut = false;
      let importTimer = null;
      // A stalled local asset must never hold the whole game behind the loading screen.
      // If Babylon finishes after the timeout, dispose the late result instead of leaking it.
      importPromise.then(lateResult => {
        if (!importTimedOut) return;
        for (const node of [...(lateResult.transformNodes || []), ...(lateResult.meshes || [])]) {
          try { node.dispose(false, true); } catch (disposeError) {}
        }
        for (const skeleton of lateResult.skeletons || []) {
          try { skeleton.dispose(); } catch (disposeError) {}
        }
      }).catch(() => {});
      const imported = await Promise.race([
        importPromise,
        new Promise((_, reject) => {
          importTimer = setTimeout(() => {
            importTimedOut = true;
            reject(new Error('WG2 model import timed out after 10000 ms: ' + id));
          }, 10000);
        })
      ]).finally(() => { if (importTimer !== null) clearTimeout(importTimer); });
      const sourceRoot = new B.TransformNode('WG2 imported source ' + id, scene);
      const importedNodes = [...new Set([...(imported.transformNodes || []), ...(imported.meshes || [])])];
      for (const node of importedNodes) if (!node.parent) node.parent = sourceRoot;
      const meshes = (imported.meshes || []).filter(mesh => mesh.getTotalVertices?.() > 0);
      if (!meshes.length) throw new Error('GLTF contains no renderable meshes');
      let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      for (const mesh of meshes) {
        mesh.computeWorldMatrix(true);
        const bounds=mesh.getBoundingInfo().boundingBox;
        minX=Math.min(minX,bounds.minimumWorld.x);minY=Math.min(minY,bounds.minimumWorld.y);minZ=Math.min(minZ,bounds.minimumWorld.z);
        maxX=Math.max(maxX,bounds.maximumWorld.x);maxY=Math.max(maxY,bounds.maximumWorld.y);maxZ=Math.max(maxZ,bounds.maximumWorld.z);
        mesh.isPickable=false;mesh.checkCollisions=false;mesh.receiveShadows=!mobile;
        // Preserve Babylon frustum culling; force-selecting every imported submesh
        // kept off-screen city assets active on every mobile frame.
        mesh.alwaysSelectAsActiveMesh=false;mesh.renderingGroupId=0;
      }
      const bounds={minX,minY,minZ,maxX,maxY,maxZ,width:maxX-minX,height:maxY-minY,depth:maxZ-minZ};
      if (!(bounds.width>0 && bounds.height>0 && bounds.depth>0)) throw new Error('Invalid model bounds');
      sourceRoot.setEnabled(false);
      loaded.set(id,{id,definition,sourceRoot,bounds,meshes:meshes.length});
      completed++;
      onProgress({phase:'model',id,index:completed,total:wanted.length,status:'loaded'});
      console.info('[WG2] Imported model',id,'triangles',definition.polycount || 'unknown');
    } catch (error) {
      completed++;
      onProgress({phase:'model',id,index:completed,total:wanted.length,status:'failed'});
      console.warn('[WG2] Model import failed; only this asset uses its local fallback:',id,error);
    }
  }

  let instanceCount=0;
  const place=(id, options={})=>{
    const source=loaded.get(id);
    if(!source)return null;
    const name=options.name || ('WG2 ' + id + ' instance');
    const instance=source.sourceRoot.clone(name,null,false);
    if(!instance)return null;
    instance.setEnabled(true);
    const b=source.bounds;
    const horizontal=Math.max(b.width,b.depth);
    let scale=Number.isFinite(options.targetHeight)&&options.targetHeight>0?options.targetHeight/b.height:
      Number.isFinite(options.targetSpan)&&options.targetSpan>0?options.targetSpan/horizontal:
      Number.isFinite(options.targetWidth)&&options.targetWidth>0?options.targetWidth/Math.max(b.width,b.depth):1;
    if(!Number.isFinite(scale)||scale<=0)scale=1;
    instance.scaling.setAll(scale);
    instance.rotation.y=options.rotationY || 0;
    instance.position.set(options.x||0,(options.y||0)-b.minY*scale,options.z||0);
    for(const mesh of instance.getChildMeshes(false)){
      mesh.isPickable=false;mesh.checkCollisions=false;mesh.receiveShadows=!mobile;mesh.alwaysSelectAsActiveMesh=false;
      mesh.computeWorldMatrix(true);mesh.freezeWorldMatrix();
      if(!mobile&&shadowGen)shadowGen.addShadowCaster(mesh);
    }
    instanceCount++;
    if(mobile){const maxDistance=getWG2ModelRenderDistance(id,true);mobileLodInstances.push({root:instance,maxDistanceSquared:maxDistance*maxDistance});}
    return instance;
  };
  if(mobile&&mobileLodInstances.length&&scene.onBeforeRenderObservable){
    scene.onBeforeRenderObservable.add(()=>{
      const activeCamera=scene.metadata?.wg2CaptureCamera||scene.activeCamera,position=activeCamera?.globalPosition||activeCamera?.position;
      if(!position)return;
      for(const item of mobileLodInstances){
        const dx=item.root.position.x-position.x,dz=item.root.position.z-position.z,visible=dx*dx+dz*dz<=item.maxDistanceSquared;
        if(item.root.isEnabled()!==visible)item.root.setEnabled(visible);
      }
    });
  }
  return {
    available:[...loaded.keys()],
    instanceCount:()=>instanceCount,
    has:id=>loaded.has(id),
    place
  };
}
