// WorldForge MP5A3 R3 — non-functional external game prop.
// Parametric visual reconstruction calibrated to published overall dimensions.
// No internal operating mechanism or functional weapon engineering is represented.
export const MP5A3_R3_ID='mp5a3-visual-r3-20261202';
export const MP5A3_R3_DIMENSIONS=Object.freeze({
  overallLengthExtendedMm:{value:700,confidence:'manufacturer-family-range',source:'HK USA MP5 LE brochure',url:'https://hk-usa.com/wp-content/uploads/2025/08/MP5-LE-Brochure.pdf'},
  overallLengthRetractedMm:{value:550,confidence:'manufacturer-family-range',source:'HK USA MP5 LE brochure',url:'https://hk-usa.com/wp-content/uploads/2025/08/MP5-LE-Brochure.pdf'},
  overallHeightMm:{value:230,confidence:'manufacturer-family-range',source:'HK USA MP5 LE brochure',url:'https://hk-usa.com/wp-content/uploads/2025/08/MP5-LE-Brochure.pdf'},
  barrelLengthVisualReferenceMm:{value:225,confidence:'secondary-cross-reference',source:'Small Arms Survey MP5 identification sheet',url:'https://www.smallarmssurvey.org/sites/default/files/SAS-weapons-sub-machine-guns-Heckler-Koch-MP5.pdf'},
  overallWidthMm:{value:67,confidence:'secondary-reference',source:'MP5 technical reference',url:'https://www.culvercitypd.org/files/assets/police/v/1/documents/policies/ccpd-policy-01.08.24_1.pdf'}
});
export const MP5A3_R3_SOURCES=Object.freeze([
 {title:'HK USA MP5 LE brochure — dimensional drawing and specification table',url:MP5A3_R3_DIMENSIONS.overallLengthExtendedMm.url,role:'published envelope dimensions; manufacturer-family data, not variant-specific blueprint'},
 {title:'Small Arms Survey — H&K MP5 identification sheet',url:MP5A3_R3_DIMENSIONS.barrelLengthVisualReferenceMm.url,role:'independent identification and dimensional cross-check'},
 {title:'Wikimedia Commons MP5A3.jpg',url:'https://commons.wikimedia.org/wiki/File:MP5A3.jpg',role:'public-domain side silhouette reference'},
 {title:'Wikimedia Commons MP5.jpg',url:'https://commons.wikimedia.org/wiki/File:MP5.jpg',role:'independent side silhouette cross-check'},
 {title:'H&K official MP5 product page',url:'https://www.heckler-koch.com/en/Products/Military%20and%20Law%20Enforcement/Submachine%20guns/MP5',role:'manufacturer finish and configuration context'}
]);
const finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function loft(stations,sides=32,exponent=3){
 const n=Math.max(8,Math.min(64,sides)),e=clamp(exponent,1.4,5),p=[],idx=[],uv=[];
 for(let i=0;i<stations.length;i++){const [x,cy,ry,rz]=stations[i];for(let j=0;j<n;j++){const a=j/n*Math.PI*2,cs=Math.cos(a),sn=Math.sin(a),pow=v=>Math.sign(v)*Math.pow(Math.abs(v),2/e);p.push(x,cy+ry*pow(sn),rz*pow(cs));uv.push(i/(stations.length-1),j/n);if(i<stations.length-1){const q=i*n+j,r=i*n+(j+1)%n;idx.push(q,q+n,r,r,q+n,r+n)}}}
 const start=p.length/3;p.push(stations[0][0],stations[0][1],0);uv.push(0,.5);const last=stations.at(-1),end=start+1;p.push(last[0],last[1],0);uv.push(1,.5);
 for(let j=0;j<n;j++){const q=(j+1)%n,a=(stations.length-1)*n+j,b=(stations.length-1)*n+q;idx.push(start,q,j,end,b,a)}
 return {positions:p,indices:idx,uvs:uv,vertexCount:p.length/3,triangleCount:idx.length/3};
}
function tube(a,b,r,segments=16){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz)||1,ux=dx/len,uy=dy/len,uz=dz/len;
 let ax=0,ay=0,az=1;if(Math.abs(uz)>.9){ay=1;az=0}
 let nx=uy*az-uz*ay,ny=uz*ax-ux*az,nz=ux*ay-uy*ax,nl=Math.hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl;
 const bx=uy*nz-uz*ny,by=uz*nx-ux*nz,bz=ux*ny-uy*nx,p=[],idx=[],uv=[];
 for(let k=0;k<2;k++){const c=k?b:a;for(let j=0;j<segments;j++){const t=j/segments*Math.PI*2;p.push(c[0]+r*(nx*Math.cos(t)+bx*Math.sin(t)),c[1]+r*(ny*Math.cos(t)+by*Math.sin(t)),c[2]+r*(nz*Math.cos(t)+bz*Math.sin(t)));uv.push(j/segments,k);}}
 for(let j=0;j<segments;j++){const q=(j+1)%segments;idx.push(j,q,j+segments,q,q+segments,j+segments)}
 const ca=p.length/3;p.push(...a);uv.push(.5,0);const cb=p.length/3;p.push(...b);uv.push(.5,1);
 for(let j=0;j<segments;j++){const q=(j+1)%segments;idx.push(ca,q,j,cb,j+segments,q+segments)}
 return {positions:p,indices:idx,uvs:uv,vertexCount:p.length/3,triangleCount:idx.length/3};
}
const PARTS=[
 {name:'upperReceiver',material:'receiver',stations:[[-.155,.158,.032,.030],[-.145,.160,.039,.0335],[-.11,.160,.040,.0335],[.055,.158,.039,.0335],[.115,.156,.034,.031],[.132,.153,.026,.027]],sides:48,exp:3.5},
 {name:'lowerHousing',material:'polymer',stations:[[-.045,.104,.027,.027],[-.03,.101,.033,.028],[.075,.102,.032,.028],[.12,.108,.025,.024]],sides:36,exp:2.8},
 {name:'foreEnd',material:'polymer',stations:[[-.315,.125,.023,.030],[-.303,.125,.031,.033],[-.265,.125,.032,.033],[-.185,.125,.031,.033],[-.158,.127,.025,.030]],sides:40,exp:3.1},
 {name:'barrelVisual',material:'steel',stations:[[-.35,.139,.006,.006],[-.34,.139,.007,.007],[-.16,.139,.007,.007]],sides:24,exp:2},
 {name:'magazineBody',material:'magazine',stations:[[-.045,.078,.018,.016],[-.044,.055,.021,.016],[-.035,.032,.021,.015],[-.018,.015,.015,.014],[.002,.008,.006,.010]],sides:32,exp:2.2},
 {name:'pistolGrip',material:'polymer',stations:[[.045,.096,.014,.017],[.055,.075,.022,.018],[.075,.043,.022,.017],[.09,.018,.014,.014],[.092,.012,.008,.011]],sides:32,exp:2.4},
 {name:'stockButtPad',material:'rubber',stations:[[.318,.124,.034,.026],[.33,.124,.038,.028],[.35,.124,.036,.028]],sides:32,exp:2.8},
 {name:'stockBridge',material:'polymer',stations:[[.12,.14,.022,.022],[.14,.14,.023,.022],[.16,.14,.021,.020]],sides:24,exp:2.5},
 {name:'rearSightBlock',material:'steel',stations:[[.105,.194,.012,.018],[.13,.194,.013,.019]],sides:24,exp:2.5},
 {name:'frontSightBlock',material:'steel',stations:[[-.326,.158,.017,.017],[-.31,.158,.017,.017]],sides:24,exp:2.5}
];
const TUBES=[
 {name:'stockRailLeft',material:'steel',a:[.13,.145,-.019],b:[.325,.145,-.019],r:.0045},
 {name:'stockRailRight',material:'steel',a:[.13,.145,.019],b:[.325,.145,.019],r:.0045},
 {name:'slingLoop',material:'steel',a:[.336,.10,-.018],b:[.336,.10,.018],r:.003},
 {name:'triggerGuard',material:'steel',a:[.055,.101,0],b:[-.025,.085,0],r:.0028},
 {name:'triggerGuardFront',material:'steel',a:[-.025,.085,0],b:[-.038,.112,0],r:.0028},
 {name:'frontSightArcA',material:'steel',a:[-.323,.175,-.012],b:[-.323,.211,0],r:.003},
 {name:'frontSightArcB',material:'steel',a:[-.323,.211,0],b:[-.323,.175,.012],r:.003}
];
const DETAILS=[];
for(const z of [-.0325,.0325]){
 for(let i=0;i<5;i++)DETAILS.push({name:'foreEndRib_'+(z<0?'L':'R')+'_'+i,material:'dark',shape:'box',position:[-.285+i*.023,.125,z],scale:[.004,.036,.0015]});
 for(const x of [-.105,-.07,.075,.112])DETAILS.push({name:'receiverFastener_'+x+'_'+z,material:'steel',shape:'cylinder',position:[x,.155,z],scale:[.004,.004,.0015],rotation:[Math.PI/2,0,0]});
 DETAILS.push({name:'sideInset_'+z,material:'dark',shape:'box',position:[-.005,.159,z],scale:[.095,.014,.0012]});
}
DETAILS.push({name:'cockingHandleVisual',material:'steel',shape:'box',position:[-.175,.187,0],scale:[.036,.009,.009]});
DETAILS.push({name:'rearAperture',material:'steel',shape:'cylinder',position:[.117,.226,0],scale:[.008,.008,.008]});
DETAILS.push({name:'muzzleCap',material:'steel',shape:'cylinder',position:[-.346,.139,0],scale:[.008,.008,.008],rotation:[0,0,Math.PI/2]});
DETAILS.push({name:'magazineBase',material:'steel',shape:'box',position:[-.008,.009,0],scale:[.025,.005,.026]});
DETAILS.push({name:'receiverLowerSeamLeft',material:'dark',shape:'box',position:[-.005,.119,-.029],scale:[.15,.002,.001]});
DETAILS.push({name:'receiverLowerSeamRight',material:'dark',shape:'box',position:[-.005,.119,.029],scale:[.15,.002,.001]});
DETAILS.push({name:'selectorDiscLeft',material:'steel',shape:'cylinder',position:[.083,.111,-.029],scale:[.009,.002,.009],rotation:[Math.PI/2,0,0]});
DETAILS.push({name:'selectorDiscRight',material:'steel',shape:'cylinder',position:[.083,.111,.029],scale:[.009,.002,.009],rotation:[Math.PI/2,0,0]});
DETAILS.push({name:'selectorMarkLeft',material:'dark',shape:'box',position:[.074,.119,-.033],scale:[.022,.002,.001]});
DETAILS.push({name:'selectorMarkRight',material:'dark',shape:'box',position:[.074,.119,.033],scale:[.022,.002,.001]});
DETAILS.push({name:'gripPanelLeft',material:'dark',shape:'box',position:[.073,.055,-.018],scale:[.028,.044,.001]});
DETAILS.push({name:'gripPanelRight',material:'dark',shape:'box',position:[.073,.055,.018],scale:[.028,.044,.001]});
DETAILS.push({name:'stockCollarLeft',material:'steel',shape:'box',position:[.143,.144,-.023],scale:[.012,.047,.003]});
DETAILS.push({name:'stockCollarRight',material:'steel',shape:'box',position:[.143,.144,.023],scale:[.012,.047,.003]});
DETAILS.push({name:'stockCrossbar',material:'steel',shape:'cylinder',position:[.19,.145,0],scale:[.007,.042,.007],rotation:[Math.PI/2,0,0]});
DETAILS.push({name:'magazineStampedRibLeft',material:'dark',shape:'box',position:[-.02,.048,-.014],scale:[.032,.0015,.0008]});
DETAILS.push({name:'magazineStampedRibRight',material:'dark',shape:'box',position:[-.02,.048,.014],scale:[.032,.0015,.0008]});
DETAILS.push({name:'magazineStampedRib2Left',material:'dark',shape:'box',position:[-.015,.034,-.014],scale:[.027,.0012,.0008]});
DETAILS.push({name:'magazineStampedRib2Right',material:'dark',shape:'box',position:[-.015,.034,.014],scale:[.027,.0012,.0008]});

