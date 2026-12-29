import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {planWorldForgeProduction,getWorldForgeSpecialists} from '../engine/v2/worldforge-production-agent.mjs';

const root=new URL('../',import.meta.url);
const referencePage=readFileSync(new URL('engine/v2/worldforge-reference.html',root),'utf8');
const ak74Preview=readFileSync(new URL('engine/v2/worldforge-ak74-preview.html',root),'utf8');
const multiViewPage=readFileSync(new URL('engine/v2/worldforge-multiview.html',root),'utf8');
const worldforgePage=readFileSync(new URL('engine/v2/worldforge.html',root),'utf8');
const uvBaker=readFileSync(new URL('engine/v2/worldforge-uv-baker.mjs',root),'utf8');
const cartographerSmoke=readFileSync(new URL('tools/solo-ga-sign-smoke.mjs',root),'utf8');
const publish=readFileSync(new URL('.github/workflows/publish-solo-engine-v2.yml',root),'utf8');

test('AK-74 is retained as the only requested weapon asset and retired assets are absent',()=>{
  assert.ok(existsSync(new URL('engine/v2/worldforge-ak74.mjs',root)),'AK-74 source must be retained');
  assert.match(ak74Preview,/worldforge-ak74\.mjs/,'AK-74 preview must load the retained model');
  for(const path of [
    'engine/v2/worldforge-mp5a3-r4.mjs',
    'engine/v2/worldforge-mp5a3-r4.test.mjs',
    'engine/v2/worldforge-mp5-preview.html',
    'engine/v2/worldforge-cat-figurine.mjs',
    'engine/v2/worldforge-cat-figurine.test.mjs',
    'engine/v2/worldforge-cottage.mjs',
    'engine/v2/worldforge-cottage.test.mjs',
    'engine/v2/generated/solo-cottage.glb',
    'engine/v2/modeling-jobs/cottage-two-storey-garage.md',
    'tools/worldforge-offline-cat-smoke.mjs',
    'tools/worldforge-offline-cottage-smoke.mjs'
  ]) assert.equal(existsSync(new URL(path,root)),false,path+' must be removed');
  for(const retired of ['mp5a3-r4','cat-figurine','runAutonomousCat','runAutonomousCottage','data-model="cottage"']) {
    assert.equal(referencePage.includes(retired),false,'retired UI route remains: '+retired);
  }
  const ids=getWorldForgeSpecialists().map(item=>item.id);
  assert.ok(ids.includes('ak74'));
  for(const retired of ['mp5a3-r4','cat-figurine','cottage']) assert.equal(ids.includes(retired),false,retired);
});

test('production agent keeps AK-74 guarded and blocks retired asset requests',()=>{
  const ak=planWorldForgeProduction({prompt:'Создай новую модель АК-74'});
  assert.equal(ak.status,'ready');
  assert.equal(ak.specialist.id,'ak74');
  const tools=ak.plan.map(step=>step.tool);
  for(const tool of ['select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr','audit_mfg_pipeline','audit_mfg_final','accept_artifact']) {
    assert.ok(tools.includes(tool),'AK-74 pipeline missing '+tool);
  }
  for(const prompt of ['Сделай MP5A3','Создай статуэтку кошки','Построй двухэтажный коттедж']) {
    const result=planWorldForgeProduction({prompt});
    assert.equal(result.status,'blocked',prompt);
    assert.deepEqual(result.plan,[],prompt);
  }
});

test('universal modeler exposes native parametric authoring without Blender dependencies',()=>{
  assert.match(referencePage,/createLatheMesh/);
  assert.match(referencePage,/id="latheProfile"/);
  assert.match(referencePage,/id="buildLathe"/);
  assert.match(referencePage,/ПАРАМЕТРИЧЕСКАЯ ГЕОМЕТРИЯ/);
  assert.doesNotMatch(referencePage,/worldforge-(?:mp5a3-r4|cat-figurine|cottage)\.mjs/);
});

test('autocartographer smoke preserves the user-approved Poison River blueprint requirement',()=>{
  assert.match(cartographerSmoke,/Training map: river, forest, bridge, laboratory A and server B/);
  assert.match(cartographerSmoke,/АВТОПОСТРОЕНИЕ ОСТАНОВЛЕНО/);
  assert.match(cartographerSmoke,/navConnected/);
  assert.doesNotMatch(cartographerSmoke,/Poison River: токсичная река/);
});

