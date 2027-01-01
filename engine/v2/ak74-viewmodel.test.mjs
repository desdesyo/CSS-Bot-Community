import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAK74Glb, ak74PartGroup } from './ak74-asset.mjs';
import { RIGHT_HAND, LEFT_HAND } from './ak74-hands.mjs';

const source=readFileSync(new URL('./ak74-viewmodel.mjs',import.meta.url),'utf8');
const file=readFileSync(new URL('./assets/ak74/ak74-classic-01.glb',import.meta.url));
const parts=parseAK74Glb(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));
const bounds=list=>{const min=[9,9,9],max=[-9,-9,-9];for(const p of list)p.positions.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v);});return{min,max};};
const named=name=>bounds(parts.filter(part=>part.name===name));

test('the game uses the standalone Modeler AK-74 file, not the old procedural rifle or any Modeler runtime',()=>{
  assert.match(source,/assets\/ak74\/ak74-classic-01\.glb/);
  assert.doesNotMatch(source,/worldforge|createAK74Model|modeler-(bridge|workspace)/i);
});
test('Modeler AK-74 keeps real size, muzzle towards -X and the ejection side on the right',()=>{
  assert.equal(parts.length,84);
  const all=bounds(parts);
  assert.ok(Math.abs(all.max[0]-all.min[0]-.944)<.005);
  assert.ok(named('muzzle_brake').max[0]<named('buttstock').min[0]);
  assert.ok(named('ejection_port').min[2]>0);
  for(const part of parts)assert.equal(part.colors.length/4,part.positions.length/3);
});
test('reload moves the whole magazine but not the catch; the charging handle is the modelled one',()=>{
  const groups=name=>parts.filter(part=>ak74PartGroup(part.name)===name).map(part=>part.name);
  assert.equal(groups('magazine').length,7);
  assert.ok(!groups('magazine').includes('magazine_catch'));
  assert.deepEqual(groups('handle').sort(),['bolt_carrier','charging_handle','charging_handle_knob']);
});
test('both hands hold the rifle: right one on the pistol grip, left one under the handguard',()=>{
  const points=(hand,prefix)=>hand.filter(([name])=>name.startsWith(prefix)).flatMap(entry=>entry[2]);
  const grip=named('pistol_grip'),guard=named('lower_handguard');
  const palm=points(RIGHT_HAND,'palm');
  for(const [x,y,z] of palm){assert.ok(x>grip.min[0]&&x<grip.max[0]);assert.ok(y>grip.min[1]&&y<grip.max[1]);assert.ok(z>grip.max[2]&&z<grip.max[2]+.015);}
  for(const [x,y] of points(LEFT_HAND,'palm')){assert.ok(x>guard.min[0]&&x<guard.max[0]);assert.ok(y<guard.min[1]&&y>guard.min[1]-.03);}
  assert.ok(points(LEFT_HAND,'finger').some(([,y,z])=>z>guard.max[2]&&y>guard.min[1]));
  const trigger=named('trigger'),tip=points(RIGHT_HAND,'trigger finger').at(-1);
  assert.ok(tip[0]>trigger.min[0]-.01&&tip[0]<trigger.max[0]+.01&&tip[1]>trigger.min[1]&&tip[1]<trigger.max[1]);
});
test('portrait screens pull the weapon towards the centre',()=>{
  assert.match(source,/restForAspect\(engine\.getRenderWidth\(\)\/engine\.getRenderHeight\(\)\)/);
});

test('AK-74 opaque geometry keeps back-face culling enabled to avoid drawing hidden surfaces twice',()=>{
  assert.match(source,/m\.backFaceCulling=true/);
  assert.doesNotMatch(source,/m\.backFaceCulling=false/);
});
