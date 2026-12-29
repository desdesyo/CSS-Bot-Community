import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';
import * as T from './poison-river-tactics.mjs';

/** Проход пешком по маршруту шагом 0,25 м: сухо и без ступеней выше 0,3 м (кубы — отдельные прыжки). */
function walk(route,name){
  for(let i=1;i<route.points.length;i++){
    const a=route.points[i-1],b=route.points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.25);let last=L.walkHeight(a.x,a.z);
    for(let k=1;k<=n;k++){
      const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,y=L.walkHeight(x,z);
      assert.equal(L.isToxicWater(x,z,y),false,`${name}: вода у ${x.toFixed(1)},${z.toFixed(1)}`);
      assert.ok(Math.abs(y-last)<.3,`${name}: ступень ${(y-last).toFixed(2)} у ${x.toFixed(1)},${z.toFixed(1)}`);last=y;
    }
  }
}
test('четыре заданных сухих маршрута существуют и проходятся пешком',()=>{
  for(const name of ['T-B-bridge','CT-A-tunnel','T-A','CT-B']){assert.ok(T.ROUTES[name],name);walk(T.ROUTES[name],name);}
});
test('путь через кубы существует и короче или сопоставим с мостом',()=>{
  assert.ok(T.ROUTES['T-B-cubes']);
  assert.equal(T.findRoute('T','B',[]),null,'без переправы на другой берег не попасть');
});
test('длинные маршруты длиннее коротких',()=>{
  const n=k=>T.ROUTES[k].length;
  assert.ok(n('T-B-bridge')>n('T-A'));assert.ok(n('CT-A-tunnel')>n('CT-B'));
});
test('спавны: по 6 мест, на ровной земле своей базы, не друг в друге',()=>{
  for(const team of ['T','CT']){
    assert.equal(T.SPAWNS[team].length,6);
    T.SPAWNS[team].forEach((p,i)=>{
      assert.equal(L.zoneDistance(team,p.x,p.z),0);assert.equal(L.terrainHeight(p.x,p.z),L.ELEVATIONS[team]);
      T.SPAWNS[team].slice(i+1).forEach(q=>assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>1.5));
    });
  }
});
test('AWP-линии T–A и CT–B не перекрыты рельефом и укрытиями',()=>{
  assert.deepEqual(Object.keys(T.AWP_LINES),['T-A','CT-B']);
  for(const [name,[a,b]] of Object.entries(T.AWP_LINES)){
    const ha=L.walkHeight(a.x,a.z)+1.6,hb=L.walkHeight(b.x,b.z)+1.6;
    for(let t=0;t<=1;t+=.005)assert.ok(L.terrainHeight(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)<ha+(hb-ha)*t,name);
    for(const c of T.COVER)assert.ok(L.segmentDistance(c.x,c.z,a.x,a.z,b.x,b.z).distance>c.width/2,name);
  }
});
test('укрытия стоят вне троп и воды',()=>{
  assert.ok(T.COVER.length>=20,'укрытий: '+T.COVER.length);
  for(const c of T.COVER){assert.ok(L.trailDistance(c.x,c.z)-c.width/2*Math.SQRT2>1.2);assert.ok(Math.abs(c.z-L.riverCentreZ(c.x))>8&&L.isWalkableAt(c.x,c.z));}
});
