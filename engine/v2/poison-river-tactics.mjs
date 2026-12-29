/** Этап 3: спавны, цели, маршруты, AWP-линии и укрытия. Всё выводится из poison-river-layout.mjs. */
import * as L from './poison-river-layout.mjs';

const centre=n=>{const r=L.ZONES[n];return L.planToWorld((r.u0+r.u1)/2,(r.v0+r.v1)/2);};
const flat=({x,z})=>({x,z});
const slots=(n,face)=>[-3,0,3].flatMap(dx=>[-2,2].map(dz=>({x:centre(n).x+dx,z:centre(n).z+dz,yaw:face})));
export const SPAWNS=Object.freeze({T:slots('T',0),CT:slots('CT',Math.PI)});
export const SITES=Object.freeze({A:{...flat(centre('A')),radius:9},B:{...flat(centre('B')),radius:9}});

// ── граф троп ────────────────────────────────────────────────────────────────
const nodes=[],edges=[];
const nodeAt=(p)=>{let i=nodes.findIndex(n=>Math.hypot(n.x-p.x,n.z-p.z)<.5);if(i<0){i=nodes.push(flat(p))-1;edges.push(new Map());}return i;};
const link=(a,b,via=null)=>{if(a===b)return;const d=Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z);edges[a].set(b,{d,via});edges[b].set(a,{d,via});};
const lines=Object.values(L.TRAILS).map(t=>t.map(p=>flat(L.planToWorld(...p))));
// Концы троп, упирающиеся в середину другой тропы, врезаются в неё отдельной точкой.
for(const line of lines)for(const end of [line[0],line.at(-1)])for(const other of lines){
  if(other===line)continue;
  for(let i=1;i<other.length;i++){
    const a=other[i-1],b=other[i],hit=L.segmentDistance(end.x,end.z,a.x,a.z,b.x,b.z);
    if(hit.distance<6&&hit.t>.02&&hit.t<.98){
      other.splice(i,0,{x:a.x+(b.x-a.x)*hit.t,z:a.z+(b.z-a.z)*hit.t,junction:end});i++;
    }
  }
}
for(const line of lines)line.forEach((p,i)=>{
  const id=nodeAt(p);if(i)link(nodeAt(line[i-1]),id);if(p.junction)link(id,nodeAt(p.junction));
});
for(const line of lines)for(const end of [line[0],line.at(-1)])for(const other of lines){
  if(other===line)continue;
  for(const q of [other[0],other.at(-1)])if(Math.hypot(q.x-end.x,q.z-end.z)<6)link(nodeAt(end),nodeAt(q));
}
const at=(u,v)=>nodeAt(L.planToWorld(u,v));
const cubesX=L.planToWorld(L.CROSSINGS.cubes.u,1000).x,tunnelX=L.planToWorld(L.CROSSINGS.tunnel.u,1000).x;
link(at(180,1072),at(180,928),'bridge');
const cubeChain=[at(522,1062),...[...L.CUBES].reverse().map(c=>nodeAt(c)),at(522,938)];
for(let i=1;i<cubeChain.length;i++)link(cubeChain[i-1],cubeChain[i],'cubes');
const north=nodeAt({x:tunnelX,z:L.CROSSINGS.tunnel.z1+1}),south=nodeAt({x:tunnelX,z:L.CROSSINGS.tunnel.z0-1});
link(north,south,'tunnel');
const nearest=(p,skip)=>nodes.reduce((best,n,i)=>{const d=Math.hypot(n.x-p.x,n.z-p.z);return i!==skip&&d<best.d?{i,d}:best;},{i:-1,d:Infinity});
// входы тоннеля соединяются с ближайшими точками своих троп по ту же сторону реки
for(const [mouth,side] of [[north,1],[south,-1]]){
  nodes.map((n,i)=>({i,n,d:Math.hypot(n.x-tunnelX,n.z-nodes[mouth].z)}))
    .filter(o=>o.i!==north&&o.i!==south&&Math.abs(o.n.x-tunnelX)<2.5&&o.n.z*side>0)
    .sort((a,b)=>a.d-b.d).slice(0,2).forEach(o=>link(mouth,o.i));
}
const zoneNode={};
for(const name of Object.keys(L.ZONES)){
  const id=nodeAt(centre(name));zoneNode[name]=id;
  for(const line of lines)for(const end of [line[0],line.at(-1)])if(L.zoneDistance(name,end.x,end.z)<4)link(id,nodeAt(end));
}

