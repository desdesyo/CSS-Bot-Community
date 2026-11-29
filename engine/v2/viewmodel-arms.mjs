// CC0 WRAD ARMS adapter for SOLO Engine V2.
// The source GLB supplies a real skinned, 50-bone armature. SOLO adds military
// fabric sleeves, reinforced tactical gloves and weapon-specific bone poses.
export async function loadTacticalViewmodelArms(B, scene, parent, mobile = false) {
  if (!B.SceneLoader?.ImportMeshAsync) throw new Error('Babylon glTF loader is unavailable');
  const imported = await B.SceneLoader.ImportMeshAsync('', './assets/viewmodel/', 'wrad-arms.glb', scene);
  const skeleton = imported.skeletons?.[0];
  if (!skeleton) throw new Error('WRAD ARMS asset has no skin skeleton');
  const skinnedMeshes = imported.meshes.filter(mesh => mesh.skeleton === skeleton);
  if (!skinnedMeshes.length) throw new Error('WRAD ARMS skeleton is not assigned to a mesh');
  const skinMesh = skinnedMeshes.reduce((best, mesh) =>
    mesh.getTotalVertices() > best.getTotalVertices() ? mesh : best);
  const modelRoot = imported.transformNodes?.find(node => node.name === 'arms')
    || imported.meshes.find(mesh => !mesh.parent);
  if (!modelRoot) throw new Error('WRAD ARMS root node is missing');

  modelRoot.parent = parent;
  modelRoot.position.set(0, -.205, .245);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scaling.setAll(mobile ? .078 : .084);

  const glove = new B.PBRMaterial('SOLO tactical glove graphite', scene);
  glove.albedoColor = B.Color3.FromHexString('#20292e');
  glove.roughness = .96;
  glove.metallic = .015;
  const cloth = new B.PBRMaterial('SOLO combat sleeve cold graphite', scene);
  cloth.albedoColor = B.Color3.FromHexString('#354149');
  cloth.roughness = .99;
  cloth.metallic = 0;
  const clothEdge = new B.PBRMaterial('SOLO sleeve seam and elbow reinforcement', scene);
  clothEdge.albedoColor = B.Color3.FromHexString('#202a30');
  clothEdge.roughness = .94;
  clothEdge.metallic = .02;

  glove.freeze();
  cloth.freeze();
  clothEdge.freeze();

  for (const mesh of skinnedMeshes) {
    mesh.material = glove;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    mesh.receiveShadows = false;
    mesh.computeBonesUsingShaders = true;
  }

  const bone = name => skeleton.bones.find(item => item.name === name);
  const reference = skinMesh;
  const attachments = [];
  const makeSleeve = (name, boneName, radius, material, lengthScale = 1.08) => {
    const joint = bone(boneName);
    if (!joint) throw new Error('WRAD ARMS expected bone missing: ' + boneName);
    const length = Math.max(.55, joint.getLength?.() || .9);
    const sleeve = B.MeshBuilder.CreateCapsule(name, {
      height: length * lengthScale,
      radius,
      tessellation: mobile ? 10 : 14,
      subdivisions: 2
    }, scene);
    sleeve.material = material;
    sleeve.isPickable = false;
    sleeve.renderingGroupId = 1;
    sleeve.attachToBone(joint, reference);
    sleeve.position.set(0, length * .5, 0);
    attachments.push(sleeve);
    return sleeve;
  };

  // These rigid overlays follow the skinned arm bones; the base mesh remains
  // the actual CC0 rigged model rather than the former procedural arm stand-in.
  for (const side of ['l', 'r']) {
    makeSleeve('SOLO combat upper sleeve ' + side, 'bicep.' + side, .49, cloth, 1.10);
    makeSleeve('SOLO combat forearm sleeve ' + side, 'forearm.' + side, .39, cloth, 1.04);
    const wrist = bone('wrist.' + side);
    if (wrist) {
      const cuff = B.MeshBuilder.CreateTorus('SOLO reinforced glove cuff ' + side, {
        diameter: .92, thickness: .105, tessellation: mobile ? 10 : 14
      }, scene);
      cuff.material = clothEdge;
      cuff.isPickable = false;
      cuff.renderingGroupId = 1;
      cuff.attachToBone(wrist, reference);
      cuff.position.set(0, -.16, 0);
      cuff.scaling.set(.62, .62, .62);
      attachments.push(cuff);

      const knuckle = B.MeshBuilder.CreateBox('SOLO glove knuckle plate ' + side, {
        width: .88, height: .20, depth: .54
      }, scene);
      knuckle.material = clothEdge;
      knuckle.isPickable = false;
      knuckle.renderingGroupId = 1;
      knuckle.attachToBone(wrist, reference);
      knuckle.position.set(0, .42, .16);
      attachments.push(knuckle);
    }
  }

  const baseRotations = new Map();
  for (const item of skeleton.bones) {
    const q = item.getRotationQuaternion?.(B.Space.LOCAL);
    baseRotations.set(item.name, {
      base: q?.clone?.() || B.Quaternion.Identity(),
      delta: new B.Quaternion(),
      result: new B.Quaternion()
    });
  }
  const poseBone = (name, pitch = 0, yaw = 0, roll = 0) => {
    const target = bone(name);
    const state = baseRotations.get(name);
    if (!target || !state) return;
    B.Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, state.delta);
    state.base.multiplyToRef(state.delta, state.result);
    target.setRotationQuaternion(state.result, B.Space.LOCAL);
  };

  function update(pose = {}) {
    const reload = Math.max(0, Math.min(1, pose.reload || 0));
    const knife = Math.max(0, Math.min(1, pose.knife || 0));
    const movement = Math.max(0, Math.min(1, pose.movement || 0));
    const sprint = Math.max(0, Math.min(1, pose.sprint || 0));
    const recoil = Math.max(0, Math.min(1.8, pose.recoil || 0));
    const breathing = pose.breathing || 0;
    const gait = pose.gait || 0;
    const sway = pose.sway || 0;

    // Right hand stays on the M4 pistol grip; left hand supports the handguard.
    // Reload temporarily releases the support hand and reaches toward the magwell.
    poseBone('shoulder.r', -.05 - sprint * .07, .02, -.04);
    poseBone('bicep.r', -.10 - movement * gait * .025 - knife * .18, .04, -.03 - knife * .22);
    poseBone('forearm.r', -.08 - recoil * .035 - reload * .22 - knife * .58, .02, knife * .16);
    poseBone('wrist.r', -.04 - reload * .18 - knife * .42, 0, -.02 - knife * .18);

    poseBone('shoulder.l', -.03 - sprint * .06, -.025, .035);
    poseBone('bicep.l', -.16 - reload * .48 + knife * .10, -.035 + sway * .2, .04);
    poseBone('forearm.l', -.12 - reload * .66 + knife * .22, .025, .035 + reload * .18);
    poseBone('wrist.l', -.05 - reload * .36 + knife * .28, 0, .025 + reload * .24);

    // Curled fingers create a closed support grip and a controlled trigger grip.
    for (const side of ['l', 'r']) {
      for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
        for (let segment = 1; segment <= 3; segment++) {
          const thumb = finger === 'thumb';
          const trigger = side === 'r' && finger === 'index';
          const curl = side === 'l' ? .42 : trigger ? .30 : .48;
          const amount = curl + reload * (side === 'l' ? .10 : .03) + knife * .16;
          poseBone('finger_' + finger + segment + '.' + side, -amount * (thumb ? .72 : 1), 0, 0);
        }
      }
    }
    void breathing;
  }

  update();
  return {
    root: modelRoot,
    skeleton,
    mesh: skinMesh,
    triangleCount: Math.round(skinMesh.getTotalIndices() / 3),
    boneCount: skeleton.bones.length,
    update,
    dispose() {
      for (const attachment of attachments) attachment.dispose();
      modelRoot.dispose(false, false);
      glove.dispose();
      cloth.dispose();
      clothEdge.dispose();
    }
  };
}
