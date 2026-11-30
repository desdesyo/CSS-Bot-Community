/**
 * CSSBC / SOLO Engine V2 — event-driven Web Audio subsystem.
 *
 * No AudioContext is created until unlock() is called from a user gesture.
 * No timers, animation-frame callbacks, or render-loop hooks are used.
 */

export const DEFAULT_AUDIO_CONFIG = Object.freeze({
  enabled: false,
  maxVoices: 16,
  categoryLimits: Object.freeze({
    weapon: 6,
    movement: 4,
    environment: 2,
    combat: 4
  }),
  masterVolume: 0.8,
  maxDistance: 48,
  rolloff: 1.4,
  dedupeMs: 35,
  maxCacheBytes: 24 * 1024 * 1024,
  defaultZone: 'outdoor',
  echoDelaySeconds: 0.115,
  echoFeedback: 0.20,
  echoWet: 0.17,
  echoCutoffHz: 4600
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const finite = value => Number.isFinite(Number(value));
const vector = value => value && finite(value.x) && finite(value.y) && finite(value.z)
  ? { x: Number(value.x), y: Number(value.y), z: Number(value.z) }
  : null;
const distance3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class AudioAssetLibrary {
  #assets = new Map();

  register(asset) {
    if (!asset || typeof asset.id !== 'string' || !asset.id.trim()) {
      throw new TypeError('Audio asset requires a non-empty id.');
    }
    if (typeof asset.url !== 'string' || !asset.url.trim()) {
      throw new TypeError('Audio asset "' + asset.id + '" requires a URL.');
    }
    const category = asset.category || 'environment';
    const allowed = ['weapon', 'movement', 'environment', 'combat'];
    if (!allowed.includes(category)) {
      throw new TypeError('Unsupported audio category: ' + category);
    }
    const normalized = Object.freeze({
      id: asset.id,
      url: asset.url,
      category,
      volume: clamp(finite(asset.volume) ? Number(asset.volume) : 1, 0, 1),
      priority: clamp(finite(asset.priority) ? Number(asset.priority) : 50, 0, 100),
      loop: Boolean(asset.loop),
      maxDistance: finite(asset.maxDistance) ? Math.max(0, Number(asset.maxDistance)) : null,
      dedupeMs: finite(asset.dedupeMs) ? Math.max(0, Number(asset.dedupeMs)) : null
    });
    this.#assets.set(normalized.id, normalized);
    return normalized;
  }

  registerMany(assets) {
    if (!Array.isArray(assets)) throw new TypeError('Audio manifest must be an array.');
    return assets.map(asset => this.register(asset));
  }

  get(id) { return this.#assets.get(id) || null; }
  has(id) { return this.#assets.has(id); }
  list() { return [...this.#assets.values()]; }
  clear() { this.#assets.clear(); }
}

export class AudioEngine {
  constructor(options = {}) {
    this.config = {
      ...DEFAULT_AUDIO_CONFIG,
      ...options.config,
      categoryLimits: {
        ...DEFAULT_AUDIO_CONFIG.categoryLimits,
        ...(options.config?.categoryLimits || {})
      }
    };
    this.enabled = Boolean(this.config.enabled);
    this.library = options.library || new AudioAssetLibrary();
    this.contextFactory = options.contextFactory || (() => {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) throw new Error('Web Audio API is unavailable.');
      return new Ctor({ latencyHint: 'interactive' });
    });
    this.fetchImpl = options.fetchImpl || globalThis.fetch?.bind(globalThis);
    this.now = options.now || (() => globalThis.performance?.now?.() ?? Date.now());
    this.context = null;
    this.masterGain = null;
    this.slots = [];
    this.buffers = new Map();
    this.loading = new Map();
    this.lastEvents = new Map();
    this.listener = { position: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: 1 } };
    this.zone = this.config.defaultZone;
    this.counters = {
      requested: 0, started: 0, rejectedDisabled: 0, rejectedNotReady: 0,
      rejectedMissingAsset: 0, rejectedNotLoaded: 0, rejectedDistance: 0,
      rejectedDedupe: 0, rejectedPriority: 0, stolen: 0, completed: 0,
      loadCount: 0, decodeCount: 0, loadErrors: 0
    };
  }

  register(asset) { return this.library.register(asset); }
  registerMany(assets) { return this.library.registerMany(assets); }

  async unlock() {
    if (!this.enabled) return false;
    if (!this.context) {
      this.context = this.contextFactory();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = clamp(Number(this.config.masterVolume) || 0, 0, 1);
      this.masterGain.connect(this.context.destination);
      this.#createSlots();
    }
    if (this.context.state !== 'running') await this.context.resume();
    return this.context.state === 'running';
  }

  #createSlots() {
    const count = clamp(Math.floor(this.config.maxVoices), 1, 32);
    for (let i = 0; i < count; i++) {
      const gain = this.context.createGain();
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 20000;
      let pan = null;
      if (typeof this.context.createStereoPanner === 'function') {
        pan = this.context.createStereoPanner();
        pan.connect(filter);
      }
      filter.connect(gain);
      gain.connect(this.masterGain);
      // Parallel low-level feedback delay: keep the dry weapon transient untouched and add a short, fading report.
      const delay = this.context.createDelay(0.5);
      const feedback = this.context.createGain();
      const wetFilter = this.context.createBiquadFilter();
      const wetGain = this.context.createGain();
      delay.delayTime.value = clamp(Number(this.config.echoDelaySeconds) || 0.115, 0.04, 0.28);
      feedback.gain.value = clamp(Number(this.config.echoFeedback) || 0.20, 0, 0.42);
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = clamp(Number(this.config.echoCutoffHz) || 4600, 1200, 10000);
      wetGain.gain.value = clamp(Number(this.config.echoWet) || 0.17, 0, 0.35);
      gain.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(wetGain);
      wetGain.connect(this.masterGain);
      wetFilter.connect(feedback);
      feedback.connect(delay);
      this.slots.push({ index: i, gain, filter, pan, delay, feedback, wetFilter, wetGain, voice: null });
    }
  }

  async preload(id) {
    const asset = this.library.get(id);
    if (!asset) throw new Error('Unknown audio asset: ' + id);
    if (this.buffers.has(id)) {
      const cached = this.buffers.get(id);
      this.buffers.delete(id);
      this.buffers.set(id, cached);
      return cached;
    }
    if (this.loading.has(id)) return this.loading.get(id);
    if (!this.context) throw new Error('Call unlock() from a user gesture before preloading audio.');
    if (typeof this.fetchImpl !== 'function') throw new Error('Fetch API is unavailable.');

    const task = (async () => {
      try {
        const response = await this.fetchImpl(asset.url, { cache: 'force-cache' });
        if (!response?.ok) throw new Error('Audio request failed (' + (response?.status ?? 'network') + '): ' + asset.url);
        const bytes = await response.arrayBuffer();
        const buffer = await this.context.decodeAudioData(bytes.slice(0));
        this.#makeCacheRoom(buffer.length * buffer.numberOfChannels * 4);
        this.buffers.set(id, buffer);
        this.counters.loadCount++;
        this.counters.decodeCount++;
        return buffer;
      } catch (error) {
        this.counters.loadErrors++;
        throw error;
      } finally {
        this.loading.delete(id);
      }
    })();
    this.loading.set(id, task);
    return task;
  }

  async preloadMany(ids) {
    const results = await Promise.allSettled(ids.map(id => this.preload(id)));
    return results.map((result, index) => ({
      id: ids[index],
      ok: result.status === 'fulfilled',
      error: result.status === 'rejected' ? String(result.reason?.message || result.reason) : null
    }));
  }

  play(id, options = {}) {
    this.counters.requested++;
    if (!this.enabled) { this.counters.rejectedDisabled++; return false; }
    if (!this.context || this.context.state !== 'running') { this.counters.rejectedNotReady++; return false; }
    const asset = this.library.get(id);
    if (!asset) { this.counters.rejectedMissingAsset++; return false; }
    const buffer = this.buffers.get(id);
    if (!buffer) { this.counters.rejectedNotLoaded++; return false; }

    const position = vector(options.position);
    const listenerPosition = this.listener.position;
    const distance = position ? distance3(position, listenerPosition) : 0;
    const maxDistance = asset.maxDistance ?? this.config.maxDistance;
    if (position && distance > maxDistance) { this.counters.rejectedDistance++; return false; }

    const now = this.now();
    const dedupeMs = asset.dedupeMs ?? this.config.dedupeMs;
    const dedupeKey = options.dedupeKey || id;
    const previous = this.lastEvents.get(dedupeKey);
    if (!options.loop && dedupeMs > 0 && previous != null && now - previous < dedupeMs) {
      this.counters.rejectedDedupe++;
      return false;
    }
    if (!options.loop) this.lastEvents.set(dedupeKey, now);

    const priority = clamp(finite(options.priority) ? Number(options.priority) : asset.priority, 0, 100);
    const category = asset.category;
    const categoryLimit = Math.max(1, Number(this.config.categoryLimits[category]) || 1);
    const categoryVoices = this.slots.map(slot => slot.voice).filter(voice => voice?.category === category);
    let slot = this.slots.find(candidate => !candidate.voice);
    if (categoryVoices.length >= categoryLimit) {
      const victim = categoryVoices.slice().sort((a, b) => a.priority - b.priority || b.distance - a.distance)[0];
      if (!victim || victim.priority > priority) { this.counters.rejectedPriority++; return false; }
      slot = victim.slot;
      this.#steal(victim);
    }
    if (!slot) {
      const victim = this.slots.map(candidate => candidate.voice).filter(Boolean)
        .sort((a, b) => a.priority - b.priority || b.distance - a.distance)[0];
      if (!victim || victim.priority > priority) { this.counters.rejectedPriority++; return false; }
      slot = victim.slot;
      this.#steal(victim);
    }

    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = Boolean(options.loop || asset.loop);
    const gain = clamp((finite(options.volume) ? Number(options.volume) : 1) * asset.volume, 0, 1);
    const attenuation = position ? 1 / (1 + Math.pow(distance / Math.max(1, maxDistance * 0.22), this.config.rolloff)) : 1;
    const voice = {
      id, category, priority, distance, maxDistance, slot, source,
      loop: source.loop, startedAt: now, position,
      baseVolume: gain * attenuation
    };

    slot.voice = voice;
    const audioNow = this.context.currentTime;
    slot.gain.gain.cancelScheduledValues(audioNow);
    slot.gain.gain.setValueAtTime(voice.baseVolume, audioNow);
    this.#applyPan(slot, position);
    slot.filter.frequency.setTargetAtTime(this.zone === 'indoor' ? 6800 : 20000, audioNow, 0.04);
    source.connect(slot.pan || slot.filter);
    source.onended = () => {
      if (slot.voice === voice) slot.voice = null;
      source.disconnect();
      this.counters.completed++;
    };
    source.start(0);
    this.counters.started++;
    return true;
  }

  startLoop(id, options = {}) {
    return this.play(id, { ...options, loop: true, dedupeKey: undefined });
  }

  stopLoop(id, fadeSeconds = 0.045) {
    if (!this.context) return 0;
    let stopped = 0;
    const now = this.context.currentTime;
    for (const slot of this.slots) {
      const voice = slot.voice;
      if (!voice || voice.id !== id || !voice.loop) continue;
      const endAt = now + Math.max(0.005, fadeSeconds);
      slot.gain.gain.cancelScheduledValues(now);
      slot.gain.gain.setValueAtTime(slot.gain.gain.value, now);
      slot.gain.gain.linearRampToValueAtTime(0, endAt);
      try { voice.source.stop(endAt); } catch {}
      stopped++;
    }
    return stopped;
  }

  stopCategory(category, fadeSeconds = 0.02) {
    if (!this.context) return 0;
    let stopped = 0;
    const now = this.context.currentTime;
    for (const slot of this.slots) {
      const voice = slot.voice;
      if (!voice || voice.category !== category) continue;
      const endAt = now + Math.max(0.005, fadeSeconds);
      slot.gain.gain.cancelScheduledValues(now);
      slot.gain.gain.setValueAtTime(slot.gain.gain.value, now);
      slot.gain.gain.linearRampToValueAtTime(0, endAt);
      try { voice.source.stop(endAt); } catch {}
      stopped++;
    }
    return stopped;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      for (const slot of this.slots) {
        if (slot.voice) {
          try { slot.voice.source.stop(); } catch {}
          try { slot.voice.source.disconnect(); } catch {}
          slot.voice = null;
        }
      }
      this.lastEvents.clear();
    }
    return this.enabled;
  }

  setMasterVolume(value) {
    this.config.masterVolume = clamp(Number(value) || 0, 0, 1);
    if (this.masterGain && this.context) {
      this.masterGain.gain.setTargetAtTime(this.config.masterVolume, this.context.currentTime, 0.025);
    }
  }

  setListener(position, forward = this.listener.forward) {
    const nextPosition = vector(position);
    const nextForward = vector(forward);
    if (nextPosition) this.listener.position = nextPosition;
    if (nextForward) this.listener.forward = nextForward;
    // Called only on movement/camera events or a deliberately throttled simulation tick.
    for (const slot of this.slots) {
      const voice = slot.voice;
      if (!voice?.position) continue;
      voice.distance = distance3(voice.position, this.listener.position);
      if (voice.distance > voice.maxDistance) {
        const now = this.context.currentTime;
        const endAt = now + 0.02;
        slot.gain.gain.cancelScheduledValues(now);
        slot.gain.gain.setValueAtTime(slot.gain.gain.value, now);
        slot.gain.gain.linearRampToValueAtTime(0, endAt);
        try { voice.source.stop(endAt); } catch {}
        continue;
      }
      this.#applyPan(slot, voice.position);
    }
  }

  setAcousticZone(zone) {
    const next = zone === 'indoor' ? 'indoor' : 'outdoor';
    if (next === this.zone) return false;
    this.zone = next;
    const cutoff = next === 'indoor' ? 6800 : 20000;
    if (this.context) {
      const now = this.context.currentTime;
      for (const slot of this.slots) slot.filter.frequency.setTargetAtTime(cutoff, now, 0.08);
    }
    return true;
  }

  #makeCacheRoom(requiredBytes) {
    const cacheBytes = () => [...this.buffers.values()].reduce((sum, buffer) => sum + buffer.length * buffer.numberOfChannels * 4, 0);
    while (cacheBytes() + requiredBytes > this.config.maxCacheBytes) {
      const candidate = [...this.buffers.keys()].find(id => !this.slots.some(slot => slot.voice?.id === id));
      if (!candidate) throw new Error('Audio cache is full; all cached assets are currently in use.');
      this.buffers.delete(candidate);
    }
  }

  #applyPan(slot, position) {
    if (!slot.pan || !position) return;
    const dx = position.x - this.listener.position.x;
    const dz = position.z - this.listener.position.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.001) { slot.pan.pan.setTargetAtTime(0, this.context.currentTime, 0.03); return; }
    const forward = this.listener.forward;
    const rightX = forward.z;
    const rightZ = -forward.x;
    const pan = clamp((dx * rightX + dz * rightZ) / length, -1, 1);
    slot.pan.pan.setTargetAtTime(pan, this.context.currentTime, 0.035);
  }

  #steal(voice) {
    const slot = voice.slot;
    try { voice.source.stop(); } catch {}
    try { voice.source.disconnect(); } catch {}
    slot.voice = null;
    this.counters.stolen++;
  }

  getDiagnostics() {
    const active = this.slots.filter(slot => slot.voice).map(slot => ({
      id: slot.voice.id,
      category: slot.voice.category,
      priority: slot.voice.priority,
      loop: slot.voice.loop,
      distance: Number(slot.voice.distance.toFixed(2))
    }));
    return Object.freeze({
      enabled: this.enabled,
      contextState: this.context?.state || 'not-created',
      activeVoices: active.length,
      maxVoices: this.config.maxVoices,
      loadedAssets: this.buffers.size,
      pendingLoads: this.loading.size,
      cachedBytes: [...this.buffers.values()].reduce((sum, buffer) => sum + buffer.length * buffer.numberOfChannels * 4, 0),
      zone: this.zone,
      counters: { ...this.counters },
      active
    });
  }

  async dispose() {
    this.setEnabled(false);
    this.buffers.clear();
    this.loading.clear();
    this.slots.length = 0;
    this.masterGain = null;
    const context = this.context;
    this.context = null;
    if (context && context.state !== 'closed') await context.close();
  }
}

export function createAudioEngine(options) {
  return new AudioEngine(options);
}
