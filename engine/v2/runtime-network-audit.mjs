const safeUrl=(value,base)=>{try{const parsed=new URL(String(value||''),base);return parsed.origin+parsed.pathname;}catch{return String(value||'').split(/[?#]/,1)[0].slice(0,240);}};
export function createRuntimeNetworkAudit({target=globalThis,limit=160}={}){
 const failures=[];
 const record=entry=>{
  const item={
   at:new Date().toISOString(),
   transport:String(entry.transport||'unknown'),
   method:String(entry.method||'GET').toUpperCase().slice(0,12),
   url:safeUrl(entry.url,target.location?.href||'http://localhost/'),
   status:Number.isFinite(Number(entry.status))?Number(entry.status):0,
   statusText:String(entry.statusText||'').slice(0,100),
   message:String(entry.message||'').slice(0,240)
  };
  const duplicate=failures.some(old=>old.transport===item.transport&&old.method===item.method&&old.url===item.url&&old.status===item.status&&Date.now()-Date.parse(old.at)<350);
  if(!duplicate)failures.push(item);
  if(failures.length>limit)failures.splice(0,failures.length-limit);
 };
 const originalFetch=typeof target.fetch==='function'?target.fetch:null;
 const invokeFetch=originalFetch?.bind(target);
 const xhr=target.XMLHttpRequest;
 const proto=xhr?.prototype;
 const originalOpen=proto?.open;
 const originalSend=proto?.send;
 let resourceErrorHandler=null;
 if(originalFetch){
  target.fetch=function(input,init){
   const url=typeof input==='string'?input:(input?.url||String(input));
   const method=init?.method||input?.method||'GET';
   return invokeFetch(input,init).then(response=>{
    if(Number(response?.status)>=400)record({transport:'fetch',url,method,status:response.status,statusText:response.statusText});
    return response;
   },error=>{
    record({transport:'fetch',url,method,status:0,message:error?.message||error});
    throw error;
   });
  };
 }
 if(proto&&originalOpen&&originalSend){
  proto.open=function(method,url,...rest){this.__soloAuditRequest={method:String(method||'GET'),url:String(url||'')};return originalOpen.call(this,method,url,...rest);};
  proto.send=function(...args){
   this.addEventListener?.('loadend',()=>{
    const status=Number(this.status)||0;
    if(status===0||status>=400)record({transport:'xhr',url:this.__soloAuditRequest?.url,method:this.__soloAuditRequest?.method,status,statusText:this.statusText});
   },{once:true});
   return originalSend.apply(this,args);
  };
 }
 if(typeof target.addEventListener==='function'){
  resourceErrorHandler=event=>{
   const element=event?.target;
   if(!element||element===target)return;
   const url=element.currentSrc||element.src||element.href;
   if(url)record({transport:'resource-element',url,method:'GET',status:0,message:'Resource element failed to load'});
  };
  target.addEventListener('error',resourceErrorHandler,true);
 }
 return {
  snapshot:()=>failures.map(item=>({...item})),
  clear:()=>{failures.length=0;},
  restore:()=>{
   if(originalFetch)target.fetch=originalFetch;
   if(proto&&originalOpen&&originalSend){proto.open=originalOpen;proto.send=originalSend;}
   if(resourceErrorHandler)target.removeEventListener?.('error',resourceErrorHandler,true);
  }
 };
}
