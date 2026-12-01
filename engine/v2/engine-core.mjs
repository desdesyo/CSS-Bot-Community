export function adaptiveScale(p95, current, isMobile = false) {
  const target = isMobile ? 33.3 : 16.7;
  const min = isMobile ? 0.86 : 0.82;
  const max = isMobile ? 1.0 : 1.35;
  if (!Number.isFinite(p95) || p95 <= 0) return Math.max(min, Math.min(max, current));
  if (p95 > target * 1.18) return Math.max(min, current - 0.06);
  if (p95 < target * 0.78) return Math.min(max, current + 0.025);
  return Math.max(min, Math.min(max, current));
}
export function advancePatrolIndex(index, length) {
  if (!Number.isInteger(length) || length <= 0) return 0;
  return ((Math.trunc(index) + 1) % length + length) % length;
}

export function configureBotVisuals(meshes = [], hitboxes = [], enabled = false) {
  const hitboxSet = new Set(hitboxes.filter(Boolean));
  let visible = 0, hidden = 0;
  for (const mesh of meshes || []) {
    if (!mesh) continue;
    if (hitboxSet.has(mesh)) {
      // Invisible hitboxes remain enabled and pickable for bullets/collision.
      mesh.isVisible = true;
      mesh.visibility = 0;
      continue;
    }
    mesh.isVisible = !!enabled;
    mesh.visibility = enabled ? 1 : 0;
    if (!enabled) {
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      hidden++;
    } else visible++;
  }
  return { visible, hidden };
}

export function selectNextLivingBot(bots, currentId = null, direction = 1) {
  const roster = (bots || []).slice().sort((a,b)=>a.id-b.id);
  if (!roster.length) return null;
  const step = direction < 0 ? -1 : 1;
  const current = roster.findIndex(bot=>bot.id===currentId);
  const start = current < 0 ? (step > 0 ? -1 : 0) : current;
  for (let offset=1; offset<=roster.length; offset++) {
    const candidate=roster[(start+step*offset+roster.length*2)%roster.length];
    if (candidate?.alive) return candidate;
  }
  return null;
}

/** Spatial hash for static collision boxes; queries only cells touched by a movement/ray. */
export function buildCollisionSpatialIndex(colliders = [], cellSize = 8) {
  const cells = new Map();
  const cell = value => Math.floor(value / cellSize);
  for (const box of colliders) {
    const minX=cell(box.minX),maxX=cell(box.maxX),minZ=cell(box.minZ),maxZ=cell(box.maxZ);
    for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
      const key=x+','+z;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(box);
    }
  }
  return {kind:'solo-collision-index-v1',cellSize,cells};
}

export function queryCollisionSpatialIndex(index, minX, maxX, minZ, maxZ) {
  if(index?.kind!=='solo-collision-index-v1')return [];
  const result=new Set(),size=index.cellSize;
  for(let z=Math.floor(minZ/size);z<=Math.floor(maxZ/size);z++){
    for(let x=Math.floor(minX/size);x<=Math.floor(maxX/size);x++){
      for(const box of index.cells.get(x+','+z)||[])result.add(box);
    }
  }
  return [...result].filter(b=>b.maxX>=minX&&b.minX<=maxX&&b.maxZ>=minZ&&b.minZ<=maxZ);
}

export function moveToward(position, target, speed, dt) {
  const dx = target.x - position.x, dz = target.z - position.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.001) return { x: position.x, z: position.z, arrived: true };
  const step = Math.min(distance, Math.max(0, speed) * Math.max(0, dt));
  return { x: position.x + dx / distance * step, z: position.z + dz / distance * step, arrived: distance <= step };
}
export const TEAM_SPAWNS = Object.freeze({
  // Six compact, mirrored landing positions. CT deploys beside the bombsite;
  // T deploys at the far end of the district and must cross the map.
  T: Object.freeze([[-6,-35],[-3,-37],[0,-35],[3,-37],[6,-35],[0,-40]]),
  CT: Object.freeze([[-8,38],[-4,38],[0,39],[4,38],[8,38],[0,36]])
});
export const BOMB_SITE = Object.freeze({x:0,z:23});
export function getPlayerSpawn(playerTeam = 'CT') {
  if (playerTeam !== 'CT' && playerTeam !== 'T') throw new Error('playerTeam must be CT or T');
  const [x,z] = TEAM_SPAWNS[playerTeam][5];
  return {x,z};
}
export function createTeamRoster(playerTeam = 'CT') {
  if (playerTeam !== 'CT' && playerTeam !== 'T') throw new Error('playerTeam must be CT or T');
  // The player occupies the sixth slot of their faction's landing formation.
  // "enemy"/"ally" remain relative to the player for combat logic.
  const enemyTeam = playerTeam === 'CT' ? 'T' : 'CT';
  const enemy = TEAM_SPAWNS[enemyTeam].map(([x,z],i)=>[i+1,'enemy',x,z]);
  const ally = TEAM_SPAWNS[playerTeam].slice(0,5).map(([x,z],i)=>[i+7,'ally',x,z]);
  return [...enemy,...ally];
}


