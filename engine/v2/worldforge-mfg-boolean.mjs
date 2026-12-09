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
const cloneVertex=v=>({p:{...v.p}});
const interpolate=(a,b,t)=>({p:add(a.p,mul(sub(b.p,a.p),t))});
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
function toPolygons(mesh,material,epsilon){
 const out=[];for(let i=0;i<mesh.indices.length;i+=3){const vertices=[0,1,2].map(k=>{const id=mesh.indices[i+k];return {p:v3(mesh.positions[id*3],mesh.positions[id*3+1],mesh.positions[id*3+2])};});out.push(new Polygon(vertices,material,epsilon));}return out;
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
export function buildBooleanGeometry(sourcePositions,sourceIndices,operandPositions,operandIndices,{operation="union",maxPolygons=120000,epsilon=null}={}){
 if(!["union","difference","intersection"].includes(operation))throw new RangeError("Boolean operation must be union, difference or intersection.");
 if(!Number.isInteger(maxPolygons)||maxPolygons<4||maxPolygons>240000)throw new RangeError("Boolean maxPolygons must be an integer from 4 to 240000.");
 const a=validateClosedMesh(sourcePositions,sourceIndices,"Boolean source"),b=validateClosedMesh(operandPositions,operandIndices,"Boolean operand");
 const tolerance=epsilon??Math.max(a.epsilon,b.epsilon);
 if(!finite(tolerance)||tolerance<=0||tolerance>Math.max(a.diagonal,b.diagonal)*.01)throw new RangeError("Boolean epsilon is outside the safe model-space range.");
 const polygons=csg(toPolygons(a,0,tolerance),toPolygons(b,1,tolerance),operation,tolerance,maxPolygons);
 const positions=[],indices=[],faceMaterialIds=[],weldStep=Math.max(tolerance*2,1e-8),globalVertices=[],globalKeys=new Set();
 const vertexKey=p=>[p.x,p.y,p.z].map(value=>Math.round(value/weldStep)).join(":");
 for(const polygon of polygons)for(const vertex of polygon.vertices){const key=vertexKey(vertex.p);if(!globalKeys.has(key)){globalKeys.add(key);globalVertices.push(vertex.p);}}
 for(const polygon of polygons){
  const boundary=[];
  for(let edge=0;edge<polygon.vertices.length;edge++){
   const a=polygon.vertices[edge].p,b=polygon.vertices[(edge+1)%polygon.vertices.length].p,d=sub(b,a),lengthSquared=dot(d,d);
   boundary.push(a);
   if(lengthSquared<=tolerance*tolerance)continue;
   const candidates=[];
   for(const point of globalVertices){
    const t=dot(sub(point,a),d)/lengthSquared;
    if(t<=1e-8||t>=1-1e-8)continue;
    const projected=add(a,mul(d,t));
    if(length(sub(point,projected))<=weldStep*1.5)candidates.push({t,p:point});
   }
   candidates.sort((left,right)=>left.t-right.t);
   for(const candidate of candidates)if(length(sub(candidate.p,boundary[boundary.length-1]))>weldStep*.25)boundary.push(candidate.p);
  }
  const clean=[];
  for(const point of boundary)if(!clean.length||length(sub(point,clean[clean.length-1]))>weldStep*.25)clean.push(point);
  if(clean.length>2&&length(sub(clean[0],clean[clean.length-1]))<=weldStep*.25)clean.pop();
  if(clean.length<3)continue;
  const center=clean.reduce((sum,point)=>add(sum,point),v3(0,0,0));
  const centroid=mul(center,1/clean.length),centerIndex=positions.length/3;
  positions.push(centroid.x,centroid.y,centroid.z);
  const ring=clean.map(point=>{const index=positions.length/3;positions.push(point.x,point.y,point.z);return index;});
  for(let i=0;i<ring.length;i++){indices.push(centerIndex,ring[i],ring[(i+1)%ring.length]);faceMaterialIds.push(polygon.material);}
 }
 if(!indices.length)throw new Error("Boolean result is empty; operands may not overlap for this operation.");
 if(indices.length/3>maxPolygons)throw new RangeError("Boolean triangulation exceeds the polygon budget.");
 if(!positions.every(finite)||indices.some(i=>!Number.isInteger(i)||i<0||i>=positions.length/3))throw new Error("Boolean generated invalid output geometry.");
 return {positions,indices,faceMaterialIds,vertexCount:positions.length/3,triangleCount:indices.length/3,polygonCount:polygons.length,operation:"boolean-"+operation,epsilon:tolerance,limitations:["BSP CSG requires closed two-manifold input meshes.","Self-intersecting, open, non-manifold and degenerate input meshes are rejected.","Output vertices are split per polygon; UV0 is not transferred by this operation.","Coplanar overlaps within the configured epsilon are classified as coincident."]};
}
