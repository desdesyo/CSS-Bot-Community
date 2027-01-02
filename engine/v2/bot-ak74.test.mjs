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
test('both arms hold one chest-mounted rifle by rotating bones, never stretching them',()=>{
 assert.match(source,/export function syncBotAK74Grip/);
 assert.match(source,/export function poseBotArms/);
 assert.match(source,/GRIP_FROM_NECK/);
 assert.doesNotMatch(source,/(upper|fore|hand)\.position\.(copyFrom|set|addInPlace)/);
});
test('dead bots are no longer posed by the weapon code',async()=>{
 const engine=readFileSync(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/liveBot&&liveBot\.alive&&liveBot\.activeWeapon==='rifle'/);
});
test('AK-74 triangles face outwards in Babylon (the model is not see-through)',()=>{
 let wrong=0;
 for(const {positions:p,normals:n,indices:t} of parts)for(let i=0;i<t.length;i+=3){
  const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3],e=[0,1,2].map(k=>p[b+k]-p[a+k]),f=[0,1,2].map(k=>p[c+k]-p[a+k]);
  const cross=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];
  if(cross.reduce((sum,v,k)=>sum+v*(n[a+k]+n[b+k]+n[c+k]),0)>0)wrong++;
 }
 assert.equal(wrong,0);
});
test('bot AK-74 module exports the grip and arm pose functions',async()=>{
 const module=await import('./bot-ak74.mjs');
 assert.equal(typeof module.poseBotArms,'function');
 assert.equal(typeof module.syncBotAK74Grip,'function');
});
