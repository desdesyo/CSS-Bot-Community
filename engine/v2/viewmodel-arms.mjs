// CC0 WRAD ARMS adapter for SOLO Engine V2.
// Real skinned GLB arms; vertex weights split combat sleeves from tactical gloves.
export async function loadTacticalViewmodelArms(B, scene, parent, mobile = false, gripAnchors = null) {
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

  const requiredBones = [
    'shoulder.l','bicep.l','forearm.l','wrist.l',
    'shoulder.r','bicep.r','forearm.r','wrist.r',
    'finger_index1.l','finger_index1.r'
  ];
  const boneByName = new Map(skeleton.bones.map(item => [item.name, item]));
  const missing = requiredBones.filter(name => !boneByName.has(name));
  if (missing.length) throw new Error('WRAD ARMS rig mismatch: ' + missing.join(', '));

  modelRoot.parent = parent;
  // The model is authored in a large Blender armature coordinate space. Keep
  // this calibration in one place so the complete rig moves as a single unit.
  modelRoot.position.set(0, -.205, .245);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scaling.setAll(mobile ? .078 : .084);

  const skinMaterial = new B.PBRMaterial('SOLO graphite combat sleeves and tactical gloves', scene);
  skinMaterial.albedoColor = B.Color3.White();
  skinMaterial.roughness = .91;
  skinMaterial.metallic = 0;
  skinMaterial.useVertexColors = true;
  skinMaterial.useAlphaFromAlbedoTexture = false;
  skinMaterial.backFaceCulling = false;

  // WRAD ARMS is one skinned primitive. Use its actual JOINTS_0/WEIGHTS_0
  // vertex influences to color the sleeve and hand regions independently.
  // This avoids assigning a glove material to the entire arm mesh.
  for (const mesh of skinnedMeshes) {
    const indices = mesh.getVerticesData(B.VertexBuffer.MatricesIndicesKind);
    const weights = mesh.getVerticesData(B.VertexBuffer.MatricesWeightsKind);
    const positions = mesh.getVerticesData(B.VertexBuffer.PositionKind);
    if (!indices || !weights || !positions) {
      throw new Error('WRAD ARMS mesh is missing position or skin-weight vertex data');
    }
    const vertexCount = positions.length / 3;
    const colors = new Float32Array(vertexCount * 4);
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      let clothWeight = 0;
      let gloveWeight = 0;
      let wristWeight = 0;
      let otherWeight = 0;
      for (let influence = 0; influence < 4; influence++) {
        const offset = vertex * 4 + influence;
        const weight = weights[offset] || 0;
        if (weight <= 0) continue;
        const joint = skeleton.bones[indices[offset]];
        const name = joint?.name || '';
        if (/^wrist\\./.test(name)) { gloveWeight += weight; wristWeight += weight; }
        else if (/^(finger_|socket\\.)/.test(name)) gloveWeight += weight;
        else if (/^(shoulder\\.|bicep\\.|forearm)/.test(name)) clothWeight += weight;
        else otherWeight += weight;
      }
      const total = clothWeight + gloveWeight + otherWeight || 1;
      clothWeight /= total;
      gloveWeight /= total;
      otherWeight /= total;
      // Blend at elbow/wrist boundaries to avoid a hard painted seam.
      const cloth = [0.19, 0.25, 0.29];
      const glove = [0.075, 0.095, 0.11];
      const neutral = [0.14, 0.17, 0.19];
      const clothMix = clothWeight + otherWeight * .35;
      const gloveMix = gloveWeight + otherWeight * .65;
      const sum = clothMix + gloveMix || 1;
      const c = [
        (cloth[0] * clothMix + glove[0] * gloveMix) / sum,
        (cloth[1] * clothMix + glove[1] * gloveMix) / sum,
        (cloth[2] * clothMix + glove[2] * gloveMix) / sum
      ];
      // A restrained graphite panel on the back of each hand suggests glove reinforcement.
      const panel = Math.min(.28, wristWeight * .32);
      c[0] += panel * .045;
      c[1] += panel * .055;
      c[2] += panel * .065;
      // Slightly darker reinforcement at shoulder and forearm twist regions.
      const reinforcement = clothWeight > .7 && (vertex % 11 === 0) ? .94 : 1;
      const i = vertex * 4;
      colors[i] = c[0] * reinforcement + neutral[0] * .015;
      colors[i + 1] = c[1] * reinforcement + neutral[1] * .015;
      colors[i + 2] = c[2] * reinforcement + neutral[2] * .015;
      colors[i + 3] = 1;
    }
    mesh.setVerticesData(B.VertexBuffer.ColorKind, colors, false, 4);
    mesh.material = skinMaterial;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.renderingGroupId = 1;
    mesh.receiveShadows = false;
    mesh.computeBonesUsingShaders = true;
  }
  skinMaterial.freeze();

  // M4 grip anchors move with the weapon and magazine. Babylon's two-bone IK
  // solves the bicep/forearm chain so the wrists stay on those anchors.
  modelRoot.computeWorldMatrix(true);
  let rightIK = null;
  let leftIK = null;
  if (B.BoneIKController && gripAnchors?.right && gripAnchors?.left && gripAnchors?.rightPole && gripAnchors?.leftPole) {
    try {
      rightIK = new B.BoneIKController(modelRoot, boneByName.get('forearm.r'), {
        targetMesh: gripAnchors.right,
        poleTargetMesh: gripAnchors.rightPole,
        poleAngle: Math.PI
      });
      leftIK = new B.BoneIKController(modelRoot, boneByName.get('forearm.l'), {
        targetMesh: gripAnchors.left,
        poleTargetMesh: gripAnchors.leftPole,
        poleAngle: Math.PI
      });
    } catch (error) {
      console.warn('SOLO viewmodel IK initialization failed; using authored bone poses.', error);
      rightIK = null;
      leftIK = null;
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
    const target = boneByName.get(name);
    const state = baseRotations.get(name);
    if (!target || !state) return;
    B.Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, state.delta);
    state.base.multiplyToRef(state.delta, state.result);
    target.setRotationQuaternion(state.result, B.Space.LOCAL);
  };
  const smooth01 = value => {
    const x = Math.max(0, Math.min(1, value));
    return x * x * (3 - 2 * x);
  };

  function update(pose = {}) {
    const reloadActive = !!pose.reloadActive;
    const progress = Math.max(0, Math.min(1, pose.reloadProgress || 0));
    const legacyReload = Math.max(0, Math.min(1, pose.reload || 0));
    const reach = reloadActive
      ? smooth01((progress - .10) / .24) * (1 - smooth01((progress - .57) / .30))
      : legacyReload;
    const magGrip = reloadActive
      ? smooth01((progress - .25) / .10) * (1 - smooth01((progress - .58) / .10))
      : 0;
    const movement = Math.max(0, Math.min(1, pose.movement || 0));
    const sprint = Math.max(0, Math.min(1, pose.sprint || 0));
    const recoil = Math.max(0, Math.min(1.8, pose.recoil || 0));
    const breathing = pose.breathing || 0;
    const gait = pose.gait || 0;
    const sway = pose.sway || 0;
    const knife = Math.max(0, Math.min(1, pose.knife || 0));
    const rifleSelected = pose.weapon !== 'pistol' && pose.weapon !== 'knife';

    // M4 support hand: release the handguard, reach to the moving magwell,
    // close around the magazine, then return to the fore-end as insertion ends.
    poseBone('shoulder.r', -.05 - sprint * .07, .02, -.04);
    poseBone('bicep.r', -.10 - movement * gait * .025 - knife * .18, .04, -.03 - knife * .22);
    poseBone('forearm.r', -.08 - recoil * .035 - (reloadActive && rifleSelected ? .025 : 0) - knife * .58, .02, -.015 + knife * .16);
    poseBone('wrist.r', -.04 - knife * .42, 0, -.02 - knife * .18);

    const supportReach = reach * (reloadActive && rifleSelected ? 1 : 0);
    poseBone('shoulder.l', -.03 - sprint * .06 + breathing * .004, -.025 - supportReach * .10, .035 + supportReach * .16);
    poseBone('bicep.l', -.16 - supportReach * .34 + knife * .10 + gait * movement * .012, -.035 - supportReach * .14 + sway * .2, .04 + supportReach * .24);
    poseBone('forearm.l', -.12 - supportReach * .82 + knife * .22, .025 + supportReach * .13, .035 + supportReach * .17);
    poseBone('wrist.l', -.05 - supportReach * (.24 + magGrip * .18) + knife * .28, supportReach * .06, .025 + supportReach * (.12 + magGrip * .16));

    for (const side of ['l', 'r']) {
      for (const finger of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
        for (let segment = 1; segment <= 3; segment++) {
          const thumb = finger === 'thumb';
          const trigger = side === 'r' && finger === 'index';
          const isSupport = side === 'l';
          const baseCurl = isSupport ? .42 : trigger ? .30 : .48;
          const release = isSupport ? supportReach * (1 - magGrip) : 0;
          const grab = isSupport ? magGrip * .36 : 0;
          const amount = baseCurl - release * .34 + grab + knife * .16;
          poseBone('finger_' + finger + segment + '.' + side, -amount * (thumb ? .72 : 1), 0, 0);
        }
      }
    }
    if (rifleSelected) {
      rightIK?.update();
      if (leftIK) {
        leftIK.targetMesh = reloadActive && gripAnchors?.leftMag && magGrip > .35
          ? gripAnchors.leftMag
          : gripAnchors?.left;
        leftIK.update();
      }
    }
  }

  update();
  return {
    root: modelRoot,
    skeleton,
    mesh: skinMesh,
    triangleCount: Math.round(skinMesh.getTotalIndices() / 3),
    boneCount: skeleton.bones.length,
    ikEnabled: !!rightIK && !!leftIK,
    update,
    dispose() {
      modelRoot.dispose(false, false);
      skinMaterial.dispose();
    }
  };
}
