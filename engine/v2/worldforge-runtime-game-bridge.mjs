/** Loads a published WorldForge package into an existing SOLO Babylon scene. */
export async function loadPublishedWorldForgeRuntimeOverlay({BABYLON,scene,mapId,packageId,getGeneratedAssetById,instantiateWorldForgeRuntimePackage,shadowGenerator=null}={}){
 if(!packageId)return {loaded:false,reason:'no-package-id'};
 if(typeof getGeneratedAssetById!=='function'||typeof instantiateWorldForgeRuntimePackage!=='function')throw new TypeError('Runtime package bridge dependencies are required.');
 const record=await getGeneratedAssetById(packageId);
 if(!record?.blob||typeof record.blob.text!=='function')throw new Error('Published WorldForge Runtime Package was not found in IndexedDB.');
 if(record.metadata?.category!=='runtime-package'||record.metadata?.kind!=='worldforge-runtime-package'||record.metadata?.format!=='solo-worldforge-runtime-package'||record.metadata?.version!==1||record.metadata?.mapId!==mapId)throw new Error('Published Runtime Package metadata does not match the selected SOLO map.');
 const pkg=JSON.parse(await record.blob.text());
 const runtime=await instantiateWorldForgeRuntimePackage(BABYLON,scene,pkg,{strict:true});
 for(const mesh of runtime.meshes||[])shadowGenerator?.addShadowCaster?.(mesh,true);
 return {loaded:true,mapId,packageId,qa:runtime.qa,runtime};
}
