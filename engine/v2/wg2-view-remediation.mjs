/**
 * WG2.1 — per-view local remediation.
 * The 30 positions/directions are user-approved inspection references and are immutable.
 * Each view ray targets the actual scene surface visible from that exact pose. On plain
 * masonry, a restrained stone relief frame is attached to the hit wall before static batching.
 */
export const WG2_SOURCE_REPORT = 'logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json';
export const WG2_GARAGE_Z_POSITIONS = Object.freeze([-34,-22,22,34]);

export const WG2_APPROVED_VIEWS = [
  {
    "id": 1,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-01.jpg",
    "x": 40.52,
    "z": 36.21,
    "dx": -0.398,
    "dz": 0.918,
    "yaw": -0.4088,
    "pitch": -0.1292
  },
  {
    "id": 2,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-02.jpg",
    "x": 41.24,
    "z": 7.92,
    "dx": 1,
    "dz": 0.027,
    "yaw": -4.7389,
    "pitch": -0.306
  },
  {
    "id": 3,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-03.jpg",
    "x": 43.47,
    "z": 24.95,
    "dx": -0.995,
    "dz": 0.102,
    "yaw": -7.7519,
    "pitch": 0.0197
  },
  {
    "id": 4,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-04.jpg",
    "x": 42,
    "z": 3.56,
    "dx": -0.936,
    "dz": -0.353,
    "yaw": -8.2144,
    "pitch": -0.1064
  },
  {
    "id": 5,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-05.jpg",
    "x": 40.76,
    "z": -24.47,
    "dx": -0.977,
    "dz": 0.215,
    "yaw": -7.6368,
    "pitch": 0.1022
  },
  {
    "id": 6,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-06.jpg",
    "x": 44.4,
    "z": -30.53,
    "dx": 0.55,
    "dz": -0.835,
    "yaw": -10.0069,
    "pitch": -0.267
  },
  {
    "id": 7,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-07.jpg",
    "x": 31.4,
    "z": -33.01,
    "dx": -0.388,
    "dz": -0.922,
    "yaw": -9.0262,
    "pitch": -0.0908
  },
  {
    "id": 8,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-08.jpg",
    "x": 29.02,
    "z": -24.17,
    "dx": 0.312,
    "dz": 0.95,
    "yaw": -5.9663,
    "pitch": -0.0511
  },
  {
    "id": 9,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-09.jpg",
    "x": 14.58,
    "z": -1.1,
    "dx": 0.5,
    "dz": -0.866,
    "yaw": -9.9489,
    "pitch": -0.2501
  },
  {
    "id": 10,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-10.jpg",
    "x": 33.67,
    "z": 22.16,
    "dx": -0.513,
    "dz": 0.859,
    "yaw": -6.8216,
    "pitch": -0.0428
  },
  {
    "id": 11,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-11.jpg",
    "x": 32.17,
    "z": 35.8,
    "dx": -0.724,
    "dz": -0.69,
    "yaw": -8.6151,
    "pitch": 0.0518
  },
  {
    "id": 12,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-12.jpg",
    "x": 1.05,
    "z": 7.21,
    "dx": 0.388,
    "dz": 0.922,
    "yaw": -12.1676,
    "pitch": -0.0166
  },
  {
    "id": 13,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-13.jpg",
    "x": 0.88,
    "z": 21.68,
    "dx": 0.99,
    "dz": -0.143,
    "yaw": -10.8519,
    "pitch": -0.0211
  },
  {
    "id": 14,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-14.jpg",
    "x": -0.33,
    "z": 32.95,
    "dx": -0.872,
    "dz": -0.489,
    "yaw": -14.6482,
    "pitch": 0.0086
  },
  {
    "id": 15,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-15.jpg",
    "x": -25.41,
    "z": 40.75,
    "dx": -0.796,
    "dz": -0.606,
    "yaw": -14.7878,
    "pitch": 0.0142
  },
  {
    "id": 16,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-16.jpg",
    "x": -43.14,
    "z": 30.05,
    "dx": -0.887,
    "dz": 0.461,
    "yaw": -13.6582,
    "pitch": -0.1762
  },
  {
    "id": 17,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-17.jpg",
    "x": -46.49,
    "z": 18.02,
    "dx": -0.987,
    "dz": -0.163,
    "yaw": -14.3007,
    "pitch": -0.1599
  },
  {
    "id": 18,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-18.jpg",
    "x": -49.85,
    "z": 5.75,
    "dx": 0.909,
    "dz": -0.418,
    "yaw": -16.8477,
    "pitch": -0.0186
  },
  {
    "id": 19,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-19.jpg",
    "x": -38.67,
    "z": -4.36,
    "dx": 0.925,
    "dz": 0.379,
    "yaw": -17.6674,
    "pitch": -0.0912
  },
  {
    "id": 20,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-20.jpg",
    "x": -43.03,
    "z": -12.6,
    "dx": -0.993,
    "dz": -0.115,
    "yaw": -14.2527,
    "pitch": -0.3582
  },
  {
    "id": 21,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-21.jpg",
    "x": -40.79,
    "z": -36.85,
    "dx": 0.599,
    "dz": -0.801,
    "yaw": -16.3499,
    "pitch": -0.0439
  },
  {
    "id": 22,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-22.jpg",
    "x": -5.97,
    "z": -37.73,
    "dx": -0.499,
    "dz": -0.867,
    "yaw": -15.1857,
    "pitch": -0.2104
  },
  {
    "id": 23,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-23.jpg",
    "x": 1.53,
    "z": -42,
    "dx": 0.902,
    "dz": 0.431,
    "yaw": -17.7244,
    "pitch": 0.0114
  },
  {
    "id": 24,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-24.jpg",
    "x": 3.59,
    "z": -23.75,
    "dx": -0.998,
    "dz": -0.057,
    "yaw": -20.4772,
    "pitch": 0.0674
  },
  {
    "id": 25,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-25.jpg",
    "x": -1.04,
    "z": -14.55,
    "dx": 1,
    "dz": -0.03,
    "yaw": -17.2484,
    "pitch": -0.1388
  },
  {
    "id": 26,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-26.jpg",
    "x": 1.88,
    "z": -4.87,
    "dx": -0.651,
    "dz": 0.759,
    "yaw": -19.5583,
    "pitch": -0.0777
  },
  {
    "id": 27,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-27.jpg",
    "x": -23.23,
    "z": 2.56,
    "dx": -0.206,
    "dz": -0.979,
    "yaw": -15.5008,
    "pitch": -0.1775
  },
  {
    "id": 28,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-28.jpg",
    "x": -25.21,
    "z": 17.16,
    "dx": -0.433,
    "dz": 0.901,
    "yaw": -13.0143,
    "pitch": -0.0179
  },
  {
    "id": 29,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-29.jpg",
    "x": 13.44,
    "z": 26.28,
    "dx": -0.896,
    "dz": -0.444,
    "yaw": -14.5975,
    "pitch": -0.0266
  },
  {
    "id": 30,
    "imagePath": "logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-30.jpg",
    "x": -23.91,
    "z": -19.38,
    "dx": -0.829,
    "dz": -0.559,
    "yaw": -14.7305,
    "pitch": -0.1585
  }
];

