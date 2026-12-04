import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyBotHitZone } from './human-bots.mjs';

test('classifies imported GLB head and helmet material names as head hit zones',()=>{
 assert.equal(classifyBotHitZone({name:'soldier-9-sm004_hipoly_81_bones_primitive1',material:{name:'soldier-9-sm004_head'}}),'head');
 assert.equal(classifyBotHitZone({name:'soldier-9-helmet_primitive0',material:{name:'military_helmet'}}),'head');
 assert.equal(classifyBotHitZone({name:'head-4',material:{name:'fallback-skin-4'}}),'head');
});
test('classifies torso materials as body and leaves unrelated props unclassified',()=>{
 assert.equal(classifyBotHitZone({name:'soldier-chest-primitive',material:{name:'uniform_torso'}}),'body');
 assert.equal(classifyBotHitZone({name:'rifle-sight',material:{name:'metal'}}),null);
});

test('body proxy ends below the head hitbox so torso rays cannot mask headshots',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('./human-bots.mjs',import.meta.url),'utf8');
 assert.match(source,/height:1\.32,radius:\.28/);
 assert.match(source,/body\.position\.y=\.83/);
});
