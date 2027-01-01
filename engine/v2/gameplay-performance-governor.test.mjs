import test from 'node:test';
import assert from 'node:assert/strict';
import { updateMobileFallback } from './gameplay-performance-governor.mjs';

test('mobile gameplay only disables shadows after the 720p floor is reached',()=>{
 const state={};
 assert.equal(updateMobileFallback(state,{p95:45,scale:.9,minScale:.72}),null);
 assert.equal(updateMobileFallback(state,{p95:45,scale:.72,minScale:.72}),'disable-shadows');
 assert.equal(state.shadowsDisabled,true);
});
test('mobile gameplay restores shadows only after sustained headroom',()=>{
 const state={shadowsDisabled:true};
 for(let i=0;i<4;i++)assert.equal(updateMobileFallback(state,{p95:24,scale:.72,minScale:.72}),null);
 assert.equal(updateMobileFallback(state,{p95:24,scale:.72,minScale:.72}),'restore-shadows');
 assert.equal(state.shadowsDisabled,false);
});
test('temporary FPS recovery is reset when frame time rises again',()=>{
 const state={shadowsDisabled:true};
 updateMobileFallback(state,{p95:24,scale:.72,minScale:.72});
 assert.equal(state.shadowRecoverySamples,1);
 updateMobileFallback(state,{p95:36,scale:.72,minScale:.72});
 assert.equal(state.shadowRecoverySamples,0);
});

test('mobile fallback uses the actual adaptive-resolution floor, not the current scale',()=>{
 const state={};
 assert.equal(updateMobileFallback(state,{p95:45,scale:.875,minScale:.75}),null);
 assert.equal(state.shadowsDisabled,undefined);
 assert.equal(updateMobileFallback(state,{p95:45,scale:.75,minScale:.75}),'disable-shadows');
 assert.equal(state.shadowsDisabled,true);
});
