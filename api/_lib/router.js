'use strict';

/* AMRITE COLLECTIONS - shared API router.
 *
 * The public endpoints and every admin endpoint are exposed as small explicit
 * Vercel functions under api/ (for example api/store.js and
 * api/admin/products.js). Each one calls this router with its own route, so
 * nested URLs such as /api/admin/session work reliably on Vercel's file-system
 * routing. The local test harness calls the router directly with req.query.path.
 *
 * Public:  GET /api/store, POST /api/orders, GET /api/health
 * Admin:   /api/admin/session, /login, /logout, /data, /products,
 *          /settings, /orders
 */

const {
  HttpError, sendJson, sendError, readJson, clientIp, assertSameOrigin
} = require('./http');
const auth = require('./auth');
const storeLib = require('./store');
const ordersLib = require('./orders');
const storage = require('./storage');

function getPath(req) {
  if (req.query && req.query.path !== undefined) {
    return (Array.isArray(req.query.path) ? req.query.path : [req.query.path]).join('/').replace(/^\/+|\/+$/g, '');
  }
  try {
    return new URL(req.url, 'http://localhost').pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  } catch (e) { return ''; }
}

function getQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query;
  try { return Object.fromEntries(new URL(req.url, 'http://localhost').searchParams.entries()); } catch (e) { return {}; }
}

function queryValue(query, key) {
  const v = query[key];
  return Array.isArray(v) ? v[0] : v;
}

function methodNotAllowed(res) {
  sendError(res, 405, 'Method not allowed.');
}

function configState() {
  const orderKeyOk = /^[0-9a-fA-F]{64}$/.test((process.env.ORDER_ENCRYPTION_KEY || '').trim());
  return {
    auth: !!(auth.adminHash() && auth.sessionSecret()),
    storeWrite: storage.isLocal() || !!storage.repo() && !!(process.env.GITHUB_TOKEN || '').trim(),
    orders: !!(orderKeyOk && (storage.isLocal() || !!(process.env.GITHUB_TOKEN || '').trim()))
  };
}

/* Basic per-instance throttle for public order submissions. */
const orderHits = new Map();
function orderThrottled(ip) {
  const now = Date.now();
  const rec = orderHits.get(ip);
  if (!rec || now - rec.start > 60000) { orderHits.set(ip, { start: now, count: 1 }); return false; }
  rec.count += 1;
  return rec.count > 12;
}

async function handleAdmin(req, res, method, path, query) {
  const headerOk = String((req.headers && req.headers['x-amrite-admin']) || '') === '1';

  /* ---- Session state (public; powers the login screen) ---- */
  if (path === 'session' && method === 'GET') {
    const session = auth.currentSession(req);
    return sendJson(res, 200, {
      ok: true,
      authenticated: !!session,
      expiresAt: session ? session.exp * 1000 : null,
      configured: configState()
    });
  }

  /* ---- Login ---- */
  if (path === 'login' && method === 'POST') {
    assertSameOrigin(req);
    if (!headerOk) throw new HttpError(403, 'Request not allowed.');
    const ip = clientIp(req);
    const locked = auth.loginLockRemaining(ip);
    if (locked > 0) {
      res.setHeader('Retry-After', String(locked));
      throw new HttpError(429, 'Too many attempts. Please wait ' + Math.ceil(locked / 60) + ' minute(s) and try again.');
    }
    if (!auth.adminHash() || !auth.sessionSecret()) {
      throw new HttpError(503, 'Admin login is not configured yet. Please finish the secure setup first.');
    }
    const body = await readJson(req);
    if (!auth.validPasswordShape(body && body.password)) {
      auth.recordLoginFailure(ip);
      throw new HttpError(400, 'Please enter your password.');
    }
    const ok = auth.verifyPassword(body.password, auth.adminHash());
    if (!ok) {
      const rec = auth.recordLoginFailure(ip);
      await new Promise((r) => setTimeout(r, 450));
      if (rec.lockedUntil) {
        const remain = Math.max(1, Math.ceil((rec.lockedUntil - Date.now()) / 1000));
        res.setHeader('Retry-After', String(remain));
        throw new HttpError(429, 'Too many attempts. Please wait ' + Math.ceil(remain / 60) + ' minute(s) and try again.');
      }
      throw new HttpError(401, 'Incorrect password. Please try again.');
    }
    auth.clearLoginFailures(ip);
    const token = auth.signSession(auth.SESSION_SECONDS);
    if (!token) throw new HttpError(503, 'Admin login is not configured yet.');
    auth.setSessionCookie(req, res, token);
    return sendJson(res, 200, { ok: true, authenticated: true, expiresAt: Date.now() + auth.SESSION_SECONDS * 1000 });
  }

  /* Logout only needs the CSRF guards; clearing a cookie is safe either way. */
  if (path === 'logout' && method === 'POST') {
    assertSameOrigin(req);
    if (!headerOk) throw new HttpError(403, 'Request not allowed.');
    auth.clearSessionCookie(req, res);
    return sendJson(res, 200, { ok: true });
  }

  /* Everything below requires a signed-in administrator and the CSRF guard. */
  assertSameOrigin(req);
  if (!headerOk) throw new HttpError(403, 'Request not allowed.');
  const session = auth.requireAdmin(req);
  if (!session) throw new HttpError(401, 'Your session has expired. Please sign in again.');

  if (path === 'data' && method === 'GET') {
    const store = await storeLib.readStore();
    let orders = [];
    let ordersError = '';
    try { orders = await ordersLib.listOrders(); }
    catch (e) { ordersError = e instanceof HttpError ? e.message : 'Orders could not be loaded.'; }
    return sendJson(res, 200, { ok: true, store, orders, ordersError, configured: configState() });
  }

  if (path === 'products' && (method === 'POST' || method === 'PUT')) {
    const body = await readJson(req);
    const result = await storeLib.saveProduct(body);
    return sendJson(res, 200, { ok: true, product: result.product, store: result.store });
  }

  if (path === 'products' && method === 'PATCH') {
    const body = await readJson(req);
    const result = await storeLib.patchProduct(body && body.id, body || {});
    return sendJson(res, 200, { ok: true, product: result.product, store: result.store });
  }

  if (path === 'products' && method === 'DELETE') {
    const id = queryValue(query, 'id');
    const result = await storeLib.deleteProduct(id);
    return sendJson(res, 200, { ok: true, deleted: result.deleted, store: result.store });
  }

  if (path === 'settings' && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    const body = await readJson(req);
    const result = await storeLib.updateSettings(body);
    return sendJson(res, 200, { ok: true, store: result.store });
  }

  if (path === 'orders' && method === 'PATCH') {
    const body = await readJson(req);
    const order = await ordersLib.updateOrderStatus(body && body.id, body && body.status);
    return sendJson(res, 200, { ok: true, order: order.order });
  }

  throw new HttpError(404, 'API route not found.');
}

