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

test('bot weapons follow the biped hand bones and start at finite positions',async()=>{
 const {BOT_RIGHT_HAND,BOT_LEFT_HAND}=await import('./human-bots.mjs');
 assert.ok(BOT_RIGHT_HAND.test('soldier-1-Bip01 R Hand'));assert.ok(BOT_LEFT_HAND.test('soldier-1-Bip01 L Hand'));
 assert.ok(BOT_RIGHT_HAND.test('mixamorig:RightHand'));assert.ok(!BOT_RIGHT_HAND.test('soldier-1-Bip01 L Hand'));
 assert.ok(!BOT_RIGHT_HAND.test('soldier-1-Bip01 R Finger0'));
 const {readFile}=await import('node:fs/promises');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 // Babylon's copyFrom needs a Vector3: a plain {x,y,z} object turned every bot weapon position into NaN.
 assert.doesNotMatch(engine,/holder\.position\.copyFrom\(offset\)/);
});

test('bot line of sight and projectiles originate from the held weapon muzzle, not the chest',async()=>{
 const {readFile}=await import('node:fs/promises');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 assert.ok(engine.includes('bot-rifle-muzzle-'));
 assert.ok(engine.includes('bot-pistol-muzzle-'));
 assert.ok(engine.includes('function getBotWeaponMuzzle(bot)'));
 assert.equal(engine.split('getBotWeaponMuzzle(bot)').length-1,3);
 assert.ok(engine.includes('spawnProjectile(origin,direction,bot.team'));
 assert.ok(!engine.includes('spawnProjectile(origin.add(direction.scale(.42)),direction,bot.team'));
});

test('bot action animation reload blending uses a frame-local clock',async()=>{
 const {readFile}=await import('node:fs/promises');
 const engine=await readFile(new URL('./engine.js',import.meta.url),'utf8');
 const motion=engine.indexOf('function updateBotMotion(dt) {');
 const frameClock=engine.indexOf('const now=performance.now();',motion);
 assert.ok(motion>=0&&frameClock>motion);
 assert.ok(engine.includes('reloading:(bot.reloadUntil||0)>now'));
});
