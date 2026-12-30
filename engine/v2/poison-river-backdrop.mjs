/** Задание #331: горный массив продолжается за восточным краем карты (только вид, без коллизий). */
import * as L from './poison-river-layout.mjs';
import { linearColour, slopeColour } from './poison-river-stage1.mjs';

export const BACKDROP=Object.freeze({x0:86.7,x1:215,z0:-162,z1:162});
const clamp01=v=>Math.max(0,Math.min(1,v));
/** У края карты совпадает с рельефом, дальше поднимается хребтами и спадает к горизонту. */
export function backdropHeight(x,z){
  const edge=L.terrainHeight(87,z),out=Math.max(0,x-87);
  const join=clamp01(out/30),along=clamp01(1-((z-4)/130)**2),fall=clamp01(1-(x-150)/65);
  const peaks=8+along*(16+30*L.fbm(x*.2+5,z*.2))+8*L.fbm(x*.9,z*.9);
  return edge*(1-join)+peaks*join*fall;
}
const random=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

export function planBackdrop(){
  const R=random(5),positions=[],colours=[],indices=[],firs=[],nx=26,nz=54;
  const at=(i,j)=>{
    // первый столбец — ровно по краю рельефа (x=87), чуть ниже него
    const x=BACKDROP.x0+(BACKDROP.x1-BACKDROP.x0)*(i/nx)**1.25,z=BACKDROP.z0+(BACKDROP.z1-BACKDROP.z0)*j/nz;
    return[x,backdropHeight(x,z)-(i?0:.4),z];
  };
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);
    for(const tri of [[a,b,c],[b,d,c]]){
      const [x,,z]=tri[0],y=(tri[0][1]+tri[1][1]+tri[2][1])/3,woods=y<30&&L.fbm(x*.5,z*.5)>.46;
      const colour=woods?[.14,.21,.12]:slopeColour(x,y,z),shade=.93+R()*.14,first=positions.length/3;
      for(const p of tri){positions.push(...p);colours.push(...linearColour(colour,shade));}
      indices.push(first,first+1,first+2);
      if(woods&&x<150&&R()<.3)firs.push({x,y:tri[0][1],z,s:.8+R()*.7});
    }
  }
  return{positions,colours,indices,firs};
}

export function buildBackdrop(B,scene){
  if(!B?.VertexData||!B?.Mesh||!B?.PBRMaterial)return null;
  const plan=planBackdrop();
  const make=(name,positions,indices,colours)=>{
    const normals=[];B.VertexData.ComputeNormals(positions,indices,normals);
    const mesh=new B.Mesh(name,scene),data=new B.VertexData();
    Object.assign(data,{positions,indices,normals,colors:colours});data.applyToMesh(mesh);
    const m=new B.PBRMaterial(name+' material',scene);m.roughness=.96;m.metallic=0;m.backFaceCulling=false;m.twoSidedLighting=true;mesh.material=m;
    return mesh;
  };
  make('PR mountain backdrop',plan.positions,plan.indices,plan.colours);
  // дальние ели: один меш-конус и копии
  const positions=[],indices=[],colours=[],sides=7,green=linearColour([.09,.19,.11],1);
  for(let i=0;i<sides;i++){
    const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2,first=positions.length/3;
    positions.push(Math.cos(a)*1.4,0,Math.sin(a)*1.4,0,5,0,Math.cos(b)*1.4,0,Math.sin(b)*1.4);
    for(let k=0;k<3;k++)colours.push(...green);
    indices.push(first,first+1,first+2);
  }
  const fir=make('PR backdrop firs',positions,indices,colours),matrices=new Float32Array(plan.firs.length*16);
  plan.firs.forEach((f,i)=>matrices.set([f.s,0,0,0,0,f.s,0,0,0,0,f.s,0,f.x,f.y-.6,f.z,1],i*16));
  fir.thinInstanceSetBuffer?.('matrix',matrices,16,true);fir.thinInstanceRefreshBoundingInfo?.(false);
  return{firs:plan.firs.length,triangles:plan.indices.length/3};
}
