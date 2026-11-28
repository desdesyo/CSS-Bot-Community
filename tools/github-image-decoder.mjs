#!/usr/bin/env node
/**
 * Decode binary JPEG blobs stored in GitHub into real .jpg files.
 * Uses Git Trees + Git Blobs API; binary bytes are Base64-decoded locally.
 */
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.github.com';
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

export function isJpeg(bytes) {
  return bytes instanceof Uint8Array &&
    bytes.length >= 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
}

export function decodeGitHubBlobContent(blob) {
  if (!blob || blob.encoding !== 'base64' || typeof blob.content !== 'string') {
    throw new Error('GitHub Blob API did not return base64 content');
  }
  const compact = blob.content.replace(/\s+/g, '');
  if (!compact || compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) {
    throw new Error('Invalid Base64 payload from GitHub Blob API');
  }
  const bytes = Buffer.from(compact, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`Invalid JPEG size: ${bytes.length} bytes`);
  }
  if (!isJpeg(bytes)) throw new Error('Decoded data is not a complete JPEG (SOI/EOI signature mismatch)');
  return bytes;
}

async function githubJson(url, token, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? {Authorization: `Bearer ${token}`} : {})
    }
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`GitHub API ${response.status} for ${url}: ${body.slice(0, 300)}`);
  }
  return response.json();
}

export async function decodeGitHubJpegs({
  repository, ref = 'main', prefix = 'logs/', outputDir = 'decoded-jpg',
  token = process.env.GITHUB_TOKEN, fetchImpl = fetch
}) {
  if (!repository || repository.split('/').length !== 2 || repository.split('/').some(part => !part)) {
    throw new Error('repository must be owner/name');
  }
  const treeUrl = `${API}/repos/${repository}/git/trees/${encodeURIComponent(ref)}?recursive=1`;
  const tree = await githubJson(treeUrl, token, fetchImpl);
  if (tree.truncated) throw new Error('Git tree is truncated; refusing to silently skip images');
  const candidates = (tree.tree || []).filter(entry =>
    entry.type === 'blob' && entry.path.startsWith(prefix) && /\.jpe?g$/i.test(entry.path)
  );
  if (candidates.length === 0) throw new Error(`No JPG/JPEG files found under ${prefix}`);

  await mkdir(outputDir, {recursive: true});
  const manifest = [];
  for (const entry of candidates) {
    const blob = await githubJson(`${API}/repos/${repository}/git/blobs/${entry.sha}`, token, fetchImpl);
    const bytes = decodeGitHubBlobContent(blob);
    const filename = path.basename(entry.path).replace(/[^a-zA-Z0-9._-]/g, '_');
    const destination = path.resolve(outputDir, filename);
    if (!destination.startsWith(path.resolve(outputDir) + path.sep)) {
      throw new Error(`Unsafe output path for ${entry.path}`);
    }
    await writeFile(destination, bytes);
    manifest.push({source: entry.path, sha: entry.sha, output: destination, bytes: bytes.length, validJpeg: true});
  }
  const report = {
    repository, ref, prefix, decoded: manifest.length,
    totalBytes: manifest.reduce((sum, item) => sum + item.bytes, 0),
    images: manifest
  };
  await writeFile(path.join(outputDir, 'manifest.json'), JSON.stringify(report, null, 2) + '\n');
  return report;
}

async function main() {
  const [repository = process.env.GITHUB_REPOSITORY, ref = process.env.GITHUB_REF_NAME || 'main',
    prefix = process.env.IMAGE_PREFIX || 'logs/', outputDir = process.env.OUTPUT_DIR || 'decoded-jpg'] = process.argv.slice(2);
  const report = await decodeGitHubJpegs({repository, ref, prefix, outputDir});
  console.log(`Decoded and validated ${report.decoded} JPEG files (${report.totalBytes} bytes) into ${path.resolve(outputDir)}`);
  for (const item of report.images) console.log(`OK ${item.source} -> ${item.output} (${item.bytes} bytes)`);
}
if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
