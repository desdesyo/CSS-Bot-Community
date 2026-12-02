import test from 'node:test';
import assert from 'node:assert/strict';
import {MP5A3_PHOTO_ID,MP5A3_PHOTO_SOURCE,MP5A3_PHOTO_DIMENSIONS,MP5A3_REFERENCE_SET,MP5A3_ALTERNATE_PUBLISHED_DIMENSIONS,buildMP5A3PhotoSolidGeometry} from './worldforge-mp5a3-photo-solid.mjs';

test('photo solid retains source silhouette and builds a closed variable-depth volume',()=>{
  const width=40,height=20,alpha=new Uint8Array(width*height);
  for(let y=2;y<18;y++)for(let x=1;x<39;x++)alpha[y*width+x]=255;
  const g=buildMP5A3PhotoSolidGeometry(alpha,width,height,{maxWidth:40,worldWidth:.535});
  assert.ok(g.vertexCount>100);
  assert.ok(g.triangleCount>100);
  assert.ok(g.frontIndexCount>0&&g.backIndexCount>0&&g.sideIndexCount>0);
  assert.equal(g.frontIndexCount,g.backIndexCount);
  assert.equal(g.boundsAudit.closed,true);
  assert.equal(g.boundsAudit.boundaryEdges,0);
  assert.equal(g.boundsAudit.nonManifoldEdges,0);
  assert.equal(g.worldWidth,.535);
  assert.ok(g.worldHeight>0);
  assert.ok(g.maxDepth<=.05);
});
test('MP5A3 photo source carries attribution and share-alike license metadata',()=>{
  assert.equal(MP5A3_PHOTO_ID,'mp5a3-photo-solid-20261202-c2');
  assert.equal(MP5A3_PHOTO_SOURCE.license,'Public domain');
  assert.ok(MP5A3_PHOTO_SOURCE.page.includes('commons.wikimedia.org'));
  assert.equal(MP5A3_PHOTO_DIMENSIONS.collapsedLength,.535);
  assert.equal(MP5A3_PHOTO_DIMENSIONS.maxWidth,.05);
  assert.ok(MP5A3_REFERENCE_SET.some(s=>s.id==='armsweb-full-profile'));
  assert.equal(MP5A3_ALTERNATE_PUBLISHED_DIMENSIONS.extendedLength,.660);
  assert.equal(MP5A3_ALTERNATE_PUBLISHED_DIMENSIONS.collapsedLength,.500);
});

test('diagonal-only silhouette contacts are bridged into a manifold solid',()=>{
  const width=24,height=24,alpha=new Uint8Array(width*height);
  for(let y=1;y<=8;y++)for(let x=1;x<=8;x++)alpha[y*width+x]=255;
  for(let y=9;y<=16;y++)for(let x=9;x<=16;x++)alpha[y*width+x]=255;
  const g=buildMP5A3PhotoSolidGeometry(alpha,width,height,{maxWidth:24});
  assert.equal(g.boundsAudit.closed,true);
  assert.equal(g.boundsAudit.nonManifoldEdges,0);
  assert.ok(g.occupiedCells>128);
});
