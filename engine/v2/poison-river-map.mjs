/**
 * Poison River — isolated tactical geometry prototype.
 * Keep this map in the standalone workbench until visual and gameplay acceptance pass.
 */
export const POISON_RIVER_SPEC = Object.freeze({
  id: 'poison-river',
  version: 1,
  bounds: Object.freeze({ width: 176, depth: 132 }),
  objectives: Object.freeze({
    A: Object.freeze({ name: 'LABORATORY', elevation: 5.2, side: 'west-bank' }),
    B: Object.freeze({ name: 'SERVER ROOM', elevation: -1.4, side: 'east-bank' })
  }),
  river: Object.freeze({
    width: 18, depth: 2.4, crossingRisk: 'high',
    damage: Object.freeze({ perSecond: null, intervalMs: null, status: 'pending-balance' })
  }),
  crossings: Object.freeze([
    Object.freeze({ id: 'left-bridge', type: 'bridge' }),
    Object.freeze({ id: 'right-underwater-tunnel', type: 'underwater-tunnel' }),
    Object.freeze({ id: 'mid-container-jump', type: 'high-risk-jump' })
  ]),
  sniperPositions: Object.freeze([
    Object.freeze({ id: 'west-high', bank: 'west', elevation: 8.4 }),
    Object.freeze({ id: 'east-low', bank: 'east', elevation: 4.1 })
  ]),
  status: 'geometry-prototype'
});


const smoothstep = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); };
const plateau = (x,z,cx,cz,rx,rz,inner=.48) => 1-smoothstep(inner,1,Math.max(Math.abs((x-cx)/rx),Math.abs((z-cz)/rz)));

/** World-space height for the west laboratory mesa and east server basin. */
export function samplePoisonRiverTerrainHeight(x,z) {
  const westMesa=plateau(x,z,-39,34,34,27,.48);
  const eastBasin=plateau(x,z,39,-34,32,27,.48);
  return -.18 + 5.38*westMesa - 1.17*eastBasin;
}

export function validatePoisonRiverLayout(scene) {
  const names = scene.meshes.map(mesh => mesh.name);
  const required = [
    'PR terrain', 'PR toxic river', 'PR left bridge deck',
    'PR right tunnel shell', 'PR container jump stack',
    'PR laboratory main', 'PR server room main',
    'PR Gazelle service truck', 'PR west sniper perch', 'PR east sniper perch',
    'PR forest west trunk', 'PR forest east trunk', 'PR ruined building west', 'PR intact building east'
  ];
  const missing = required.filter(prefix => !names.some(name => name === prefix || name.startsWith(prefix + ' ')));
  const terrain=scene.meshes.find(mesh=>mesh.name==='PR terrain');
  terrain?.computeWorldMatrix?.(true);
  const terrainBounds=terrain?.getBoundingInfo?.()?.boundingBox;
  const heightRange=terrainBounds?terrainBounds.maximumWorld.y-terrainBounds.minimumWorld.y:0;
  const laboratoryHeight=samplePoisonRiverTerrainHeight(-39,34);
  const serverHeight=samplePoisonRiverTerrainHeight(39,-34);
  const elevationValid=Math.abs(laboratoryHeight-5.2)<.08&&Math.abs(serverHeight+1.35)<.08;
  const terrainValid=!!terrain&&heightRange>5.5&&elevationValid;
  return {
    valid: missing.length === 0 && terrainValid,
    missing,
    geometry:{terrainValid,heightRange:+heightRange.toFixed(3),laboratoryHeight:+laboratoryHeight.toFixed(3),serverHeight:+serverHeight.toFixed(3)},
    meshCount: scene.meshes.filter(mesh => mesh.name.startsWith('PR ')).length,
    spec: POISON_RIVER_SPEC
  };
}