/** Кратчайший путь по тропам. allow — разрешённые переправы. */
export function findRoute(from,to,allow=[]){
  const dist=nodes.map(()=>Infinity),prev=[],open=new Set(nodes.keys());dist[zoneNode[from]]=0;
  while(open.size){
    let u=-1;for(const i of open)if(u<0||dist[i]<dist[u])u=i;
    open.delete(u);if(!Number.isFinite(dist[u]))break;
    for(const [v,e] of edges[u]){if(e.via&&!allow.includes(e.via))continue;if(dist[u]+e.d<dist[v]){dist[v]=dist[u]+e.d;prev[v]=u;}}
  }
  const end=zoneNode[to];if(!Number.isFinite(dist[end]))return null;
  const points=[];for(let i=end;i!==undefined;i=prev[i])points.unshift(nodes[i]);
  return {points,length:dist[end]};
}
export const ROUTES=Object.freeze({
  'T-B-bridge':findRoute('T','B',['bridge']),
  'CT-A-tunnel':findRoute('CT','A',['tunnel']),
  'T-A':findRoute('T','A'),
  'CT-B':findRoute('CT','B'),
  'T-B-cubes':findRoute('T','B',['cubes'])
});

/** Только две заданные AWP-линии. Лес на этапе 5 обязан оставить их свободными. */
const edgeToward=(n,m)=>{const a=centre(n),b=centre(m),d=Math.hypot(b.x-a.x,b.z-a.z);return{x:a.x+(b.x-a.x)/d*13,z:a.z+(b.z-a.z)/d*13};};
export const AWP_LINES=Object.freeze({'T-A':[edgeToward('T','A'),edgeToward('A','T')],'CT-B':[edgeToward('CT','B'),edgeToward('B','CT')]});

// ── укрытия ──────────────────────────────────────────────────────────────────
const clearOfAwp=p=>Object.values(AWP_LINES).every(([a,b])=>L.segmentDistance(p.x,p.z,a.x,a.z,b.x,b.z).distance>1.6);
const fits=(p,list)=>L.trailDistance(p.x,p.z)>=2.4&&Math.abs(p.z-L.riverCentreZ(p.x))>11&&L.isWalkableAt(p.x,p.z)
  &&L.zoneDistance('T',p.x,p.z)>.8&&L.zoneDistance('CT',p.x,p.z)>.8
  &&L.zoneDistance('A',p.x,p.z)>1.5&&L.zoneDistance('B',p.x,p.z)>1.5&&clearOfAwp(p)&&list.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>6);
/** Ящики у обочины через заданные метры пути: ближе к тропе не ставятся, чтобы не перекрывать проход. */
function buildCover(){
  const list=[];
  for(const route of Object.values(ROUTES)){
    let walked=0,next=30,side=1;
    for(let i=1;i<route.points.length;i++){
      const a=route.points[i-1],b=route.points[i],d=Math.hypot(b.x-a.x,b.z-a.z);
      while(d>0&&next<=walked+d&&next<route.length-8){
        const t=(next-walked)/d,nx=-(b.z-a.z)/d,nz=(b.x-a.x)/d;
        for(const s of [side,-side]){
          const p={x:a.x+(b.x-a.x)*t+nx*s*3.4,z:a.z+(b.z-a.z)*t+nz*s*3.4};
          if(fits(p,list)){list.push({...p,width:1.4,height:list.length%3===0?1.9:1.1});break;}
        }
        side=-side;next+=26;
      }
      walked+=d;
    }
  }
  return Object.freeze(list);
}
export const COVER=buildCover();
