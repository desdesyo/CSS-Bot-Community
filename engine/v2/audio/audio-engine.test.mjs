import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioAssetLibrary, AudioEngine } from './audio-engine.mjs';

class Param {
  constructor(value = 1) { this.value = value; this.events = []; }
  setValueAtTime(value, time) { this.value = value; this.events.push(['set', value, time]); }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(['target', value, time, constant]); }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push(['ramp', value, time]); }
  cancelScheduledValues() {}
}
class Node {
  constructor() { this.connections = []; this.gain = new Param(); this.pan = new Param(0); this.frequency = new Param(20000); }
  connect(node) { this.connections.push(node); return node; }
  disconnect() { this.connections.length = 0; }
}
class Source extends Node {
  start() { this.started = true; }
  stop(when) { this.stoppedAt = when ?? 0; queueMicrotask(() => this.onended?.()); }
}
class FakeContext {
  constructor() {
    this.state = 'suspended'; this.currentTime = 10; this.destination = new Node();
    this.sources = []; this.decodeCalls = 0;
  }
  createGain() { return new Node(); }
  createDelay() { const node = new Node(); node.delayTime = new Param(); return node; }
  createBiquadFilter() { return new Node(); }
  createStereoPanner() { return new Node(); }
  createBufferSource() { const source = new Source(); this.sources.push(source); return source; }
  async resume() { this.state = 'running'; }
  async close() { this.state = 'closed'; }
  async decodeAudioData() { this.decodeCalls++; return { length: 48000, numberOfChannels: 2, duration: 1 }; }
}

function makeEngine(config = {}) {
  const context = new FakeContext();
  let fetches = 0;
  const engine = new AudioEngine({
    config: { enabled: true, maxVoices: 4, categoryLimits: { weapon: 2, movement: 2, environment: 1, combat: 2 }, ...config },
    contextFactory: () => context,
    fetchImpl: async () => { fetches++; return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; },
    now: () => 1000
  });
  return { engine, context, getFetches: () => fetches };
}

test('AudioContext is lazy and disabled mode creates no context', async () => {
  const { engine } = makeEngine({ enabled: false });
  assert.equal(await engine.unlock(), false);
  assert.equal(engine.context, null);
  assert.equal(engine.play('missing'), false);
  assert.equal(engine.getDiagnostics().counters.rejectedDisabled, 1);
});

test('manifest validates assets and rejects unknown categories', () => {
  const library = new AudioAssetLibrary();
  assert.throws(() => library.register({ id: 'bad', url: '/bad.ogg', category: 'music' }), /Unsupported audio category/);
  assert.equal(library.register({ id: 'rifle', url: '/rifle.ogg', category: 'weapon' }).id, 'rifle');
});

test('concurrent preload requests share one fetch and one decode', async () => {
  const { engine, context, getFetches } = makeEngine();
  engine.register({ id: 'rifle', url: '/rifle.ogg', category: 'weapon' });
  await engine.unlock();
  const [a, b] = await Promise.all([engine.preload('rifle'), engine.preload('rifle')]);
  assert.equal(a, b);
  assert.equal(getFetches(), 1);
  assert.equal(context.decodeCalls, 1);
  assert.equal(engine.getDiagnostics().loadedAssets, 1);
});

test('decoded audio cache stays within its byte budget by evicting unused least-recently-used buffers', async () => {
  const { engine } = makeEngine({ maxCacheBytes: 500000 });
  engine.registerMany([
    { id: 'first', url: '/first.ogg', category: 'weapon' },
    { id: 'second', url: '/second.ogg', category: 'weapon' }
  ]);
  await engine.unlock();
  await engine.preload('first');
  await engine.preload('second');
  assert.equal(engine.getDiagnostics().loadedAssets, 1);
  assert.equal(engine.getDiagnostics().cachedBytes, 48000 * 2 * 4);
  assert.equal(engine.play('first'), false);
  assert.equal(engine.play('second'), true);
});

