import test from 'node:test';
import assert from 'node:assert/strict';
import {POISON_RIVER_REBUILD_SPEC as S,samplePoisonRiverRebuildHeight as H,auditPoisonRiverRebuild} from './poison-river-rebuild.mjs';

test('new map restores the requested north/south team and objective arrangement',()=>{
 assert.deepEqual(S.sites.B,{x:-59,z:43,elevation:.7,bank:'north'});
 assert.deepEqual(S.sites.CT,{x:61,z:46,elevation:4.2,bank:'north'});
 assert.equal(S.sites.T.bank,'south');assert.equal(S.sites.A.bank,'south');
 assert.ok(S.sites.A.elevation>S.sites.T.elevation);
 assert.equal(S.river.axis,'east-west');assert.equal(S.river.centerZ,0);
});
test('toxic river is carved below both banks and has a continuous natural heightfield',()=>{
 assert.ok(H(0,0)<H(0,12));assert.ok(H(0,0)<H(0,-12));
 assert.ok(Number.isFinite(H(-70,30)));assert.ok(Number.isNaN(H(NaN,0)));
});
test('crossings are distinct and no underwater tunnel is specified',()=>{
 assert.deepEqual(S.crossings.map(x=>x.type),['bridge','dry-concrete-collector','four-fixed-cubes']);
 assert.equal(S.underwaterTunnel,false);
 assert.equal(S.crossings[0].x,-48);assert.equal(S.crossings[1].x,45);
 assert.equal(S.crossings[0].deckElevation,S.crossings[1].deckElevation);
 assert.equal(S.crossings[0].deckElevation,1.2);
});
test('toxic water damage escalates over five seconds',()=>assert.deepEqual(S.toxicDamage,[12,16,20,24,28]));
test('scene audit fails closed until a real scene is built',()=>{
 const result=auditPoisonRiverRebuild({meshes:[]});
 assert.equal(result.valid,false);assert.ok(result.missing.includes('PRR sculpted terrain'));
});
