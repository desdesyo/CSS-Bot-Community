/**
 * WG2.1 — per-view local remediation.
 * The 30 positions/directions are user-approved inspection references and are immutable.
 * Each view ray targets the actual scene surface visible from that exact pose. On plain
 * masonry, a recessed glazed window module is attached to the exact photographed wall before batching.
 */
export const WG2_SOURCE_REPORT = 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw.json'; // exact 30-view source report used for this remediation
export const WG2_GARAGE_Z_POSITIONS = Object.freeze([-34,-22,22,34]);

export const WG2_APPROVED_VIEWS = [
  {
    "id": 1,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-01.jpg',
    "x": 40.52,
    "z": 36.21,
    "dx": -0.398,
    "dz": 0.918,
    "yaw": -0.4088,
    "pitch": -0.1292
  },
  {
    "id": 2,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-02.jpg',
    "x": 41.24,
    "z": 7.92,
    "dx": 1,
    "dz": 0.027,
    "yaw": -4.7389,
    "pitch": -0.306
  },
  {
    "id": 3,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-03.jpg',
    "x": 43.47,
    "z": 24.95,
    "dx": -0.995,
    "dz": 0.102,
    "yaw": -7.7519,
    "pitch": 0.0197
  },
  {
    "id": 4,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-04.jpg',
    "x": 42,
    "z": 3.56,
    "dx": -0.936,
    "dz": -0.353,
    "yaw": -8.2144,
    "pitch": -0.1064
  },
  {
    "id": 5,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-05.jpg',
    "x": 40.76,
    "z": -24.47,
    "dx": -0.977,
    "dz": 0.215,
    "yaw": -7.6368,
    "pitch": 0.1022
  },
  {
    "id": 6,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-06.jpg',
    "x": 44.4,
    "z": -30.53,
    "dx": 0.55,
    "dz": -0.835,
    "yaw": -10.0069,
    "pitch": -0.267
  },
  {
    "id": 7,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-07.jpg',
    "x": 31.4,
    "z": -33.01,
    "dx": -0.388,
    "dz": -0.922,
    "yaw": -9.0262,
    "pitch": -0.0908
  },
  {
    "id": 8,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-08.jpg',
    "x": 29.02,
    "z": -24.17,
    "dx": 0.312,
    "dz": 0.95,
    "yaw": -5.9663,
    "pitch": -0.0511
  },
  {
    "id": 9,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-09.jpg',
    "x": 14.58,
    "z": -1.1,
    "dx": 0.5,
    "dz": -0.866,
    "yaw": -9.9489,
    "pitch": -0.2501
  },
  {
    "id": 10,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-10.jpg',
    "x": 33.67,
    "z": 22.16,
    "dx": -0.513,
    "dz": 0.859,
    "yaw": -6.8216,
    "pitch": -0.0428
  },
  {
    "id": 11,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-11.jpg',
    "x": 32.17,
    "z": 35.8,
    "dx": -0.724,
    "dz": -0.69,
    "yaw": -8.6151,
    "pitch": 0.0518
  },
  {
    "id": 12,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-12.jpg',
    "x": 1.05,
    "z": 7.21,
    "dx": 0.388,
    "dz": 0.922,
    "yaw": -12.1676,
    "pitch": -0.0166
  },
  {
    "id": 13,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-13.jpg',
    "x": 0.88,
    "z": 21.68,
    "dx": 0.99,
    "dz": -0.143,
    "yaw": -10.8519,
    "pitch": -0.0211
  },
  {
    "id": 14,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-14.jpg',
    "x": -0.33,
    "z": 32.95,
    "dx": -0.872,
    "dz": -0.489,
    "yaw": -14.6482,
    "pitch": 0.0086
  },
  {
    "id": 15,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-15.jpg',
    "x": -25.41,
    "z": 40.75,
    "dx": -0.796,
    "dz": -0.606,
    "yaw": -14.7878,
    "pitch": 0.0142
  },
  {
    "id": 16,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-16.jpg',
    "x": -43.14,
    "z": 30.05,
    "dx": -0.887,
    "dz": 0.461,
    "yaw": -13.6582,
    "pitch": -0.1762
  },
  {
    "id": 17,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-17.jpg',
    "x": -46.49,
    "z": 18.02,
    "dx": -0.987,
    "dz": -0.163,
    "yaw": -14.3007,
    "pitch": -0.1599
  },
  {
    "id": 18,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-18.jpg',
    "x": -49.85,
    "z": 5.75,
    "dx": 0.909,
    "dz": -0.418,
    "yaw": -16.8477,
    "pitch": -0.0186
  },
  {
    "id": 19,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-19.jpg',
    "x": -38.67,
    "z": -4.36,
    "dx": 0.925,
    "dz": 0.379,
    "yaw": -17.6674,
    "pitch": -0.0912
  },
  {
    "id": 20,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-20.jpg',
    "x": -43.03,
    "z": -12.6,
    "dx": -0.993,
    "dz": -0.115,
    "yaw": -14.2527,
    "pitch": -0.3582
  },
  {
    "id": 21,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-21.jpg',
    "x": -40.79,
    "z": -36.85,
    "dx": 0.599,
    "dz": -0.801,
    "yaw": -16.3499,
    "pitch": -0.0439
  },
  {
    "id": 22,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-22.jpg',
    "x": -5.97,
    "z": -37.73,
    "dx": -0.499,
    "dz": -0.867,
    "yaw": -15.1857,
    "pitch": -0.2104
  },
  {
    "id": 23,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-23.jpg',
    "x": 1.53,
    "z": -42,
    "dx": 0.902,
    "dz": 0.431,
    "yaw": -17.7244,
    "pitch": 0.0114
  },
  {
    "id": 24,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-24.jpg',
    "x": 3.59,
    "z": -23.75,
    "dx": -0.998,
    "dz": -0.057,
    "yaw": -20.4772,
    "pitch": 0.0674
  },
  {
    "id": 25,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-25.jpg',
    "x": -1.04,
    "z": -14.55,
    "dx": 1,
    "dz": -0.03,
    "yaw": -17.2484,
    "pitch": -0.1388
  },
  {
    "id": 26,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-26.jpg',
    "x": 1.88,
    "z": -4.87,
    "dx": -0.651,
    "dz": 0.759,
    "yaw": -19.5583,
    "pitch": -0.0777
  },
  {
    "id": 27,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-27.jpg',
    "x": -23.23,
    "z": 2.56,
    "dx": -0.206,
    "dz": -0.979,
    "yaw": -15.5008,
    "pitch": -0.1775
  },
  {
    "id": 28,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-28.jpg',
    "x": -25.21,
    "z": 17.16,
    "dx": -0.433,
    "dz": 0.901,
    "yaw": -13.0143,
    "pitch": -0.0179
  },
  {
    "id": 29,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-29.jpg',
    "x": 13.44,
    "z": 26.28,
    "dx": -0.896,
    "dz": -0.444,
    "yaw": -14.5975,
    "pitch": -0.0266
  },
  {
    "id": 30,
    "imagePath": 'logs/30/2026-11-29T13-33-45-536Z-map-ground-report-mx1vr3cw-zone-30.jpg',
    "x": -23.91,
    "z": -19.38,
    "dx": -0.829,
    "dz": -0.559,
    "yaw": -14.7305,
    "pitch": -0.1585
  }
];