test('playback is event-driven, spatially culled and uses the preloaded buffer', async () => {
  const { engine, context } = makeEngine();
  engine.register({ id: 'shot', url: '/shot.ogg', category: 'weapon', maxDistance: 20 });
  await engine.unlock();
  await engine.preload('shot');
  assert.equal(engine.play('shot', { position: { x: 100, y: 0, z: 0 } }), false);
  assert.equal(engine.getDiagnostics().counters.rejectedDistance, 1);
  assert.equal(engine.play('shot', { position: { x: 2, y: 0, z: 0 } }), true);
  assert.equal(context.sources.length, 1);
  assert.equal(context.sources[0].started, true);
});

test('automatic fire uses one loop voice and fades it on release', async () => {
  const { engine, context } = makeEngine();
  engine.register({ id: 'rifle-loop', url: '/loop.ogg', category: 'weapon', loop: true });
  await engine.unlock();
  await engine.preload('rifle-loop');
  assert.equal(engine.startLoop('rifle-loop'), true);
  assert.equal(engine.getDiagnostics().activeVoices, 1);
  assert.equal(engine.stopLoop('rifle-loop', 0.06), 1);
  assert.equal(context.sources[0].stoppedAt, 10.06);
});

test('category cap replaces a lower-priority voice, not a higher-priority one', async () => {
  const { engine } = makeEngine({ categoryLimits: { weapon: 1, movement: 2, environment: 1, combat: 2 } });
  engine.registerMany([
    { id: 'distant-shot', url: '/a.ogg', category: 'weapon', priority: 10 },
    { id: 'near-shot', url: '/b.ogg', category: 'weapon', priority: 90 }
  ]);
  await engine.unlock();
  await engine.preloadMany(['distant-shot', 'near-shot']);
  assert.equal(engine.play('distant-shot'), true);
  assert.equal(engine.play('near-shot'), true);
  assert.equal(engine.getDiagnostics().activeVoices, 1);
  assert.equal(engine.getDiagnostics().active[0].id, 'near-shot');
  assert.equal(engine.getDiagnostics().counters.stolen, 1);
});

test('disable stops active playback and prevents new voices', async () => {
  const { engine } = makeEngine();
  engine.register({ id: 'step', url: '/step.ogg', category: 'movement' });
  await engine.unlock();
  await engine.preload('step');
  assert.equal(engine.play('step'), true);
  engine.setEnabled(false);
  assert.equal(engine.getDiagnostics().activeVoices, 0);
  assert.equal(engine.play('step'), false);
  assert.equal(engine.getDiagnostics().counters.rejectedDisabled, 1);
});

test('listener movement fades voices that leave their audible radius', async () => {
  const { engine, context } = makeEngine();
  engine.register({ id: 'distant-shot', url: '/shot.ogg', category: 'weapon', maxDistance: 5 });
  await engine.unlock();
  await engine.preload('distant-shot');
  assert.equal(engine.play('distant-shot', { position: { x: 1, y: 0, z: 0 } }), true);
  engine.setListener({ x: 10, y: 0, z: 0 });
  assert.equal(context.sources[0].stoppedAt, 10.02);
});


test('weapon voices preserve the dry path and feed a quiet decaying delay tail', async () => {
  const { engine } = makeEngine({ echoDelaySeconds: 0.115, echoFeedback: 0.20, echoWet: 0.17 });
  engine.register({ id: 'shot', url: '/shot.ogg', category: 'weapon' });
  await engine.unlock();
  await engine.preload('shot');
  const slot = engine.slots[0];
  assert.equal(slot.delay.delayTime.value, 0.115);
  assert.equal(slot.feedback.gain.value, 0.20);
  assert.equal(slot.wetGain.gain.value, 0.17);
  assert.ok(slot.gain.connections.includes(engine.masterGain), 'dry signal remains unchanged');
  assert.ok(slot.gain.connections.includes(slot.delay), 'dry signal also feeds the echo');
  assert.ok(slot.wetGain.connections.includes(engine.masterGain), 'wet tail reaches master output');
  assert.ok(slot.feedback.connections.includes(slot.delay), 'feedback loop creates diminishing repeats');
});