export function buildPoisonRiverMap(B, scene, mobile = false, shadowGen = null) {
  const start = scene.meshes.length;
  const mat = (name, color, roughness = .82, metallic = 0) => {
    const m = new B.PBRMaterial('PR material ' + name, scene);
    m.albedoColor = B.Color3.FromHexString(color);
    m.roughness = roughness; m.metallic = metallic;
    if (m.clearCoat) { m.clearCoat.isEnabled = true; m.clearCoat.intensity = .16; m.clearCoat.roughness = .38; }
    return m;
  };
  const materials = {
    ground: mat('wet forest soil', '#343d35', .98),
    grass: mat('dark grass', '#34483a', .96),
    bark: mat('weathered dark tree bark', '#493b32', .96),
    concrete: mat('industrial concrete', '#72766f', .9),
    concreteDark: mat('ruined concrete', '#484e4a', .95),
    brick: mat('weathered brick', '#66564b', .94),
    plaster: mat('aged plaster', '#969083', .94),
    roof: mat('roof', '#343a38', .95),
    steel: mat('steel', '#3d4848', .48, .62),
    rust: mat('rust', '#80513b', .72, .32),
    yellow: mat('hazard paint', '#c5a345', .58, .18),
    glass: mat('dark glass', '#203b40', .22, .28),
    water: mat('toxic water', '#286b62', .18, .08),
    waterGlow: mat('toxic water glow', '#6cc9a0', .3, .05),
    sand: mat('path gravel', '#686b59', .98),
    lab: mat('lab clean panels', '#a8b0a5', .55, .12),
    server: mat('server panels', '#202d35', .42, .35),
    truck: mat('service van paint', '#89928b', .56, .18),
    black: mat('rubber', '#171b1b', .92)
  };
  const box = (name, x, y, z, w, h, d, material, collide = false) => {
    const m = B.MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.set(x, y + h / 2, z); m.material = material; m.isPickable = true;
    m.checkCollisions = collide; return m;
  };
  const ground = (name, x, z, w, d, material, y = 0) => {
    const m = B.MeshBuilder.CreateGround(name, { width: w, height: d, subdivisions: 1 }, scene);
    m.position.set(x, y, z); m.material = material; m.isPickable = true; return m;
  };
  const cylinder = (name, x, y, z, diameter, height, material, tessellation = 12) => {
    const m = B.MeshBuilder.CreateCylinder(name, { diameter, height, tessellation }, scene);
    m.position.set(x, y + height / 2, z); m.material = material; m.isPickable = true; return m;
  };
  const roof = (name, x, z, w, d, material = materials.roof) => box(name, x, 0, z, w, .45, d, material);
  const conformingGround = (name,x,z,w,d,material,subdivisions=32,offset=.045) => {
    const mesh=B.MeshBuilder.CreateGround(name,{width:w,height:d,subdivisions,updatable:true},scene);
    const positions=mesh.getVerticesData(B.VertexBuffer.PositionKind);
    for(let i=0;i<positions.length;i+=3) positions[i+1]=samplePoisonRiverTerrainHeight(x+positions[i],z+positions[i+2])+offset;
    const normals=new Float32Array(positions.length);
    B.VertexData.ComputeNormals(positions,mesh.getIndices(),normals);
    mesh.updateVerticesData(B.VertexBuffer.PositionKind,positions);
    mesh.updateVerticesData(B.VertexBuffer.NormalKind,normals);
    mesh.position.set(x,0,z);mesh.material=material;mesh.isPickable=true;
    mesh.refreshBoundingInfo(true);
    return mesh;
  };
  const building = (name, x, z, w, d, h, material, ruined = false, baseY = 0) => {
    const wall = .55;
    box(name + ' north wall', x, baseY, z - d / 2, w, h, wall, material, true);
    const doorWidth = 2.8, doorHeight = 2.35, sideWidth = (w - doorWidth) / 2;
    box(name + ' south wall west segment', x - (doorWidth + sideWidth) / 2, baseY, z + d / 2, sideWidth, h, wall, material, true);
    box(name + ' south wall east segment', x + (doorWidth + sideWidth) / 2, baseY, z + d / 2, sideWidth, h, wall, material, true);
    box(name + ' south wall door lintel', x, baseY + doorHeight, z + d / 2, doorWidth, h - doorHeight, wall, material, true);
    box(name + ' doorway left frame', x - doorWidth / 2, baseY, z + d / 2 + .12, .16, doorHeight, .18, materials.yellow);
    box(name + ' doorway right frame', x + doorWidth / 2, baseY, z + d / 2 + .12, .16, doorHeight, .18, materials.yellow);
    box(name + ' doorway header', x, baseY + doorHeight, z + d / 2 + .12, doorWidth + .16, .16, .18, materials.yellow);
    box(name + ' west wall', x - w / 2, baseY, z, wall, h, d, material, true);
    if (!ruined) box(name + ' east wall', x + w / 2, baseY, z, wall, h, d, material, true);
    else {
      box(name + ' broken east pier north', x + w / 2, baseY, z - d * .32, wall, h * .72, d * .22, materials.concreteDark, true);
      box(name + ' broken east pier south', x + w / 2, baseY, z + d * .31, wall, h * .45, d * .18, materials.concreteDark, true);
    }
    if (!ruined) box(name + ' roof', x, baseY + h, z, w + .8, .45, d + .8, materials.roof);
    for (const offset of [-w * .25, w * .25]) {
      box(name + ' facade window frame', x + offset, baseY + h * .52, z + d / 2 + .29, 1.9, 1.45, .12, materials.steel);
      box(name + ' facade glass', x + offset, baseY + h * .52 + .12, z + d / 2 + .36, 1.45, 1.05, .04, materials.glass);
    }
    return { x, z, width: w, depth: d, height: h, ruined };
  };
  const trees = (label, cx, cz, count, spreadX, spreadZ, seed) => {
    let s = seed >>> 0;
    const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < count; i++) {
      const x = cx + (rand() - .5) * spreadX, z = cz + (rand() - .5) * spreadZ;
      if (Math.abs(x) < 13 && Math.abs(z) < 57) continue;
      if (Math.abs((x+39)/18)<1 && Math.abs((z-34)/17)<1) continue;
      if (Math.abs((x-39)/18)<1 && Math.abs((z+34)/17)<1) continue;
      const groundY=samplePoisonRiverTerrainHeight(x,z);
      const trunkH = 3.1 + rand() * 2.5;
      cylinder('PR forest ' + label + ' trunk', x, groundY, z, .38 + rand() * .3, trunkH, materials.bark, 8);
      for (let j = 0; j < 3; j++) {
        const crown = B.MeshBuilder.CreateSphere('PR forest ' + label + ' canopy', { diameter: 3.2 + rand() * 2.1, segments: mobile ? 5 : 7 }, scene);
        crown.position.set(x + (rand() - .5) * 1.4, groundY + trunkH + 1.2 + j * .72, z + (rand() - .5) * 1.4);
        crown.scaling.y = .72 + rand() * .35; crown.material = materials.grass; crown.isPickable = true;
      }
    }
  };
  // Real heightfield: the laboratory mesa and server basin are continuous terrain,
  // not floating concrete pads pasted over a flat ground plane.
  const terrain=B.MeshBuilder.CreateGround('PR terrain',{width:176,height:132,subdivisions:mobile?56:88,updatable:true},scene);
  const terrainPositions=terrain.getVerticesData(B.VertexBuffer.PositionKind);
  for(let i=0;i<terrainPositions.length;i+=3) terrainPositions[i+1]=samplePoisonRiverTerrainHeight(terrainPositions[i],terrainPositions[i+2]);
  const terrainNormals=new Float32Array(terrainPositions.length);
  B.VertexData.ComputeNormals(terrainPositions,terrain.getIndices(),terrainNormals);
  terrain.updateVerticesData(B.VertexBuffer.PositionKind,terrainPositions);
  terrain.updateVerticesData(B.VertexBuffer.NormalKind,terrainNormals);
  terrain.material=materials.ground;terrain.isPickable=true;terrain.refreshBoundingInfo(true);
  // Gravel service tracks follow the relief and no longer float across the two banks.
  conformingGround('PR west approach',-12.2,0,2.8,124,materials.sand,mobile?24:40,.055);
  conformingGround('PR east approach',12.2,0,2.8,124,materials.sand,mobile?24:40,.055);
  // River channel runs north-south; bridges and tunnel provide distinct routes.
  ground('PR toxic river bed', 0, 0, 18, 124, materials.concreteDark, -2.35);
  const water = ground('PR toxic river', 0, 0, 17.2, 124, materials.water, -.58);
  water.material.alpha = .84; water.material.transparencyMode = B.Material.MATERIAL_ALPHABLEND;
  const riverRim = mat('river bioluminescent rim', '#4ca88b', .35, .12);
  for (const z of [-60, -40, -20, 0, 20, 40, 60]) {
    box('PR river glow seam', 0, -.52, z, 17.4, .035, .12, materials.waterGlow);
    for (const side of [-1, 1]) box('PR river bank retaining edge', side * 9.3, -.25, z, .7, .55, .9, materials.concreteDark);
  }
  // Left-bank crossing: elevated steel bridge with open approaches and guard rails.
  box('PR left bridge deck', 0, .1, -44, 19.2, .48, 5.6, materials.steel, true);
  for (const z of [-46.55, -41.45]) box('PR left bridge rail', 0, .58, z, 19.2, .65, .16, materials.yellow);
  for (const x of [-7, 7]) for (const z of [-46, -42]) cylinder('PR bridge support', x, -2.3, z, .38, 2.5, materials.steel, 10);
  // Right-bank tunnel is a submerged concrete passage with a raised walkable floor.
  const tunnel = box('PR right tunnel shell', 0, -1.0, 43, 19.2, .38, 5.2, materials.concrete, true);
  tunnel.metadata = { crossing: 'underwater-tunnel', sealedInterior: false };
  for (const z of [40.45, 45.55]) box('PR tunnel side wall', 0, -3.15, z, 19.2, 2.53, .38, materials.concrete, true);
  box('PR right tunnel floor', 0, -3.15, 43, 18.6, .28, 4.6, materials.concrete, true);
  for (const x of [-7, 0, 7]) box('PR tunnel warning light', x, -1.05, 43, .7, .12, .12, materials.yellow);
  // Mid crossing: stacked freight containers form a narrow, high-risk jump line.
  box('PR container jump stack', -4.8, .35, 0, 5.2, 2.8, 5.5, materials.rust, true);
  box('PR jump container upper', 0, 3.2, 0, 5.2, 2.8, 5.5, materials.steel, true);
  box('PR jump container east', 4.8, .35, 0, 5.2, 2.8, 5.5, materials.rust, true);
  box('PR jump launch west', -8.5, .1, 0, 3.2, .7, 4.8, materials.yellow, true);
  box('PR jump landing east', 8.5, .1, 0, 3.2, .7, 4.8, materials.yellow, true);
  // Forests flank the whole play space, with open sightline gaps near the crossings.
  trees('west', -65, 0, 54, 46, 118, 1337);
  trees('east', 65, 0, 54, 46, 118, 7331);
  // Laboratory A: raised on the west bank, near CT approach elevation.
  ground('PR laboratory apron', -39, 34, 28, 25, materials.concrete, 5.22);
  building('PR laboratory main', -42, 35, 17, 13, 6.2, materials.lab, false, 5.2);
  for (const [x, z] of [[-53, 28], [-53, 35], [-53, 42], [-29, 29], [-29, 38]]) {
    cylinder('PR laboratory chemical tank', x, 5.2, z, 2.8, 4.5, materials.steel, 16);
    cylinder('PR laboratory tank cap', x, 9.7, z, 1.3, .35, materials.yellow, 16);
  }
  for (const [x, z] of [[-51, 47], [-47, 47], [-33, 47], [-29, 47]]) cylinder('PR laboratory chemical barrel', x, 5.2, z, .8, 1.2, materials.rust, 12);
  for (const x of [-54, -28]) box('PR laboratory pipe rack', x, 7.1, 35, .32, 3.8, 12, materials.yellow);
  // Server room B: depressed east-bank compound with data infrastructure and service van.
  ground('PR server lowland', 39, -34, 29, 26, materials.concreteDark, -1.35);
  building('PR server room main', 42, -35, 17, 13, 5.2, materials.server, false, -1.35);
  for (let i = 0; i < 6; i++) {
    box('PR server rack', 36 + (i % 3) * 3.1, -1.35, -38 + Math.floor(i / 3) * 5.1, 1.05, 3.5, 1.2, materials.server);
    for (let j = 0; j < 5; j++) box('PR server status LED', 35.48 + (i % 3) * 3.1, -.15 + j * .38, -38 + Math.floor(i / 3) * 5.1, .045, .07, .045, materials.waterGlow);
  }
  // Gazelle-style technical service van, deliberately recognizable by cab + cargo body.
  const vanGround=samplePoisonRiverTerrainHeight(25,-19);
  box('PR Gazelle service truck cargo body', 25, vanGround+.75, -19, 5.4, 2.7, 3.1, materials.truck);
  box('PR Gazelle service truck cab', 25, vanGround+.75, -22.2, 2.5, 2.35, 2.7, materials.truck);
  box('PR Gazelle windshield', 25, vanGround+1.55, -23.58, 2.0, 1.1, .04, materials.glass);
  for (const x of [23.2, 26.8]) for (const z of [-23, -17.2]) cylinder('PR Gazelle wheel', x, vanGround+.24, z, .88, .4, materials.black, 12).rotation.z = Math.PI / 2;
  // Two opposite-bank sniper nests, deliberately offset in elevation and cover profile.
  box('PR west sniper perch platform', -15, 7.7, -12, 7.5, .5, 8, materials.concrete, true);
  box('PR west sniper perch', -15, 8, -12, 5.8, 1.1, 5.8, materials.steel, true);
  box('PR east sniper perch platform', 15, 3.4, 13, 7.5, .5, 8, materials.concrete, true);
  box('PR east sniper perch', 15, 3.7, 13, 5.8, 1.1, 5.8, materials.rust, true);
  // Intact structures and damaged industrial shells on both approaches.
  building('PR ruined building west', -48, -28, 14, 12, 7.5, materials.brick, true);
  building('PR intact building east', 49, 27, 15, 13, 7, materials.plaster, false);
  building('PR ruined pump house east', 48, -3, 12, 10, 5.4, materials.concreteDark, true);
  building('PR intact guard house west', -48, 5, 12, 10, 5.2, materials.brick, false);
  // Industrial clutter, pipes, cable runs and cover objects.
  for (const [x, z] of [[-22, -28], [-25, -24], [22, 27], [26, 30]]) {
    cylinder('PR industrial drum', x, .02, z, 1.1, 1.35, materials.rust, 12);
    cylinder('PR drum lid', x, 1.37, z, .88, .12, materials.yellow, 12);
  }
  for (const side of [-1, 1]) {
    for (let z = -54; z <= 54; z += 12) {
      box('PR cable conduit', side * 24, .35, z, .18, .25, 12, materials.steel);
      box('PR pipe support', side * 24, .05, z, .5, .1, .5, materials.rust);
    }
  }
  // Bases at opposite ends. Their spawn aprons remain outside the objective compounds.
  conformingGround('PR T base apron',0,-59,24,12,materials.rust,mobile?8:12,.04);
  conformingGround('PR CT base apron',0,59,24,12,materials.lab,mobile?8:12,.04);
  for (const x of [-10, 10]) {
    box('PR T base barricade', x, samplePoisonRiverTerrainHeight(x,-59), -59, .5, 2.2, 10, materials.steel, true);
    box('PR CT base barricade', x, samplePoisonRiverTerrainHeight(x,59), 59, .5, 2.2, 10, materials.steel, true);
  }
  // Deterministic geometry markers help the next phase audit all routes and vertical bands.
  const markers = [
    ['PR route T to left bridge', -7, .1, -51], ['PR route left bridge to A', -15, 5.2, 20],
    ['PR route T to right tunnel', 7, .1, -50], ['PR route right tunnel to B', 17, -1.3, 20],
    ['PR route MID jump', 0, 3.2, 0], ['PR route CT to A', -25, 5.2, 51],
    ['PR route B to east sniper', 15, 3.4, 13]
  ];
  for (const [name, x, y, z] of markers) {
    const marker = B.MeshBuilder.CreateSphere(name, { diameter: .35, segments: 6 }, scene);
    marker.position.set(x, y, z); marker.material = materials.yellow; marker.isPickable = true;
  }
  const meshes = scene.meshes.slice(start);
  for (const mesh of meshes) {
    mesh.computeWorldMatrix(true);
    const floorSurface=/terrain|approach|apron|forest floor|river bed|toxic river|tunnel floor/i.test(mesh.name);
    if (floorSurface) mesh.receiveShadows=true;
    if (shadowGen && !mobile && !floorSurface && !/water|glow seam|status LED|route /i.test(mesh.name)) shadowGen.addShadowCaster(mesh);
  }
  scene.metadata = scene.metadata || {};
  scene.metadata.poisonRiver = POISON_RIVER_SPEC;
  return {
    ...validatePoisonRiverLayout(scene),
    terrainBands: { westHigh: samplePoisonRiverTerrainHeight(-39,34), eastLow: samplePoisonRiverTerrainHeight(39,-34), riverBed: -2.35 },
    forests: { west: 54, east: 54 },
    crossings: POISON_RIVER_SPEC.crossings.map(x => x.id),
    objectives: ['A laboratory', 'B server room'],
    prototype: true
  };
}
