import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs';

const source=readFileSync(new URL('./bot-ak74.mjs',import.meta.url),'utf8');
const player=readFileSync(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');
const file=readFileSync(new URL('./assets/ak74/ak74-classic-01.glb',import.meta.url));
const parts=parseAK74Glb(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));

test('bots use the exact same current AK-74 GLB as the player, not an obsolete weapon or a second model',()=>{
 assert.match(source,/assets\\/ak74\\/ak74-classic-01\\.glb/);
 assert.match(source,/parseAK74Glb/);
 assert.match(player,/assets\\/ak74\\/ak74-classic-01\\.glb/);
 assert.doesNotMatch(source,/MP5|R4|worldforge-ak74/i);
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
 assert.match(source,/pistol_grip/);
 assert.match(source,/muzzle_brake/);
 assert.match(source,/muzzlePosition/);
 assert.match(source,/root\.rotation\.y=Math\.PI\/2/);
});
