'use strict';

/* Persistence layer.
 *
 * Production: the public GitHub repository is the durable data store. The
 * storefront catalogue lives in data/store.json and photographs live in
 * assets/uploads/. Orders are stored encrypted in data/orders.enc, so the
 * public repository never exposes customer details. Every write is an
 * atomic Git commit through the GitHub Git Data API (optimistic retry on
 * conflict).
 *
 * Local development / tests: set AMRITE_LOCAL_DIR to a directory and the
 * same files are read/written straight from disk instead.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO_DEFAULT = 'ohonsbaby-cmyk/jewelry-website';
const BRANCH_DEFAULT = 'main';

function repo() { return (process.env.GITHUB_REPO || REPO_DEFAULT).trim(); }
function branch() { return (process.env.GITHUB_BRANCH || BRANCH_DEFAULT).trim(); }
function token() { return (process.env.GITHUB_TOKEN || '').trim(); }
function localDir() { return (process.env.AMRITE_LOCAL_DIR || '').trim(); }
function isLocal() { return !!localDir(); }
function rawBase() {
  return 'https://raw.githubusercontent.com/' + repo() + '/' + branch() + '/';
}

class StorageError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'StorageError';
    this.status = status;
  }
}

function ghHeaders() {
  const t = token();
  const h = {
    'User-Agent': 'amrite-collections-store',
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (t) h.Authorization = 'Bearer ' + t;
  return h;
}

async function gh(method, apiPath, body) {
  const url = 'https://api.github.com/repos/' + repo() + apiPath;
  const init = { method, headers: ghHeaders(), cache: 'no-store' };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json; charset=utf-8';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url, init);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const err = new StorageError(res.status, 'GitHub storage request failed (' + res.status + ').');
    err.details = data && data.message ? String(data.message).slice(0, 160) : '';
    throw err;
  }
  return data;
}

function encodePath(p) {
  return String(p).split('/').map(encodeURIComponent).join('/');
}

async function ghReadFile(filePath) {
  let data;
  try {
    data = await gh('GET', '/contents/' + encodePath(filePath) + '?ref=' + encodeURIComponent(branch()));
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
  if (!data || data.type !== 'file') return null;
  if (data.content && data.encoding === 'base64') {
    return { buffer: Buffer.from(data.content.replace(/\n/g, ''), 'base64'), sha: data.sha };
  }
  // Files larger than 1 MB come back without inline content — fetch the git blob.
  if (data.sha) {
    const blob = await gh('GET', '/git/blobs/' + data.sha);
    if (blob && blob.content) {
      return { buffer: Buffer.from(blob.content.replace(/\n/g, ''), 'base64'), sha: data.sha };
    }
  }
  throw new StorageError(502, 'Storage returned an unreadable file.');
}

function localPath(rel) {
  const root = path.resolve(localDir());
  const target = path.resolve(root, rel);
  if (target !== root && !target.startsWith(root + path.sep)) throw new StorageError(400, 'Invalid storage path.');
  return target;
}

function localReadFile(rel) {
  try {
    return fs.readFileSync(localPath(rel));
  } catch (e) {
    if (e && e.code === 'ENOENT') return null;
    throw e;
  }
}

function localWriteFile(rel, buffer) {
  const target = localPath(rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, buffer);
}

/** Read a text file from the store. Returns null when it does not exist yet. */
async function readText(filePath) {
  if (isLocal()) {
    const b = localReadFile(filePath);
    return b == null ? null : b.toString('utf8');
  }
  const r = await ghReadFile(filePath);
  return r ? r.buffer.toString('utf8') : null;
}

/**
 * Commit a set of files (and optional deletions) to the branch.
 * files: [{ path, content: Buffer|string }]
 * Retries automatically when another commit lands first (non-fast-forward).
 */
async function commitFiles(files, message, deletions) {
  const del = deletions || [];
  if (isLocal()) {
    for (const f of files) localWriteFile(f.path, Buffer.isBuffer(f.content) ? f.content : Buffer.from(String(f.content), 'utf8'));
    for (const p of del) {
      try { fs.unlinkSync(localPath(p)); } catch (e) { if (!e || e.code !== 'ENOENT') throw e; }
    }
    return { sha: 'local', local: true };
  }
  if (!token()) throw new StorageError(503, 'Storage is not configured yet.');
  const branchName = branch();
  const ref = await gh('GET', '/git/ref/heads/' + encodeURIComponent(branchName));
  const headSha = ref.object.sha;
  const head = await gh('GET', '/git/commits/' + headSha);
  const tree = [];
  for (const f of files) {
    const content = Buffer.isBuffer(f.content) ? f.content : Buffer.from(String(f.content), 'utf8');
    const blob = await gh('POST', '/git/blobs', { content: content.toString('base64'), encoding: 'base64' });
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  for (const p of del) tree.push({ path: p, mode: '100644', type: 'blob', sha: null });
  const newTree = await gh('POST', '/git/trees', { base_tree: head.tree.sha, tree });
  const newCommit = await gh('POST', '/git/commits', { message, tree: newTree.sha, parents: [headSha] });
  try {
    await gh('PATCH', '/git/refs/heads/' + encodeURIComponent(branchName), { sha: newCommit.sha, force: false });
  } catch (e) {
    if (e.status === 422 || e.status === 409) {
      const conflict = new StorageError(409, 'conflict');
      conflict.conflict = true;
      throw conflict;
    }
    throw e;
  }
  return { sha: newCommit.sha, local: false };
}

/** Run a read → modify → commit cycle, retrying if a concurrent write wins. */
async function commitWithRetry(readFn, buildFn, message, maxAttempts) {
  const attempts = maxAttempts || 5;
  for (let i = 0; i < attempts; i++) {
    const state = await readFn();
    const built = await buildFn(state);
    if (!built || (!built.files.length && !(built.deletions && built.deletions.length))) {
      return built && built.result;
    }
    try {
      const commit = await commitFiles(built.files, built.message || message, built.deletions);
      return Object.assign({ commitSha: commit.sha }, built.result || {});
    } catch (e) {
      if (e && e.conflict && i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 250 + Math.floor(Math.random() * 350)));
        continue;
      }
      if (e && (e.status === 422 || e.status === 409)) {
        throw new StorageError(409, 'The boutique data changed while saving. Please try again.');
      }
      throw e;
    }
  }
  throw new StorageError(409, 'The boutique was busy. Please try again.');
}

/** Public URL for a file committed to assets/uploads. */
function publicMediaUrl(relPath) {
  if (isLocal()) return '/' + relPath.replace(/^\/+/, '');
  return rawBase() + relPath.replace(/^\/+/, '');
}

function newId(prefix) {
  return prefix + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
}

module.exports = {
  StorageError, isLocal, repo, branch, rawBase, readText, commitFiles, commitWithRetry,
  publicMediaUrl, newId, localPath, localReadFile, localWriteFile
};
