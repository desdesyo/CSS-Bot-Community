#!/usr/bin/env node
/**
 * Reliable GitHub Git-Blob JPEG recovery.
 * Fetches GitHub's JSON/Base64 blob representation (never treats image bytes as UTF-8),
 * retries transient/rate-limit failures, validates payloads and preserves source paths.
 */
import {createHash} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.github.com';
const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function isJpeg(bytes) {
  return bytes instanceof Uint8Array && bytes.length >= 4 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff &&
    bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
}

export function decodeGitHubBlobContent(blob) {
  if (!blob || blob.encoding !== 'base64' || typeof blob.content !== 'string') {
    throw new Error('GitHub Blob API did not return Base64 content');
  }
  const compact = blob.content.replace(/\s+/g, '');
  if (!compact || compact.length % 4 !== 0 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(compact)) {
    throw new Error('Malformed Base64 payload from GitHub');
  }
  const bytes = Buffer.from(compact, 'base64');
  if (bytes.toString('base64') !== compact) throw new Error('Non-canonical Base64 payload');
  if (bytes.length < 4 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`JPEG byte size out of range: ${bytes.length}`);
  }
  if (!isJpeg(bytes)) throw new Error('Decoded data is not a complete JPEG (SOI/EOI markers missing)');
  return bytes;
}

async function githubJson(url, token, fetchImpl, {attempts = 5} = {}) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetchImpl(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(token ? {Authorization: `Bearer ${token}`} : {})
        }
      });
      if (response.ok) return await response.json();
      const body = await response.text().catch(() => '');
      const retryable = response.status === 429 || response.status >= 500 ||
        (response.status === 403 && (response.headers?.get?.('retry-after') || /rate limit|secondary rate/i.test(body)));
      if (!retryable || attempt === attempts - 1) {
        throw new Error(`GitHub API ${response.status} for ${url}: ${body.slice(0, 240)}`);
      }
      const retryAfter = Number(response.headers?.get?.('retry-after'));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 60000)
        : Math.min(1000 * (2 ** attempt) + Math.floor(Math.random() * 250), 30000);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (/GitHub API \d+/.test(String(error)) || attempt === attempts - 1) throw error;
      await sleep(Math.min(500 * (2 ** attempt), 8000));
    }
  }
  throw lastError || new Error('GitHub request failed');
}

function safeRelativePath(sourcePath, prefix) {
  const relative = sourcePath.slice(prefix.length).replace(/^\/+/, '');
  const normalized = path.posix.normalize(relative);
  if (!relative || normalized === '.' || normalized.startsWith('../') ||
      path.posix.isAbsolute(normalized) || normalized.split('/').some(part => part === '..')) {
    throw new Error(`Unsafe repository image path: ${sourcePath}`);
  }
  return normalized;
}

export async function decodeGitHubJpegs({
  repository, ref = 'main', prefix = 'logs/', outputDir = 'decoded-jpg',
  token = process.env.GITHUB_TOKEN, fetchImpl = fetch, concurrency = 3
}) {
  if (!repository || !/^[^/]+\/[^/]+$/.test(repository)) {
    throw new Error('repository must be owner/name');
  }
  if (!prefix || prefix.startsWith('/') || prefix.split('/').includes('..')) {
    throw new Error('prefix must be a safe repository-relative folder');
  }
  const root = path.resolve(outputDir);
  const tree = await githubJson(`${API}/repos/${repository}/git/trees/${encodeURIComponent(ref)}?recursive=1`, token, fetchImpl);
  if (tree.truncated) throw new Error('Git tree is truncated; no partial recovery was written');
  const candidates = (tree.tree || []).filter(entry =>
    entry.type === 'blob' && entry.path.startsWith(prefix) && /\.jpe?g$/i.test(entry.path)
  ).sort((a,b) => a.path.localeCompare(b.path));
  if (!candidates.length) throw new Error(`No JPG/JPEG files found under ${prefix}`);

  const results = new Array(candidates.length);
  let cursor = 0;
  async function worker() {
    while (true) {
      const index = cursor++;
      if (index >= candidates.length) return;
      const entry = candidates[index];
      const blob = await githubJson(`${API}/repos/${repository}/git/blobs/${entry.sha}`, token, fetchImpl);
      const bytes = decodeGitHubBlobContent(blob);
      const relative = safeRelativePath(entry.path, prefix);
      const destination = path.resolve(root, ...relative.split('/'));
      if (destination !== root && !destination.startsWith(root + path.sep)) {
        throw new Error(`Output path escaped destination: ${entry.path}`);
      }
      await mkdir(path.dirname(destination), {recursive:true});
      await writeFile(destination, bytes);
      results[index] = {
        source: entry.path, sha: entry.sha, output: destination,
        bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
        validJpeg: true
      };
    }
  }
  await Promise.all(Array.from({length:Math.max(1,Math.min(8,concurrency))}, worker));
  const report = {
    repository, ref, prefix, decoded: results.length,
    totalBytes: results.reduce((sum,item)=>sum+item.bytes,0),
    images: results
  };
  await mkdir(root,{recursive:true});
  await writeFile(path.join(root,'manifest.json'),JSON.stringify(report,null,2)+'\n');
  return report;
}

async function main() {
  const [repository = process.env.GITHUB_REPOSITORY, ref = process.env.GITHUB_REF_NAME || 'main',
    prefix = process.env.IMAGE_PREFIX || 'logs/', outputDir = process.env.OUTPUT_DIR || 'decoded-jpg'] = process.argv.slice(2);
  const report = await decodeGitHubJpegs({repository,ref,prefix,outputDir});
  console.log(`Recovered and signature-validated ${report.decoded} JPEG files (${report.totalBytes} bytes).`);
  for (const item of report.images) console.log(`OK ${item.source} -> ${item.output} [${item.sha256}]`);
}
if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  main().catch(error => { console.error(error.stack || error.message); process.exitCode = 1; });
}
