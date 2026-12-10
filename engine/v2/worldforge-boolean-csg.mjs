// Polygon BSP CSG for closed, consistently oriented triangle meshes.
// Operations split polygons at planes; no voxel/SDF approximation is used.
const EPS=1e-7;
const finite=Number.isFinite;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a),normalize=a=>{const n=length(a);if(n<EPS)throw new Error("Boolean CSG: degenerate polygon.");return mul(a,1/n);};
const cloneVertex=v=>({p:v.p.slice()});
class Plane{
 constructor(normal,w){this.normal=normal;this.w=w;}
 flip(){this.normal=mul(this.normal,-1);this.w=-this.w;}
 split(poly,cf,cb,front,back){
  const COP=0,FRONT=1,BACK=2,SPANNING=3;let type=0;const types=poly.vertices.map(v=>{const d=dot(this.normal,v.p)-this.w,t=d< -EPS?BACK:d>EPS?FRONT:COP;type|=t;return t;});
  if(type===COP){(dot(this.normal,poly.plane.normal)>0?cf:cb).push(poly);return;}
  if(type===FRONT){front.push(poly);return;}if(type===BACK){back.push(poly);return;}
  const f=[],b=[];
  for(let i=0;i<poly.vertices.length;i++){
   const j=(i+1)%poly.vertices.length,ti=types[i],tj=types[j],vi=poly.vertices[i],vj=poly.vertices[j];
   if(ti!==BACK)f.push(vi);if(ti!==FRONT)b.push(ti!==BACK?cloneVertex(vi):vi);
   if((ti|tj)===SPANNING){const d=sub(vj.p,vi.p),den=dot(this.normal,d);if(Math.abs(den)<1e-14)continue;const t=(this.w-dot(this.normal,vi.p))/den,v={p:add(vi.p,mul(d,t))};f.push(v);b.push(cloneVertex(v));}
  }
  if(f.length>=3)front.push(new Polygon(f));if(b.length>=3)back.push(new Polygon(b));
 }
}
class Polygon{
 constructor(vertices){this.vertices=vertices;const n=normalize(cross(sub(vertices[1].p,vertices[0].p),sub(vertices[2].p,vertices[0].p)));this.plane=new Plane(n,dot(n,vertices[0].p));}
 flip(){this.vertices.reverse();this.plane.flip();}
}
class Node{
 constructor(polygons=[]){this.plane=null;this.front=null;this.back=null;this.polygons=[];if(polygons.length)this.build(polygons);}
 clone(){const n=new Node();n.plane=this.plane&&new Plane(this.plane.normal.slice(),this.plane.w);n.front=this.front&&this.front.clone();n.back=this.back&&this.back.clone();n.polygons=this.polygons.map(p=>new Polygon(p.vertices.map(cloneVertex)));return n;}
 invert(){for(const p of this.polygons)p.flip();if(this.plane)this.plane.flip();if(this.front)this.front.invert();if(this.back)this.back.invert();[this.front,this.back]=[this.back,this.front];}
 clipPolygons(polygons){if(!this.plane)return polygons;let front=[],back=[];for(const p of polygons)this.plane.split(p,front,back,front,back);if(this.front)front=this.front.clipPolygons(front);if(this.back)back=this.back.clipPolygons(back);else back=[];return front.concat(back);}
 clipTo(node){this.polygons=node.clipPolygons(this.polygons);if(this.front)this.front.clipTo(node);if(this.back)this.back.clipTo(node);}
 allPolygons(){let out=this.polygons.slice();if(this.front)out=out.concat(this.front.allPolygons());if(this.back)out=out.concat(this.back.allPolygons());return out;}
 build(polygons){if(!polygons.length)return;if(!this.plane)this.plane=new Plane(polygons[0].plane.normal.slice(),polygons[0].plane.w);const front=[],back=[];for(const p of polygons)this.plane.split(p,this.polygons,this.polygons,front,back);if(front.length){if(!this.front)this.front=new Node();this.front.build(front);}if(back.length){if(!this.back)this.back=new Node();this.back.build(back);}}
}
function meshPolygons(positions,indices,label){
 if(!positions||positions.length<9||positions.length%3||!indices||indices.length<12||indices.length%3)throw new TypeError(label+" must contain indexed triangle geometry.");
 const points=Array.from(positions);if(!points.every(finite))throw new TypeError(label+" contains non-finite positions.");
 const ids=Array.from(indices);if(!ids.every(i=>Number.isInteger(i)&&i>=0&&i<points.length/3))throw new TypeError(label+" contains invalid indices.");
 const scale=Math.max(1,...points.map(Math.abs)),weld=EPS*scale*8,map=new Map(),canonical=[];
 const vertexMap=points.length/3?new Array(points.length/3):[];
 for(let i=0;i<points.length;i+=3){const p=[points[i],points[i+1],points[i+2]],key=p.map(v=>Math.round(v/weld)).join(",");let id=map.get(key);if(id===undefined){id=canonical.length;canonical.push(p);map.set(key,id);}vertexMap[i/3]=id;}
 const edgeUse=new Map(),polygons=[];let volume6=0;
 for(let i=0;i<ids.length;i+=3){
  const raw=[ids[i],ids[i+1],ids[i+2]],v=raw.map(k=>({p:[points[k*3],points[k*3+1],points[k*3+2]]})),c=raw.map(k=>vertexMap[k]);
  if(new Set(c).size!==3)throw new Error(label+" contains a degenerate triangle after vertex welding.");
  const n=cross(sub(v[1].p,v[0].p),sub(v[2].p,v[0].p));if(length(n)<weld*weld)throw new Error(label+" contains a zero-area triangle.");
  for(let e=0;e<3;e++){const a=c[e],b=c[(e+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),entry=edgeUse.get(key)||{count:0,orientation:0};entry.count++;entry.orientation+=a<b?1:-1;edgeUse.set(key,entry);}
  volume6+=dot(v[0].p,cross(v[1].p,v[2].p));polygons.push(new Polygon(v));
 }
 for(const [edge,use] of edgeUse){if(use.count!==2||use.orientation!==0)throw new Error(label+" must be a closed, consistently oriented two-manifold; invalid edge "+edge+".");}
 if(Math.abs(volume6)<weld*weld*weld)throw new Error(label+" has zero enclosed volume.");
 if(volume6<0)throw new Error(label+" winding is inward; reverse triangle winding before Boolean.");
 return polygons;
}
function runCSG(a,b,operation){
 const A=new Node(a),B=new Node(b);
 if(operation==="union"){A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.allPolygons());return A.allPolygons();}
 if(operation==="difference"){A.invert();A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.allPolygons());A.invert();return A.allPolygons();}
 if(operation==="intersection"){A.invert();B.clipTo(A);B.invert();A.clipTo(B);B.clipTo(A);A.build(B.allPolygons());A.invert();return A.allPolygons();}
 throw new RangeError("Boolean operation must be union|difference|intersection.");
}
function conformPolygonEdges(polygons){
 let scale=1;for(const poly of polygons)for(const v of poly.vertices)scale=Math.max(scale,...v.p.map(Math.abs));
 const tolerance=Math.max(EPS*16,scale*1e-7),all=[],seen=new Set();
 for(const poly of polygons)for(const v of poly.vertices){const key=v.p.map(x=>Math.round(x/tolerance)).join(",");if(!seen.has(key)){seen.add(key);all.push(v.p);}}
 const out=[];let checks=0;
 for(const poly of polygons){const expanded=[];
  for(let i=0;i<poly.vertices.length;i++){const a=poly.vertices[i].p,b=poly.vertices[(i+1)%poly.vertices.length].p,ab=sub(b,a),l2=dot(ab,ab);expanded.push(poly.vertices[i]);if(l2<tolerance*tolerance)continue;const candidates=[];
   for(const p of all){checks++;if(checks>8000000)throw new RangeError("Boolean edge-conformance budget exceeded; reduce operand complexity.");const ap=sub(p,a),t=dot(ap,ab)/l2;if(t<=1e-8||t>=1-1e-8)continue;if(length(sub(ap,mul(ab,t)))<=tolerance)candidates.push({t,p});}
   candidates.sort((x,y)=>x.t-y.t);let last=-1;for(const item of candidates){if(item.t-last<1e-8)continue;expanded.push({p:item.p.slice()});last=item.t;}
  }
  const clean=[];for(const v of expanded){const prev=clean[clean.length-1];if(!prev||length(sub(v.p,prev.p))>tolerance*.25)clean.push(v);}if(clean.length>2&&length(sub(clean[0].p,clean[clean.length-1].p))<=tolerance*.25)clean.pop();if(clean.length>=3)out.push({vertices:clean,plane:poly.plane});
 }
 return out;
}
export function buildBooleanGeometry(aPositions,aIndices,bPositions,bIndices,{operation="union",maxTriangles=120000}={}){
 if(!["union","difference","intersection"].includes(operation))throw new RangeError("Boolean operation must be union|difference|intersection.");
 if(!Number.isInteger(maxTriangles)||maxTriangles<12||maxTriangles>120000)throw new RangeError("maxTriangles must be an integer from 12 to 120000.");
 const a=meshPolygons(aPositions,aIndices,"Target"),b=meshPolygons(bPositions,bIndices,"Operand"),polygons=conformPolygonEdges(runCSG(a,b,operation));
 const positions=[],indices=[];let triangleCount=0;
 for(const poly of polygons){const vertices=poly.vertices;if(vertices.length<3)continue;const center=vertices.reduce((sum,v)=>add(sum,v.p),[0,0,0]).map(v=>v/vertices.length),centerIndex=positions.length/3;positions.push(...center);const base=positions.length/3;for(const v of vertices)positions.push(...v.p);for(let i=0;i<vertices.length;i++){const j=(i+1)%vertices.length,a=vertices[i].p,b=vertices[j].p;if(length(cross(sub(a,center),sub(b,center)))<EPS*EPS)continue;indices.push(centerIndex,base+i,base+j);triangleCount++;if(triangleCount>maxTriangles)throw new RangeError("Boolean result exceeds maxTriangles budget.");}}
 if(!triangleCount&&operation!=="intersection")throw new Error("Boolean result is empty; operands do not produce a solid for this operation.");
 const weld=Math.max(EPS*16,Math.max(1,...positions.map(Math.abs))*1e-7),pointKey=i=>[positions[i*3],positions[i*3+1],positions[i*3+2]].map(v=>Math.round(v/weld)).join(","),edgeMap=new Map();for(let i=0;i<indices.length;i+=3)for(let e=0;e<3;e++){const a=pointKey(indices[i+e]),b=pointKey(indices[i+(e+1)%3]),key=a<b?a+"|"+b:b+"|"+a;edgeMap.set(key,(edgeMap.get(key)||0)+1);}
 const closed=[...edgeMap.values()].every(count=>count===2);if(triangleCount&&!closed)throw new Error("Boolean CSG output failed watertight edge validation; operands may contain coplanar or self-intersecting regions.");
 return {positions,indices,vertexCount:positions.length/3,triangleCount,operation,algorithm:"polygon-bsp-csg",closed,outputEdgeCount:edgeMap.size};
}