/** Aim assist prefers the closest enemy near the crosshair, not a farther target
 * that happens to be a fraction of a degree more centered. */
export function aimCandidateScore(angleRadians, distance) {
  if (!Number.isFinite(angleRadians) || !Number.isFinite(distance) || angleRadians < 0 || distance < 0) return Infinity;
  return angleRadians + distance * 0.0045;
}

export function cameraRelativeMovement(yaw, forward, strafe) {
  return {
    x: Math.sin(yaw) * forward + Math.cos(yaw) * strafe,
    z: Math.cos(yaw) * forward - Math.sin(yaw) * strafe
  };
}

/** Return a fresh score record with exactly one point awarded to the round winner. */
export function incrementTeamScore(scores, winnerTeam) {
  if (winnerTeam !== 'T' && winnerTeam !== 'CT') throw new Error('winnerTeam must be T or CT');
  return {
    T: Math.max(0, Number(scores?.T) || 0) + (winnerTeam === 'T' ? 1 : 0),
    CT: Math.max(0, Number(scores?.CT) || 0) + (winnerTeam === 'CT' ? 1 : 0)
  };
}

/** Canvas minimap arrows start pointing up; world +Z projects down the map. */
export function minimapArrowCanvasAngle(forward) {
  const x=Number.isFinite(forward?.x)?forward.x:0;
  const z=Number.isFinite(forward?.z)?forward.z:0;
  if(Math.hypot(x,z)<1e-5)return 0;
  return Math.atan2(x,-z);
}


/** Swept circular player-vs-AABB collision with axis sliding. */
export function moveWithAabbCollisions(position, movement, colliders = [], radius = 0.36, playerHeight = 1.72, maxStep = 0.10, spatialIndex = null) {
  const dx = Number.isFinite(movement.x) ? movement.x : 0;
  const dz = Number.isFinite(movement.z) ? movement.z : 0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / Math.max(0.02, maxStep)));
  const stepX = dx / steps, stepZ = dz / steps;
  let x = position.x, z = position.z, blockedX = false, blockedZ = false;
  const blockedBy = new Set();
  const nearbyAt = (px,pz) => spatialIndex?.kind === 'solo-collision-index-v1'
    ? queryCollisionSpatialIndex(spatialIndex,px-radius,px+radius,pz-radius,pz+radius)
    : colliders;
  const verticallyOverlaps = box =>
    box.maxY > position.y-playerHeight+0.04 && box.minY < position.y-0.04;
  const penetrationAt = (px,pz,box) => {
    const inside=px>=box.minX&&px<=box.maxX&&pz>=box.minZ&&pz<=box.maxZ;
    if(inside){
      return Math.max(0,Math.min(px-(box.minX-radius),(box.maxX+radius)-px,
        pz-(box.minZ-radius),(box.maxZ+radius)-pz));
    }
    const nearestX=Math.max(box.minX,Math.min(px,box.maxX));
    const nearestZ=Math.max(box.minZ,Math.min(pz,box.maxZ));
    return Math.max(0,radius-Math.hypot(px-nearestX,pz-nearestZ));
  };
  // Recover from a stale spawn/map mismatch: allow only moves that reduce overlap
  // with every collider already intersecting the player at the start of this step.
  const initialOverlaps=new Map();
  for(const box of nearbyAt(position.x,position.z)){
    if(!verticallyOverlaps(box))continue;
    const depth=penetrationAt(position.x,position.z,box);
    if(depth>0)initialOverlaps.set(box,depth);
  }
  const collides = (px, pz) => {
    let escaping=false;
    for(const [box,initialDepth] of initialOverlaps){
      const depth=verticallyOverlaps(box)?penetrationAt(px,pz,box):0;
      if(depth>initialDepth+1e-6){
        blockedBy.add(box.name||'unnamed-collider');
        return true;
      }
      if(depth<initialDepth-1e-6)escaping=true;
    }
    for(const box of nearbyAt(px,pz)){
      if(!verticallyOverlaps(box)||initialOverlaps.has(box))continue;
      if(penetrationAt(px,pz,box)>0){
        blockedBy.add(box.name||'unnamed-collider');
        return true;
      }
    }
    if(initialOverlaps.size&&!escaping)return true;
    return false;
  };
  for (let i = 0; i < steps; i++) {
    const nextX = x + stepX;
    if (!collides(nextX, z)) x = nextX;
    else blockedX = true;
    const nextZ = z + stepZ;
    if (!collides(x, nextZ)) z = nextZ;
    else blockedZ = true;
  }
  return { x, z, blockedX, blockedZ, blockedBy: [...blockedBy] };
}


