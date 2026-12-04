import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const html=readFileSync(new URL('./worldforge.html',import.meta.url),'utf8');
test('WorldForge editor exposes hierarchy, transform tools, duplication, deletion and undo',()=>{
 for(const id of ['objectList','selectedInfo','undoEdit','duplicateMesh','deleteMesh','clearSelection','transformGrid'])assert.match(html,new RegExp('id="'+id+'"'));
 for(const mode of ['position','rotation','scale'])assert.match(html,new RegExp('data-gizmo="'+mode+'"'));
});
test('WorldForge project save/load preserves editable object transforms',()=>{
 assert.match(html,/worldforge-editor-project/);
 assert.match(html,/saveProject/);
 assert.match(html,/loadProject/);
 assert.match(html,/position:m\.position\.asArray\(\)/);
 assert.match(html,/rotation:m\.rotation\.asArray\(\)/);
 assert.match(html,/scaling:m\.scaling\.asArray\(\)/);
});
test('WorldForge editor provides a 20-angle model inspection capture set',()=>{
 assert.match(html,/id="capture20"/);
 assert.match(html,/id="capture20Panel"/);
 assert.match(html,/function makeAuditAngles\(\)/);
 assert.match(html,/function captureTwentyAngles\(\)/);
 assert.match(html,/for\(let i=0;i<8;i\+\+\)/);
 assert.match(html,/angleShots\.length=0/);
 assert.match(html,/worldforge-angle-/);
 assert.match(html,/preserveDrawingBuffer:true/);
});

