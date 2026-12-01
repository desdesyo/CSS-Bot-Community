import test from 'node:test';
import assert from 'node:assert/strict';
import {createRuntimeNetworkAudit} from './runtime-network-audit.mjs';

test('runtime network audit records fetch HTTP failures and strips query secrets',async()=>{
 const target={location:{href:'https://game.example/engine/'},fetch:async()=>({ok:false,status:404,statusText:'Not Found'}),addEventListener(){},removeEventListener(){}};
 const audit=createRuntimeNetworkAudit({target});
 const response=await target.fetch('/assets/missing.glb?token=private-value');
 assert.equal(response.status,404);
 assert.deepEqual(audit.snapshot().map(({transport,method,url,status,statusText})=>({transport,method,url,status,statusText})),[
  {transport:'fetch',method:'GET',url:'https://game.example/assets/missing.glb',status:404,statusText:'Not Found'}
 ]);
 assert.doesNotMatch(JSON.stringify(audit.snapshot()),/private-value/);
 audit.restore();
});

test('runtime network audit records XHR 404s and bounds its event buffer',()=>{
 class FakeXHR{
  constructor(){this.listeners={};this.status=0;this.statusText='';}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  open(method,url){this.method=method;this.url=url;}
  send(){this.status=404;this.statusText='Not Found';for(const fn of this.listeners.loadend||[])fn();}
 }
 const target={location:{href:'https://game.example/'},XMLHttpRequest:FakeXHR,addEventListener(){},removeEventListener(){}};
 const audit=createRuntimeNetworkAudit({target,limit:2});
 for(let i=0;i<3;i++){const request=new target.XMLHttpRequest();request.open('GET','/assets/model-'+i+'.glb');request.send();}
 assert.equal(audit.snapshot().length,2);
 assert.equal(audit.snapshot()[0].url,'https://game.example/assets/model-1.glb');
 assert.equal(audit.snapshot()[1].status,404);
 audit.clear();
 assert.deepEqual(audit.snapshot(),[]);
 audit.restore();
 assert.equal(FakeXHR.prototype.open.name,'open');
});
