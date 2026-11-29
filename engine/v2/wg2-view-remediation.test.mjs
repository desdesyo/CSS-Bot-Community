import test from 'node:test';
import assert from 'node:assert/strict';
import { WG2_APPROVED_VIEWS, WG2_GARAGE_Z_POSITIONS, WG2_SOURCE_REPORT, applyWG2ViewRemediation } from './wg2-view-remediation.mjs';

test('all 30 manually approved views remain represented without changing their poses',()=>{
  assert.equal(WG2_APPROVED_VIEWS.length,30);
  assert.equal(WG2_SOURCE_REPORT,'logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json');
  assert.deepEqual(WG2_APPROVED_VIEWS.map(v=>v.id),Array.from({length:30},(_,i)=>i+1));
  for(const v of WG2_APPROVED_VIEWS){
    assert.equal(v.imagePath,`logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-${String(v.id).padStart(2,'0')}.jpg`);
    for(const n of [v.x,v.z,v.dx,v.dz,v.yaw,v.pitch]) assert.equal(Number.isFinite(n),true);
    assert.ok(Math.hypot(v.dx,v.dz)>.99);
  }
});

test('each approved view ray adds a local wall-relief kit before batching',()=>{
  let rayCount=0,boxCount=0;
  class Vector3 {
    constructor(x,y,z){this.x=x;this.y=y;this.z=z;}
    normalize(){const n=Math.hypot(this.x,this.y,this.z)||1;this.x/=n;this.y/=n;this.z/=n;return this;}
  }
  class Ray { constructor(origin,direction,length){this.origin=origin;this.direction=direction;this.length=length;} }
  const B={Vector3,Ray};
  const wall={name:'Detroit brick duplex masonry pier',isPickable:false,isDisposed:()=>false,isEnabled:()=>true,getTotalVertices:()=>24,getBoundingInfo:()=>({boundingBox:{extendSizeWorld:{x:.14,y:1.41,z:1.6},minimumWorld:{y:0},maximumWorld:{y:2.82}}})};
  const scene={meshes:[wall],pickWithRay(ray,predicate){
    assert.equal(wall.isPickable,true);
    assert.equal(predicate(wall),true);
    const i=rayCount++;
    return {
      hit:true,
      pickedMesh:wall,
      pickedPoint:{x:i*3,y:1.72,z:i*2},
      getNormal:()=>new Vector3(1,0,0)
    };
  }};
  const addBox=()=>{boxCount++;};
  const audit=applyWG2ViewRemediation(B,scene,addBox,{trim:{},iron:{}});
  assert.equal(wall.isPickable,false,'source meshes must return to non-pickable after the audit');
  assert.equal(rayCount,30);
  assert.equal(audit.expectedViews,30);
  assert.equal(audit.processedViews,30);
  assert.equal(audit.wallReliefs,30);
  assert.equal(audit.results.every(r=>r.snapshot?.endsWith('.jpg')),true);
  assert.equal(audit.sharedSurfaceViews,0);
  assert.deepEqual(audit.unresolvedViews,[]);
  assert.equal(boxCount,120);
});

test('garage footprints clear both cross-shop halls and each other',()=>{
  const halfDepth=2.6, shopHalfDepth=5.35;
  const shops=[-10.7,10.7];
  for(const z of WG2_GARAGE_Z_POSITIONS){
    for(const shopZ of shops){
      const gap=Math.abs(z-shopZ)-halfDepth-shopHalfDepth;
      assert.ok(gap>0.5,`garage at z=${z} overlaps cross-shop at z=${shopZ}`);
    }
  }
  for(let i=0;i<WG2_GARAGE_Z_POSITIONS.length;i++)for(let j=i+1;j<WG2_GARAGE_Z_POSITIONS.length;j++){
    assert.ok(Math.abs(WG2_GARAGE_Z_POSITIONS[i]-WG2_GARAGE_Z_POSITIONS[j])>5.2);
  }
});
