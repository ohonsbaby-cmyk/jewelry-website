'use strict';

/* Orders are stored encrypted (AES-256-GCM) at data/orders.enc.
 * The repository is public, so customer names, phone numbers and delivery
 * addresses are never committed in readable form. Only the Vercel function
 * environment holds ORDER_ENCRYPTION_KEY. */

const crypto = require('crypto');
const { readText, commitWithRetry } = require('./storage');
const { HttpError } = require('./http');

const ORDERS_PATH = 'data/orders.enc';
const ORDER_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

function encryptionKey() {
  const hex = (process.env.ORDER_ENCRYPTION_KEY || '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new HttpError(503, 'Order storage is not configured yet.');
  return Buffer.from(hex, 'hex');
}

function encryptOrders(orders) {
  const key = encryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plain = Buffer.from(JSON.stringify({ orders }), 'utf8');
  const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1, alg: 'aes-256-gcm',
    iv: iv.toString('base64'), tag: tag.toString('base64'), data: ct.toString('base64')
  }) + '\n';
}

function decryptOrders(text) {
  if (text == null || !text.trim()) return { orders: [] };
  let env;
  try { env = JSON.parse(text); } catch (e) { throw new HttpError(503, 'Stored orders could not be read.'); }
  if (!env || env.v !== 1 || env.alg !== 'aes-256-gcm') throw new HttpError(503, 'Stored orders could not be read.');
  try {
    const key = encryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(env.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
    const plain = Buffer.concat([decipher.update(Buffer.from(env.data, 'base64')), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(plain);
    return { orders: Array.isArray(parsed.orders) ? parsed.orders : [] };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(503, 'Stored orders could not be decrypted with the current key.');
  }
}

async function readOrdersFile() {
  const text = await readText(ORDERS_PATH);
  return decryptOrders(text);
}

function clean(value, max, label, required, min) {
  let s = String(value == null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n/g, '\n').trim();
  if (s.length > max) throw new HttpError(400, (label || 'Field') + ' is too long.');
  if (required && s.length < (min || 1)) throw new HttpError(400, 'Please provide ' + (label || 'the required details') + '.');
  return s;
}

function newRef(existing) {
  const d = new Date();
  const ymd = String(d.getUTCFullYear()).slice(2) + String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCDate()).padStart(2, '0');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let tail = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) tail += alphabet[bytes[i] % alphabet.length];
    const ref = 'AMR-' + ymd + '-' + tail;
    if (!existing.some((o) => o.id === ref)) return ref;
  }
  throw new HttpError(503, 'Could not create an order reference. Please try again.');
}

function orderInput(payload, store) {
  if (!payload || typeof payload !== 'object') throw new HttpError(400, 'Order details are missing.');
  const c = payload.customer || {};
  const d = payload.delivery || {};
  const name = clean(c.name, 80, 'full name', true, 2);
  const phoneRaw = clean(c.phone, 30, 'phone number', true, 7);
  if (!/^[+0-9()\-\s]{7,30}$/.test(phoneRaw)) throw new HttpError(400, 'Please provide a valid phone number.');
  const email = clean(c.email, 120, 'email address', false);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, 'Please provide a valid email address or leave it blank.');
  const address = clean(d.address, 220, 'delivery address', true, 5);
  const city = clean(d.city, 60, 'city', true, 2);
  const state = clean(d.state, 60, 'state', true, 2);
  const notes = clean(d.notes, 500, 'order notes', false);

  if (!Array.isArray(payload.items) || !payload.items.length) throw new HttpError(400, 'Your bag is empty.');
  if (payload.items.length > 30) throw new HttpError(400, 'Too many items in one order.');
  const items = [];
  const seen = {};
  for (const line of payload.items) {
    const id = line && typeof line.id === 'string' ? line.id : '';
    const product = store.products.find((p) => p.id === id);
    if (!product) throw new HttpError(409, 'One of the pieces in your bag is no longer available. Please refresh your bag and try again.');
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new HttpError(400, 'Invalid quantity for ' + product.name + '.');
    if (seen[id]) throw new HttpError(400, 'Duplicate item in order.');
    seen[id] = true;
    const stock = Number(product.stock) || 0;
    if (product.status !== 'available' || stock < qty) {
      throw new HttpError(409, product.name + ' is no longer available in that quantity. Please adjust your bag on WhatsApp or refresh the page.');
    }
    const price = Math.max(0, Number(product.price) || 0);
    items.push({ id: product.id, name: product.name, category: product.category, price, qty, lineTotal: price * qty });
  }
  const itemCount = items.reduce((n, l) => n + l.qty, 0);
  const subtotal = items.reduce((n, l) => n + l.lineTotal, 0);
  return {
    customer: { name, phone: phoneRaw, email },
    delivery: { address, city, state, notes },
    items, itemCount, subtotal
  };
}

async function createOrder(payload) {
  const { readStore } = require('./store');
  const store = await readStore();
  const cleanOrder = orderInput(payload, store);
  const requestedRef = typeof payload.ref === 'string' && /^AMR-[0-9]{6}-[A-Z0-9]{4,8}$/.test(payload.ref) ? payload.ref : '';
  return commitWithRetry(async () => readOrdersFile(), async (state) => {
    const orders = state.orders;
    if (requestedRef) {
      const dup = orders.find((o) => o.id === requestedRef);
      if (dup) {
        return { files: [], result: { order: { id: dup.id, createdAt: dup.createdAt, status: dup.status, itemCount: dup.itemCount, subtotal: dup.subtotal } } };
      }
    }
    const now = new Date().toISOString();
    const id = requestedRef || newRef(orders);
    const order = Object.assign({
      id, createdAt: now, updatedAt: now, status: 'pending',
      statusHistory: [{ status: 'pending', at: now }]
    }, cleanOrder);
    orders.push(order);
    return {
      files: [{ path: ORDERS_PATH, content: encryptOrders(orders) }],
      message: 'Boutique update: new customer order ' + id,
      result: { order: { id: order.id, createdAt: order.createdAt, status: order.status, itemCount: order.itemCount, subtotal: order.subtotal } }
    };
  }, 'Boutique update');
}

async function listOrders() {
  const state = await readOrdersFile();
  return state.orders.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

async function updateOrderStatus(id, status) {
  if (typeof id !== 'string' || !/^AMR-[0-9]{6}-[A-Z0-9]{4,8}$/.test(id)) throw new HttpError(400, 'Invalid order reference.');
  if (ORDER_STATUSES.indexOf(status) === -1) throw new HttpError(400, 'Invalid order status.');
  return commitWithRetry(async () => readOrdersFile(), async (state) => {
    const idx = state.orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new HttpError(404, 'Order not found.');
    const order = state.orders[idx];
    if (order.status === status) return { files: [], result: { order } };
    const now = new Date().toISOString();
    order.status = status;
    order.updatedAt = now;
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({ status, at: now });
    return {
      files: [{ path: ORDERS_PATH, content: encryptOrders(state.orders) }],
      message: 'Boutique update: order ' + id + ' marked ' + status,
      result: { order }
    };
  }, 'Boutique update');
}

module.exports = { ORDERS_PATH, ORDER_STATUSES, createOrder, listOrders, updateOrderStatus };
