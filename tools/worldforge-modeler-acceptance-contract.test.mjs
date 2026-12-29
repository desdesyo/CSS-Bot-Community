import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {planWorldForgeProduction,getWorldForgeSpecialists} from '../engine/v2/worldforge-production-agent.mjs';

const root=new URL('../',import.meta.url);
const referencePage=readFileSync(new URL('engine/v2/worldforge-reference.html',root),'utf8');
const multiViewPage=readFileSync(new URL('engine/v2/worldforge-multiview.html',root),'utf8');
const worldforgePage=readFileSync(new URL('engine/v2/worldforge.html',root),'utf8');
const cottage=readFileSync(new URL('engine/v2/worldforge-cottage.mjs',root),'utf8');
const referenceSmoke=readFileSync(new URL('tools/worldforge-reference-smoke.mjs',root),'utf8');
const cottageSmoke=readFileSync(new URL('tools/worldforge-offline-cottage-smoke.mjs',root),'utf8');
const catSmoke=readFileSync(new URL('tools/worldforge-offline-cat-smoke.mjs',root),'utf8');
const uvBaker=readFileSync(new URL('engine/v2/worldforge-uv-baker.mjs',root),'utf8');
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
  assert.match(offline,/name: Verify canonical WorldForge project and model picker on mobile/);
  assert.match(offline,/run: node tools\/worldforge-picker-smoke\.mjs/);
  assert.match(offline,/name: Generate natural grass and verify GLB category handoff from modeler to cartographer/);
  assert.match(offline,/run: node tools\/worldforge-natural-handoff-smoke\.mjs/);
  assert.doesNotMatch(offline,/run: node tools\/worldforge-reference-smoke\.mjs/,'canonical picker acceptance must not reopen the retired full editor smoke route');
  assert.match(referencePage,/document\.documentElement\.classList\.add\('picker-only'\)/);
  assert.match(offline,/name: Build native cottage in WorldForge and verify 14-view QA plus GLB handoff/);
  assert.match(offline,/run: node tools\/worldforge-offline-cottage-smoke\.mjs/);
  assert.match(cottageSmoke,/view=picker&wfui=1\.0/);
  assert.match(cottageSmoke,/picker-only/);
  assert.doesNotMatch(cottageSmoke,/drawerHeader/,'cottage acceptance must not open the retired editor drawer');
  assert.match(catSmoke,/view: "picker"/);
  assert.match(catSmoke,/wfui: "1\.0"/);
  assert.match(catSmoke,/picker-only/);
  assert.doesNotMatch(catSmoke,/drawerHeader/,'cat acceptance must not open the retired editor drawer');
  assert.doesNotMatch(offline,/continue-on-error:\s*true/);
  assert.match(uiAcceptance,/tools\/worldforge-modeler-acceptance-contract\.test\.mjs/);
  assert.match(uiAcceptance,/tools\/ui-smoke\.mjs/);
  assert.doesNotMatch(uiAcceptance,/continue-on-error:\s*true/);
  assert.match(poisonPublish,/name: Publish Poison River map visualizer/);
  assert.match(poisonPublish,/Poison River geometry, runtime handoff and regression tests/);
  assert.match(poisonPublish,/Verify the published Poison River visualizer/);
  assert.doesNotMatch(poisonPublish,/^\s*run:.*(?:worldforge-reference-smoke|worldforge-offline-cottage-smoke)/mi,'Poison River deployment must not execute the independent blue-modeler or cottage browser acceptance suites');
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


test('production agent routes supported requests to authored specialists and never falls back to generic primitives',()=>{
  const tec9=planWorldForgeProduction({prompt:'Создай TEC-9'});
  assert.equal(tec9.status,'ready');
  assert.equal(tec9.route,'create-authored-specialist');
  assert.equal(tec9.method,'authored-generator-with-mfg-gates');
  assert.equal(tec9.specialist.id,'tec9');
  assert.deepEqual(tec9.plan.map(step=>step.tool),['inspect_workspace','select_authored_specialist','audit_current_model','select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr','audit_mfg_pipeline','publish_current_model','audit_mfg_final','accept_artifact']);
  for (const [prompt,id] of [['Создай АК-74','ak74'],['Сделай MP5A3','mp5a3-r4']]) {
    const plan=planWorldForgeProduction({prompt});
    assert.equal(plan.specialist.id,id);
    const tools=plan.plan.map(step=>step.tool);
    for (const tool of ['select_mfg_method','verify_mfg_references','verify_mfg_blockout','verify_mfg_high_poly','create_mfg_low_poly','inspect_mfg_topology','validate_mfg_uv','bake_mfg_textures','inspect_mfg_pbr']) {
      assert.ok(tools.indexOf(tool)>=0, prompt+' missing '+tool);
    }
    assert.ok(tools.indexOf('audit_mfg_pipeline')<tools.indexOf('publish_current_model'));
    assert.ok(tools.indexOf('publish_current_model')<tools.indexOf('audit_mfg_final'));
    assert.ok(tools.indexOf('audit_mfg_final')<tools.indexOf('accept_artifact'));
  }
  const cottage=planWorldForgeProduction({prompt:'Построй двухэтажный коттедж'});
  assert.equal(cottage.specialist.id,'cottage');
  const specialistIds=getWorldForgeSpecialists().map(item=>item.id);
  assert.ok(specialistIds.includes('ak74')&&specialistIds.includes('mp5a3-r4')&&specialistIds.includes('cat-figurine'));
  const unknown=planWorldForgeProduction({prompt:'Сделай реалистичный инопланетный шагоход'});
  assert.equal(unknown.status,'blocked');
  assert.match(unknown.reason,/подменять его примитивами|случайной процедурной геометрией|no substitute preset or primitive build/i);
  assert.deepEqual(unknown.plan,[]);
});

test('production agent routes multi-view and single-photo requests honestly',()=>{
  const multi=planWorldForgeProduction({prompt:'Собери предмет',referenceCount:3});
  assert.equal(multi.status,'needs_input');
  assert.equal(multi.route,'multi-view');
  assert.equal(multi.method,'orthographic-visual-hull');
  assert.match(multi.reason,/не фотограмметрия/);
  const single=planWorldForgeProduction({prompt:'Создай предмет по фотографии'});
  assert.equal(single.status,'needs_input');
  assert.equal(single.route,'reference-workbench');
  assert.match(single.reason,/заднюю сторону/);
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
  assert.ok(referencePage.includes("addEventListener('click',runWorldForgeProductionAgent)"));
});


test('UV atlas baker reads the actual DynamicTexture canvas instead of Babylon internal wrappers',()=>{
  assert.match(uvBaker,/texture\?\.getContext\?\.\(\)\?\.canvas/);
  assert.match(uvBaker,/candidates\.find\(isCanvasImageSource\)/);
  assert.match(uvBaker,/\[object ImageBitmap\]/);
});
