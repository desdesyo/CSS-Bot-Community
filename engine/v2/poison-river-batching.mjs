/**
 * Poison River Stage 1: сокращение вызовов отрисовки без изменения картинки.
 * Исходные меши остаются для коллизий, выстрелов и отчётов, но не рисуются
 * (visibility=0); вместо них рисуется по одному объединённому мешу на материал и участок.
 */
import { canBatch, batchKey, mergeParts, groupBy } from './mesh-batching.mjs';

const CELL=40; // участки 40 м, чтобы невидимое за спиной по-прежнему отсекалось
export const GROUND_MATERIAL='PR natural ground';
// Authored mountain spring/waterfall meshes stay independent for stable visible flow.

export function batchStage1Map(B,scene,meshes,root){
  if(!canBatch(B))return null;
  const candidates=meshes.filter(m=>m.material&&m.visibility>0&&m.isVisible&&!m.thinInstanceCount&&
    m.getTotalVertices()>0&&m.material.name!==GROUND_MATERIAL&&m.material.name!=='PR mountain source stream water'&&m.name!=='PR terrain'&&m.name!=='PR toxic river');
  for(const m of candidates)m.computeWorldMatrix(true);
  const cell=m=>{const c=m.getBoundingInfo().boundingBox.centerWorld;return Math.floor(c.x/CELL)+':'+Math.floor(c.z/CELL);};
  let sources=0,batches=0;
  for(const parts of groupBy(candidates,m=>batchKey(B,m)+'|'+cell(m))){
    if(parts.length<2)continue;
    const merged=mergeParts(B,scene,'PR batch '+batches+' '+parts[0].material.name,parts,root);
    // Лужи света складываются аддитивно и лежат на полу: рисуются раньше стекла.
    if(parts[0].material.disableDepthWrite)merged.alphaIndex=0;
    merged.freezeWorldMatrix();
    for(const part of parts)part.visibility=0;
    sources+=parts.length;batches++;
  }
  return{sources,batches};
}

/** Дорогой шейдер грунта рисуется после остальных непрозрачных мешей: закрытые пиксели не считаются. */
export function drawGroundLast(B,scene){
  const compare=B?.RenderingGroup?.PainterSortCompare;
  if(!compare||!scene.setRenderingOrder)return false;
  const ground=subMesh=>subMesh.getMesh().material?.name===GROUND_MATERIAL?1:0;
  scene.setRenderingOrder(0,(a,b)=>ground(a)-ground(b)||compare(a,b));
  return true;
}
