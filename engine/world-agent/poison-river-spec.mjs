const smoothstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

export function poisonRiverHeightAt(x,z){
 const west=Math.exp(-(((x+42)/35)**2+((z-34)/38)**2));
 const east=Math.exp(-(((x-42)/38)**2+((z+34)/34)**2));
 // A wider, smooth river valley avoids a near-vertical bank at the edge of the 18 m water channel.
 const channel=1-smoothstep(0,13,Math.abs(x));
 const rolling=.22*Math.sin(x*.075)*Math.cos(z*.052)+.12*Math.sin(z*.11+x*.035);
 let height=.35+4.8*west-1.62*east-3.0*channel+rolling;
 // Objective foundations are deliberately level; the blend begins outside the complete building footprint.
 const aPad=1-smoothstep(11,16.5,Math.hypot(x+42,z-35));
 const bPad=1-smoothstep(11,16.5,Math.hypot(x-42,z+35));
 height=height*(1-aPad)+5.2*aPad;
 height=height*(1-bPad)-1.35*bPad;
 return height;
}

export function auditPoisonRiverTerrain(step=1){
 const bounds=POISON_RIVER_WAA_SPEC.bounds;
 let maxSlope=0,nonFiniteSamples=0;
 for(let x=-bounds.width/2+step;x<bounds.width/2-step;x+=step){
  for(let z=-bounds.depth/2+step;z<bounds.depth/2-step;z+=step){
   const center=poisonRiverHeightAt(x,z);
   const dx=(poisonRiverHeightAt(x+step,z)-poisonRiverHeightAt(x-step,z))/(2*step);
   const dz=(poisonRiverHeightAt(x,z+step)-poisonRiverHeightAt(x,z-step))/(2*step);
   if(!Number.isFinite(center)||!Number.isFinite(dx)||!Number.isFinite(dz)){nonFiniteSamples++;continue;}
   maxSlope=Math.max(maxSlope,Math.hypot(dx,dz));
  }
 }
 const spawnHeights={};
 for(const team of ['T','CT']){
  const spawn=POISON_RIVER_WAA_SPEC.spawns[team];
  spawnHeights[team]=[-7,-3.5,0,3.5,7].map(offset=>poisonRiverHeightAt(spawn.x+offset,spawn.z));
 }
 return {
  maxSlope,nonFiniteSamples,
  anchors:{
   A:poisonRiverHeightAt(-42,35),
   B:poisonRiverHeightAt(42,-35),
   river:poisonRiverHeightAt(0,0)
  },
  spawnHeights
 };
}

export const POISON_RIVER_WAA_SPEC=Object.freeze({
 id:'poison-river',version:1,bounds:Object.freeze({width:176,depth:132}),
 terrain:Object.freeze({method:'sculpted-heightfield',westObjective:{x:-42,z:35,targetY:5.2},eastObjective:{x:42,z:-35,targetY:-1.35},riverBedTarget:-2.35}),
 spawns:Object.freeze({T:Object.freeze({x:-22,z:-59}),CT:Object.freeze({x:22,z:59})}),
 river:Object.freeze({axis:'north-south',width:18,depth:2.4}),
 crossings:Object.freeze(['left-bridge','right-underwater-tunnel','mid-container-jump']),
 weather:'overcast-cloudy-weak-sun',
 forest:Object.freeze({defaultTrees:128,cellSize:32}),
 grass:Object.freeze({asset:'low-poly-grass-tuft',defaultInstances:1600,counts:Object.freeze([100,500,1000,1600,5000,10000]),cellSize:32})
});