test('WorldForge general acceptance remains independent from Poison River deployment',()=>{
  const offline=readFileSync(new URL('.github/workflows/worldforge-offline-assets-smoke.yml',root),'utf8');
  const uiAcceptance=readFileSync(new URL('.github/workflows/solo-ui-acceptance.yml',root),'utf8');
  assert.match(offline,/worldforge-picker-smoke\.mjs/);
  assert.match(offline,/worldforge-natural-handoff-smoke\.mjs/);
  assert.match(offline,/worldforge-control-project-smoke\.mjs/);
  assert.doesNotMatch(offline,/mp5|cat|cottage/i);
  assert.match(uiAcceptance,/tools\/worldforge-modeler-acceptance-contract\.test\.mjs/);
  assert.match(uiAcceptance,/tools\/ui-smoke\.mjs/);
  assert.doesNotMatch(uiAcceptance,/continue-on-error:\s*true/);
  assert.match(publish,/name: Publish Poison River map visualizer/);
  assert.match(publish,/Poison River geometry, runtime handoff and regression tests/);
  assert.match(publish,/Verify the published Poison River visualizer/);
  assert.doesNotMatch(publish,/^\s*run:.*worldforge-reference-smoke/mi);
});

test('autocartographer diagnostic snapshot keeps route summary and path without duplicate keys',()=>{
  const start=worldforgePage.indexOf('window.__WORLDFORGE_AUTOCARTOGRAPHY__={');
  const schema=worldforgePage.indexOf('schemaVersion:plan.schemaVersion',start);
  const end=worldforgePage.indexOf(';',schema);
  assert.ok(start>=0&&schema>start&&end>schema,'autocartographer route snapshot must be present');
  const snapshot=worldforgePage.slice(start,end);
  assert.equal((snapshot.match(/routes:/g)||[]).length,1);
  assert.match(snapshot,/attackerToDefender:\{found:plan\.routes\.attackerToDefender\.found,length:plan\.routes\.attackerToDefender\.length,path:plan\.routes\.attackerToDefender\.path\}/);
});

test('modeler separates structural QA from artistic similarity',()=>{
  assert.match(referencePage,/scope:'structural-only'/);
  assert.match(referencePage,/artisticSimilarity:'not-evaluated'/);
  assert.match(referencePage,/acceptanceScope:'visibility-material-structural-and-single-view-silhouette'/);
  assert.match(referencePage,/Структурный QA \(не оценка реализма\)/);
});

test('blue modeler invokes reference critic on the exact isolated source used to build the mesh',()=>{
  assert.match(referencePage,/import \{compareReferenceFrames\} from '\.\/worldforge-reference-critic\.mjs/);
  assert.match(referencePage,/referenceCriticSourceCanvas=cutoutCanvas/);
  assert.match(referencePage,/compareReferenceFrames\(referenceImageData,frameData,\{threshold:10\}\)/);
  assert.match(referencePage,/referenceSimilarity\?\.verdict==='reject'/);
});

test('blue modeler exposes reversible production UV atlas baking',()=>{
  assert.match(referencePage,/bakeStaticMeshesToAtlas/);
  assert.match(referencePage,/id="bakeModelUvAtlas"/);
  assert.match(referencePage,/id="restoreModelUvAtlas"/);
  assert.match(referencePage,/commitBakedReplacement\(result\)/);
  assert.match(referencePage,/restoreBakedReplacement\(activeUvBake\)/);
});

test('multi-view visual hull can enter the shared WorldForge asset bridge with honest provenance',()=>{
  assert.match(multiViewPage,/import \{publishGeneratedAsset\}/);
  assert.match(multiViewPage,/id="sendToCartographer"/);
  assert.match(multiViewPage,/method:'orthographic-visual-hull'/);
  assert.match(multiViewPage,/Не фотограмметрия|не фотограмметрия/);
  assert.match(multiViewPage,/publishGeneratedAsset\(\{blob,name:/);
});

test('production agent keeps multi-view and single-photo requests honest',()=>{
  const multi=planWorldForgeProduction({prompt:'Собери предмет',referenceCount:3});
  assert.equal(multi.status,'needs_input');
  assert.equal(multi.route,'multi-view');
  const single=planWorldForgeProduction({prompt:'Создай предмет по фотографии'});
  assert.equal(single.status,'needs_input');
  assert.equal(single.route,'reference-workbench');
});

test('production agent review route requires an active model and the blue modeler connects the tool chain',()=>{
  const review=planWorldForgeProduction({prompt:'Проверь и передай текущую модель',activeModelId:'ak74'});
  assert.equal(review.status,'ready');
  assert.equal(review.route,'active-model-review');
  assert.ok(referencePage.includes('id="productionAgentPanel"'));
  assert.ok(referencePage.includes("import {planWorldForgeProduction,getWorldForgeSpecialists}"));
  assert.ok(referencePage.includes("registry.register('select_authored_specialist'"));
  assert.ok(referencePage.includes("registry.register('audit_current_model'"));
  assert.ok(referencePage.includes("registry.register('publish_current_model'"));
  assert.ok(referencePage.includes("registry.register('accept_artifact'"));
});

test('UV atlas baker reads the actual DynamicTexture canvas',()=>{
  assert.match(uvBaker,/texture\?\.getContext\?\.\(\)\?\.canvas/);
  assert.match(uvBaker,/candidates\.find\(isCanvasImageSource\)/);
});