const WALL_TARGET = /(masonry pier|facade end pier|rear wall|side return|front wall|garage masonry shell|brick duplex)/i;
const NON_WALL = /(window|glass|door|opening|lintel|sill|shutter|porch|arch|roof|parapet|gutter|lamp|cable|tree|car|puddle|road|sidewalk|curb|drain|fence|sky|city|backdrop|spawn|advisory)/i;

export function applyWG2ViewRemediation(B, scene, addBox, materials) {
  const results = [];
  const placed = [];
  const trim = materials.trim;
  const canTarget = mesh => mesh && !mesh.isDisposed?.() && mesh.isEnabled?.() &&
    WALL_TARGET.test(mesh.name || '') && !NON_WALL.test(mesh.name || '') &&
    mesh.getTotalVertices?.() > 0;
  // The map's source meshes are deliberately non-pickable for gameplay. Temporarily
  // enable only eligible wall surfaces during this build-time audit, then restore them.
  const candidates = scene.meshes.filter(canTarget);
  const previousPickable = candidates.map(mesh => mesh.isPickable);
  for (const mesh of candidates) mesh.isPickable = true;
  for (const view of WG2_APPROVED_VIEWS) {
    const origin = new B.Vector3(view.x, 1.72, view.z);
    const direction = new B.Vector3(view.dx, 0, view.dz).normalize();
    const ray = new B.Ray(origin, direction, 34);
    const hit = scene.pickWithRay(ray, canTarget, false);
    if (!hit?.hit || !hit.pickedMesh || !hit.pickedPoint) {
      results.push({view:view.id,snapshot:view.imagePath,status:'no-wall-surface-hit'});
      continue;
    }
    const point = hit.pickedPoint;
    const normal = hit.getNormal?.(true);
    if (!normal || Math.abs(normal.y) > .28 || Math.max(Math.abs(normal.x),Math.abs(normal.z)) < .72) {
      results.push({view:view.id,snapshot:view.imagePath,status:'non-vertical-surface',mesh:hit.pickedMesh.name});
      continue;
    }
    const axisX = Math.abs(normal.x) > Math.abs(normal.z);
    const yaw = axisX ? Math.PI/2 : 0;
    const nx = normal.x * .075, nz = normal.z * .075;
    const tangentX = axisX ? 0 : 1;
    const tangentZ = axisX ? 1 : 0;
    const bounds = hit.pickedMesh.getBoundingInfo?.().boundingBox;
    const span = bounds?.extendSizeWorld;
    const tangentSpan = span ? (axisX ? span.z : span.x)*2 : 3.2;
    const wallHeight = span ? span.y*2 : 2.82;
    const reliefWidth = Math.min(2.18,tangentSpan*.72);
    const reliefHeight = Math.min(2.12,wallHeight*.76);
    if (reliefWidth < .82 || reliefHeight < 1.25) {
      results.push({view:view.id,snapshot:view.imagePath,status:'wall-panel-too-small',mesh:hit.pickedMesh.name});
      continue;
    }
    const minY = bounds?.minimumWorld?.y ?? 0;
    const maxY = bounds?.maximumWorld?.y ?? 7;
    const centerY = Math.max(minY+reliefHeight/2+.08,Math.min(maxY-reliefHeight/2-.08,point.y));
    const key = [Math.round(point.x*2)/2,Math.round(point.y*2)/2,Math.round(point.z*2)/2].join(':');
    if (placed.includes(key)) {
      results.push({view:view.id,snapshot:view.imagePath,status:'shared-surface-reviewed',mesh:hit.pickedMesh.name,anchor:{x:point.x,y:point.y,z:point.z}});
      continue;
    }
    placed.push(key);
    const at = (along,y) => ({
      x:point.x+nx+tangentX*along,
      y,
      z:point.z+nz+tangentZ*along
    });
    const halfWidth=reliefWidth/2,halfHeight=reliefHeight/2;
    const p1=at(-halfWidth+.07,centerY),p2=at(halfWidth-.07,centerY);
    const top=at(0,centerY+halfHeight-.07),bottom=at(0,centerY-halfHeight+.07);
    const tag='WG2.1 view '+String(view.id).padStart(2,'0')+' local masonry relief';
    // Fit the open relief to the hit wall bounds so narrow piers do not spill over openings.
    addBox(tag+' left stone pier',p1.x,p1.y,p1.z,.12,reliefHeight,.16,trim,false,true,yaw);
    addBox(tag+' right stone pier',p2.x,p2.y,p2.z,.12,reliefHeight,.16,trim,false,true,yaw);
    addBox(tag+' projecting lintel',top.x,top.y,top.z,reliefWidth,.12,.18,trim,false,true,yaw);
    addBox(tag+' projecting sill',bottom.x,bottom.y,bottom.z,reliefWidth,.12,.20,trim,false,true,yaw);
    results.push({view:view.id,snapshot:view.imagePath,status:'wall-relief-added',mesh:hit.pickedMesh.name,relief:{width:reliefWidth,height:reliefHeight},anchor:{x:point.x,y:point.y,z:point.z}});
  }
  for (let i=0;i<candidates.length;i++) candidates[i].isPickable=previousPickable[i];
  return {
    expectedViews:WG2_APPROVED_VIEWS.length,
    processedViews:results.length,
    wallReliefs:results.filter(x=>x.status==='wall-relief-added').length,
    sharedSurfaceViews:results.filter(x=>x.status==='shared-surface-reviewed').length,
    unresolvedViews:results.filter(x=>x.status!=='wall-relief-added'&&x.status!=='shared-surface-reviewed').map(x=>x.view),
    results
  };
}
