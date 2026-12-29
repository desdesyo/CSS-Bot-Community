/** Превью этапа 3: ящики-укрытия, а по overlay — маршруты, спавны и AWP-линии. */
import * as L from './poison-river-layout.mjs';
import * as T from './poison-river-tactics.mjs';

export function buildTactics(B,scene,{overlay=false}={}){
  const flat=(name,rgb,glow=false)=>{const m=new B.PBRMaterial(name,scene);m.albedoColor=new B.Color3(...rgb);m.roughness=.9;m.metallic=0;if(glow){m.unlit=true;}return m;};
  const wood=flat('PR crate',[.23,.16,.07]);
  T.COVER.forEach((c,i)=>{
    const box=B.MeshBuilder.CreateBox('PR cover '+i,{width:c.width,height:c.height,depth:c.width},scene);
    box.position.set(c.x,L.terrainHeight(c.x,c.z)+c.height/2,c.z);box.material=wood;
  });
  if(!overlay)return;
  const line=(name,points,rgb,y,radius)=>{const tube=B.MeshBuilder.CreateTube(name,{path:points.map(p=>new B.Vector3(p.x,L.walkHeight(p.x,p.z)+y,p.z)),radius},scene);tube.material=flat(name,rgb,true);};
  const colours={'T-B-bridge':[1,.15,.1],'T-A':[1,.55,0],'CT-A-tunnel':[.1,.35,1],'CT-B':[0,.85,.9]};
  Object.entries(colours).forEach(([name,rgb],i)=>line(name,T.ROUTES[name].points,rgb,.6+i*.1,.7));
  for(const [name,points] of Object.entries(T.AWP_LINES))line('AWP '+name,points,[1,1,1],4,.45);
  for(const [team,rgb] of [['T',[1,.1,.1]],['CT',[.1,.3,1]]])T.SPAWNS[team].forEach((p,i)=>{
    const post=B.MeshBuilder.CreateCylinder('spawn '+team+i,{diameter:1.6,height:2},scene);post.position.set(p.x,L.terrainHeight(p.x,p.z)+1,p.z);post.material=flat('spawn '+team+i,rgb,true);
  });
}
