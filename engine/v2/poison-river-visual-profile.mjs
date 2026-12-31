/** Poison River-only rendering profile. Keeps expensive visual features bounded on mobile GPUs. */
export const POISON_RIVER_VISUAL_PROFILE = Object.freeze({
  renderDistance: 84,
  fogDensity: Object.freeze({ mobile: 0.010, desktop: 0.0085 }),
  anisotropy: Object.freeze({ mobile: 8, desktop: 16 }),
  ao: Object.freeze({
    mobile: Object.freeze({ ratio: 0.25, samples: 4, radius: 1.8, strength: 0.42 }),
    desktop: Object.freeze({ ratio: 0.35, samples: 6, radius: 2.0, strength: 0.48 })
  }),
  fogColor: '#82969b'
});

function hasValidMaterialDispatch(material, depth = 0) {
  if (!material || depth > 4 || typeof material.needAlphaBlending !== 'function' || typeof material.needAlphaTesting !== 'function') return false;
  if (Array.isArray(material.subMaterials)) return material.subMaterials.every(sub => !sub || hasValidMaterialDispatch(sub, depth + 1));
  return true;
}

export function getPoisonRiverVisualTier({ mobile = false, maxAnisotropy = 16 } = {}) {
  const requested = mobile ? POISON_RIVER_VISUAL_PROFILE.anisotropy.mobile : POISON_RIVER_VISUAL_PROFILE.anisotropy.desktop;
  return Object.freeze({
    renderDistance: POISON_RIVER_VISUAL_PROFILE.renderDistance,
    anisotropy: Math.max(1, Math.min(requested, Number.isFinite(maxAnisotropy) ? maxAnisotropy : requested)),
    ao: mobile ? POISON_RIVER_VISUAL_PROFILE.ao.mobile : POISON_RIVER_VISUAL_PROFILE.ao.desktop,
    fogDensity: mobile ? POISON_RIVER_VISUAL_PROFILE.fogDensity.mobile : POISON_RIVER_VISUAL_PROFILE.fogDensity.desktop
  });
}

