import test from 'node:test';
import assert from 'node:assert/strict';
import { WG2_APPROVED_VIEWS, getWG2ApprovedView, applyWG2ApprovedView } from './wg2-photo-cameras.mjs';

test('all 30 player-approved camera poses are present, ordered and finite',()=>{
  assert.equal(WG2_APPROVED_VIEWS.length,30);
  WG2_APPROVED_VIEWS.forEach((view,index)=>{
    assert.equal(view.id,index+1);
    for(const key of ['x','y','z','dx','dz','yaw','pitch'])assert.ok(Number.isFinite(view[key]),'view '+view.id+' '+key);
    assert.ok(Math.abs(Math.hypot(view.dx,view.dz)-1)<.003,'view '+view.id+' direction normalized');
    assert.match(view.imagePath,new RegExp('zone-'+String(view.id).padStart(2,'0')+'\\\\.jpg
  });
});
test('camera lookup rejects unknown ids and preserves immutable references',()=>{
  assert.equal(getWG2ApprovedView(31),null);
  assert.equal(getWG2ApprovedView(1),WG2_APPROVED_VIEWS[0]);
  assert.throws(()=>{WG2_APPROVED_VIEWS[0].x=0;},TypeError);
});
test('approved camera navigation changes only the supplied camera',()=>{
  const camera={position:{set(...v){this.value=v;}},rotation:{set(...v){this.value=v;}},computeWorldMatrix(){this.computed=true;}};
  assert.equal(applyWG2ApprovedView(camera,30),true);
  assert.deepEqual(camera.position.value,[-23.91,1.72,-19.38]);
  assert.deepEqual(camera.rotation.value,[-.1585,-14.7305,0]);
  assert.equal(camera.computed,true);
  assert.equal(applyWG2ApprovedView(camera,99),false);
});
));
  });
});
test('camera lookup rejects unknown ids and preserves immutable references',()=>{
  assert.equal(getWG2ApprovedView(31),null);
  assert.equal(getWG2ApprovedView(1),WG2_APPROVED_VIEWS[0]);
  assert.throws(()=>{WG2_APPROVED_VIEWS[0].x=0;},TypeError);
});
test('approved camera navigation changes only the supplied camera',()=>{
  const camera={position:{set(...v){this.value=v;}},rotation:{set(...v){this.value=v;}},computeWorldMatrix(){this.computed=true;}};
  assert.equal(applyWG2ApprovedView(camera,30),true);
  assert.deepEqual(camera.position.value,[-23.91,1.72,-19.38]);
  assert.deepEqual(camera.rotation.value,[-.1585,-14.7305,0]);
  assert.equal(camera.computed,true);
  assert.equal(applyWG2ApprovedView(camera,99),false);
});
