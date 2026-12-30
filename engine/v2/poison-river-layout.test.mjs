import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from './poison-river-layout.mjs';

test('план 1000×2000 и один обратимый масштаб по обеим осям',()=>{
  assert.deepEqual(L.PLAN,{width:1000,length:2000});
  for(const [u,v] of [[0,0],[1000,2000],[250,1500]]){
    const w=L.planToWorld(u,v),p=L.worldToPlan(w.x,w.z);
    assert.ok(Math.abs(p.u-u)<1e-9&&Math.abs(p.v-v)<1e-9);
  }
  assert.equal(L.planToWorld(1000,0).x-L.planToWorld(0,0).x,150);
  assert.equal(L.planToWorld(0,2000).z-L.planToWorld(0,0).z,300);
});
test('квадранты чертежа: B сверху слева, CT сверху справа, T снизу слева, A снизу справа',()=>{
  const c=n=>{const r=L.ZONES[n];return[(r.u0+r.u1)/2,(r.v0+r.v1)/2];};
  for(const [name,left,top] of [['B',true,true],['CT',false,true],['T',true,false],['A',false,false]]){
    assert.equal(c(name)[0]<500,left,name);assert.equal(c(name)[1]>1000,top,name);
  }
});
test('тропы вместе с тремя переправами связывают T, CT, A и B',()=>{
  const lines=Object.values(L.TRAILS).map(p=>p.map(q=>L.planToWorld(...q)));
  const parent=lines.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i])),join=(a,b)=>parent[find(a)]=find(b);
  const near=(p,line)=>line.slice(1).some((b,i)=>L.segmentDistance(p.x,p.z,line[i].x,line[i].z,b.x,b.z).distance<6);
  lines.forEach((a,i)=>lines.forEach((b,j)=>{if(i!==j&&[a[0],a.at(-1)].some(p=>near(p,b)))join(i,j);}));
  const names=Object.keys(L.TRAILS);
  join(names.indexOf('b-to-bridge'),names.indexOf('bridge-to-south-fork'));
  join(names.indexOf('fork-to-cubes'),names.indexOf('cubes-to-south'));
  join(names.indexOf('fork-to-tunnel'),names.indexOf('tunnel-to-a'));
  for(const zone of ['T','CT','A','B']){
    const touching=lines.findIndex(l=>[l[0],l.at(-1)].some(p=>L.zoneDistance(zone,p.x,p.z)<4));
    assert.ok(touching>=0,zone+' не связана с тропой');assert.equal(find(touching),find(0),zone);
  }
  assert.equal(new Set(lines.map((_,i)=>find(i))).size,1,'все тропы образуют одну сеть');
});
test('переправы сухие на Z=0, между ними токсичная река',()=>{
  const x=u=>L.planToWorld(u,1000).x;
  for(const z of [-7,-3,0,3,7]){
    assert.equal(L.walkHeight(x(L.CROSSINGS.bridge.u),z),0);
    assert.equal(L.walkHeight(x(L.CROSSINGS.tunnel.u),z),0);
  }
  for(const c of L.CUBES)assert.equal(L.walkHeight(c.x,c.z),0);
  for(const u of [50,350,500,700])assert.equal(L.isToxicWater(x(u),L.riverCentreZ(x(u)),L.bedHeight(x(u))),true,'u='+u);
});
test('отметки: MID 0, T −10, CT +10, A +10, B −10 по всей площадке',()=>{
  assert.deepEqual(L.ELEVATIONS,{MID:0,T:-10,CT:10,A:10,B:-10});
  for(const [n,r] of Object.entries(L.ZONES))for(const fu of [.02,.5,.98])for(const fv of [.02,.5,.98]){
    const p=L.planToWorld(r.u0+(r.u1-r.u0)*fu,r.v0+(r.v1-r.v0)*fv);
    assert.ok(Math.abs(L.terrainHeight(p.x,p.z)-L.ELEVATIONS[n])<1e-9,n+' '+L.terrainHeight(p.x,p.z));
  }
});
test('тропы вне переправ пологие',()=>{
  for(const [name,points] of Object.entries(L.TRAILS))for(let i=1;i<points.length;i++){
    const p=L.planToWorld(...points[i-1]),q=L.planToWorld(...points[i]),n=Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/.5);
    for(let k=0;k<n;k++){
      const at=t=>[p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t],[x0,z0]=at(k/n),[x1,z1]=at((k+1)/n);
      if(Math.abs(z0)<11||(Math.abs(x0-L.planToWorld(L.CROSSINGS.tunnel.u,1000).x)<4.5&&z0>-16&&z0<22))continue;
      const slope=Math.abs(L.terrainHeight(x1,z1)-L.terrainHeight(x0,z0))/Math.hypot(x1-x0,z1-z0);
      assert.ok(slope<.55,`${name}: уклон ${slope.toFixed(2)} у ${x0.toFixed(1)},${z0.toFixed(1)}`);
    }
  }
});

test('мост и тоннель имеют непрерывный сухой пол на Y=0 по всей ширине',()=>{
  const bx=L.planToWorld(L.CROSSINGS.bridge.u,1000).x;
  for(const z of [-9,-6,-3,0,3,6,9])for(const dx of [-1.7,0,1.7])
    assert.equal(L.walkHeight(bx+dx,z),0,`мост x=${dx}, z=${z}`);
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
  for(const z of [-9,-4,0,8,16])for(const dx of [-2.4,0,2.4])
    assert.equal(L.walkHeight(tx+dx,z),0,`тоннель x=${dx}, z=${z}`);
});

