'use strict';

/* Small HTTP helpers shared by the AMRITE API functions. */

const MAX_BODY_BYTES = 4 * 1024 * 1024; // stays under Vercel's 4.5 MB request limit

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra || null;
  }
}

function baseHeaders(extra) {
  return Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  }, extra || {});
}

function sendJson(res, status, payload, extraHeaders) {
  const body = JSON.stringify(payload == null ? {} : payload);
  res.statusCode = status;
  const headers = baseHeaders(Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store, max-age=0'
  }, extraHeaders || {}));
  for (const key of Object.keys(headers)) res.setHeader(key, headers[key]);
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { ok: false, error: message });
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined && req.body !== null) {
      if (Buffer.isBuffer(req.body)) return resolve(req.body);
      if (typeof req.body === 'string') return resolve(Buffer.from(req.body, 'utf8'));
      if (typeof req.body === 'object') {
        // Some runtimes pre-parse JSON bodies.
        return resolve(Buffer.from(JSON.stringify(req.body), 'utf8'));
      }
    }
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'The upload is too large. Please choose fewer or smaller photographs.'));
        try { req.destroy(); } catch (e) { /* ignore */ }
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', () => reject(new HttpError(400, 'The request could not be read.')));
  });
}

async function readJson(req) {
  // If a runtime already parsed the JSON object, use it directly.
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    if (Buffer.byteLength(JSON.stringify(req.body)) > MAX_BODY_BYTES) {
      throw new HttpError(413, 'The upload is too large. Please choose fewer or smaller photographs.');
    }
    return req.body;
  }
  const raw = await readRawBody(req);
  if (raw.length > MAX_BODY_BYTES) {
    throw new HttpError(413, 'The upload is too large. Please choose fewer or smaller photographs.');
  }
  if (!raw.length) return {};
  const type = String(req.headers && req.headers['content-type'] || '').toLowerCase();
  if (!type.includes('application/json')) {
    throw new HttpError(415, 'Unsupported request format.');
  }
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch (e) {
    throw new HttpError(400, 'The request body is not valid JSON.');
  }
}

function clientIp(req) {
  const h = (req.headers || {});
  const fwd = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(h['x-real-ip'] || '').trim() || 'unknown';
}

function hostOf(req) {
  return String((req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || '').split(',')[0].trim().toLowerCase();
}

function originHost(originHeader) {
  if (!originHeader) return '';
  try { return new URL(String(originHeader)).host.toLowerCase(); } catch (e) { return ''; }
}

/** Reject cross-site state-changing requests (defence in depth alongside SameSite cookies). */
function assertSameOrigin(req) {
  const origin = req.headers && req.headers.origin;
  const referer = req.headers && req.headers.referer;
  const host = hostOf(req);
  if (origin) {
    if (!host || originHost(origin) !== host) throw new HttpError(403, 'Request origin not allowed.');
    return;
  }
  if (referer) {
    if (!host || originHost(referer) !== host) throw new HttpError(403, 'Request origin not allowed.');
  }
}

function parseCookies(req) {
  const header = String(req.headers && req.headers.cookie || '');
  const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const k = part.slice(0, i).trim();
    if (!k) return;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { out[k] = part.slice(i + 1).trim(); }
  });
  return out;
}

function noStore(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
}

module.exports = {
  HttpError, MAX_BODY_BYTES, sendJson, sendError, readJson, clientIp, hostOf,
  assertSameOrigin, parseCookies, noStore, baseHeaders
};
