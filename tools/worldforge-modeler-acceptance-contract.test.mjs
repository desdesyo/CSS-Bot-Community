import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const referencePage=readFileSync(new URL('engine/v2/worldforge-reference.html',root),'utf8');
const multiViewPage=readFileSync(new URL('engine/v2/worldforge-multiview.html',root),'utf8');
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

test('WorldForge acceptance stays required in its own workflows without coupling to Poison River Pages deployment',()=>{
  const offline=readFileSync(new URL('.github/workflows/worldforge-offline-cat-smoke.yml',root),'utf8');
  const uiAcceptance=readFileSync(new URL('.github/workflows/solo-ui-acceptance.yml',root),'utf8');
  const poisonPublish=publish;
  assert.match(offline,/name: Verify blue modeler material creation and UV painting on mobile/);
  assert.match(offline,/run: node tools\/worldforge-reference-smoke\.mjs/);
  assert.match(offline,/name: Build native cottage in WorldForge and verify 14-view QA plus GLB handoff/);
  assert.match(offline,/run: node tools\/worldforge-offline-cottage-smoke\.mjs/);
  assert.doesNotMatch(offline,/continue-on-error:\s*true/);
  assert.match(uiAcceptance,/tools\/worldforge-modeler-acceptance-contract\.test\.mjs/);
  assert.match(uiAcceptance,/tools\/ui-smoke\.mjs/);
  assert.doesNotMatch(uiAcceptance,/continue-on-error:\s*true/);
  assert.match(poisonPublish,/name: Publish Poison River map visualizer/);
  assert.match(poisonPublish,/Poison River geometry, runtime handoff and regression tests/);
  assert.match(poisonPublish,/Verify the published Poison River visualizer/);
  assert.doesNotMatch(poisonPublish,/worldforge-reference-smoke\.mjs|worldforge-offline-cottage-smoke\.mjs/i,'Poison River deployment must not execute the independent blue-modeler or cottage browser acceptance suites');
  assert.match(poisonPublish,/group:\s*solo-engine-pages-v2\s+cancel-in-progress:\s*true/,'newer main commits must supersede stale Pages builds');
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


test('modeler separates structural QA from artistic similarity and labels 14-view checks honestly',()=>{
  assert.match(referencePage,/scope:'structural-only'/);
  assert.match(referencePage,/artisticSimilarity:'not-evaluated'/);
  assert.match(referencePage,/acceptanceScope:'visibility-material-structural-and-single-view-silhouette'/);
  assert.match(referencePage,/Структурный QA \(не оценка реализма\)/);
  assert.match(referencePage,/Проверка видимости\/материалов/);
  assert.doesNotMatch(referencePage,/Визуальный QA: '\+visual\.viewCount/);
});


test('blue modeler invokes the reference critic on the exact isolated source used to build the mesh',()=>{
  assert.match(referencePage,/import \{compareReferenceFrames\} from '\.\/worldforge-reference-critic\.mjs/);
  assert.match(referencePage,/referenceCriticSourceCanvas=cutoutCanvas/);
  assert.match(referencePage,/compareReferenceFrames\(referenceImageData,frameData,\{threshold:10\}\)/);
  assert.match(referencePage,/metrics\.referenceSimilarity=/);
  assert.match(referencePage,/referenceSimilarity\?\.verdict==='reject'/);
  assert.match(referencePage,/single-view-silhouette-only/);
  assert.match(referencePage,/referenceCriticSourceCanvas=null/);
});


test('blue modeler exposes reversible production UV atlas baking and exports only visible replacements',()=>{
  assert.match(referencePage,/bakeStaticMeshesToAtlas/);
  assert.match(referencePage,/id="bakeModelUvAtlas"/);
  assert.match(referencePage,/id="restoreModelUvAtlas"/);
  assert.match(referencePage,/commitBakedReplacement\(result\)/);
  assert.match(referencePage,/restoreBakedReplacement\(activeUvBake\)/);
  assert.match(referencePage,/mesh\.isVisible!==false&&mesh\.isEnabled\?\.\(\)!==false/);
});


test('multi-view visual hull can enter the shared WorldForge asset bridge with honest provenance',()=>{
  assert.match(multiViewPage,/import \{publishGeneratedAsset\}/);
  assert.match(multiViewPage,/id="sendToCartographer"/);
  assert.match(multiViewPage,/method:'orthographic-visual-hull'/);
  assert.match(multiViewPage,/referenceViews:lastViews/);
  assert.match(multiViewPage,/Не фотограмметрия|не фотограмметрия/);
  assert.match(multiViewPage,/publishGeneratedAsset\(\{blob,name:/);
});
