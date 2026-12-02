#!/usr/bin/env node
/**
 * Strict structural release gate for SOLO first-person viewmodel GLB packages.
 * This gate intentionally rejects incomplete/placeholder candidates; it never
 * upgrades a candidate to visually accepted status.
 */
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRejectedViewmodelLineage } from '../engine/v2/viewmodel-rejected-exemplars.mjs';

export const REQUIRED_BONES = [
  'VM_Root',
  'VM_Arm_L_Clavicle','VM_Arm_L_Upper','VM_Arm_L_Forearm','VM_Hand_L_Wrist',
  'VM_Arm_R_Clavicle','VM_Arm_R_Upper','VM_Arm_R_Forearm','VM_Hand_R_Wrist'
];
export const REQUIRED_SOCKETS = [
  'VM_WeaponRoot','VM_Grip_R','VM_Support_L','VM_Muzzle','VM_EjectionPort',
  'VM_MagWell','VM_SightLine','VM_ThrowableGrip','VM_MeleePivot'
];
export const REQUIRED_CLIPS = [
  'VM_Idle','VM_Equip','VM_Holster','VM_Reload_Tactical','VM_Reload_Empty',
  'VM_Throw','VM_Knife_Slash','VM_Knife_Stab','VM_Buttstrike','VM_Jam',
  'VM_Unjam','VM_Fire_Recoil'
];

function fail(errors, message) { errors.push(message); }
function parseGlb(bytes) {
  if (!Buffer.isBuffer(bytes)) bytes = Buffer.from(bytes);
  if (bytes.length < 20 || bytes.toString('ascii',0,4) !== 'glTF') throw new Error('Invalid GLB magic/header.');
  if (bytes.readUInt32LE(4) !== 2) throw new Error('Only glTF 2.0 GLB is supported.');
  if (bytes.readUInt32LE(8) !== bytes.length) throw new Error('GLB declared length does not match file length.');
  let offset=12, json=null, bin=null;
  while(offset+8<=bytes.length) {
    const length=bytes.readUInt32LE(offset), type=bytes.readUInt32LE(offset+4);
    offset+=8;
    if(offset+length>bytes.length) throw new Error('GLB chunk exceeds file bounds.');
    const chunk=bytes.subarray(offset,offset+length);
    if(type===0x4e4f534a) json=JSON.parse(chunk.toString('utf8').replace(/\\0+$/g,'').trim());
    if(type===0x004e4942) bin=chunk;
    offset+=length;
  }
  if(!json) throw new Error('GLB JSON chunk is missing.');
  return {gltf:json,bin};
}