DETAILS.push({name:'buttPad',material:'rubber',shape:'box',position:[.349,.124,0],scale:[.002,.055,.045]});
export function getMP5A3R3Manifest(){return {candidateId:MP5A3_R3_ID,model:'MP5A3 visual game prop',functional:false,method:'dimension-constrained multi-reference parametric reconstruction',unit:'metres',envelopeMm:{lengthExtended:700,lengthRetracted:550,height:230,width:67},dimensionEvidence:Object.entries(MP5A3_R3_DIMENSIONS).map(([key,v])=>({key,...v})),sources:MP5A3_R3_SOURCES.map(s=>({...s})),knownConflicts:[{parameter:'barrel length',valuesMm:[225,255],note:'published references disagree; visual envelope uses 225 mm as cross-reference, not a verified MP5A3-specific factory drawing'},{parameter:'width',valuesMm:[50,60,67],note:'different references report differing model/configuration widths; 67 mm used as conservative external envelope'}],inferred:['hidden surfaces','small fasteners and seams','stock rail internal details','surface markings'],limitations:['No coherent same-object orbit capture; SfM/MVS not claimed','Not a functional or manufacturing model','Published family-level dimensions do not fully define every MP5A3 component']};}
export function buildMP5A3R3Geometry(){return {candidateId:MP5A3_R3_ID,parts:PARTS.map(p=>({name:p.name,material:p.material,...loft(p.stations,p.sides,p.exp)})),tubes:TUBES.map(t=>({name:t.name,material:t.material,...tube(t.a,t.b,t.r)})),details:DETAILS.map(d=>({...d,position:[...d.position],scale:[...d.scale]})),manifest:getMP5A3R3Manifest()};}
export function auditMP5A3R3Geometry(g=buildMP5A3R3Geometry()){
 const meshes=[...g.parts,...g.tubes];let vertices=0,triangles=0,invalid=0,degenerate=0,boundary=0,nonManifold=0;const all=[];
 for(const m of meshes){vertices+=m.vertexCount;triangles+=m.triangleCount;if(m.positions.some(v=>!finite(v))||m.indices.some(i=>!Number.isInteger(i)||i<0||i>=m.vertexCount))invalid++;for(let i=0;i<m.positions.length;i+=3)all.push([m.positions[i],m.positions[i+1],m.positions[i+2]]);const edges=new Map();for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3);if(a===b||b===c||a===c){invalid++;continue}const p=m.positions,q=m.positions;const ux=p[b*3]-p[a*3],uy=p[b*3+1]-p[a*3+1],uz=p[b*3+2]-p[a*3+2],vx=q[c*3]-q[a*3],vy=q[c*3+1]-q[a*3+1],vz=q[c*3+2]-q[a*3+2];if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-12)degenerate++;for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=x<y?x+':'+y:y+':'+x;edges.set(k,(edges.get(k)||0)+1)}}if(g.parts.includes(m))for(const n of edges.values()){if(n===1)boundary++;else if(n!==2)nonManifold++;}}
 for(const d of g.details)for(let k=0;k<3;k++){const half=(d.scale?.[k]||0)/2;all.push([d.position[0]+(k===0?half:0),d.position[1]+(k===1?half:0),d.position[2]+(k===2?half:0)],[d.position[0]-(k===0?half:0),d.position[1]-(k===1?half:0),d.position[2]-(k===2?half:0)])}const min=[0,1,2].map(k=>Math.min(...all.map(p=>p[k]))),max=[0,1,2].map(k=>Math.max(...all.map(p=>p[k])));return {candidateId:g.candidateId,partCount:meshes.length+g.details.length,vertices,triangles,invalid,degenerateFaces:degenerate,boundaryEdges:boundary,nonManifoldEdges:nonManifold,bounds:{min,max},lengthMm:(max[0]-min[0])*1000,heightMm:(max[1]-min[1])*1000,widthMm:(max[2]-min[2])*1000,dimensionEnvelopePass:Math.abs((max[0]-min[0])-.7)<.002&&Math.abs((max[1]-min[1])-.23)<.002&&Math.abs((max[2]-min[2])-.067)<.002,hasStock:g.parts.some(p=>p.name==='stockButtPad')&&g.tubes.some(t=>t.name==='stockRailLeft'),hasMagazine:g.parts.some(p=>p.name==='magazineBody')};}
