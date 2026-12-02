// Quality-preserving, lazy-loaded runtime for community weapon GLBs.
// Source assets are never modified. Runtime transforms are applied to parent nodes only.
const DEFAULT_MANIFEST = './assets/community-weapons/manifest.json';

function validateManifest(value) {
  if (!value || value.version !== 1 || !Array.isArray(value.weapons)) {
    throw new Error('Weapon pack manifest must use version 1 and contain a weapons array');
  }
  const ids = new Set();
  for (const item of value.weapons) {
    if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(item.id)) {
      throw new Error('Weapon pack entry has an invalid id');
    }
    if (ids.has(item.id)) throw new Error('Duplicate weapon id: ' + item.id);
    ids.add(item.id);
    if (typeof item.file !== 'string' || !item.file.toLowerCase().endsWith('.glb') ||
        item.file.startsWith('/') || item.file.includes('..')) {
      throw new Error('Weapon pack entry must reference a relative GLB file: ' + item.id);
    }
  }
  return value;
}

function applyTransform(root, transform = {}) {
  const position = transform.position || [0, 0, 0];
  const rotation = transform.rotation || [0, 0, 0];
  const scale = transform.scale ?? 1;
  if (![...position, ...rotation, scale].every(Number.isFinite) ||
      position.length !== 3 || rotation.length !== 3 || scale <= 0) {
    throw new Error('Invalid weapon runtime transform');
  }
  root.position.set(position[0], position[1], position[2]);
  root.rotation.set(rotation[0], rotation[1], rotation[2]);
  root.scaling.setAll(scale);
}

export function createWeaponPackRuntime(B, scene, options = {}) {
  if (!B?.TransformNode || !B?.SceneLoader?.ImportMeshAsync) {
    throw new Error('Babylon TransformNode and glTF SceneLoader are required');
  }
  const manifestUrl = options.manifestUrl || DEFAULT_MANIFEST;
  const baseUrl = options.baseUrl || manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1);
  const fetchImpl = options.fetch || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('Fetch API is required to load the weapon pack manifest');

  const root = new B.TransformNode('solo-community-weapon-pack', scene);
  root.setEnabled(false);
  const loaded = new Map();
  const inFlight = new Map();
  let manifestPromise = null;
  let activeId = null;
  let disposed = false;

  async function getManifest() {
    if (!manifestPromise) {
      manifestPromise = Promise.resolve(fetchImpl(manifestUrl))
        .then(response => {
          if (!response?.ok) throw new Error('Weapon pack manifest request failed: ' + (response?.status ?? 'network'));
          return response.json();
        })
        .then(validateManifest)
        .catch(error => { manifestPromise = null; throw error; });
    }
    return manifestPromise;
  }

  async function load(id) {
    if (disposed) throw new Error('Weapon pack runtime has been disposed');
    if (loaded.has(id)) return loaded.get(id);
    if (inFlight.has(id)) return inFlight.get(id);
    const task = (async () => {
      const manifest = await getManifest();
      const item = manifest.weapons.find(entry => entry.id === id);
      if (!item) throw new Error('Weapon not found in pack: ' + id);
      const asset = await B.SceneLoader.ImportMeshAsync(null, baseUrl, item.file, scene);
      const objects = [...new Set([...(asset.transformNodes || []), ...(asset.meshes || [])])];
      const topLevel = objects.filter(object => !object.parent);
      if (!topLevel.length || !(asset.meshes || []).some(mesh => mesh.getTotalVertices?.() > 0)) {
        for (const object of topLevel) object.dispose?.(false, true);
        throw new Error('Weapon GLB contains no renderable mesh: ' + id);
      }
      const modelRoot = new B.TransformNode('community-weapon-' + id, scene);
      modelRoot.parent = root;
      for (const object of topLevel) object.parent = modelRoot;
      for (const mesh of asset.meshes || []) {
        if (mesh.getTotalVertices?.() > 0) {
          mesh.isPickable = false;
          mesh.receiveShadows = false;
          // Do not merge, decimate, recolour, resize textures or alter source geometry.
        }
      }
      try {
        applyTransform(modelRoot, item.transform);
      } catch (error) {
        modelRoot.dispose(false, true);
        throw error;
      }
      modelRoot.setEnabled(false);
      const record = { id, root: modelRoot, asset, metadata: item };
      loaded.set(id, record);
      return record;
    })().finally(() => inFlight.delete(id));
    inFlight.set(id, task);
    return task;
  }

  async function select(id) {
    if (disposed) throw new Error('Weapon pack runtime has been disposed');
    const record = await load(id);
    for (const [key, value] of loaded) value.root.setEnabled(key === id);
    activeId = id;
    root.setEnabled(true);
    return record;
  }

  function hide() {
    activeId = null;
    root.setEnabled(false);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    activeId = null;
    root.dispose(false, true);
    loaded.clear();
    inFlight.clear();
  }

  return {
    root, load, select, hide, dispose,
    get activeId() { return activeId; },
    get loadedIds() { return [...loaded.keys()]; },
    getDiagnostics() {
      return { loaded: loaded.size, loading: inFlight.size, activeId, disposed };
    }
  };
}

export { validateManifest as validateWeaponPackManifest };
