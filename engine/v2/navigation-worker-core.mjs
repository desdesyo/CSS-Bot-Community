/** Deterministic grid A* kernel shared by the Worker and Node tests. */
export function findGridPath({walkable,width,height,start,goal,diagonal=true}={}) {
  if(!(walkable instanceof Uint8Array)||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||walkable.length!==width*height)return [];
  const valid=p=>Number.isInteger(p?.x)&&Number.isInteger(p?.z)&&p.x>=0&&p.z>=0&&p.x<width&&p.z<height;
  if(!valid(start)||!valid(goal))return [];
  const index=(x,z)=>z*width+x, startId=index(start.x,start.z),goalId=index(goal.x,goal.z);
  if(!walkable[startId]||!walkable[goalId])return [];
  if(startId===goalId)return [{x:start.x,z:start.z}];
  const count=width*height,g=new Float64Array(count);g.fill(Infinity);
  const parent=new Int32Array(count);parent.fill(-1);
  const closed=new Uint8Array(count),open=[startId];g[startId]=0;
  const h=(x,z)=>diagonal?Math.max(Math.abs(goal.x-x),Math.abs(goal.z-z))+(Math.SQRT2-1)*Math.min(Math.abs(goal.x-x),Math.abs(goal.z-z)):Math.abs(goal.x-x)+Math.abs(goal.z-z);
  const dirs=diagonal?[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]]:[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1]];
  while(open.length){
    let best=0,bestF=Infinity;
    for(let i=0;i<open.length;i++){const id=open[i],x=id%width,z=(id/width)|0,f=g[id]+h(x,z);if(f<bestF){bestF=f;best=i;}}
    const current=open.splice(best,1)[0];if(current===goalId){const path=[];for(let id=current;id!==-1;id=parent[id])path.push({x:id%width,z:(id/width)|0});path.reverse();return path;}
    if(closed[current])continue;closed[current]=1;
    const x=current%width,z=(current/width)|0;
    for(const [dx,dz,cost] of dirs){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=width||nz>=height)continue;const next=index(nx,nz);if(!walkable[next]||closed[next])continue;
      if(dx&&dz&&(!walkable[index(x+dx,z)]||!walkable[index(x,z+dz)]))continue;
      const tentative=g[current]+cost;if(tentative<g[next]){g[next]=tentative;parent[next]=current;if(!open.includes(next))open.push(next);}
    }
  }
  return [];
}