export function inspectViewmodelPackage(gltf, manifest) {
  const errors=[], warnings=[];
  const nodes=gltf.nodes||[], meshes=gltf.meshes||[], skins=gltf.skins||[], animations=gltf.animations||[], materials=gltf.materials||[];
  const nodeNames=new Set(nodes.map(n=>n.name).filter(Boolean));
  const nodeIndexByName=new Map(nodes.map((n,i)=>[n.name,i]).filter(([name])=>name));
  const failIf=(condition,message)=>{if(condition)fail(errors,message);};
  const rejectedLineage=findRejectedViewmodelLineage(manifest);
  for(const rejected of rejectedLineage) fail(errors, 'Historical rejected MP5 exemplar matched: '+rejected.id+'. '+rejected.rejection);
  failIf(manifest?.version!==1,'Manifest version must be 1.');
  failIf(manifest?.kind!=='arms-viewmodel','Manifest kind must be arms-viewmodel.');
  failIf(!manifest?.assetId,'Manifest assetId is required.');
  failIf(!manifest?.source?.uri || !manifest?.source?.sha256,'Source URI and SHA-256 provenance are required.');
  failIf(!manifest?.authoring?.method || !['blender-authored','permitted-source-adaptation','constrained-reconstruction','sfm-mvs'].includes(manifest.authoring.method),'Unsupported or missing authoring method.');
  failIf(manifest?.authoring?.primitiveOnly!==false,'Primitive-only or unverified primitive construction is forbidden.');
  failIf(!Array.isArray(manifest?.authoring?.evidence) || manifest.authoring.evidence.length<2,'At least two authoring evidence records are required (references, orthographic checks, or source project).');
  failIf(!skins.length,'A skinned armature is required.');
  failIf(!meshes.length,'Renderable meshes are required.');

  const mapped=manifest?.rig?.canonicalBoneMap||{};
  for(const canonical of REQUIRED_BONES) {
    const actual=mapped[canonical];
    failIf(!actual || !nodeIndexByName.has(actual),`Missing canonical bone mapping: ${canonical}.`);
  }
  const skin=skins[0], jointSet=new Set(skin?.joints||[]);
  for(const canonical of REQUIRED_BONES) {
    const actual=mapped[canonical], idx=nodeIndexByName.get(actual);
    if(idx!==undefined) failIf(!jointSet.has(idx),`Mapped bone is not part of the skin joints: ${canonical}.`);
  }
  failIf((skin?.joints||[]).length<40,'Arm/hand rig must expose at least 40 joints including finger articulation.');

  for(const socket of REQUIRED_SOCKETS) {
    const actual=manifest?.sockets?.[socket]||socket;
    failIf(!nodeIndexByName.has(actual),`Missing required attachment socket: ${socket}.`);
  }

  let vertexCount=0, triangleCount=0, weightedPrimitiveCount=0, unweightedPrimitiveCount=0;
  for(const mesh of meshes) for(const primitive of mesh.primitives||[]) {
    const attrs=primitive.attributes||{};
    const positionAccessor=gltf.accessors?.[attrs.POSITION];
    const indexAccessor=primitive.indices===undefined?null:gltf.accessors?.[primitive.indices];
    vertexCount+=positionAccessor?.count||0;
    triangleCount+=(indexAccessor?.count||positionAccessor?.count||0)/3;
    if(attrs.JOINTS_0!==undefined && attrs.WEIGHTS_0!==undefined) weightedPrimitiveCount++;
    else unweightedPrimitiveCount++;
  }
  failIf(vertexCount<1500,'Arms geometry is below the 1,500-vertex minimum; inspect for placeholder or cutout geometry.');
  failIf(triangleCount<1500,'Arms geometry is below the 1,500-triangle minimum; inspect for placeholder geometry.');
  failIf(!weightedPrimitiveCount || unweightedPrimitiveCount>0,'Every arms primitive must have JOINTS_0 and WEIGHTS_0 skinning attributes.');
  failIf(materials.length<3,'At least three distinct authored material slots are required for arms/sleeves/gloves.');

  const clipNames=new Set(animations.map(a=>a.name));
  for(const clip of REQUIRED_CLIPS) failIf(!clipNames.has(clip),`Missing required animation clip: ${clip}.`);
  for(const clip of animations) failIf(!(clip.channels||[]).length,`Animation has no channels: ${clip.name||'(unnamed)'}.`);
  failIf(manifest?.animation?.fps!==30,'Animation manifest must declare the agreed 30 fps authoring rate.');
  for(const event of ['magazine_out','magazine_in','bolt_release','throw_release','melee_contact_start','melee_contact_end','buttstrike_contact_start','buttstrike_contact_end','unjam_complete','animation_ready']) {
    failIf(!Number.isFinite(manifest?.animation?.events?.[event]),`Missing numeric animation event frame: ${event}.`);
  }
  failIf(manifest?.gameplay?.presentationOnly!==true,'Animation must be marked presentationOnly; gameplay authority stays outside clips.');
  failIf(manifest?.gameplay?.jamProbability===undefined || manifest.gameplay.jamProbability<0 || manifest.gameplay.jamProbability>1,'Jam probability must be explicitly configured in [0,1].');
  if(manifest?.gameplay?.jamProbability>0 && !clipNames.has('VM_Jam')) fail(errors,'Non-zero jam probability requires VM_Jam.');
  failIf(manifest?.visualReview?.status!=='approved','Visual review is not approved; CI cannot approve appearance.');
  failIf(!manifest?.visualReview?.evidence?.length,'Visual review evidence is required.');
  failIf(!manifest?.performance?.device || !Number.isFinite(manifest?.performance?.fpsAverage),'Target-device performance evidence is required; do not infer FPS from CI.');

  return {ok:errors.length===0,errors,warnings,metrics:{nodes:nodes.length,meshes:meshes.length,skins:skins.length,joints:skin?.joints?.length||0,vertices:vertexCount,triangles:Math.floor(triangleCount),materials:materials.length,clips:animations.length,weightedPrimitives:weightedPrimitiveCount}};
}

export async function validateFiles(glbPath, manifestPath) {
  const [bytes,manifestBytes]=await Promise.all([readFile(glbPath),readFile(manifestPath)]);
  const {gltf}=parseGlb(bytes);
  return inspectViewmodelPackage(gltf,JSON.parse(manifestBytes.toString('utf8')));
}

const invoked=process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(invoked) {
  const args=process.argv.slice(2);
  if(args.includes('--help')||args.length!==2) {
    console.log('Usage: node tools/viewmodel-quality-gate.mjs <candidate.glb> <viewmodel.manifest.json>');
    process.exitCode=args.includes('--help')?0:2;
  } else {
    try {
      const result=await validateFiles(resolve(args[0]),resolve(args[1]));
      console.log(JSON.stringify(result,null,2));
      if(!result.ok) process.exitCode=1;
    } catch(error) {
      console.error(error.stack||String(error));
      process.exitCode=1;
    }
  }
}