test('WorldForge photo reference library is available to the editor and downstream modelers',()=>{
 assert.match(html,/id="addReference"/);
 assert.match(html,/id="referenceFiles" type="file" accept="image\/\*" multiple/);
 assert.match(html,/id="referenceShelf"/);
 assert.match(html,/saveWorldForgeReferences/);
 assert.match(html,/listWorldForgeReferences/);
 assert.match(html,/deleteWorldForgeReference/);
 assert.match(html,/worldforge-reference-store\.mjs/);
});
test('WorldForge editor keeps the top overlay and mobile controls compact',()=>{
 assert.match(html,/#bar\{position:fixed;z-index:5;top:5px/);
 assert.match(html,/max-height:43vh/);
 assert.match(html,/#panel button\{font-size:10px;padding:4px 6px/);
});

test('Reference Modeler and Multi-view consume the editor photo reference library',()=>{
 const referencePage=readFileSync(new URL('./worldforge-reference.html',import.meta.url),'utf8');
 const multiPage=readFileSync(new URL('./worldforge-multiview.html',import.meta.url),'utf8');
 assert.match(referencePage,/myReferenceGallery/);
 assert.match(referencePage,/listWorldForgeReferences/);
 assert.match(referencePage,/autoBuild:true,revokeUrl:true/);
 assert.match(multiPage,/savedRefs/);
 assert.match(multiPage,/listWorldForgeReferences/);
 assert.match(multiPage,/назначен/);
});
test('inline browser module has valid JavaScript syntax',()=>{
 const match=html.match(/<script type="module">([\s\S]*?)<\/script>/);
 assert.ok(match,'inline module script must exist');
 const dir=mkdtempSync(join(tmpdir(),'worldforge-editor-')),file=join(dir,'inline.mjs');
 try{writeFileSync(file,match[1]);const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,result.stderr||result.stdout)}
 finally{rmSync(dir,{recursive:true,force:true})}
});

test('WorldForge receives modeler GLBs and supports coordinate-based point placement',()=>{
 assert.match(html,/worldforge-bridge\.mjs/);
 assert.match(html,/getLatestGeneratedAsset/);
 assert.match(html,/subscribeGeneratedAssets/);
 assert.match(html,/setPlacementPoint/);
 assert.match(html,/objectRequest/);
 assert.match(html,/encodeURIComponent\(request\)/);
 assert.match(html,/ПОРУЧИТЬ СОЗДАНИЕ МОДЕЛИ МОДЕЛЬЕРУ/);
 assert.match(html,/markPlacementPoint\(point\)/);
 assert.match(html,/placePendingBridgeAsset\(\)/);
 assert.match(html,/SceneLoader\.ImportMeshAsync/);
});

test('models and terrain share one sculpting workflow and model assemblies stay grouped',()=>{
 for(const id of ['sculptMode','sculptRadius','sculptStrength','sculptTarget','toggleSculpt','sculptStatus'])assert.match(html,new RegExp('id="'+id+'"'));
 for(const mode of ['raise','lower','smooth','flatten'])assert.match(html,new RegExp('value="'+mode+'"'));
 assert.match(html,/applySurfaceBrush/);
 assert.match(html,/collectEditableGeometry/);
 assert.match(html,/restoreSurfaceSnapshots/);
 assert.match(html,/worldforge-unified-editing\.mjs/);
 assert.match(html,/function rootForPicked/);
 assert.match(html,/worldForgeAssetRoot:true/);
 assert.match(html,/new B\.GizmoManager\(scene\)/);
 assert.match(html,/gizmos\.attachToMesh\(selectedMesh\)/);
 assert.match(html,/POINTERMOVE/);
});

test('WorldForge terrain sculpting uses a vertical local brush with adjustable radius and raise/lower arrows',()=>{
 assert.match(html,/id="terrainRaise"/);
 assert.match(html,/id="terrainLower"/);
 assert.match(html,/id="sculptRadius" type="range"/);
 assert.match(html,/id="sculptRadiusValue"/);
 assert.match(html,/applyTerrainHeightBrush/);
 assert.match(html,/direction:terrainBrushDirection/);
 const brush=readFileSync(new URL('./worldforge-unified-editing.mjs',import.meta.url),'utf8');
 assert.match(brush,/dx=v\.x-point\.x,dz=v\.z-point\.z,d=Math\.hypot\(dx,dz\)/);
 assert.match(brush,/nextY=v\.y\+direction\*strength\*weight/);
});

test('WorldForge cartographer exposes terrain profiles, layered materials, bridges, collectors, biome scatter and navigation audit',()=>{
 for(const id of ['skyPreset','applySkyPreset','bridgeStyle','waterStartX','waterEndX','waterWidth','waterY','waterPreset','createWaterRibbon','terrainFeatureEndX','terrainFeatureEndZ','terrainFeature','applyTerrainFeature','applyTerrainLayers','createCartographyBridge','createArchCollector','scatterAuthoredBiome','auditNavigationSurface','cartographyStatus'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/worldforge-cartography\.mjs/);
 assert.match(html,/applyTerrainProfile/);
 assert.match(html,/value="channel">Русло реки/);
 assert.match(html,/value="ridge-line">Линейный хребет/);
 assert.match(html,/buildTerrainLayerColors/);
 assert.match(html,/buildBridgeLayout/);
 assert.match(html,/buildArchCollectorGeometry/);
 assert.match(html,/buildNavigationSurface/);
 assert.match(html,/scatterAuthoredBiome/);
 assert.match(html,/cartographyStructures,transforms/);
});

test('WorldForge project persistence includes terrain samples, sky and rebuildable structures',()=>{
 assert.match(html,/terrainSamples:terrainSamples\?Array\.from\(terrainSamples\):null/);
 assert.match(html,/cartographyStructures,transforms/);
 assert.match(html,/for\(const item of data\.cartographyStructures\|\|\[\]\)/);
 assert.match(html,/buildArchCollectorGeometry\(\{start:item\.entry/);
 assert.match(html,/createAtmosphericSky\(B,scene/);
 assert.match(html,/assetRecords=Array\.isArray\(data\.assets\)/);
});

test('Reference Modeler publishes a quality-gated GLB to the shared cartographer bridge',()=>{
 const referencePage=readFileSync(new URL('./worldforge-reference.html',import.meta.url),'utf8');
 const cartographer=readFileSync(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(referencePage,/worldforge-bridge\.mjs/);
 assert.match(referencePage,/publishGeneratedAsset/);
 assert.match(referencePage,/publishCurrentModelToCartographer/);
 assert.match(referencePage,/id="sendToCartographer"/);
 assert.match(referencePage,/assertModelExportable\(qa\)/);
 assert.match(referencePage,/autoTransferPending/);
 assert.match(cartographer,/void receiveBridgeAsset\(\)/);
});

test('cartographer consumes each transferred GLB once and ignores stale bridge records',()=>{
 const bridge=readFileSync(new URL('./worldforge-bridge.mjs',import.meta.url),'utf8');
 const cartographer=readFileSync(new URL('./worldforge.html',import.meta.url),'utf8');
 assert.match(bridge,/record\.kind!==\x27cartography-plan\x27&&record\.blob instanceof Blob/);
 assert.match(bridge,/markGeneratedAssetConsumed/);
 assert.match(cartographer,/markGeneratedAssetConsumed\(record\.id\)/);
 assert.match(cartographer,/worldforge-bridge\.mjs\?v=5/);
 assert.match(cartographer,/collisionMode:'babylon-mesh-bounds'/);
 assert.match(cartographer,/node\.checkCollisions=true/);
  assert.match(cartographer,/shadow\.addShadowCaster\(node\)/);
  assert.match(cartographer,/importedNodes=\[\.\.\.\(imported\.transformNodes\|\|\[\]\),\.\.\.importedMeshes\]/);
  assert.ok(cartographer.includes("ImportMeshAsync(null,'',blobUrl,scene,undefined,'.glb')"));
  assert.ok(cartographer.includes("ImportMeshAsync(null,'',url,scene,undefined,'.glb')"));
});

test('WorldForge project save embeds GLB geometry and restores asset transforms',()=>{
 const bridge=readFileSync(new URL('./worldforge-bridge.mjs',import.meta.url),'utf8');
 assert.match(html,/worldforge-project-assets\.mjs\?v=1/);
 assert.match(html,/embeddedAssets/);
 assert.match(html,/GLBAsync/);
 assert.match(html,/data\.version===2/);
 assert.match(html,/worldForgeAssetId/);
 assert.match(html,/scene\.transformNodes/);
 assert.match(html,/saveProject:buildProjectFile/);
 assert.match(html,/placeAssetAtPoint/);
 assert.match(html,/doc\.editor=await buildProjectFile\(\)/);
 assert.match(html,/worldforge-bridge\.mjs\?v=5/);
 assert.match(bridge,/getGeneratedAssetById/);
});

test('WorldForge exposes the autonomous cartographer and persists its generated map plan',()=>{
 assert.match(html,/id="autocartographerBrief"/);
 assert.match(html,/id="runAutonomousCartographer"/);
 assert.match(html,/worldforge-autonomous-cartographer\.mjs/);
 assert.match(html,/buildAutonomousCartographyPlan/);
 assert.match(html,/createAutonomousRoadMesh/);
 assert.match(html,/buildingPlots/);
 assert.match(html,/filledAssetSlots/);
 assert.match(html,/selectAuthoredAssetSlot/);
 assert.match(html,/autonomousPlan:window\.__WORLDFORGE_AUTOCARTOGRAPHY__/);
});

test('WorldForge project restore rebuilds autonomous road surfaces and building plot outlines',()=>{
 assert.match(html,/item\.kind==="road"/);
 assert.match(html,/createAutonomousRoadMesh\(item\)/);
 assert.match(html,/data\.autonomousPlan\?\.buildingPlots/);
 assert.match(html,/createAutonomousBuildingPlotOutline\(plot\)/);
});

test('QA-passed cartography publishes a shared runtime navigation manifest',()=>{
 assert.match(html,/publishCartographyPlan\(plan\)/);
 assert.match(html,/runtimeProfile=\/poison river\|ядовит\|токсичн\/i\.test\(briefText\)/);
 const bridge=readFileSync(new URL('./worldforge-bridge.mjs',import.meta.url),'utf8');
 assert.match(bridge,/export async function publishCartographyPlan/);
 assert.match(bridge,/export async function getLatestCartographyPlan/);
});
test('game runtime consumes only bounds-compatible WorldForge navigation for Poison River A*',()=>{
 const engine=readFileSync(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/getLatestCartographyPlan/);
 assert.match(engine,/adaptWorldForgeNavigationForRuntime/);
 assert.match(engine,/navigationGrid=adapted\.grid/);
 assert.match(engine,/worldforge-navigation-applied/);
});

test('shared bridge keeps navigation manifests separate from binary GLB delivery records',()=>{
 const bridge=readFileSync(new URL('./worldforge-bridge.mjs',import.meta.url),'utf8');
 assert.match(bridge,/record\.kind!==\x27cartography-plan\x27&&record\.blob instanceof Blob/);
 assert.match(bridge,/record\.kind===\x27cartography-plan\x27/);
});

test('authored tree GLB populates the reserved vegetation biome through instancing',()=>{
 assert.match(html,/scatterInstancedAsset\(source,sourceTargets/);
 assert.match(html,/worldForgeBiomeInstance:true/);
 assert.match(html,/filledAssetSlots=Array\.from\(new Set\(\[\.\.\.filled,\.\.\.slots\.map\(slot=>slot\.id\)\]\)\)/);
});

test('cartographer publishes GLB transforms and the Poison River runtime imports the authored assets',()=>{
 assert.match(html,/publishCartographyAssetPlacement/);
 assert.match(html,/runtimeAssetHandoff=await publishCartographyAssetPlacement/);
 const engine=readFileSync(new URL('./engine.js',import.meta.url),'utf8');
 assert.match(engine,/importWorldForgePlacedAssets\(BABYLON,scene,manifest,getGeneratedAssetById\)/);
 const importer=readFileSync(new URL('./worldforge-runtime-assets.mjs',import.meta.url),'utf8');
 assert.match(importer,/SceneLoader\.ImportMeshAsync/);
 assert.match(importer,/root\.clone\(/);
});


test('WorldForge can send the active authored model to the provider-free Asset Factory',()=>{
 assert.match(html,/id="optimizeAsset"/);
 assert.match(html,/worldforge-asset-optimizer\.html/);
 assert.match(html,/saveOptimizerInput/);
 assert.match(html,/worldforge-asset-optimizer\.mjs\?v=1/);
});
test('Asset Factory workbench exposes import, analysis, optimization, quality gates and GLB export',()=>{
 const optimizer=readFileSync(new URL('./worldforge-asset-optimizer.html',import.meta.url),'utf8');
 for(const id of ['load','file','analyze','optimize','originalView','optimizedView','export','report','qa','metrics'])assert.match(optimizer,new RegExp('id="'+id+'"'));
 assert.match(optimizer,/mesh\.simplify/);
 assert.match(optimizer,/auditOptimizedMesh/);
 assert.match(optimizer,/GLTF2Export\.GLBAsync/);
 assert.match(optimizer,/loadOptimizerInput/);
 assert.match(optimizer,/preservedMeshes\.push\(mesh\)/);
 assert.match(optimizer,/accept="\.glb,model\/gltf-binary"/);
});
test('Asset Factory preserves protected mesh classes and explicitly reports atlas limitation',()=>{
 const optimizer=readFileSync(new URL('./worldforge-asset-optimizer.mjs',import.meta.url),'utf8');
 assert.match(optimizer,/skinned-mesh/);
 assert.match(optimizer,/morph-targets/);
 assert.match(optimizer,/transparent-material/);
 assert.match(optimizer,/does not bake a new texture atlas/);
});
test('Asset Factory inline browser module parses as JavaScript',()=>{
 const optimizer=readFileSync(new URL('./worldforge-asset-optimizer.html',import.meta.url),'utf8');
 const match=optimizer.match(/<script type="module">([\s\S]*?)<\/script>/);
 assert.ok(match,'Asset Factory module script must exist');
 const dir=mkdtempSync(join(tmpdir(),'worldforge-optimizer-')),file=join(dir,'inline.mjs');
 try{writeFileSync(file,match[1]);const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,result.stderr||result.stdout)}
 finally{rmSync(dir,{recursive:true,force:true})}
});


test('SOLO game entry and new runtime modules parse before the browser boots the engine',()=>{
 for(const path of ['engine.js','worldforge-runtime-assets.mjs','worldforge-runtime-handoff.mjs','gameplay-performance-governor.mjs']){const file=new URL('./'+path,import.meta.url).pathname;const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,path+': '+(result.stderr||result.stdout));}
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const scripts=[...html.matchAll(/<script(?:\\s+type="module")?[^>]*>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(source=>source.trim());
 assert.ok(scripts.length>=1,'game HTML must contain inline scripts');
 const dir=mkdtempSync(join(tmpdir(),'solo-inline-'));
 try{for(let i=0;i<scripts.length;i++){const file=join(dir,'script-'+i+'.mjs');writeFileSync(file,scripts[i]);const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,'index.html inline script '+i+': '+(result.stderr||result.stdout));}}
 finally{rmSync(dir,{recursive:true,force:true})}
});

test('reference modeler provides a real 20-angle hashed delivery QA gate',()=>{
 const referencePage=readFileSync(new URL('./worldforge-reference.html',import.meta.url),'utf8');
 assert.match(referencePage,/id="inspectionQA"/);
 assert.match(referencePage,/aria-label="20 ракурсов осмотра"/);
 assert.match(referencePage,/function runInspectionQA\(\)/);
 assert.match(referencePage,/CreateScreenshotUsingRenderTarget/);
 assert.match(referencePage,/crypto\.subtle\.digest\('SHA-256',pngBytes\)/);
 assert.match(referencePage,/auditMultiViewEvidence\(evidence,\{requiredAngles:20\}\)/);
 assert.match(referencePage,/persistInspectionEvidence/);
 assert.match(referencePage,/new Blob\(\[bytes\],\{type:'image\/png'\}\)/);
 assert.match(referencePage,/assertModelDeliveryReady/);
 assert.match(referencePage,/Сдача заблокирована/);
 assert.match(referencePage,/Array\.from\(\{length:20\}/);
 const match=referencePage.match(/<script type="module">([\s\S]*?)<\/script>/);
 assert.ok(match,'reference modeler inline module must exist');
 const dir=mkdtempSync(join(tmpdir(),'worldforge-reference-')),file=join(dir,'inline.mjs');
 try{writeFileSync(file,match[1]);const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,result.stderr||result.stdout)}
 finally{rmSync(dir,{recursive:true,force:true})}
});

test('authored glass and crystal materials declare intentional transparency instead of masking opaque-part leaks',()=>{
 const pen=readFileSync(new URL('./worldforge-pen-model.mjs',import.meta.url),'utf8');
 const fork=readFileSync(new URL('./worldforge-diamond-fork.mjs',import.meta.url),'utf8');
 const bottle=readFileSync(new URL('./worldforge-tarrhun-bottle.mjs',import.meta.url),'utf8');
 for(const source of [pen,bottle])assert.match(source,/worldforgeTransparencyIntent: alpha < \.995/);
 assert.match(fork,/worldforgeTransparencyIntent: alpha < \.995/);
 assert.match(bottle,/Bottle · transparent emerald glass/);
 assert.match(fork,/Diamond · clear optical crystal/);
});
