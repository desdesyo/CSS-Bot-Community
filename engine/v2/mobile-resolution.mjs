/**
 * Динамическое разрешение для телефона: снижает число пикселей, только пока кадр
 * не укладывается в бюджет, и возвращает 100%, когда запас есть.
 */
export const RESOLUTION_POLICY=Object.freeze({floor:.75,step:.125,slowMs:23,fastMs:17.5,slowWindows:2,fastWindows:5,warmupWindows:2});

export function medianOf(samples){
  if(!samples?.length)return NaN;
  const sorted=[...samples].sort((a,b)=>a-b);
  return sorted[Math.floor(sorted.length/2)];
}

/** memory хранит счётчики между окнами измерения; возвращает новый масштаб. */
export function nextRenderScale(memory,{medianMs,scale},policy=RESOLUTION_POLICY){
  if(!memory||!Number.isFinite(medianMs)||!Number.isFinite(scale))return scale;
  // Первые окна после старта — компиляция шейдеров и подгрузка, по ним не судим.
  if((memory.seen||0)<policy.warmupWindows){memory.seen=(memory.seen||0)+1;return scale;}
  memory.slow=medianMs>policy.slowMs?(memory.slow||0)+1:0;
  memory.fast=medianMs<policy.fastMs?(memory.fast||0)+1:0;
  if(memory.slow>=policy.slowWindows&&scale>policy.floor){
    memory.slow=0;
    // Откат сразу после повышения: следующее повышение требует вдвое большего запаса.
    if(memory.raised)memory.patience=Math.min(8,(memory.patience||1)*2);
    memory.raised=false;
    return Math.max(policy.floor,scale-policy.step);
  }
  if(memory.fast>=policy.fastWindows*(memory.patience||1)&&scale<1){
    memory.fast=0;memory.raised=true;
    return Math.min(1,scale+policy.step);
  }
  return scale;
}
