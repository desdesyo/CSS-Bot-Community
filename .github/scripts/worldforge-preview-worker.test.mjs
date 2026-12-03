import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worldforge-preview-worker.mjs';

test('preview Worker exposes a no-cache health endpoint',async()=>{
 const response=await worker.fetch(new Request('https://preview.example/health'),{ASSETS:{fetch:async()=>new Response('asset')}});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{ok:true,service:'worldforge-preview'});
 assert.equal(response.headers.get('cache-control'),'no-store');
});

test('preview Worker redirects the root to the WorldForge editor',async()=>{
 const response=await worker.fetch(new Request('https://preview.example/'),{ASSETS:{fetch:async()=>new Response('asset')}});
 assert.equal(response.status,302);
 assert.equal(response.headers.get('location'),'https://preview.example/worldforge.html');
});

test('preview Worker serves all other paths from the static asset binding',async()=>{
 const request=new Request('https://preview.example/worldforge.html');
 const expected=new Response('<html>WorldForge</html>');
 let received=null;
 const response=await worker.fetch(request,{ASSETS:{fetch:async value=>{received=value;return expected;}}});
 assert.equal(received,request);
 assert.equal(await response.text(),'<html>WorldForge</html>');
});