export function createMP5A3R3Meshes(B,scene){
 const g=buildMP5A3R3Geometry(),materials={receiver:new B.PBRMaterial('R3 dark phosphate receiver',scene),steel:new B.PBRMaterial('R3 blued steel',scene),polymer:new B.PBRMaterial('R3 matte polymer',scene),magazine:new B.PBRMaterial('R3 parkerized magazine',scene),rubber:new B.PBRMaterial('R3 buttpad rubber',scene),dark:new B.PBRMaterial('R3 recesses',scene)};
 const grain=new B.DynamicTexture('R3 subtle material micrograin',{width:256,height:256},scene,false),gctx=grain.getContext(),pixels=gctx.createImageData(256,256);let seed=0x5a17;for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=116+(seed>>>24)%24;pixels.data[i]=n;pixels.data[i+1]=n;pixels.data[i+2]=n;pixels.data[i+3]=255}gctx.putImageData(pixels,0,0);grain.update(false);grain.uScale=grain.vScale=5;grain.level=.045;
 Object.assign(materials.receiver,{albedoColor:new B.Color3(.075,.082,.086),metallic:.62,roughness:.58});Object.assign(materials.steel,{albedoColor:new B.Color3(.095,.105,.11),metallic:.82,roughness:.38});Object.assign(materials.polymer,{albedoColor:new B.Color3(.035,.041,.044),metallic:.03,roughness:.84});Object.assign(materials.magazine,{albedoColor:new B.Color3(.07,.078,.082),metallic:.76,roughness:.49});Object.assign(materials.rubber,{albedoColor:new B.Color3(.018,.021,.023),metallic:0,roughness:.96});Object.assign(materials.dark,{albedoColor:new B.Color3(.009,.011,.012),metallic:.02,roughness:.94});for(const mat of [materials.receiver,materials.steel,materials.polymer,materials.magazine,materials.rubber])mat.bumpTexture=grain;
 const root=new B.TransformNode('MP5A3 R3 non-functional game prop',scene),meshes=[];
 const add=(name,data,mat)=>{const mesh=new B.Mesh(name,scene),v=new B.VertexData();v.positions=data.positions;v.indices=data.indices;v.uvs=data.uvs;v.normals=[];B.VertexData.ComputeNormals(v.positions,v.indices,v.normals);v.applyToMesh(mesh,true);mesh.material=materials[mat];mesh.parent=root;mesh.isPickable=true;mesh.metadata={candidateId:MP5A3_R3_ID,visualOnly:true};meshes.push(mesh);return mesh};
 for(const p of g.parts)add(p.name,p,p.material);for(const t of g.tubes)add(t.name,t,t.material);
 for(const d of g.details){let m;if(d.shape==='box')m=B.MeshBuilder.CreateBox(d.name,{size:1},scene);else if(d.shape==='cylinder')m=B.MeshBuilder.CreateCylinder(d.name,{height:1,diameter:1,tessellation:24},scene);else m=B.MeshBuilder.CreateSphere(d.name,{diameter:1,segments:16},scene);m.position.set(...d.position);m.scaling.set(...d.scale);if(d.rotation)m.rotation.set(...d.rotation);m.material=materials[d.material];m.parent=root;m.metadata={candidateId:MP5A3_R3_ID,visualOnly:true};meshes.push(m)}
 root.metadata={candidateId:MP5A3_R3_ID,manifest:g.manifest,visualOnly:true};return {root,meshes,geometry:g,manifest:g.manifest};
}
