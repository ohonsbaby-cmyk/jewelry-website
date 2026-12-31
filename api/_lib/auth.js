'use strict';

/* Admin authentication: scrypt password verification, signed HTTP-only
   session cookies, logout, CSRF header and an in-memory login throttle. */

const crypto = require('crypto');
const { parseCookies } = require('./http');

const COOKIE_NAME = 'amrite_admin';
const SESSION_SECONDS = 8 * 60 * 60; // 8 hours
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64url(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(s + '==='.slice((s.length + 3) % 4), 'base64');
}

function scrypt(password, salt, keylen) {
  return crypto.scryptSync(String(password), salt, keylen, SCRYPT_PARAMS);
}

/** Create a stored hash for env ADMIN_PASSWORD_HASH (used by tools/setup-vercel.ps1). */
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = scrypt(password, salt, 64);
  return 'scrypt$' + salt.toString('hex') + '$' + hash.toString('hex');
}

function verifyPassword(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
    const salt = Buffer.from(parts[1], 'hex');
    const expected = Buffer.from(parts[2], 'hex');
    if (salt.length < 8 || expected.length !== 64) return false;
    const actual = scrypt(password, salt, 64);
    return crypto.timingSafeEqual(actual, expected);
  } catch (e) {
    return false;
  }
}

function sessionSecret() { return (process.env.SESSION_SECRET || '').trim(); }
function adminHash() { return (process.env.ADMIN_PASSWORD_HASH || '').trim(); }

function signSession(ttlSeconds) {
  const secret = sessionSecret();
  if (!secret) return null;
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ sub: 'owner', role: 'admin', iat: now, exp: now + (ttlSeconds || SESSION_SECONDS) }));
  const sig = b64url(crypto.createHmac('sha256', secret).update('amrite-session:' + payload).digest());
  return payload + '.' + sig;
}

function verifySession(token) {
  const secret = sessionSecret();
  if (!secret || !token) return null;
  const parts = String(token).split('.');
  if (parts.length !== 2) return null;
  const expected = b64url(crypto.createHmac('sha256', secret).update('amrite-session:' + parts[0]).digest());
  const a = Buffer.from(parts[1], 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(fromB64url(parts[0]).toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!data || data.role !== 'admin' || data.sub !== 'owner') return null;
    if (typeof data.exp !== 'number' || data.exp <= now) return null;
    if (typeof data.iat !== 'number' || data.iat > now + 120) return null;
    return data;
  } catch (e) {
    return null;
  }
}

function isSecureRequest(req) {
  const proto = String((req.headers && req.headers['x-forwarded-proto']) || '').split(',')[0].trim().toLowerCase();
  if (proto) return proto === 'https';
  const host = String((req.headers && req.headers.host) || '').toLowerCase();
  return !(host.startsWith('localhost') || host.startsWith('127.0.0.1'));
}

function cookieString(req, value, maxAge) {
  const parts = [
    COOKIE_NAME + '=' + value,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=' + maxAge
  ];
  if (isSecureRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

function setSessionCookie(req, res, token) {
  res.setHeader('Set-Cookie', cookieString(req, token, SESSION_SECONDS));
}

function clearSessionCookie(req, res) {
  res.setHeader('Set-Cookie', cookieString(req, '', 0));
}

function currentSession(req) {
  const cookies = parseCookies(req);
  return verifySession(cookies[COOKIE_NAME]);
}

/** Require an authenticated admin. Returns session or throws-like sentinel null. */
function requireAdmin(req) {
  return currentSession(req);
}

/* ---- Login throttling (best-effort, per warm serverless instance) ---- */
const attempts = new Map(); // ip -> { fails, first, lockedUntil }
const MAX_FAILS = 6;
const WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;

function prune(now) {
  if (attempts.size < 500) return;
  for (const [key, v] of attempts) {
    if (now - v.first > WINDOW_MS && (!v.lockedUntil || v.lockedUntil < now)) attempts.delete(key);
  }
}

function loginLockRemaining(ip) {
  const now = Date.now();
  const rec = attempts.get(ip);
  if (!rec) return 0;
  if (rec.lockedUntil && rec.lockedUntil > now) return Math.ceil((rec.lockedUntil - now) / 1000);
  if (now - rec.first > WINDOW_MS) { attempts.delete(ip); return 0; }
  return 0;
}

function recordLoginFailure(ip) {
  const now = Date.now();
  prune(now);
  let rec = attempts.get(ip);
  if (!rec || now - rec.first > WINDOW_MS) rec = { fails: 0, first: now, lockedUntil: 0 };
  rec.fails += 1;
  if (rec.fails >= MAX_FAILS) rec.lockedUntil = now + LOCK_MS;
  attempts.set(ip, rec);
  return rec;
}

function clearLoginFailures(ip) { attempts.delete(ip); }

function validPasswordShape(pw) {
  return typeof pw === 'string' && pw.length >= 1 && pw.length <= 200;
}

module.exports = {
  COOKIE_NAME, SESSION_SECONDS, hashPassword, verifyPassword, signSession, verifySession,
  setSessionCookie, clearSessionCookie, currentSession, requireAdmin, sessionSecret, adminHash,
  loginLockRemaining, recordLoginFailure, clearLoginFailures, validPasswordShape
};
