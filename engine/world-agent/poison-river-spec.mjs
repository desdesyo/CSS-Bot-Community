const smoothstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

export function poisonRiverHeightAt(x,z){
 const west=Math.exp(-(((x+42)/35)**2+((z-34)/38)**2));
 const east=Math.exp(-(((x-42)/38)**2+((z+34)/34)**2));
 const channel=1-smoothstep(0,10.5,Math.abs(x));
 const rolling=.22*Math.sin(x*.075)*Math.cos(z*.052)+.12*Math.sin(z*.11+x*.035);
 return .35+4.8*west-1.62*east-3.0*channel+rolling;
}

export const POISON_RIVER_WAA_SPEC=Object.freeze({
 id:'poison-river',version:1,bounds:Object.freeze({width:176,depth:132}),
 terrain:Object.freeze({method:'sculpted-heightfield',westObjective:{x:-42,z:35,targetY:5.2},eastObjective:{x:42,z:-35,targetY:-1.35},riverBedTarget:-2.35}),
 spawns:Object.freeze({T:Object.freeze({x:-22,z:-59}),CT:Object.freeze({x:22,z:59})}),
 river:Object.freeze({axis:'north-south',width:18,depth:2.4}),
 crossings:Object.freeze(['left-bridge','right-underwater-tunnel','mid-container-jump']),
 weather:'overcast-cloudy-weak-sun',
 grass:Object.freeze({asset:'low-poly-grass-tuft',defaultInstances:1600,counts:Object.freeze([100,500,1000,1600,5000,10000]),cellSize:32})
});
