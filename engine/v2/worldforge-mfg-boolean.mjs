// Bounded BSP CSG for closed triangle meshes. Inputs are never mutated.
// Coordinates must already be expressed in one common model-space frame.
const finite = Number.isFinite;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const v3 = (x,y,z)=>({x,y,z});
const add=(a,b)=>v3(a.x+b.x,a.y+b.y,a.z+b.z);
const sub=(a,b)=>v3(a.x-b.x,a.y-b.y,a.z-b.z);
const mul=(a,s)=>v3(a.x*s,a.y*s,a.z*s);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const cross=(a,b)=>v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
const length=a=>Math.hypot(a.x,a.y,a.z);
const normalize=a=>{const n=length(a);if(n<1e-12)throw new Error("CSG encountered a degenerate polygon.");return mul(a,1/n);};
const cloneVertex=v=>({p:{...v.p},uv:v.uv?[...v.uv]:null});
const interpolate=(a,b,t)=>({p:add(a.p,mul(sub(b.p,a.p),t)),uv:a.uv&&b.uv?[a.uv[0]+(b.uv[0]-a.uv[0])*t,a.uv[1]+(b.uv[1]-a.uv[1])*t]:null});
const quant=(p,e)=>[p.x,p.y,p.z].map(x=>Math.round(x/e)).join(":");

function validateClosedMesh(positions,indices,label){
 if((!Array.isArray(positions)&&!ArrayBuffer.isView(positions))||(!Array.isArray(indices)&&!ArrayBuffer.isView(indices))||positions.length<9||positions.length%3||indices.length<3||indices.length%3)throw new TypeError(label+" must be an indexed triangle mesh.");
 const pts=Array.from(positions,Number),ix=Array.from(indices,Number);
 if(!pts.every(finite))throw new TypeError(label+" contains non-finite positions.");
 const bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 for(let i=0;i<pts.length;i+=3)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],pts[i+k]);bounds.max[k]=Math.max(bounds.max[k],pts[i+k]);}
 const diagonal=Math.hypot(...bounds.max.map((x,k)=>x-bounds.min[k]));
 if(!(diagonal>1e-9))throw new Error(label+" has zero spatial extent.");
 const eps=Math.max(1e-8,diagonal*1e-7),edges=new Map();
 for(let i=0;i<ix.length;i+=3){
  const tri=ix.slice(i,i+3);
  if(tri.some(n=>!Number.isInteger(n)||n<0||n>=pts.length/3))throw new RangeError(label+" contains an invalid triangle index.");
  const p=tri.map(n=>v3(pts[n*3],pts[n*3+1],pts[n*3+2]));
  if(length(cross(sub(p[1],p[0]),sub(p[2],p[0])))<=eps*eps)throw new Error(label+" contains a degenerate triangle.");
  const keys=p.map(q=>quant(q,eps));
  if(new Set(keys).size!==3)throw new Error(label+" contains a collapsed triangle.");
  for(let k=0;k<3;k++){const a=keys[k],b=keys[(k+1)%3],key=a<b?a+"|"+b:b+"|"+a;edges.set(key,(edges.get(key)||0)+1);}
 }
 if([...edges.values()].some(n=>n!==2))throw new Error(label+" must be a closed two-manifold mesh; open or non-manifold boundaries are not supported.");
 return {positions:pts,indices:ix,diagonal,epsilon:Math.max(1e-7,diagonal*1e-6)};
}

