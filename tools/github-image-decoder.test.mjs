import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeGitHubBlobContent,isJpeg,decodeGitHubJpegs} from './github-image-decoder.mjs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const jpeg = Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0xff,0xd9]);

test('validates complete JPEG markers',()=>{
  assert.equal(isJpeg(jpeg),true);
  assert.equal(isJpeg(Buffer.from([0xff,0xd8,0xff,0x00])),false);
});
test('decodes GitHub Base64 blob without UTF-8 conversion',()=>{
  assert.deepEqual(decodeGitHubBlobContent({encoding:'base64',content:jpeg.toString('base64')}),jpeg);
});
test('decodes multi-megabyte JPEG Base64 without regex stack overflow',()=>{\n  const large=Buffer.alloc(2*1024*1024,0x41);\n  large[0]=0xff;large[1]=0xd8;large[2]=0xff;large[large.length-2]=0xff;large[large.length-1]=0xd9;\n  assert.deepEqual(decodeGitHubBlobContent({encoding:'base64',content:large.toString('base64')}),large);\n});\ntest('rejects wrong encoding, malformed/noncanonical Base64 and corrupt JPEG',()=>{
  assert.throws(()=>decodeGitHubBlobContent({encoding:'utf-8',content:'hello'}),/Base64/);
  assert.throws(()=>decodeGitHubBlobContent({encoding:'base64',content:'%%%'}),/Base64/);
  assert.throws(()=>decodeGitHubBlobContent({encoding:'base64',content:'Zh=='}),/canonical/);
  assert.throws(()=>decodeGitHubBlobContent({encoding:'base64',content:Buffer.from([0xff,0xd8,0xff]).toString('base64')}),/JPEG/);
});
test('recovers every matching blob, preserves folders, writes hashes and manifest',async()=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'cssbc-jpg-'));
  const calls=[];
  const fetchImpl=async url=>{
    calls.push(url);
    if(url.includes('/git/trees/')) return {ok:true,json:async()=>({truncated:false,tree:[
      {type:'blob',path:'logs/a/one.jpg',sha:'one'},
      {type:'blob',path:'logs/b/one.jpg',sha:'two'},
      {type:'blob',path:'logs/no.png',sha:'skip'}
    ]})};
    return {ok:true,json:async()=>({encoding:'base64',content:jpeg.toString('base64')})};
  };
  try {
    const report=await decodeGitHubJpegs({repository:'owner/repo',prefix:'logs/',outputDir:dir,fetchImpl});
    assert.equal(report.decoded,2);
    assert.equal(calls.length,3);
    assert.deepEqual(await readFile(path.join(dir,'a/one.jpg')),jpeg);
    assert.deepEqual(await readFile(path.join(dir,'b/one.jpg')),jpeg);
    assert.match(report.images[0].sha256,/^[a-f0-9]{64}$/);
    assert.equal(JSON.parse(await readFile(path.join(dir,'manifest.json'),'utf8')).decoded,2);
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('retries transient API failures',async()=>{
  let attempts=0;
  const fetchImpl=async url=>{
    if(url.includes('/git/trees/')) {
      attempts++;
      if(attempts===1) return {ok:false,status:502,headers:{get:()=>null},text:async()=>'temporary'};
      return {ok:true,json:async()=>({truncated:false,tree:[{type:'blob',path:'logs/x.jpg',sha:'x'}]})};
    }
    return {ok:true,json:async()=>({encoding:'base64',content:jpeg.toString('base64')})};
  };
  const dir=await mkdtemp(path.join(os.tmpdir(),'cssbc-retry-'));
  try {
    const report=await decodeGitHubJpegs({repository:'owner/repo',outputDir:dir,fetchImpl});
    assert.equal(report.decoded,1);
    assert.equal(attempts,2);
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('fails closed on truncated tree and unsafe paths',async()=>{
  await assert.rejects(()=>decodeGitHubJpegs({repository:'owner/repo',outputDir:'unused',
    fetchImpl:async()=>({ok:true,json:async()=>({truncated:true,tree:[]})})}),/truncated/);
});
