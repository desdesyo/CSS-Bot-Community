import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectViewmodelPackage, REQUIRED_BONES, REQUIRED_SOCKETS, REQUIRED_CLIPS } from './viewmodel-quality-gate.mjs';

function validFixture() {
  const names=[...REQUIRED_BONES,...REQUIRED_SOCKETS];
  const nodes=[...names,...Array.from({length:51-names.length},(_,i)=>({name:'VM_ExtraJoint_'+i}))];
  const joints=Array.from({length:51},(_,i)=>i);
  const gltf={
    nodes,skins:[{name:'VM_Arms',joints}],
    meshes:[{name:'Arms',primitives:[{attributes:{POSITION:0,JOINTS_0:1,WEIGHTS_0:2},indices:3}]}],
    accessors:[{count:2400},{count:2400},{count:2400},{count:7200}],
    materials:[{name:'sleeve'},{name:'glove'},{name:'cuff'}],
    animations:REQUIRED_CLIPS.map(name=>({name,channels:[{}]}))
  };
  const events={};
  for(const name of ['magazine_out','magazine_in','bolt_release','throw_release','melee_contact_start','melee_contact_end','buttstrike_contact_start','buttstrike_contact_end','unjam_complete','animation_ready']) events[name]=1;
  const manifest={version:1,kind:'arms-viewmodel',assetId:'fixture-arms-v1',
    source:{uri:'source.blend',sha256:'a'.repeat(64)},
    authoring:{method:'blender-authored',primitiveOnly:false,evidence:['orthographic-reference','editable-source']},
    rig:{canonicalBoneMap:Object.fromEntries(REQUIRED_BONES.map(name=>[name,name]))},
    sockets:Object.fromEntries(REQUIRED_SOCKETS.map(name=>[name,name])),
    animation:{fps:30,events},gameplay:{presentationOnly:true,jamProbability:0.0005},
    visualReview:{status:'approved',evidence:['front-view.png']},
    performance:{device:'Redmi 12',fpsAverage:30}
  };
  return {gltf,manifest};
}

test('complete authored rigged and animated viewmodel passes structural gate',()=>{
  const {gltf,manifest}=validFixture();
  const result=inspectViewmodelPackage(gltf,manifest);
  assert.equal(result.ok,true,result.errors.join('\n'));
  assert.equal(result.metrics.joints,51);
});

test('primitive-only result is rejected even if it has enough polygons',()=>{
  const {gltf,manifest}=validFixture();
  manifest.authoring.primitiveOnly=true;
  const result=inspectViewmodelPackage(gltf,manifest);
  assert.equal(result.ok,false);
  assert.ok(result.errors.some(x=>x.includes('Primitive-only')));
});

test('missing hand socket or required action clip blocks release',()=>{
  const {gltf,manifest}=validFixture();
  delete manifest.sockets.VM_Support_L;
  gltf.animations=gltf.animations.filter(a=>a.name!=='VM_Reload_Empty');
  const result=inspectViewmodelPackage(gltf,manifest);
  assert.ok(result.errors.some(x=>x.includes('VM_Support_L')));
  assert.ok(result.errors.some(x=>x.includes('VM_Reload_Empty')));
});

test('unskinned primitives are rejected',()=>{
  const {gltf,manifest}=validFixture();
  delete gltf.meshes[0].primitives[0].attributes.WEIGHTS_0;
  const result=inspectViewmodelPackage(gltf,manifest);
  assert.ok(result.errors.some(x=>x.includes('JOINTS_0 and WEIGHTS_0')));
});

test('visual acceptance and device measurements cannot be inferred from CI',()=>{
  const {gltf,manifest}=validFixture();
  manifest.visualReview.status='pending';
  delete manifest.performance.fpsAverage;
  const result=inspectViewmodelPackage(gltf,manifest);
  assert.ok(result.errors.some(x=>x.includes('Visual review is not approved')));
  assert.ok(result.errors.some(x=>x.includes('Target-device performance evidence')));
});