class Plane{
 constructor(a,b,c,epsilon){this.epsilon=epsilon;const n=normalize(cross(sub(b,a),sub(c,a)));this.normal=n;this.w=dot(n,a);}
 clone(){const p=Object.create(Plane.prototype);p.epsilon=this.epsilon;p.normal={...this.normal};p.w=this.w;return p;}
 flip(){this.normal=mul(this.normal,-1);this.w=-this.w;}
 splitPolygon(poly,coplanarFront,coplanarBack,front,back){
  const COPLANAR=0,FRONT=1,BACK=2,SPANNING=3;
  let type=COPLANAR,types=[];
  for(const v of poly.vertices){const t=dot(this.normal,v.p)-this.w;const k=t< -this.epsilon?BACK:t>this.epsilon?FRONT:COPLANAR;type|=k;types.push(k);}
  if(type===COPLANAR){(dot(this.normal,poly.plane.normal)>0?coplanarFront:coplanarBack).push(poly);return;}
  if(type===FRONT){front.push(poly);return;}
  if(type===BACK){back.push(poly);return;}
  const f=[],b=[];
  for(let i=0;i<poly.vertices.length;i++){
   const j=(i+1)%poly.vertices.length,ti=types[i],tj=types[j],vi=poly.vertices[i],vj=poly.vertices[j];
   if(ti!==BACK)f.push(cloneVertex(vi));
   if(ti!==FRONT)b.push(cloneVertex(vi));
   if((ti|tj)===SPANNING){const d=sub(vj.p,vi.p),den=dot(this.normal,d);if(Math.abs(den)>1e-14){const t=clamp((this.w-dot(this.normal,vi.p))/den,0,1),v=interpolate(vi,vj,t);f.push(v);b.push(cloneVertex(v));}}
  }
  if(f.length>=3)front.push(new Polygon(f,poly.material,this.epsilon));
  if(b.length>=3)back.push(new Polygon(b,poly.material,this.epsilon));
 }
}
class Polygon{
 constructor(vertices,material,epsilon){this.vertices=vertices;this.material=material;this.plane=new Plane(vertices[0].p,vertices[1].p,vertices[2].p,epsilon);}
 clone(){return new Polygon(this.vertices.map(cloneVertex),this.material,this.plane.epsilon);}
 flip(){this.vertices.reverse();this.plane.flip();}
}
class Node{
 constructor(polygons=[],epsilon=1e-6){this.plane=null;this.front=null;this.back=null;this.polygons=[];this.epsilon=epsilon;if(polygons.length)this.build(polygons);}
 clone(){const n=new Node([],this.epsilon);n.plane=this.plane?.clone()||null;n.front=this.front?.clone()||null;n.back=this.back?.clone()||null;n.polygons=this.polygons.map(p=>p.clone());return n;}
 invert(){for(const p of this.polygons)p.flip();this.plane?.flip();this.front?.invert();this.back?.invert();[this.front,this.back]=[this.back,this.front];}
 clipPolygons(polygons){if(!this.plane)return polygons;let front=[],back=[];for(const p of polygons)this.plane.splitPolygon(p,front,back,front,back);if(this.front)front=this.front.clipPolygons(front);if(this.back)back=this.back.clipPolygons(back);else back=[];return front.concat(back);}
 clipTo(node){this.polygons=node.clipPolygons(this.polygons);if(this.front)this.front.clipTo(node);if(this.back)this.back.clipTo(node);}
 allPolygons(){let out=this.polygons.slice();if(this.front)out=out.concat(this.front.allPolygons());if(this.back)out=out.concat(this.back.allPolygons());return out;}
 build(polygons){if(!polygons.length)return;if(!this.plane)this.plane=polygons[0].plane.clone();const front=[],back=[];for(const p of polygons)this.plane.splitPolygon(p,this.polygons,this.polygons,front,back);if(front.length){if(!this.front)this.front=new Node([],this.epsilon);this.front.build(front);}if(back.length){if(!this.back)this.back=new Node([],this.epsilon);this.back.build(back);}}
}
function toPolygons(mesh,material,epsilon,uvs=null){
 const out=[],diagonal=Math.max(mesh.diagonal,1e-9);
 for(let i=0;i<mesh.indices.length;i+=3){
  const ids=[0,1,2].map(k=>mesh.indices[i+k]),points=ids.map(id=>v3(mesh.positions[id*3],mesh.positions[id*3+1],mesh.positions[id*3+2]));
  const faceNormal=normalize(cross(sub(points[1],points[0]),sub(points[2],points[0]))),dropAxis=faceNormal?faceNormal.x>=Math.abs(faceNormal.y)&&faceNormal.x>=Math.abs(faceNormal.z)?0:Math.abs(faceNormal.y)>=Math.abs(faceNormal.z)?1:2:2;
  const project=p=>dropAxis===0?[p.y/diagonal,p.z/diagonal]:dropAxis===1?[p.x/diagonal,p.z/diagonal]:[p.x/diagonal,p.y/diagonal];
  const vertices=ids.map((id,k)=>({p:points[k],uv:uvs?[Number(uvs[id*2]),Number(uvs[id*2+1])]:project(points[k])}));
  out.push(new Polygon(vertices,material,epsilon));
 }
 return out;
}
function csg(a,b,operation,epsilon,maxPolygons){
 let A=new Node(a,epsilon),B=new Node(b,epsilon);
 if(operation==="union"){A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.allPolygons());}
 else if(operation==="difference"){A.invert();A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.allPolygons());A.invert();}
 else if(operation==="intersection"){A.invert();B.clipTo(A);B.invert();A.clipTo(B);B.clipTo(A);A.build(B.allPolygons());A.invert();}
 else throw new RangeError("Boolean operation must be union, difference or intersection.");
 const polygons=A.allPolygons();if(polygons.length>maxPolygons)throw new RangeError("Boolean exceeds the polygon budget.");
 return polygons;
}
export function buildBooleanGeometry(sourcePositions,sourceIndices,operandPositions,operandIndices,{operation="union",maxPolygons=120000,epsilon=null,sourceUvs=null,operandUvs=null}={}){
 if(!["union","difference","intersection"].includes(operation))throw new RangeError("Boolean operation must be union, difference or intersection.");
 if(!Number.isInteger(maxPolygons)||maxPolygons<4||maxPolygons>240000)throw new RangeError("Boolean maxPolygons must be an integer from 4 to 240000.");
 const a=validateClosedMesh(sourcePositions,sourceIndices,"Boolean source"),b=validateClosedMesh(operandPositions,operandIndices,"Boolean operand");
 if(sourceUvs&&sourceUvs.length!==a.positions.length/3*2)throw new RangeError("Boolean source UV0 count must match source vertices.");
 if(operandUvs&&operandUvs.length!==b.positions.length/3*2)throw new RangeError("Boolean operand UV0 count must match operand vertices.");
 const tolerance=epsilon??Math.max(a.epsilon,b.epsilon);
 if(!finite(tolerance)||tolerance<=0||tolerance>Math.max(a.diagonal,b.diagonal)*.01)throw new RangeError("Boolean epsilon is outside the safe model-space range.");
 const polygons=csg(toPolygons(a,0,tolerance,sourceUvs),toPolygons(b,1,tolerance,operandUvs),operation,tolerance,maxPolygons);
 const positions=[],indices=[],faceMaterialIds=[],uvs=[],weldStep=Math.max(tolerance*2,1e-8),globalVertices=[],globalKeys=new Set();
 const vertexKey=p=>[p.x,p.y,p.z].map(value=>Math.round(value/weldStep)).join(":");
 for(const polygon of polygons)for(const vertex of polygon.vertices){const key=vertexKey(vertex.p);if(!globalKeys.has(key)){globalKeys.add(key);globalVertices.push(vertex.p);}}
 for(const polygon of polygons){
  const boundary=[];
  for(let edge=0;edge<polygon.vertices.length;edge++){
   const va=polygon.vertices[edge],vb=polygon.vertices[(edge+1)%polygon.vertices.length],a=va.p,b=vb.p,d=sub(b,a),lengthSquared=dot(d,d);
   boundary.push(cloneVertex(va));
   if(lengthSquared<=tolerance*tolerance)continue;
   const candidates=[];
   for(const point of globalVertices){
    const t=dot(sub(point,a),d)/lengthSquared;
    if(t<=1e-8||t>=1-1e-8)continue;
    const projected=add(a,mul(d,t));
    if(length(sub(point,projected))<=weldStep*1.5){
     const uv=va.uv&&vb.uv?[va.uv[0]+(vb.uv[0]-va.uv[0])*t,va.uv[1]+(vb.uv[1]-va.uv[1])*t]:null;
     candidates.push({t,v:{p:point,uv}});
    }
   }
   candidates.sort((left,right)=>left.t-right.t);
   for(const candidate of candidates)if(length(sub(candidate.v.p,boundary[boundary.length-1].p))>weldStep*.25)boundary.push(candidate.v);
  }
  const clean=[];
  for(const vertex of boundary)if(!clean.length||length(sub(vertex.p,clean[clean.length-1].p))>weldStep*.25)clean.push(vertex);
  if(clean.length>2&&length(sub(clean[0].p,clean[clean.length-1].p))<=weldStep*.25)clean.pop();
  if(clean.length<3)continue;
  const center=clean.reduce((sum,vertex)=>add(sum,vertex.p),v3(0,0,0)),centroid=mul(center,1/clean.length),centerIndex=positions.length/3;
  const centerUv=clean.reduce((sum,vertex)=>[sum[0]+(vertex.uv?.[0]??0),sum[1]+(vertex.uv?.[1]??0)],[0,0]).map(value=>value/clean.length);
  positions.push(centroid.x,centroid.y,centroid.z);uvs.push(...centerUv);
  const ring=clean.map(vertex=>{const index=positions.length/3;positions.push(vertex.p.x,vertex.p.y,vertex.p.z);uvs.push(...(vertex.uv||[0,0]));return index;});
  for(let i=0;i<ring.length;i++){indices.push(centerIndex,ring[i],ring[(i+1)%ring.length]);faceMaterialIds.push(polygon.material);}
 }
 if(!indices.length)throw new Error("Boolean result is empty; operands may not overlap for this operation.");
 if(indices.length/3>maxPolygons)throw new RangeError("Boolean triangulation exceeds the polygon budget.");
 if(!positions.every(finite)||indices.some(i=>!Number.isInteger(i)||i<0||i>=positions.length/3)||!uvs.every(finite))throw new Error("Boolean generated invalid output geometry.");
 const uv0Mode=sourceUvs&&operandUvs?"preserved":sourceUvs?"source-preserved+operand-planar":operandUvs?"operand-preserved+source-planar":"planar-generated";
 return {positions,indices,uvs,faceMaterialIds,vertexCount:positions.length/3,triangleCount:indices.length/3,polygonCount:polygons.length,operation:"boolean-"+operation,epsilon:tolerance,uv0Mode,uv0Transferred:!!(sourceUvs||operandUvs),limitations:["BSP CSG requires closed two-manifold input meshes.","Self-intersecting, open, non-manifold and degenerate input meshes are rejected.","UV0 is preserved for inputs that provide it; missing UV0 is generated by per-triangle planar projection.","Coplanar overlaps within the configured epsilon are classified as coincident."]};
}
