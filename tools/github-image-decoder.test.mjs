import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeGitHubBlobContent, isJpeg, decodeGitHubJpegs} from './github-image-decoder.mjs';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const jpeg = Buffer.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46,0x49,0x46,0x00,0xff,0xd9]);

test('recognizes complete JPEG signatures', () => {
  assert.equal(isJpeg(jpeg), true);
  assert.equal(isJpeg(Buffer.from([0xff,0xd8,0xff,0x00])), false);
  assert.equal(isJpeg(Buffer.from('not an image')), false);
});

test('decodes GitHub base64 blob into binary JPEG bytes', () => {
  const bytes = decodeGitHubBlobContent({encoding:'base64', content:jpeg.toString('base64')});
  assert.deepEqual(bytes, jpeg);
});

test('rejects UTF-8 text, malformed base64 and truncated JPEG', () => {
  assert.throws(() => decodeGitHubBlobContent({encoding:'utf-8',content:'hello'}), /base64/);
  assert.throws(() => decodeGitHubBlobContent({encoding:'base64',content:'%%%'}), /Base64/);
  assert.throws(() => decodeGitHubBlobContent({encoding:'base64',content:Buffer.from([0xff,0xd8,0xff]).toString('base64')}), /complete JPEG/);
});

test('downloads each JPG blob and writes verified image plus manifest', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(),'cssbc-jpg-'));
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    if (url.includes('/git/trees/')) return {ok:true,json:async()=>({truncated:false,tree:[
      {type:'blob',path:'logs/one.jpg',sha:'blob-one'},
      {type:'blob',path:'logs/readme.txt',sha:'ignored'},
      {type:'blob',path:'other/two.jpg',sha:'ignored'}
    ]})};
    return {ok:true,json:async()=>({encoding:'base64',content:jpeg.toString('base64')})};
  };
  try {
    const report = await decodeGitHubJpegs({repository:'owner/repo',ref:'main',prefix:'logs/',outputDir:dir,fetchImpl});
    assert.equal(report.decoded,1);
    assert.equal(calls.length,2);
    assert.deepEqual(await readFile(path.join(dir,'one.jpg')),jpeg);
    const manifest = JSON.parse(await readFile(path.join(dir,'manifest.json'),'utf8'));
    assert.equal(manifest.images[0].validJpeg,true);
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('fails rather than silently skipping a truncated Git tree', async () => {
  await assert.rejects(() => decodeGitHubJpegs({
    repository:'owner/repo',outputDir:'unused',
    fetchImpl:async()=>({ok:true,json:async()=>({truncated:true,tree:[]})})
  }), /truncated/);
});
