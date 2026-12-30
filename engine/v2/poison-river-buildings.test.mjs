import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, planBuildings } from './poison-river-buildings.mjs';
import { moveWithAabbCollisions } from './engine-core.mjs';
import * as L from './poison-river-layout.mjs';
import * as T from './poison-river-tactics.mjs';

const plan=planBuildings();
const aabb=c=>({minX:c.x-c.w/2,maxX:c.x+c.w/2,minY:c.y-c.h/2,maxY:c.y+c.h/2,minZ:c.z-c.d/2,maxZ:c.z+c.d/2});
const boxes=plan.colliders.map(aabb);
// заливка сеткой по настоящему алгоритму столкновений игрока
function reachable(start,y,bounds){
  const step=.3,key=(i,j)=>i+':'+j,seen=new Set([key(0,0)]),queue=[[0,0]],points=[start];
  while(queue.length){
    const [i,j]=queue.pop(),x=start.x+i*step,z=start.z+j*step;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const id=key(i+di,j+dj),nx=x+di*step,nz=z+dj*step;
      if(seen.has(id)||nx<bounds.minX||nx>bounds.maxX||nz<bounds.minZ||nz>bounds.maxZ)continue;
      const r=moveWithAabbCollisions({x,y:y+1.72,z},{x:di*step,z:dj*step},boxes,.36,1.72,.1);
      if(Math.hypot(r.x-nx,r.z-nz)>.02)continue;
      seen.add(id);queue.push([i+di,j+dj]);points.push({x:nx,z:nz});
    }
  }
  return points;
}
const near=(points,p,r=.5)=>points.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<r);

for(const [name,b] of Object.entries(BUILDINGS)){
  test(`building ${name}: every door leads to the plant site and to all rooms`,()=>{
    const bounds={minX:b.x-b.halfX-2,maxX:b.x+b.halfX+2,minZ:b.z-b.halfZ-2,maxZ:b.z+b.halfZ+2};
    const outside=[];
    for(const [side,doors] of Object.entries(b.doors))for(const d of doors){
      const sx=side==='east'?1:side==='west'?-1:0,sz=side==='north'?1:side==='south'?-1:0;
      const wx=sx?b.x+sx*(b.w/2+1.5):b.x+d.at,wz=sz?b.z+sz*(b.d/2+1.5):b.z+d.at;
      outside.push({x:wx,z:wz});
    }
    const points=reachable(outside[0],b.y,bounds);
    for(const p of outside)assert.ok(near(points,p),'door '+JSON.stringify(p));
    const site=name==='A'?{x:b.x,z:b.z}:{x:b.x,z:b.z-3};
    assert.ok(near(points,site));
    const rooms=name==='A'?[[-7,8.8],[7,-1],[-6,-9],[2,8]]:[[6,7],[-4,5.4],[-4,9.5],[5,-7],[-6,-5]];
    for(const [x,z] of rooms)assert.ok(near(points,{x:b.x+x,z:b.z+z},.8),`room ${x},${z}`);
  });
}
test('buildings stay inside their zones and keep trails and AWP lines open',()=>{
  for(const c of plan.colliders){
    const b=BUILDINGS[c.id];
    assert.ok(Math.abs(c.x-b.x)+c.w/2<=b.halfX+.3&&Math.abs(c.z-b.z)+c.d/2<=b.halfZ+.3,`${c.id} collider leaves the zone at ${(c.x-b.x).toFixed(1)},${(c.z-b.z).toFixed(1)}`);
    for(const [from,to] of Object.values(T.AWP_LINES))assert.ok(L.segmentDistance(c.x,c.z,from.x,from.z,to.x,to.z).distance>.8);
  }
  for(const key of ['boxes','cylinders'])for(const part of plan[key])assert.ok(Object.values(part).every(v=>typeof v!=='number'||Number.isFinite(v)));
});