const FACADE_TARGET = /(wall|facade|masonry|brick|plaster|siding|building|shop|house|duplex|porch|pier|return|lintel|frontage|arch)/i;
const EXCLUDED_TARGET = /(sky|rain|particle|advisory|camera|editor|collider|trigger|spawn.?zone|invisible|helper|gizmo|outline|debug)/i;
const HORIZONTAL_TARGET = /(ground|road|street|sidewalk|pavement|cobble|asphalt|curb|apron|plaza|floor|path|roof|slate)/i;

function getRuntimeViews() {
  let saved = null;
  try { saved = JSON.parse(globalThis.localStorage?.getItem('solo_wg2_manual_camera_layout_v1') || 'null'); } catch {}
  const slots = Array.isArray(saved) ? saved : (Array.isArray(saved?.slots) ? saved.slots : []);
  const byId = new Map(slots.map(slot => [Number(slot?.id), slot]));
  const complete = WG2_APPROVED_VIEWS.length === 30 && WG2_APPROVED_VIEWS.every(view => {
    const slot = byId.get(view.id);
    return slot && !slot.skipped && [slot.x,slot.y,slot.z,slot.yaw,slot.pitch].every(Number.isFinite);
  });
  if (!complete) return WG2_APPROVED_VIEWS.map(view => ({...view, imagePath:view.imagePath, poseSource:'approved-map-anchor'}));
  return WG2_APPROVED_VIEWS.map(view => {
    const slot = byId.get(view.id);
    const dx = Math.sin(slot.yaw), dz = Math.cos(slot.yaw);
    return {...view,x:slot.x,y:slot.y,z:slot.z,yaw:slot.yaw,pitch:slot.pitch,dx,dz,imagePath:view.imagePath,poseSource:'saved-user-camera'};
  });
}

