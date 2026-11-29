import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WG2_APPROVED_VIEWS, WG2_GARAGE_Z_POSITIONS, WG2_SOURCE_REPORT, applyWG2ViewRemediation } from './wg2-view-remediation.mjs';

const mapSource = await readFile(new URL('./wg2-map.mjs', import.meta.url), 'utf8');

test('all 30 approved views retain fixed poses and defer image paths to the current report',()=>{
  assert.equal(WG2_APPROVED_VIEWS.length,30);
  assert.equal(WG2_SOURCE_REPORT,null);
  assert.deepEqual(WG2_APPROVED_VIEWS.map(v=>v.id),Array.from({length:30},(_,i)=>i+1));
  for(const v of WG2_APPROVED_VIEWS){
    assert.equal(v.imagePath,null);
    for(const n of [v.x,v.z,v.dx,v.dz,v.yaw,v.pitch]) assert.equal(Number.isFinite(n),true);
    assert.ok(Math.hypot(v.dx,v.dz)>.99);
  }
});

test('nine view-cone rays find a facade and add local detail without changing camera poses',()=>{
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
    rayCount++;
    return {hit:true,pickedMesh:wall,pickedPoint:{x:ray.origin.x+rayCount*3,y:1.72,z:ray.origin.z+rayCount*2},distance:5,getNormal:()=>new Vector3(1,0,0)};
  }};
  const audit=applyWG2ViewRemediation(B,scene,()=>{boxCount++;},{trim:{},stone:{},iron:{},glass:{}});
  assert.equal(wall.isPickable,false,'source meshes must return to non-pickable after the audit');
  assert.equal(rayCount,270);
  assert.equal(audit.expectedViews,30);
  assert.equal(audit.processedViews,30);
  assert.equal(audit.facadeDetails,30);
  assert.equal(audit.localEdits,30);
  assert.equal(audit.results.every(r=>r.snapshot===null&&r.status==='photo-matched-window-added'),true);
  assert.equal(audit.imageBinding,'pending-current-capture-manifest');
  assert.equal(boxCount,240);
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

test('view 13 park bench uses a fitted authored mobile bench and batches its static boards',()=>{
  assert.match(mapSource,/const importedBench=!mobile\?importedModels\.place/);
  assert.match(mapSource,/proceduralBenchCount\+\+/);
  assert.match(mapSource,/WG2 rounded timber bench seat slat/);
  assert.match(mapSource,/WG2 rounded timber bench back slat/);
  assert.match(mapSource,/staticMeshes\.push\(q\)/);
});

test('mobile skyline LOD keeps the silhouette but trims distant multi-part geometry',()=>{
  assert.match(mapSource,/if\(mobile&&\(\(row\+col\)%3!==0\)\)continue/);
  assert.match(mapSource,/if\(\!mobile\)for\(const side of \[-1,1\]\)/);
  assert.match(mapSource,/if\(\!mobile\|\|treeIndex<4\)/);
  assert.match(mapSource,/mobileFarCityWindowDensity:'one-third'/);
});

test('wet granite is less mirror-like while standing-water puddles stay reflective',()=>{
  assert.match(mapSource,/WG2 wet granite setts','#59636b',\.36/);
  assert.match(mapSource,/if\(!mobile&&cobble\.clearCoat\)\{cobble\.clearCoat\.isEnabled=true;cobble\.clearCoat\.intensity=\.34/);
  assert.match(mapSource,/if\(!mobile&&puddleMat\.clearCoat\)/);
  assert.doesNotMatch(mapSource,/if\(cobble\.clearCoat\)\{cobble\.clearCoat\.isEnabled=true/);
  assert.match(mapSource,/puddleMat\.reflectionTexture=mirror/);
});

test('all 30 view-cone audits modify local geometry before spatial batching',()=>{
  const applyAt=mapSource.indexOf('const viewRemediationAudit=applyWG2ViewRemediation');
  const batchAt=mapSource.indexOf('const staticBatchCellSize=36');
  assert.ok(applyAt>=0&&batchAt>applyAt);
  assert.match(mapSource,/viewRemediation:viewRemediationAudit/);
});