async function handle(req, res, forcedPath) {
  const method = String(req.method || 'GET').toUpperCase();
  const path = forcedPath !== undefined ? String(forcedPath || '').replace(/^\/+|\/+$/g, '') : getPath(req);
  const query = getQuery(req);
  try {
    if (path === 'health') {
      if (method !== 'GET') return methodNotAllowed(res);
      return sendJson(res, 200, { ok: true, service: 'amrite-api', configured: configState() });
    }

    if (path === 'store') {
      if (method !== 'GET') return methodNotAllowed(res);
      const store = await storeLib.readStore();
      return sendJson(res, 200, { ok: true, store: storeLib.publicStore(store) });
    }

    if (path === 'orders') {
      if (method !== 'POST') return methodNotAllowed(res);
      assertSameOrigin(req);
      const ip = clientIp(req);
      if (orderThrottled(ip)) throw new HttpError(429, 'Too many orders at once. Please try again in a minute.');
      const body = await readJson(req);
      const result = await ordersLib.createOrder(body);
      return sendJson(res, 201, { ok: true, order: result.order });
    }

    if (path.startsWith('admin/')) {
      await handleAdmin(req, res, method, path.slice('admin/'.length), query);
      return;
    }

    throw new HttpError(404, 'API route not found.');
  } catch (err) {
    if (res.headersSent) { try { res.end(); } catch (e) { /* ignore */ } return; }
    if (err instanceof HttpError) {
      return sendError(res, err.status, err.message);
    }
    if (err && (err.status === 400 || err.status === 413 || err.status === 415) && !(err instanceof TypeError)) {
      return sendError(res, err.status, err.message || 'Bad request.');
    }
    if (err && err.name === 'StorageError') {
      if (err.status === 409) return sendError(res, 409, err.message || 'Conflict. Please try again.');
      // Upstream storage failures (expired token, GitHub outage, rate limit) are
      // service problems, never the visitor's fault - report them as 503.
      console.error('[amrite-api] storage', method, path, 'status=' + (err.status || '?'));
      return sendError(res, 503, 'The boutique service is temporarily unavailable. Please try again shortly.');
    }
    const status = err && Number.isInteger(err.status) ? err.status : 500;
    if (status === 409) return sendError(res, 409, err.message || 'Conflict. Please try again.');
    if (status >= 500) {
      // Never log request bodies or secrets; a short tag is enough for debugging.
      console.error('[amrite-api]', method, path, err && err.message ? String(err.message).slice(0, 160) : 'error');
      return sendError(res, 503, 'The boutique service is temporarily unavailable. Please try again shortly.');
    }
    return sendError(res, status, err && err.message ? err.message : 'Request failed.');
  }
}

/** Build a Vercel function handler bound to one route. */
function forRoute(route) {
  return function routeHandler(req, res) {
    return handle(req, res, route);
  };
}

module.exports = handle;
module.exports.handle = handle;
module.exports.forRoute = forRoute;
