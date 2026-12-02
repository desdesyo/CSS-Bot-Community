import test from 'node:test';
import assert from 'node:assert/strict';
import { createWeaponPackRuntime, validateWeaponPackManifest } from './weapon-pack-runtime.mjs';

class FakeNode {
  constructor(name) {
    this.name=name; this.parent=null; this.enabled=true;
    this.position={set:(...v)=>{this.pos=v;}};
    this.rotation={set:(...v)=>{this.rot=v;}};
    this.scaling={setAll:v=>{this.scale=v;}};
    this.children=[];
  }
  setEnabled(value){this.enabled=value;}
  dispose(){this.disposed=true;}
}
const B = {
  TransformNode: FakeNode,
  SceneLoader: {
    async ImportMeshAsync(_a, _base, file) {
      const root=new FakeNode(file);
      const mesh={parent:null,isPickable:true,receiveShadows:true,getTotalVertices:()=>120};
      return {transformNodes:[root],meshes:[mesh]};
    }
  }
};

test('manifest rejects unsafe paths and duplicate ids',()=>{
  assert.throws(()=>validateWeaponPackManifest({version:1,weapons:[{id:'mp5',file:'../bad.glb'}]}),/relative GLB/);
  assert.throws(()=>validateWeaponPackManifest({version:1,weapons:[{id:'mp5',file:'mp5.glb'},{id:'mp5',file:'other.glb'}]}),/Duplicate/);
});

test('loads only requested weapon and caches it without mutating geometry',async()=>{
  let fetches=0, imports=0;
  const runtime=createWeaponPackRuntime(B,{},{
    manifestUrl:'./manifest.json',
    fetch:async()=>{fetches++;return {ok:true,json:async()=>({version:1,weapons:[
      {id:'mp5',file:'mp5.glb',transform:{position:[1,2,3],scale:0.5}},
      {id:'ak',file:'ak.glb'}
    ]})};}
  });
  const original=B.SceneLoader.ImportMeshAsync;
  B.SceneLoader.ImportMeshAsync=async(...args)=>{imports++;return original(...args);};
  const a=await runtime.select('mp5');
  assert.equal(a.id,'mp5');
  assert.deepEqual(a.root.pos,[1,2,3]);
  assert.equal(a.root.scale,0.5);
  assert.deepEqual(runtime.loadedIds,['mp5']);
  await runtime.select('mp5');
  assert.equal(imports,1);
  assert.equal(fetches,1);
  const b=await runtime.select('ak');
  assert.equal(b.root.enabled,true);
  assert.equal(a.root.enabled,false);
  assert.deepEqual(runtime.loadedIds,['mp5','ak']);
  runtime.hide();
  assert.equal(runtime.root.enabled,false);
  runtime.dispose();
  assert.equal(runtime.getDiagnostics().disposed,true);
  B.SceneLoader.ImportMeshAsync=original;
});

test('concurrent requests share one GLB import',async()=>{
  let imports=0;
  const runtime=createWeaponPackRuntime(B,{},{
    fetch:async()=>({ok:true,json:async()=>({version:1,weapons:[{id:'mp5',file:'mp5.glb'}]})})
  });
  const original=B.SceneLoader.ImportMeshAsync;
  B.SceneLoader.ImportMeshAsync=async(...args)=>{imports++;await Promise.resolve();return original(...args);};
  await Promise.all([runtime.load('mp5'),runtime.load('mp5')]);
  assert.equal(imports,1);
  runtime.dispose();
  B.SceneLoader.ImportMeshAsync=original;
});
