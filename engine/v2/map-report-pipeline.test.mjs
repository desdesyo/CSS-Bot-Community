import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMapSnapshotGrid,validateMapSnapshotPoints,getMapSnapshotZoneBounds,selectMapSnapshotCameraPosition,chooseMapSnapshotDirection,measureRayAabbDistance,uploadReportFile} from './map-report-pipeline.mjs';
test('builds 30 unique map grid points without bots',()=>{const b={minX:-50,maxX:50,minZ:-40,maxZ:40},p=buildMapSnapshotGrid(b);assert.equal(p.length,30);assert.equal(new Set(p.map(x=>x.x+':'+x.z)).size,30);assert.equal(validateMapSnapshotPoints(p,b),true);});
test('bot metadata is optional and never changes map grid coordinates',()=>{const b={minX:-50,maxX:50,minZ:-40,maxZ:40},a=buildMapSnapshotGrid(b),c=buildMapSnapshotGrid(b,[{x:0,z:0,botId:'b1',team:'CT',t:123}]);assert.deepEqual(c.map(({x,z,index})=>({x,z,index})),a.map(({x,z,index})=>({x,z,index})));assert.ok(c.some(p=>p.botId==='b1'));});
test('rejects incomplete, duplicate, outside and non-finite points',()=>{const b={minX:-50,maxX:50,minZ:-40,maxZ:40},p=buildMapSnapshotGrid(b);assert.throws(()=>validateMapSnapshotPoints(p.slice(1),b),/ровно 30/);const d=p.map(x=>({...x}));d[1]={...d[0],index:2};assert.throws(()=>validateMapSnapshotPoints(d,b),/Повтор координат/);const o=p.map(x=>({...x}));o[0].x=999;assert.throws(()=>validateMapSnapshotPoints(o,b),/за границами/);const n=p.map(x=>({...x}));n[0].z=NaN;assert.throws(()=>validateMapSnapshotPoints(n,b),/Некорректные координаты/);});
test('retries transient errors and safely resolves an already-created file',async()=>{let puts=0,gets=0;const fetchImpl=async(url,opt)=>{if(opt.method==='GET'){gets++;return{ok:true,json:async()=>({sha:'existing-blob'})};}puts++;if(puts===1)return{ok:false,status:503,json:async()=>({message:'temporary outage'})};if(puts===2)return{ok:false,status:422,json:async()=>({message:'already exists'})};return{ok:true,status:201,json:async()=>({commit:{sha:'commit-ok'}})};};const r=await uploadReportFile({fetchImpl,apiUrl:'https://api.test/contents',headers:{},path:'logs/30/test.json',content:'e30=',message:'test',branch:'main',sleep:async()=>{}});assert.equal(r.commit.sha,'commit-ok');assert.equal(puts,3);assert.equal(gets,1);});
test('fails fast for revoked tokens and bounds server retries',async()=>{let calls=0;await assert.rejects(()=>uploadReportFile({fetchImpl:async()=>({ok:false,status:401,json:async()=>({message:'bad token'})}),apiUrl:'https://api.test/contents',headers:{},path:'x',content:'x',message:'x',branch:'main',sleep:async()=>{}}),/отклонил токен/);await assert.rejects(()=>uploadReportFile({fetchImpl:async()=>{calls++;return{ok:false,status:503,json:async()=>({message:'offline'})};},apiUrl:'https://api.test/contents',headers:{},path:'x',content:'x',message:'x',branch:'main',retries:3,sleep:async()=>{}}),/после 3 попыток/);assert.equal(calls,3);});

test('camera fallback never jumps from its assigned grid zone to the map center',()=>{
 const bounds={minX:-51,maxX:51,minZ:-40,maxZ:40},point={x:20.4,z:26.7};
 const fallback=selectMapSnapshotCameraPosition(point,[{x:0,z:0}],bounds,6);
 assert.deepEqual({x:fallback.x,z:fallback.z},{x:point.x,z:point.z});
 assert.equal(fallback.positionClear,false);
 assert.equal(fallback.offsetMeters,0);
 const selected=selectMapSnapshotCameraPosition(point,[{x:26.8,z:26.7},{x:22.4,z:26.7}],bounds,6);
 assert.equal(selected.x,22.4);
 assert.equal(selected.offsetMeters,2);
 assert.equal(selected.positionClear,true);
});

test('camera alternatives stay inside the exact assigned grid cell, including the full local offset',()=>{
 const bounds={minX:-51,maxX:51,minZ:-40,maxZ:40},points=buildMapSnapshotGrid(bounds),point=points[1];
 const zone=getMapSnapshotZoneBounds(point,bounds);
 assert.equal(zone.minX,-30.6);assert.ok(Math.abs(zone.maxX+10.2)<1e-8);assert.equal(zone.minZ,-40);assert.ok(Math.abs(zone.maxZ+26.6666666667)<1e-8);
 const selected=selectMapSnapshotCameraPosition(point,[
  {x:-9.5,z:-33.33},
  {x:-11.1,z:-33.33},
  {x:-20.4,z:-20}
 ],bounds,11.5);
 assert.equal(selected.positionClear,true);
 assert.ok(selected.x>zone.minX&&selected.x<zone.maxX);
 assert.ok(selected.z>zone.minZ&&selected.z<zone.maxZ);
 assert.ok(selected.offsetMeters<=11.5);
 assert.equal(selected.x,-11.1);
});
test('camera selection refuses blocked candidates instead of silently accepting the zone origin',()=>{
 const bounds={minX:-51,maxX:51,minZ:-40,maxZ:40},point=buildMapSnapshotGrid(bounds)[1];
 const result=selectMapSnapshotCameraPosition(point,[{x:-11.1,z:-33.33,positionClear:false}],bounds,11.5);
 assert.equal(result.positionClear,false);
 assert.equal(result.reason,'no-clear-position-inside-assigned-zone');
});
test('street-facing camera direction requires forward and side clearance',()=>{
 const pose=chooseMapSnapshotDirection([30,5,28,4],0,14,1.2);
 assert.equal(pose.index,0);
 assert.equal(pose.forwardClearanceMeters,30);
 assert.equal(chooseMapSnapshotDirection([30,1,28,1],0,14,1.2),null);
});

test('eight-way camera direction scoring prefers a clear diagonal street view',()=>{
 const pose=chooseMapSnapshotDirection([30,45,20,20,30,20,20,20],0,18,2.2);
 assert.equal(pose.index,1);assert.ok(Math.abs(pose.direction.x-Math.SQRT1_2)<1e-9);assert.ok(Math.abs(pose.direction.z-Math.SQRT1_2)<1e-9);
 assert.equal(chooseMapSnapshotDirection([30,5,30,5,30,5,30,5],0,18,2.2),null);
});
test('ray/AABB clearance catches walls ahead and ignores boxes behind or outside the ray',()=>{
 const b={minX:5,maxX:7,minY:-1,maxY:3,minZ:-1,maxZ:1};
 assert.equal(measureRayAabbDistance({x:0,y:1,z:0},{x:1,y:0,z:0},b,90),5);
 assert.equal(measureRayAabbDistance({x:8,y:1,z:0},{x:1,y:0,z:0},b,90),null);
 assert.equal(measureRayAabbDistance({x:0,y:1,z:3},{x:1,y:0,z:0},b,90),null);
 assert.equal(measureRayAabbDistance({x:6,y:1,z:0},{x:1,y:0,z:0},b,90),0);
});
