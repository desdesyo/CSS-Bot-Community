import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MP5A3_REBUILD_ID, MP5A3_WIDTH_SCALE, buildClosedLoft, buildTubeGeometry,
  buildMP5A3RebuildGeometry, auditMP5A3RebuildGeometry, getMP5A3RebuildManifest
} from './worldforge-mp5-rebuild.mjs';

test('closed loft creates finite capped geometry with valid indices',()=>{
  const mesh=buildClosedLoft([[0,0,1,.5],[1,.1,.9,.45],[2,0,.7,.4]]);
  assert.equal(mesh.vertexCount,50);
  assert.equal(mesh.indices.length%3,0);
  assert.ok(mesh.positions.every(Number.isFinite));
  assert.ok(mesh.indices.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.vertexCount));
  const edges=new Map();
  for(let i=0;i<mesh.indices.length;i+=3)for(const [a,b] of [[mesh.indices[i],mesh.indices[i+1]],[mesh.indices[i+1],mesh.indices[i+2]],[mesh.indices[i+2],mesh.indices[i]]]){
    const key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)||0)+1);
  }
  assert.ok([...edges.values()].every(count=>count===2),'loft must be a closed two-manifold surface');
});

test('loft rejects malformed stations and tube rejects invalid radius',()=>{
  assert.throws(()=>buildClosedLoft([[0,0,0,1],[1,0,1,1]]),/Loft stations/);
  assert.throws(()=>buildTubeGeometry([{x:0,y:0,z:0},{x:1,y:0,z:0}],0),/positive radius/);
});

test('independent MP5A3 candidate contains separate major components and no invalid triangles',()=>{
  const g=buildMP5A3RebuildGeometry(),a=auditMP5A3RebuildGeometry(g);
  assert.equal(a.candidateId,MP5A3_REBUILD_ID);
  assert.equal(a.invalid,0);
  assert.equal(a.degenerateFaces,0);
  assert.equal(a.boundaryEdges,0);
  assert.equal(a.nonManifoldEdges,0);
  assert.ok(a.partCount>=20);
  assert.ok(a.vertices>800);
  assert.ok(a.triangles>1500);
  assert.ok(a.hasSeparateStock&&a.hasMagazine&&a.hasTriggerGuard);
  assert.equal(a.widthScale,MP5A3_WIDTH_SCALE);
  assert.equal(a.widthScale,.92);
  assert.equal(a.orangeStripeCount,4);
  assert.equal(g.details.filter(d=>d.material==='orange').length,4);
  assert.ok(g.details.filter(d=>d.material==='orange').every(d=>d.name.startsWith('receiverOrangeStripe')));
  assert.ok(a.bounds.min[0]<-3&&a.bounds.max[0]>3);
  assert.ok(a.bounds.min[1]<-1&&a.bounds.max[1]>.8);
});

test('candidate manifest explicitly avoids false photogrammetry claims and identifies sources',()=>{
  const m=getMP5A3RebuildManifest();
  assert.equal(m.photogrammetry,false);
  assert.equal(m.sfmMvsStatus,'not-run-no-coherent-same-object-orbit-capture');
  assert.equal(m.sources.length,3);
  assert.ok(m.inferredRegions.length>=3);
});