/** Apply only to the active Poison River scene. All operations are capability-checked and non-fatal. */
export function applyPoisonRiverVisualProfile(B, scene, { mobile = false, camera = scene?.activeCamera } = {}) {
  if (!B || !scene) return { applied: false, reason: 'scene-unavailable' };
  const caps = scene.getEngine?.()?.getCaps?.() || {};
  const tier = getPoisonRiverVisualTier({ mobile, maxAnisotropy: caps.maxAnisotropy || 16 });
  if (camera) {
    camera.minZ = Math.min(camera.minZ || 0.08, 0.08);
    camera.maxZ = tier.renderDistance;
  }
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogDensity = tier.fogDensity;
  scene.fogColor = B.Color3.FromHexString(POISON_RIVER_VISUAL_PROFILE.fogColor);
  scene.fogEnabled = true;

  let filteredTextures = 0;
  for (const texture of scene.textures || []) {
    if (!texture || texture.isCube || texture.name?.includes('sky')) continue;
    try {
      texture.anisotropicFilteringLevel = tier.anisotropy;
      filteredTextures++;
    } catch {}
  }

  const rendererName = scene.getEngine?.()?.getGlInfo?.()?.renderer || '';
  const softwareRenderer = /swiftshader|llvmpipe|software/i.test(rendererName);
  let ao = { enabled: false, reason: softwareRenderer ? 'software-renderer-performance-fallback' : 'unsupported' };
  if (!softwareRenderer && typeof B.SSAO2RenderingPipeline === 'function' && camera) {
    try {
      const quality = tier.ao;
      const pipeline = new B.SSAO2RenderingPipeline(
        'Poison River contact AO',
        scene,
        { ssaoRatio: quality.ratio, blurRatio: quality.ratio },
        [camera]
      );
      pipeline.samples = quality.samples;
      pipeline.radius = quality.radius;
      pipeline.totalStrength = quality.strength;
      pipeline.expensiveBlur = false;
      pipeline.base = 0.18;
      pipeline.maxZ = tier.renderDistance;
      scene.metadata = scene.metadata || {};
      scene.metadata.poisonRiverAO = pipeline;
      ao = { enabled: true, ratio: quality.ratio, samples: quality.samples, radius: quality.radius, strength: quality.strength };
    } catch (error) {
      ao = { enabled: false, reason: String(error?.message || error).slice(0, 160) };
    }
  }

  const reflectionResolution = mobile || softwareRenderer ? 64 : 128;
  let waterReflection = { enabled: false, reason: 'water-or-reflection-probe-unavailable' };
  const water = scene.getMeshByName?.('PR toxic river');
  if (water && typeof B.ReflectionProbe === 'function' && water.material) {
    try {
      const probe = new B.ReflectionProbe('PR natural wet-environment probe', reflectionResolution, scene, true);
      probe.position.set(0, -0.5, 0);
      probe.refreshRate = 1;
      let skippedInvalidReflectionMaterials = 0;
      probe.renderList = (scene.meshes || []).filter(mesh => {
        if (mesh === water || /water|stream|waterfall|spring pool/i.test(mesh.name || '') || !mesh.isVisible || mesh.visibility <= 0) return false;
        const material = mesh.material;
        if (!hasValidMaterialDispatch(material)) {
          if (material) skippedInvalidReflectionMaterials++;
          return false;
        }
        return true;
      });
      scene.metadata = scene.metadata || {};
      scene.metadata.poisonRiverReflectionProbe = probe;
      // Let the first bounded capture finish before materials start sampling this cube map.
      scene.onAfterRenderObservable.addOnce(() => {
        probe.refreshRate = 0;
        water.material.setTexture?.('reflectionSampler', probe.cubeTexture);
        water.metadata = { ...(water.metadata || {}), reflectionReady: true };
        let wetMaterials = 0;
        let invalidWetMaterialClones = 0;
        const clones = new Map();
        const wetSurface = /^PR /i;
        const excluded = /ground|terrain|trail|path|grass|river|water|stream|waterfall|sky|floor|overlay|debug|collider|trigger|marker|indicator|hud|tactic/i;
        for (const mesh of scene.meshes || []) {
          if (!mesh?.isVisible || mesh.visibility <= 0 || !mesh.material || excluded.test(mesh.name || '') || !wetSurface.test(mesh.name || '')) continue;
          const source = mesh.material;
          const materialType = source.getClassName?.() || '';
          if (!materialType.includes('PBR') && !materialType.includes('Standard')) continue;
          let wet = clones.get(source);
          if (!wet) {
            wet = source.clone(source.name + ' · post-rain');
            if (!wet) continue;
            if (!hasValidMaterialDispatch(wet)) { invalidWetMaterialClones++; continue; }
            wet.reflectionTexture = probe.cubeTexture;
            if (materialType.includes('PBR')) {
              const roughness = Number.isFinite(source.roughness) ? source.roughness : 0.82;
              wet.roughness = Math.max(0.32, Math.min(0.88, roughness * 0.82));
              wet.environmentIntensity = mobile ? 0.28 : 0.42;
              wet.reflectivityColor = new B.Color3(0.38, 0.45, 0.49);
            } else {
              wet.specularColor = new B.Color3(0.28, 0.34, 0.38);
              wet.specularPower = 64;
            }
            clones.set(source, wet);
          }
          mesh.material = wet;
          mesh.metadata = { ...(mesh.metadata || {}), poisonRiverPostRainSurface: true };
          wetMaterials++;
        }
        if (scene.metadata.poisonRiverVisualProfile) {
          scene.metadata.poisonRiverVisualProfile.wetSurfaceMaterials = wetMaterials;
          scene.metadata.poisonRiverVisualProfile.invalidWetMaterialClones = invalidWetMaterialClones;
          scene.metadata.poisonRiverVisualProfile.invalidSceneMaterials = (scene.meshes || []).filter(mesh => mesh?.isVisible && mesh.visibility > 0 && mesh.material && !hasValidMaterialDispatch(mesh.material)).map(mesh => ({ mesh: mesh.name, material: mesh.material?.name || null, className: mesh.material?.getClassName?.() || null, subMaterials: mesh.material?.subMaterials?.map(sub => ({ name: sub?.name || null, className: sub?.getClassName?.() || null, needAlphaBlending: typeof sub?.needAlphaBlending, needAlphaTesting: typeof sub?.needAlphaTesting })) || [] })).slice(0, 20);
          scene.metadata.poisonRiverVisualProfile.waterReflection.ready = true;
        }
      });
      waterReflection = { enabled: true, resolution: reflectionResolution, refresh: 'single-capture', skippedInvalidMaterials: skippedInvalidReflectionMaterials };
    } catch (error) {
      waterReflection = { enabled: false, reason: String(error?.message || error).slice(0, 160) };
    }
  }

  scene.metadata = scene.metadata || {};
  scene.metadata.poisonRiverVisualProfile = {
    renderDistance: tier.renderDistance,
    anisotropy: tier.anisotropy,
    filteredTextures,
    fogDensity: tier.fogDensity,
    ao,
    waterReflection,
    wetSurfaceMaterials: 0,
    invalidWetMaterialClones: 0,
    invalidSceneMaterials: []
  };
  return scene.metadata.poisonRiverVisualProfile;
}

/** Runtime fallback: remove AO before asking the mobile GPU to lower scene resolution. */
export function disablePoisonRiverAO(scene) {
  const pipeline = scene?.metadata?.poisonRiverAO;
  if (!pipeline) return false;
  try { pipeline.dispose(); } catch {}
  scene.metadata.poisonRiverAO = null;
  if (scene.metadata.poisonRiverVisualProfile) {
    scene.metadata.poisonRiverVisualProfile.ao = { enabled: false, reason: 'performance-governor' };
  }
  return true;
}
