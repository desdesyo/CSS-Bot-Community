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

test('WorldForge keeps the existing authoring UI and exposes a working viewport PNG screenshot action',()=>{
 assert.match(html,/<button id="screenshot" type="button"[^>]*>СКРИНШОТ<\/button>/);
 assert.match(html,/<button id="fit">ОБЗОР<\/button><button id="screenshot"/);
 assert.match(html,/<button id="screenshot"[^>]*><\/button><button id="export">ЭКСПОРТ СЦЕНЫ<\/button>/);
 assert.match(html,/CreateScreenshotUsingRenderTarget\(engine,scene\.activeCamera/);
 assert.match(html,/worldforge-screenshot\.png/);
 assert.match(html,/say\('Скриншот 3D-окна сохранён:/);
 assert.match(html,/preserveDrawingBuffer:false/);
});