test('тоннельный пол отделён от подложки и остаётся на Y=0',()=>{
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
  assert.equal(L.walkHeight(tx,0),0);
  assert.equal(L.terrainHeight(tx,0),0);
  assert.ok(L.renderTerrainHeight(tx,0)<-.24,'подложка должна быть ниже бетонной плиты');
  assert.equal(L.renderTerrainHeight(tx+2.7,0),L.terrainHeight(tx+2.7,0),'вне тоннеля рельеф не меняется');
});

test('оба портала правого тоннеля имеют плавные проходимые подходы',()=>{
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x,t=L.CROSSINGS.tunnel;
  for(const z of [t.z0-4.5,t.z1+4.5]){
    assert.equal(L.isWalkableAt(tx,z,['tunnel']),true,'подход у портала z='+z);
    assert.ok(Math.abs(L.walkHeight(tx,z)-L.walkHeight(tx,Math.sign(z)*(Math.abs(z)-.5)))<=.45,'ступень у портала z='+z);
  }
});
test('подходы к мосту без ступени соединяют настил Y=0 с берегом',()=>{
  const bx=L.planToWorld(L.CROSSINGS.bridge.u,1000).x,b=L.CROSSINGS.bridge;
  for(const dx of [-1.7,0,1.7]){
    const x=bx+dx;
    assert.equal(L.walkHeight(x,b.z0),0);
    assert.equal(L.walkHeight(x,b.z1),0);
    assert.equal(L.walkHeight(x,b.z0-1.5),L.terrainHeight(x,b.z0-1.5));
    assert.equal(L.walkHeight(x,b.z1+1.5),L.terrainHeight(x,b.z1+1.5));
    const bank=L.terrainHeight(x,b.z0-1.5),mid=L.walkHeight(x,b.z0-.75);
    assert.ok(mid>=Math.min(bank,0)-1e-9&&mid<=Math.max(bank,0)+1e-9);
  }
});
test('все четыре химических куба имеют верхнюю поверхность и walkHeight ровно на Y=0',()=>{
  assert.equal(L.CUBES.length,4);
  for(const [i,c] of L.CUBES.entries()){
    assert.equal(c.top,0,'куб '+i+' top');
    assert.equal(L.walkHeight(c.x,c.z),c.top,'куб '+i+' walkHeight');
    assert.equal(L.walkHeight(c.x+c.size*.49,c.z),c.top,'куб '+i+' край');
  }
});
test('на краю выемки (2,64 м) подложка опущена, чтобы земля не лезла в тоннель',()=>{
  const tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
  for(const d of [-2.64,2.64])for(const z of [-8,0,8])assert.equal(L.renderTerrainHeight(tx+d,z),-.26);
});

test('профиль по листу 04.12: гора справа, ровный MID, ущелье слева',()=>{
  const bx=L.planToWorld(L.CROSSINGS.bridge.u,1000).x,mx=L.planToWorld(L.CROSSINGS.cubes.u,1000).x,tx=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
  assert.ok([-6,0,6,12].some(z=>L.terrainHeight(tx+8,z)>10),'гора у тоннеля');
  let last=-Infinity;for(let x=mx;x<=tx;x+=2){assert.ok(L.mountainCrest(x)>=last-1e-9,'гребень поднимается к тоннелю');last=L.mountainCrest(x);}
  last=Infinity;for(let x=tx;x<=70;x+=2){assert.ok(L.mountainCrest(x)<=last+1e-9,'гребень плавно снижается за тоннелем');last=L.mountainCrest(x);}
  for(const z of [-9,-6,6,9])assert.ok(Math.abs(L.terrainHeight(mx,z))<.4,'MID ровный');
  assert.ok(L.bedHeight(bx)<-10&&L.bedHeight(mx)>-3,'слева глубокое ущелье');
  assert.ok(L.terrainHeight(-70,0)<-10,'ущелье доходит до края');
});

/** Заливка по проходимым клеткам от базы T: достижима ли база CT. */
function reaches(allow){
  const step=.5,at=n=>{const r=L.ZONES[n];return L.planToWorld((r.u0+r.u1)/2,(r.v0+r.v1)/2);};
  const key=(i,j)=>i*10000+j,start=at('T'),goal=at('CT'),g=[Math.round(goal.x/step),Math.round(goal.z/step)];
  const queue=[[Math.round(start.x/step),Math.round(start.z/step)]],seen=new Set([key(...queue[0])]);
  while(queue.length){
    const [i,j]=queue.pop();if(i===g[0]&&j===g[1])return true;
    const y=L.walkHeight(i*step,j*step);
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=i+di,b=j+dj,k=key(a,b);if(seen.has(k)||!L.isWalkableAt(a*step,b*step,allow))continue;
      if(L.walkHeight(a*step,b*step)-y>.45)continue;
      seen.add(k);queue.push([a,b]);
    }
  }
  return false;
}
test('обойти переправы нельзя: ни по берегу, ни через гору, ни по дну',()=>{
  assert.equal(reaches([]),false);
  assert.equal(reaches(['bridge']),true,'мост');
  assert.equal(reaches(['tunnel']),true,'тоннель');
});
test('кубы: пять прыжков, каждый зазор не больше 1,6 м',()=>{
  const x=L.planToWorld(L.CROSSINGS.cubes.u,1000).x,half=L.riverHalfWidth(x);
  const stops=[{x,z:-half,size:0},...L.CUBES,{x,z:half,size:0}];
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i],gap=Math.abs(b.z-a.z)-a.size/2-b.size/2;
    assert.ok(gap>0&&gap<=1.6,'прыжок '+i+': '+gap.toFixed(2));
  }
});