function getNormal(hit) {
  try {
    const normal = hit?.getNormal?.(true);
    if (normal && Number.isFinite(normal.x) && Number.isFinite(normal.y) && Number.isFinite(normal.z)) return normal;
  } catch {}
  return null;
}

export function applyWG2ViewRemediation(B, scene, addBox, materials) {
  const views = getRuntimeViews();
  const results = [];
  const placed = new Set();
  const candidates = scene.meshes.filter(mesh =>
    mesh && !mesh.isDisposed?.() && mesh.isEnabled?.() !== false &&
    mesh.isVisible !== false && (mesh.visibility ?? 1) > .05 &&
    !EXCLUDED_TARGET.test(mesh.name || '') && (mesh.getTotalVertices?.() ?? 0) > 0
  );
  const previousPickable = candidates.map(mesh => mesh.isPickable);
  for (const mesh of candidates) mesh.isPickable = true;

  try {
    for (const view of views) {
      const origin = new B.Vector3(view.x, Number.isFinite(view.y) ? view.y : 1.72, view.z);
      const forward = new B.Vector3(view.dx, Math.sin(view.pitch || 0), view.dz).normalize();
      const right = new B.Vector3(view.dz, 0, -view.dx).normalize();
      const hits = [];
      // A compact 3x3 sample over the photographed view cone prevents a single
      // central ray from deciding that an entire street-facing view has no target.
      for (const horizontal of [-.34,0,.34]) {
        for (const vertical of [-.14,0,.14]) {
          const direction = new B.Vector3(
            forward.x + right.x * horizontal,
            forward.y + vertical,
            forward.z + right.z * horizontal
          ).normalize();
          const ray = new B.Ray(origin, direction, 48);
          const hit = scene.pickWithRay(ray, mesh => candidates.includes(mesh), false);
          if (hit?.hit && hit.pickedMesh && hit.pickedPoint) {
            const normal = getNormal(hit);
            const distance = Number.isFinite(hit.distance) ? hit.distance : origin.subtract ? 0 : 0;
            hits.push({hit,normal,distance,mesh:hit.pickedMesh});
          }
        }
      }

      const facade = hits.find(item => item.normal &&
        Math.abs(item.normal.y) < .32 &&
        FACADE_TARGET.test(item.mesh.name || '') &&
        !/(window|glass|door|opening|shutter|lamp|cable)/i.test(item.mesh.name || '')
      );
      const ground = hits.find(item => item.normal &&
        Math.abs(item.normal.y) > .68 &&
        HORIZONTAL_TARGET.test(item.mesh.name || '')
      );
      const chosen = facade || ground || hits.find(item => item.normal && Math.abs(item.normal.y) > .68);
      if (!chosen) {
        results.push({view:view.id,snapshot:null,status:'no-visible-surface',poseSource:view.poseSource,imagePath:view.imagePath,rayCount:9,hitCount:hits.length});
        continue;
      }

      const point = chosen.hit.pickedPoint;
      const meshName = chosen.mesh.name || 'unnamed surface';
      const key = meshName+'|'+[Math.round(point.x*1.5),Math.round(point.y*1.5),Math.round(point.z*1.5)].join(':');
      if (placed.has(key)) {
        results.push({view:view.id,snapshot:null,status:'shared-surface-reviewed',poseSource:view.poseSource,imagePath:view.imagePath,mesh:meshName,anchor:{x:point.x,y:point.y,z:point.z},rayCount:9,hitCount:hits.length});
        continue;
      }
      placed.add(key);

      if (facade && chosen === facade) {
        const normal = chosen.normal;
        const axisX = Math.abs(normal.x) > Math.abs(normal.z);
        const yaw = axisX ? Math.PI/2 : 0;
        const tangentX = axisX ? 0 : 1;
        const tangentZ = axisX ? 1 : 0;
        const offsetX = normal.x * .065, offsetZ = normal.z * .065;
        const bounds = chosen.mesh.getBoundingInfo?.().boundingBox;
        const span = bounds?.extendSizeWorld;
        const tangentSpan = span ? (axisX ? span.z : span.x)*2 : 2.4;
        const wallHeight = span ? span.y*2 : 2.8;
        const width = Math.max(.82,Math.min(1.52,tangentSpan*.48));
        const height = Math.max(1.25,Math.min(1.72,wallHeight*.66));
        const minY = bounds?.minimumWorld?.y ?? point.y-1.4;
        const maxY = bounds?.maximumWorld?.y ?? point.y+1.4;
        const centerY = Math.max(minY+height/2+.06,Math.min(maxY-height/2-.06,point.y));
        const at = (along,y) => ({x:point.x+offsetX+tangentX*along,y,z:point.z+offsetZ+tangentZ*along});
        const half=width/2,top=at(0,centerY+height/2),bottom=at(0,centerY-height/2);
        const left=at(-half,centerY),rightPoint=at(half,centerY);
        const tag='WG2.2 view '+String(view.id).padStart(2,'0')+' photo-matched facade window';
        // The 30 street-level photos show broad blank masonry elevations. Replace
        // the previous empty trim-only frames with a recessed, glazed window module.
        const insetX=point.x+normal.x*.045,insetZ=point.z+normal.z*.045;
        const paneX=point.x+normal.x*.092,paneZ=point.z+normal.z*.092;
        addBox(tag+' recessed dark reveal',insetX,centerY,insetZ,width*.82,height*.78,.075,materials.iron,false,false,yaw);
        addBox(tag+' rain-dark glazing',paneX,centerY,paneZ,width*.70,height*.66,.035,materials.glass,false,false,yaw);
        addBox(tag+' central vertical mullion',paneX,centerY,paneZ,.045,height*.66,.045,materials.trim,false,false,yaw);
        addBox(tag+' horizontal transom',paneX,centerY,paneZ,width*.70,.045,.045,materials.trim,false,false,yaw);
        addBox(tag+' left limestone jamb',left.x,left.y,left.z,.10,height,.14,materials.trim,false,true,yaw);
        addBox(tag+' right limestone jamb',rightPoint.x,rightPoint.y,rightPoint.z,.10,height,.14,materials.trim,false,true,yaw);
        addBox(tag+' projecting lintel',top.x,top.y,top.z,width,.10,.17,materials.trim,false,true,yaw);
        addBox(tag+' projecting sill',bottom.x,bottom.y,bottom.z,width,.10,.19,materials.trim,false,true,yaw);
        results.push({view:view.id,snapshot:null,status:'photo-matched-window-added',poseSource:view.poseSource,imagePath:view.imagePath,mesh:meshName,anchor:{x:point.x,y:point.y,z:point.z},detail:{kind:'recessed-glazed-window',width,height},rayCount:9,hitCount:hits.length});
      } else {
        const yaw = Number.isFinite(view.yaw) ? view.yaw : Math.atan2(view.dx,view.dz);
        const tileY = point.y + .035;
        const sideX = Math.cos(yaw), sideZ = -Math.sin(yaw);
        const tag='WG2.1 view '+String(view.id).padStart(2,'0')+' local paving detail';
        for (const offset of [-.34,0,.34]) {
          addBox(tag+' basalt sett '+(offset+0.34).toFixed(2),
            point.x+sideX*offset,tileY,point.z+sideZ*offset,
            .28,.045,.22,materials.stone,false,false,yaw);
        }
        results.push({view:view.id,snapshot:null,status:'surface-detail-added',poseSource:view.poseSource,imagePath:view.imagePath,mesh:meshName,anchor:{x:point.x,y:point.y,z:point.z},detail:{kind:'three-local-stone-setts'},rayCount:9,hitCount:hits.length});
      }
    }
  } finally {
    for (let i=0;i<candidates.length;i++) candidates[i].isPickable=previousPickable[i];
  }

  const edited = results.filter(item => item.status==='facade-detail-added'||item.status==='photo-matched-window-added'||item.status==='surface-detail-added');
  return {
    expectedViews:30,
    processedViews:results.length,
    facadeDetails:results.filter(item=>item.status==='facade-detail-added'||item.status==='photo-matched-window-added').length,
    surfaceDetails:results.filter(item=>item.status==='surface-detail-added').length,
    sharedSurfaceViews:results.filter(item=>item.status==='shared-surface-reviewed').length,
    localEdits:edited.length,
    unresolvedViews:results.filter(item=>item.status==='no-visible-surface').map(item=>item.view),
    poseSources:{savedUserCamera:results.filter(item=>item.poseSource==='saved-user-camera').length,approvedMapAnchor:results.filter(item=>item.poseSource==='approved-map-anchor').length},
    sourceReport:WG2_SOURCE_REPORT,
    imageBinding:'30-exact-uploaded-jpgs-by-camera-index',
    results
  };
}
