// Original stylized, non-functional MP5-inspired semi-automatic game prop.
// Geometry is authored for visual use in a game/editor; it contains no firing mechanics.
export function createMP5GameProp(B, scene, options = {}) {
  if (!B?.MeshBuilder || !scene) throw new TypeError("Babylon.js scene is required.");
  const root = B.MeshBuilder.CreateBox(options.name || "MP5 Semi-Auto Carbine", {width:.001,height:.001,depth:.001}, scene);
  root.visibility = 0; root.isPickable = false;
  root.metadata = { worldForge: { preset: "mp5-semi-auto-game-prop", category: "weapon-visual", functional: false, selector: "SAFE / SEMI" } };
  const mats = {
    polymer: new B.StandardMaterial("MP5 polymer", scene),
    metal: new B.StandardMaterial("MP5 blued steel", scene),
    edge: new B.StandardMaterial("MP5 machined details", scene),
    sight: new B.StandardMaterial("MP5 sight inserts", scene)
  };
  mats.polymer.diffuseColor = new B.Color3(.075,.085,.078); mats.polymer.specularColor = new B.Color3(.12,.12,.12);
  mats.metal.diffuseColor = new B.Color3(.105,.12,.115); mats.metal.specularColor = new B.Color3(.38,.4,.38);
  mats.edge.diffuseColor = new B.Color3(.19,.205,.19); mats.edge.specularColor = new B.Color3(.5,.5,.48);
  mats.sight.diffuseColor = new B.Color3(.72,.19,.12); mats.sight.emissiveColor = new B.Color3(.12,.025,.012);
  const parts = [];
  const box = (name, size, pos, mat, rot = [0,0,0]) => {
    const m = B.MeshBuilder.CreateBox(name, { width:size[0], height:size[1], depth:size[2] }, scene);
    m.position.set(...pos); m.rotation.set(...rot); m.material=mat; m.parent=root; m.isPickable=true; m.metadata={worldForge:{assemblyPart:true,preset:root.name}}; parts.push(m); return m;
  };
  const cyl = (name, length, diameter, pos, mat, rot=[0,0,-Math.PI/2], tess=16) => {
    const m=B.MeshBuilder.CreateCylinder(name,{height:length,diameter,tessellation:tess},scene);
    m.position.set(...pos);m.rotation.set(...rot);m.material=mat;m.parent=root;m.isPickable=true;m.metadata={worldForge:{assemblyPart:true,preset:root.name}};parts.push(m);return m;
  };
  // Receiver and upper receiver line.
  box("Stamped receiver", [1.34,.39,.34], [.22,.04,0], mats.metal);
  box("Upper receiver cover", [1.28,.12,.35], [.2,.285,0], mats.edge);
  box("Ejection-port recess", [.34,.105,.012], [.55,.07,-.177], mats.polymer);
  box("Ejection-port cover", [.25,.045,.018], [.57,.095,-.188], mats.edge);
  // Front handguard and barrel assembly.
  box("Fore-end handguard", [.7,.31,.39], [1.18,-.005,0], mats.polymer);
  for(let i=0;i<7;i++) box("Handguard vent "+i,[.035,.19,.012],[.94+i*.085,-.005,-.202],mats.edge);
  cyl("Barrel",.68,.105,[1.78,.065,0],mats.metal);
  cyl("Front sight base",.13,.23,[1.47,.23,0],mats.metal,[0,0,0]);
  box("Front sight ears", [.075,.28,.075],[1.47,.37,-.105],mats.edge);
  box("Front sight ears far", [.075,.28,.075],[1.47,.37,.105],mats.edge);\n  box("Front sight insert", [.025,.12,.025],[1.47,.39,0],mats.sight);
  cyl("Muzzle collar",.11,.16,[2.12,.065,0],mats.edge);
  cyl("Muzzle opening",.018,.09,[2.18,.065,0],mats.polymer);
  // Rear diopter sight and charging handle.
  box("Rear sight housing", [.19,.18,.32],[-.43,.36,0],mats.metal);
  cyl("Rear diopter drum",.12,.18,[-.43,.43,0],mats.edge,[Math.PI/2,0,0]);
  box("Charging handle tube", [.34,.075,.075],[-.27,.43,.205],mats.edge);
  cyl("Charging handle knob",.12,.12,[-.08,.43,.205],mats.polymer,[0,0,Math.PI/2]);
  // Retractable stock: two rails, shoulder pad and cheek line.
  for(const z of [-.105,.105]) cyl("Stock rail",.62,.045,[-.93,.08,z],mats.edge,[0,0,Math.PI/2],12);
  box("Stock shoulder pad", [.14,.43,.31],[-1.28,.08,0],mats.polymer);
  box("Stock upper bridge", [.55,.065,.12],[-.99,.285,0],mats.polymer);
  // Pistol grip, trigger guard and trigger.
  box("Grip upper", [.27,.27,.29],[.25,-.29,0],mats.polymer,[0,0,-.16]);
  box("Grip lower", [.22,.39,.28],[.13,-.56,0],mats.polymer,[0,0,-.22]);
  box("Trigger guard", [.3,.07,.24],[.55,-.23,0],mats.edge);
  cyl("Trigger",.045,.045,[.55,-.19,0],mats.edge,[0,0,0],10);
  // Curved magazine represented by a tapered set of connected visual sections.
  box("Magazine well", [.3,.12,.25],[.72,-.2,0],mats.metal);
  box("Magazine body", [.34,.56,.24],[.78,-.53,0],mats.metal,[0,0,-.08]);
  box("Magazine baseplate", [.38,.055,.27],[.76,-.82,0],mats.edge,[0,0,-.08]);
  // Selector plate and safe/semi markings.
  box("Selector plate", [.22,.13,.018],[.16,-.055,-.184],mats.edge);
  cyl("Selector lever",.04,.15,[.16,-.055,-.205],mats.edge,[Math.PI/2,0,0],12);
  // Small receiver pins and sling loops.
  for(const x of [-.24,.43]) cyl("Receiver pin "+x,.025,.07,[x,-.11,-.19],mats.edge,[Math.PI/2,0,0],12);
  box("Rear sling loop", [.11,.08,.045],[-.55,-.18,-.21],mats.edge);
  box("Front sling loop", [.08,.07,.045],[1.25,-.2,-.22],mats.edge);
  root.position.set(options.x||0,options.y||0,options.z||0);
  root.scaling.setAll(options.scale||1);
  root.computeWorldMatrix(true);
  return { root, meshes: [root,...parts], metadata: root.metadata.worldForge };
}
