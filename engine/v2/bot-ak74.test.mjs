import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs';

const source=readFileSync(new URL('./bot-ak74.mjs',import.meta.url),'utf8');
const player=readFileSync(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');
const file=readFileSync(new URL('./assets/ak74/ak74-classic-01.glb',import.meta.url));
const parts=parseAK74Glb(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));

test('bots use the exact same current AK-74 GLB as the player, not an obsolete weapon or a second model',()=>{
 assert.ok(source.includes('assets/ak74/ak74-classic-01.glb'));
 assert.ok(source.includes('parseAK74Glb'));
 assert.ok(player.includes('assets/ak74/ak74-classic-01.glb'));
 assert.ok(!/MP5|R4|worldforge-ak74/i.test(source));
 assert.equal(parts.length,84);
});
test('bot AK-74 geometry keeps the real GLB part groups and material vertex colours',()=>{
 const groups=new Set(parts.map(part=>ak74PartGroup(part.name)));
 assert.deepEqual([...groups].sort(),['body','handle','magazine']);
 for(const part of parts){
   assert.equal(part.positions.length,part.normals.length);
   assert.equal(part.colors.length/4,part.positions.length/3);
   assert.ok(part.indices.length>0);
 }
});
test('bot weapon attaches by pistol-grip anchor and publishes a muzzle-brake anchor for shot origin',()=>{
 assert.ok(source.includes('pistol_grip'));
 assert.ok(source.includes('muzzle_brake'));
 assert.ok(source.includes('muzzlePosition'));
 assert.ok(source.includes('lower_handguard'));
 assert.ok(source.includes('supportHandPosition'));
 assert.ok(source.includes('root.rotation.y=Math.PI/2'));
 assert.ok(source.includes('backFaceCulling=true'));
 assert.ok(!source.includes('backFaceCulling=false'));
});

test('animated right and left hand anchors drive the bot AK-74 grip and handguard transform',()=>{
 assert.ok(source.includes('export function syncBotAK74Grip'));
 assert.ok(source.includes('right.getAbsolutePosition()'));
 assert.ok(source.includes('left.getAbsolutePosition()'));
 assert.ok(source.includes('holder.rotationQuaternion=rotation'));
 assert.ok(source.includes('bot.weapons.gripScale=B.Scalar.Clamp(desiredLength/sourceLength,.85,1.15)'));
 assert.ok(source.includes('holder.scaling.setAll(bot.weapons.gripScale)'));
 const engine=readFileSync(new URL('./engine.js',import.meta.url),'utf8');
 assert.ok(engine.includes('syncBotAK74Grip(BABYLON,botGripState)'));
 assert.ok(engine.includes('scene.onBeforeRenderObservable.add'));
});
