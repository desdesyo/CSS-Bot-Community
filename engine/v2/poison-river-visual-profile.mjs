/** Poison River-only rendering profile. Keeps expensive visual features bounded on mobile GPUs. */
export const POISON_RIVER_VISUAL_PROFILE = Object.freeze({
  renderDistance: 96,
  fogDensity: Object.freeze({ mobile: 0.0048, desktop: 0.0036 }),
  anisotropy: Object.freeze({ mobile: 8, desktop: 16 }),
  ao: Object.freeze({
    mobile: Object.freeze({ ratio: 0.25, samples: 4, radius: 1.8, strength: 0.42 }),
    desktop: Object.freeze({ ratio: 0.5, samples: 8, radius: 2.2, strength: 0.55 })
  }),
  fogColor: '#82969b'
});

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

  let ao = { enabled: false, reason: 'unsupported' };
  if (typeof B.SSAO2RenderingPipeline === 'function' && camera) {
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

  let waterReflection = { enabled: false, reason: 'water-or-reflection-probe-unavailable' };
  const water = scene.getMeshByName?.('PR toxic river');
  if (water && typeof B.ReflectionProbe === 'function' && water.material) {
    try {
      const probe = new B.ReflectionProbe('PR river environment probe', mobile ? 64 : 128, scene, false);
      probe.position.set(0, -0.5, 0);
      probe.refreshRate = 0;
      probe.renderList = (scene.meshes || []).filter(mesh => mesh !== water && mesh.isVisible && mesh.visibility > 0);
      water.material.setTexture?.('reflectionSampler', probe.cubeTexture);
      if ('reflectionTexture' in water.material) {
        water.material.reflectionTexture = probe.cubeTexture;
        water.material.environmentIntensity = mobile ? 0.38 : 0.52;
      }
      scene.metadata = scene.metadata || {};
      scene.metadata.poisonRiverReflectionProbe = probe;
      waterReflection = { enabled: true, resolution: mobile ? 64 : 128, refresh: 'once' };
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
    waterReflection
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
