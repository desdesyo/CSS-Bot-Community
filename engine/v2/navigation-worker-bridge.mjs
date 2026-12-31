/** Non-blocking navigation worker bridge with deterministic synchronous fallback. */
export function createNavigationWorkerBridge({workerUrl=new URL('./navigation.worker.mjs',import.meta.url),WorkerClass=globalThis.Worker,timeoutMs=2500,onMetric=()=>{}}={}) {
  let worker=null,ready=false,disposed=false,nextId=1,revision=0;
  const pending=new Map();
  const settle=(id,error,value)=>{const item=pending.get(id);if(!item)return;pending.delete(id);clearTimeout(item.timer);error?item.reject(error):item.resolve(value);};
  const failAll=error=>{ready=false;for(const [id] of pending)settle(id,error);try{worker?.terminate();}catch{}worker=null;};
  if(typeof WorkerClass==='function')try{
    worker=new WorkerClass(workerUrl,{type:'module',name:'solo-navigation'});
    worker.addEventListener('message',event=>{const m=event.data||{};if(m.type==='ready'){ready=true;settle(m.id,null,{ready:true,revision:m.revision});return;}if(m.type==='path'){onMetric({type:'worker-path',revision:m.revision,nodes:m.path?.length||0});settle(m.id,null,m.path||[]);return;}if(m.type==='error')settle(m.id,new Error(m.error||'Navigation worker error'));});
    worker.addEventListener('error',event=>failAll(new Error(event.message||'Navigation worker failed')));
  }catch{worker=null;}
  const request=(message)=>new Promise((resolve,reject)=>{if(!worker||disposed){reject(new Error('Navigation worker unavailable'));return;}const id=nextId++;const timer=setTimeout(()=>settle(id,new Error('Navigation worker timed out')),timeoutMs);pending.set(id,{resolve,reject,timer});worker.postMessage({...message,id});});
  return {
    get available(){return !!worker&&!disposed;},
    get ready(){return ready&&!disposed;},
    async initialize({width,height,walkable,gridRevision=revision+1}){
      if(disposed||!worker)return false;
      if(!(walkable instanceof Uint8Array)||walkable.length!==width*height)throw new TypeError('walkable must be a width × height Uint8Array');
      revision=gridRevision;
      try{await request({type:'init',width,height,walkable:walkable.slice(),revision});return true;}catch(error){failAll(error);return false;}
    },
    async findPath(start,goal,{diagonal=true,fallback}={}){
      if(this.ready)try{return await request({type:'path',start,goal,diagonal});}catch(error){onMetric({type:'worker-fallback',reason:String(error.message||error)});failAll(error);}
      if(typeof fallback==='function')return fallback(start,goal);
      return [];
    },
    dispose(){disposed=true;failAll(new Error('Navigation worker disposed'));}
  };
}
