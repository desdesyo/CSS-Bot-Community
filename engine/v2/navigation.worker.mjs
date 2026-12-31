import { findGridPath } from './navigation-worker-core.mjs';
let grid=null,revision=0;
self.addEventListener('message',event=>{
  const message=event.data||{};
  if(message.type==='init'){
    const {width,height,walkable,revision:nextRevision}=message;
    if(!(walkable instanceof Uint8Array)||walkable.length!==width*height){self.postMessage({type:'error',id:message.id,error:'Invalid navigation grid'});return;}
    grid={width,height,walkable};revision=nextRevision||0;
    self.postMessage({type:'ready',id:message.id,revision});
    return;
  }
  if(message.type==='path'){
    if(!grid){self.postMessage({type:'error',id:message.id,error:'Navigation grid is not initialized'});return;}
    const path=findGridPath({...grid,start:message.start,goal:message.goal,diagonal:message.diagonal!==false});
    self.postMessage({type:'path',id:message.id,revision,path});
  }
});
