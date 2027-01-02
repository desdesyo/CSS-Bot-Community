import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs';

const source=readFileSync(new URL('./bot-ak74.mjs',import.meta.url),'utf8');
const player=readFileSync(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');
const file=readFileSync(new URL('./assets/ak74/ak74-classic-01.glb',import.meta.url));
const parts=parseAK74Glb(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));

test('bots use the exact same current AK-74 GLB as the player',()=>{
 assert.ok(source.includes('assets/ak74/ak74-classic-01.glb'));
 assert.ok(source.includes('parseAK74Glb'));
 assert.ok(player.includes('assets/ak74/ak74-classic-01.glb'));
 assert.ok(!/MP5|R4|worldforge-ak74/i.test(source));
 assert.equal(parts.length,84);
});
test('bot AK-74 geometry keeps the real GLB part groups and vertex colours',()=>{
 const groups=new Set(parts.map(part=>ak74PartGroup(part.name)));
 assert.deepEqual([...groups].sort(),['body','handle','magazine']);
 for(const part of parts){
  assert.equal(part.positions.length,part.normals.length);
  assert.equal(part.colors.length/4,part.positions.length/3);
  assert.ok(part.indices.length>0);
 }
});
test('weapon model uses pistol-grip origin, muzzle-brake and lower-handguard anchors',()=>{
 for(const term of ['pistol_grip','muzzle_brake','lower_handguard','supportHandPosition','root.rotation.y=Math.PI/2'])assert.ok(source.includes(term),term);
 assert.ok(source.includes('backFaceCulling=true'));
 assert.ok(!source.includes('backFaceCulling=false'));
});
test('all bots use one fixed right-hand grip mount; no shoulder midpoint or per-bot scale fitting',()=>{
 assert.match(source,/export function syncBotAK74Grip/);
 assert.match(source,/TransformCoordinates\(right\.getAbsolutePosition\(\),inverse\)/);
 assert.match(source,/const gripOffset=new B\.Vector3\(-\.12,\.08,-\.04\)/);
 assert.match(source,/gripLocal\.addInPlace\(gripOffset\)/);
 assert.match(source,/holder\.position\.copyFrom\(gripLocal\)/);
 assert.match(source,/holder\.rotationQuaternion=B\.Quaternion\.RotationAxis/);
 assert.doesNotMatch(source,/leftShoulder|rightShoulder|gripScale/);
});
test('only the left support arm uses IK; the right hand is not repositioned by IK',()=>{
 assert.match(source,/export function poseBotSupportHand/);
 assert.ok(source.includes('left.*upper.?arm'));
 assert.ok(source.includes('left.*forearm'));
 assert.ok(source.includes('solveTwoBoneIK(B,upper,fore,hand,handguard)'));
 assert.equal(source.includes('solveTwoBoneIK(B,ru'),false);
});
test('bot AK-74 module exports the fixed grip and support-arm pose functions',async()=>{
 const module=await import('./bot-ak74.mjs');
 assert.equal(typeof module.poseBotSupportHand,'function');
 assert.equal(typeof module.syncBotAK74Grip,'function');
});
