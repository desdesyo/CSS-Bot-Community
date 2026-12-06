import { getBlueprintBuildReadiness, authorToWorldPosition, worldToAuthorPosition, validateWorldForgeBlueprint } from './worldforge-blueprint.mjs';
import { validateAssembledWorldForgeScene } from './worldforge-scene-assembler.mjs';

export const WORLDFORGE_RUNTIME_PACKAGE_FORMAT='solo-worldforge-runtime-package';
export const WORLDFORGE_RUNTIME_PACKAGE_VERSION=1;

/** The only boundary that converts canonical author XYZ placements to Babylon world XYZ. */
export function createWorldForgeRuntimePackage(scene,{target='babylonjs',includeBlueprint=true}={}) {
  validateAssembledWorldForgeScene(scene);
  const readiness=getBlueprintBuildReadiness(scene.blueprint);
  if(!readiness.ready)throw new Error('Runtime export blocked: '+readiness.reason);
  const unvalidated=scene.artifacts.filter(artifact=>artifact.validation?.passed!==true);
  if(unvalidated.length)throw new Error('Runtime export blocked: artifacts have not passed QA: '+unvalidated.map(artifact=>artifact.id+' ('+(artifact.validation?.issues||[]).join('; ')+')').join(' | '));
  const missingModelBytes=scene.artifacts.filter(artifact=>artifact.kind==='model'&&(!artifact.payload?.binaryBase64||!Number.isFinite(artifact.payload?.byteLength)||artifact.payload.byteLength<=0));
  if(missingModelBytes.length)throw new Error('Runtime export blocked: model artifacts must embed their GLB bytes: '+missingModelBytes.map(artifact=>artifact.id).join(', '));
  const entities=scene.placements.map(placement=>({
    entityId:placement.entityId,kind:placement.kind,
    position:authorToWorldPosition(scene.blueprint,placement.position),
    artifactId:placement.artifactId,properties:placement.properties,
    parameterSources:placement.parameterSources
  }));
  const restored=entities.map(item=>worldToAuthorPosition(scene.blueprint,item.position));
  for(let i=0;i<restored.length;i++)for(const axis of ['x','y','z'])if(Math.abs(restored[i][axis]-scene.placements[i].position[axis])>1e-9)throw new Error('Runtime coordinate round-trip failed for '+scene.placements[i].entityId);
  return {
    format:WORLDFORGE_RUNTIME_PACKAGE_FORMAT,version:WORLDFORGE_RUNTIME_PACKAGE_VERSION,target,
    sourceScene:{format:scene.format,version:scene.version,blueprintId:scene.blueprintId},
    coordinateSystem:'babylon-world-xyz',entities,artifacts:scene.artifacts,
    blueprint:includeBlueprint?scene.blueprint:undefined,
    qa:{blueprintReady:true,coordinateRoundTripPassed:true,entityCount:entities.length,artifactCount:scene.artifacts.length}
  };
}

export function validateWorldForgeRuntimePackage(pkg) {
  if(!pkg||pkg.format!==WORLDFORGE_RUNTIME_PACKAGE_FORMAT||pkg.version!==WORLDFORGE_RUNTIME_PACKAGE_VERSION||pkg.coordinateSystem!=='babylon-world-xyz'||!Array.isArray(pkg.entities)||!Array.isArray(pkg.artifacts)||pkg.qa?.blueprintReady!==true||pkg.qa?.coordinateRoundTripPassed!==true)throw new TypeError('Invalid WorldForge runtime package.');
  if(pkg.blueprint)validateWorldForgeBlueprint(pkg.blueprint);
  for(const artifact of pkg.artifacts){if(artifact?.validation?.passed!==true)throw new TypeError('Runtime package contains an artifact without passing QA: '+(artifact?.id||'unknown'));}
  for(const artifact of pkg.artifacts){if(artifact?.kind==='model'&&(!artifact.payload?.binaryBase64||!Number.isFinite(artifact.payload?.byteLength)||artifact.payload.byteLength<=0))throw new TypeError('Runtime package model artifact is missing embedded GLB bytes: '+(artifact?.id||'unknown'));}
  for(const entity of pkg.entities)if(!entity.position||!['x','y','z'].every(k=>Number.isFinite(entity.position[k])))throw new TypeError('Runtime entity has invalid Babylon coordinates.');
  return pkg;
}
