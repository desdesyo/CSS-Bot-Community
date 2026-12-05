import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const referencePage=readFileSync(new URL('engine/v2/worldforge-reference.html',root),'utf8');
const worldforgePage=readFileSync(new URL('engine/v2/worldforge.html',root),'utf8');
const cottage=readFileSync(new URL('engine/v2/worldforge-cottage.mjs',root),'utf8');
const referenceSmoke=readFileSync(new URL('tools/worldforge-reference-smoke.mjs',root),'utf8');
const cartographerSmoke=readFileSync(new URL('tools/solo-ga-sign-smoke.mjs',root),'utf8');
const publish=readFileSync(new URL('.github/workflows/publish-solo-engine-v2.yml',root),'utf8');

const houses=[
  {id:'cottage',variant:'modern'},
  {id:'cottage-nordic',variant:'nordic'},
  {id:'cottage-mediterranean',variant:'mediterranean'},
  {id:'cottage-alpine',variant:'alpine'},
  {id:'cottage-contemporary',variant:'contemporary'},
  {id:'cottage-brick',variant:'brick'}
];

test('all six authored cottage variants are selectable and loaded by the browser acceptance test',()=>{
  for(const house of houses){
    assert.ok(referencePage.includes('data-model="'+house.id+'"'),'model menu missing '+house.id);
    assert.ok(referenceSmoke.includes("id:'"+house.id+"'")&&referenceSmoke.includes("variant:'"+house.variant+"'"),'browser smoke missing actual load check for '+house.id);
  }
  assert.match(cottage,/buildCottageGeometry\(\{variant\}\)/);
  assert.match(cottage,/variant:model\.variant\|\|variant/);
  assert.match(referenceSmoke,/activeModelRoot\?\.metadata\?\.worldForge\?\.variant/);
});

test('cottage generator returns distinct, auditable variant metadata',()=>{
  assert.match(cottage,/return \{kind:"generated-model",variant,/);
  assert.match(cottage,/variant:model\.variant\|\|variant/);
  assert.match(referenceSmoke,/house\.variant,item\.variant/);
});

test('universal modeler exposes native parametric lathe and does not depend on Blender',()=>{
  assert.match(referencePage,/createLatheMesh/);
  assert.match(referencePage,/id="latheProfile"/);
  assert.match(referencePage,/id="buildLathe"/);
  assert.match(referencePage,/ПАРАМЕТРИЧЕСКАЯ ГЕОМЕТРИЯ/);
  const nativeWorkflow=readFileSync(new URL('.github/workflows/worldforge-cottage-build.yml',root),'utf8');
  assert.match(nativeWorkflow,/node --test/);
  assert.doesNotMatch(nativeWorkflow,/blender -b|import bpy/i);
  assert.equal(existsSync(new URL('tools/worldforge-build-cottage.py',root)),false,'obsolete Blender cottage builder must not remain in the repository');
});
test('autocartographer smoke does not bypass the user-approved Poison River blueprint requirement',()=>{
  assert.match(cartographerSmoke,/Training map: river, forest, bridge, laboratory A and server B/);
  assert.match(cartographerSmoke,/АВТОПОСТРОЕНИЕ ОСТАНОВЛЕНО/);
  assert.match(cartographerSmoke,/navConnected/);
  assert.doesNotMatch(cartographerSmoke,/Poison River: токсичная река/);
});

test('required modeler acceptance steps block the Pages release',()=>{
  const buildStart=publish.indexOf('      - name: Accept the universal WorldForge reference modeler on mobile');
  const buildEnd=publish.indexOf('      - name: Upload SOLO GA desktop and mobile visual evidence',buildStart);
  assert.ok(buildStart>=0&&buildEnd>buildStart,'pre-deploy modeler acceptance block must remain present');
  const buildBlock=publish.slice(buildStart,buildEnd);
  assert.doesNotMatch(buildBlock,/continue-on-error:\s*true/);
  assert.match(publish,/group:\s*solo-engine-pages-v2\s+cancel-in-progress:\s*true/,'newer main commits must supersede stale Pages builds');
  assert.match(buildBlock,/id: worldforge_reference_acceptance/);
  assert.equal((buildBlock.match(/if:\s*\\?\$\{\\?\{\s*!cancelled\(\)\s*&&\s*steps\.browser_runtime\.outcome == 'success'/g)||[]).length,2,'both independent modeler checks must continue after ordinary failures but stop on cancellation');
  const liveStart=publish.indexOf('      - name: Verify the deployed Pages viewer, not only the build copy');
  const liveEnd=publish.indexOf('      - name: Verify the published universal WorldForge reference modeler on mobile',liveStart);
  assert.ok(liveStart>=0&&liveEnd>liveStart,'post-deploy modeler verification must remain present');
  assert.doesNotMatch(publish.slice(liveStart,liveEnd),/continue-on-error:\s*true/);
});

test('autocartographer diagnostic snapshot keeps route summary and path without duplicate keys',()=>{
  const start=worldforgePage.indexOf('window.__WORLDFORGE_AUTOCARTOGRAPHY__={');
  const schema=worldforgePage.indexOf('schemaVersion:plan.schemaVersion',start);
  const end=worldforgePage.indexOf(';',schema);
  assert.ok(start>=0&&schema>start&&end>schema,'autocartographer route snapshot must be present');
  const snapshot=worldforgePage.slice(start,end);
  assert.equal((snapshot.match(/routes:/g)||[]).length,1,'route summary and path must share one routes property');
  assert.match(snapshot,/attackerToDefender:\{found:plan\.routes\.attackerToDefender\.found,length:plan\.routes\.attackerToDefender\.length,path:plan\.routes\.attackerToDefender\.path\}/);
  assert.match(snapshot,/routeAudit:\{[^}]*routesConnected:plan\.routes\.attackerToDefender\.found/);
});