/** Select the first spawn point that does not overlap a standing player's collision circle. */
export function findSafePlayerSpawn(candidates, colliders = [], radius = 0.36, playerHeight = 1.72, footY = 0) {
  const clear = (point) => {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return false;
    for (const box of colliders) {
      if (box.maxY <= footY + 0.04 || box.minY >= footY + playerHeight - 0.04) continue;
      const nx = Math.max(box.minX, Math.min(point.x, box.maxX));
      const nz = Math.max(box.minZ, Math.min(point.z, box.maxZ));
      const dx = point.x - nx, dz = point.z - nz;
      if (dx * dx + dz * dz < radius * radius) return false;
    }
    return true;
  };
  for (const point of candidates || []) if (clear(point)) return { x: point.x, z: point.z };
  return null;
}


/** Precompute static walkability once; AI path searches then avoid rescanning hundreds of colliders. */
export function buildNavigationGrid(colliders = [], radius = 0.42, cellSize = 1.5, options = {}) {
  const minX=Number.isFinite(options.minX)?options.minX:-53;
  const minZ=Number.isFinite(options.minZ)?options.minZ:-42;
  const maxX=Number.isFinite(options.maxX)?options.maxX:53;
  const maxZ=Number.isFinite(options.maxZ)?options.maxZ:42;
  const groundHeightAt=typeof options.groundHeightAt==='function'?options.groundHeightAt:()=>0;
  const isWalkableAt=typeof options.isWalkableAt==='function'?options.isWalkableAt:()=>true;
  const width=Math.ceil((maxX-minX)/cellSize),height=Math.ceil((maxZ-minZ)/cellSize);
  const walkable=new Uint8Array(width*height);
  for(let z=0;z<height;z++)for(let x=0;x<width;x++){
    const px=minX+x*cellSize,pz=minZ+z*cellSize,footY=groundHeightAt(px,pz);let clear=isWalkableAt(px,pz,footY);
    for(const b of colliders){
      if(b.maxY<=footY+0.04||b.minY>=footY+1.68)continue;
      const nx=Math.max(b.minX,Math.min(px,b.maxX)),nz=Math.max(b.minZ,Math.min(pz,b.maxZ));
      const dx=px-nx,dz=pz-nz;
      if(dx*dx+dz*dz<(radius+0.10)*(radius+0.10)){clear=false;break;}
    }
    walkable[z*width+x]=clear?1:0;
  }
  return {kind:'solo-nav-grid-v1',minX,minZ,maxX,maxZ,width,height,cellSize,walkable,jumpLinks:Array.isArray(options.jumpLinks)?options.jumpLinks:[]};
}

