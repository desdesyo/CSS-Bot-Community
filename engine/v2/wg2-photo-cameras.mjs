/**
 * Immutable player-approved WG2 inspection cameras.
 * Coordinates/directions are copied from the 2026-11-29 30-view source report.
 * This manifest is for camera navigation and visual QA only: it creates no meshes,
 * performs no raycasts, and never draws markers on the minimap.
 */
export const WG2_APPROVED_PHOTO_REPORT = 'logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q.json';
export const WG2_APPROVED_VIEWS = Object.freeze([
  [1,40.52,36.21,-0.398,0.918,-0.4088,-0.1292],
  [2,41.24,7.92,1,0.027,-4.7389,-0.306],
  [3,43.47,24.95,-0.995,0.102,-7.7519,0.0197],
  [4,42,3.56,-0.936,-0.353,-8.2144,-0.1064],
  [5,40.76,-24.47,-0.977,0.215,-7.6368,0.1022],
  [6,44.4,-30.53,0.55,-0.835,-10.0069,-0.267],
  [7,31.4,-33.01,-0.388,-0.922,-9.0262,-0.0908],
  [8,29.02,-24.17,0.312,0.95,-5.9663,-0.0511],
  [9,14.58,-1.1,0.5,-0.866,-9.9489,-0.2501],
  [10,33.67,22.16,-0.513,0.859,-6.8216,-0.0428],
  [11,32.17,35.8,-0.724,-0.69,-8.6151,0.0518],
  [12,1.05,7.21,0.388,0.922,-12.1676,-0.0166],
  [13,0.88,21.68,0.99,-0.143,-10.8519,-0.0211],
  [14,-0.33,32.95,-0.872,-0.489,-14.6482,0.0086],
  [15,-25.41,40.75,-0.796,-0.606,-14.7878,0.0142],
  [16,-43.14,30.05,-0.887,0.461,-13.6582,-0.1762],
  [17,-46.49,18.02,-0.987,-0.163,-14.3007,-0.1599],
  [18,-49.85,5.75,0.909,-0.418,-16.8477,-0.0186],
  [19,-38.67,-4.36,0.925,0.379,-17.6674,-0.0912],
  [20,-43.03,-12.6,-0.993,-0.115,-14.2527,-0.3582],
  [21,-40.79,-36.85,0.599,-0.801,-16.3499,-0.0439],
  [22,-5.97,-37.73,-0.499,-0.867,-15.1857,-0.2104],
  [23,1.53,-42,0.902,0.431,-17.7244,0.0114],
  [24,3.59,-23.75,-0.998,-0.057,-20.4772,0.0674],
  [25,-1.04,-14.55,1,-0.03,-17.2484,-0.1388],
  [26,1.88,-4.87,-0.651,0.759,-19.5583,-0.0777],
  [27,-23.23,2.56,-0.206,-0.979,-15.5008,-0.1775],
  [28,-25.21,17.16,-0.433,0.901,-13.0143,-0.0179],
  [29,13.44,26.28,-0.896,-0.444,-14.5975,-0.0266],
  [30,-23.91,-19.38,-0.829,-0.559,-14.7305,-0.1585]
].map(([id,x,z,dx,dz,yaw,pitch])=>Object.freeze({id,x,y:1.72,z,dx,dz,yaw,pitch,imagePath:'logs/30/2026-11-29T12-10-30-637Z-map-ground-report-mx1ss19q-zone-'+String(id).padStart(2,'0')+'.jpg'})));

export function getWG2ApprovedView(id) {
  return WG2_APPROVED_VIEWS.find(view=>view.id===Number(id)) || null;
}

export function applyWG2ApprovedView(camera,id) {
  const view=getWG2ApprovedView(id);
  if(!camera||!view)return false;
  camera.position.set(view.x,view.y,view.z);
  camera.rotation.set(view.pitch,view.yaw,0);
  camera.computeWorldMatrix?.(true);
  return true;
}