/** A* navigation over a cached static walkability grid. */
export function findPathAStar(start, target, colliders = [], radius = 0.42, cellSize = 1.5) {
  const grid=colliders?.kind==='solo-nav-grid-v1'?colliders:null;
  const minX=grid?.minX??-53,minZ=grid?.minZ??-42;
  const width=grid?.width??Math.ceil(106/cellSize),height=grid?.height??Math.ceil(84/cellSize);
  const step=grid?.cellSize??cellSize,walkable=grid?.walkable;
  const toCell=p=>({x:Math.max(0,Math.min(width-1,Math.round((p.x-minX)/step))),z:Math.max(0,Math.min(height-1,Math.round((p.z-minZ)/step)))});
  const toWorld=c=>({x:minX+c.x*step,z:minZ+c.z*step});
  const key=(x,z)=>x+","+z,startCell=toCell(start),goal=toCell(target);
  const blocked=(x,z)=>{
    if(x<0||z<0||x>=width||z>=height)return true;
    if(walkable)return walkable[z*width+x]===0;
    const p=toWorld({x,z});
    for(const b of colliders){
      if(b.maxY<=0.04||b.minY>=1.68)continue;
      const nx=Math.max(b.minX,Math.min(p.x,b.maxX)),nz=Math.max(b.minZ,Math.min(p.z,b.maxZ));
      const dx=p.x-nx,dz=p.z-nz;
      if(dx*dx+dz*dz<(radius+0.10)*(radius+0.10))return true;
    }
    return false;
  };
  if(blocked(startCell.x,startCell.z))return [];
  if(blocked(goal.x,goal.z))return [];
  const startKey=key(startCell.x,startCell.z),goalKey=key(goal.x,goal.z);
  if(startKey===goalKey)return [target];
  const open=[];
  const push=node=>{let i=open.length;open.push(node);while(i>0){const p=(i-1)>>1;if(open[p].f<=node.f)break;open[i]=open[p];i=p;}open[i]=node;};
  const pop=()=>{const first=open[0],last=open.pop();if(open.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=open.length)break;let c=r<open.length&&open[r].f<open[l].f?r:l;if(open[c].f>=last.f)break;open[i]=open[c];i=c;}open[i]=last;}return first;};
  push({...startCell,g:0,f:Math.hypot(goal.x-startCell.x,goal.z-startCell.z)});
  const came=new Map(),cost=new Map([[startKey,0]]),closed=new Set();
  const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const jumpLinks=(grid?.jumpLinks||[]).map(([a,b])=>[toCell(a),toCell(b)]);
  let found=false,iterations=0;
  while(open.length&&iterations++<width*height){
    const cur=pop(),ck=key(cur.x,cur.z);
    if(closed.has(ck))continue;
    if(ck===goalKey){found=true;break}
    closed.add(ck);
    for(const [dx,dz] of dirs){
      const x=cur.x+dx,z=cur.z+dz,k=key(x,z);
      if(closed.has(k)||blocked(x,z))continue;
      if(dx&&dz&&(blocked(cur.x+dx,cur.z)||blocked(cur.x,cur.z+dz)))continue;
      const ng=cur.g+(dx&&dz?1.4142:1);
      if(ng>=(cost.get(k)??Infinity))continue;
      cost.set(k,ng);came.set(k,ck);
      push({x,z,g:ng,f:ng+Math.hypot(goal.x-x,goal.z-z)});
    }
    for(const [a,b] of jumpLinks){
      const next=a.x===cur.x&&a.z===cur.z?b:b.x===cur.x&&b.z===cur.z?a:null;
      if(!next)continue;
      const k=key(next.x,next.z);if(closed.has(k)||blocked(next.x,next.z))continue;
      const ng=cur.g+4.25;if(ng>=(cost.get(k)??Infinity))continue;
      cost.set(k,ng);came.set(k,ck);push({x:next.x,z:next.z,g:ng,f:ng+Math.hypot(goal.x-next.x,goal.z-next.z)});
    }
  }
  if(!found)return [];
  const result=[];let k=goalKey;
  while(k!==startKey&&came.has(k)){
    const [x,z]=k.split(",").map(Number);result.push(toWorld({x,z}));k=came.get(k);
  }
  result.reverse();result.push(target);
  const smooth=[];
  for(let i=0;i<result.length;i++){
    if(i===0||i===result.length-1){smooth.push(result[i]);continue}
    const a=smooth[smooth.length-1],b=result[i],c=result[i+1];
    const abx=b.x-a.x,abz=b.z-a.z,bcx=c.x-b.x,bcz=c.z-b.z;
    if(Math.abs(abx*bcz-abz*bcx)>0.08)smooth.push(b);
  }
  return smooth;
}
