'use strict';

/* Catalogue + homepage store — validation, image upload processing and
   read/write helpers. All owner edits go through these functions. */

const {
  readText, commitWithRetry, publicMediaUrl, repo, branch
} = require('./storage');
const { HttpError } = require('./http');

const STORE_PATH = 'data/store.json';
const MAX_PRICE = 100000000;
const MAX_STOCK = 1000000;
const MAX_MEDIA = 5;
const MAX_UPLOAD_DECODED = 3.0 * 1024 * 1024; // keep base64 request under Vercel's 4.5 MB cap
const MAX_IMAGE_BYTES = 1.6 * 1024 * 1024;
const MAX_THUMB_BYTES = 0.5 * 1024 * 1024;
const STATUSES = ['available', 'sold_out', 'coming_soon'];
const TAGS = ['new', 'bestseller', 'sale'];
const WHATSAPP_NUMBER = '2348168884379';
const SITE_URL = 'https://amritecollections.vercel.app';

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function cleanStr(value, max, label) {
  if (value === undefined || value === null) return '';
  let s = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\r\n/g, '\n').trim();
  if (s.length > max) s = s.slice(0, max);
  if (label && s.length > max) throw new HttpError(400, label + ' is too long.');
  return s;
}

function requireStr(value, min, max, label) {
  const s = cleanStr(value, max + 50, label);
  if (s.length < min) throw new HttpError(400, label + ' is required.');
  if (s.length > max) throw new HttpError(400, label + ' must be ' + max + ' characters or fewer.');
  return s;
}

function validHref(value, fallback) {
  const s = cleanStr(value, 200);
  if (!s) return fallback || '#';
  if (/^(https:\/\/|http:\/\/)/i.test(s)) {
    try { new URL(s); return s; } catch (e) { return fallback || '#'; }
  }
  if (/^[a-z0-9][a-z0-9._#?=&%/-]*$/i.test(s) && !s.includes('//') && !/^javascript:/i.test(s)) return s;
  return fallback || '#';
}

function toInt(value, label, min, max, allowEmpty) {
  if ((value === '' || value === null || value === undefined) && allowEmpty) return 0;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(n) || Math.floor(n) !== n) throw new HttpError(400, label + ' must be a whole number.');
  if (n < min || n > max) throw new HttpError(400, label + ' is out of range.');
  return n;
}

function mediaUrlAllowed(value) {
  const s = String(value || '').trim();
  if (!s || s.length > 400) return false;
  // Images bundled in the site repository.
  if (/^assets\/img\/[a-z0-9/_-]+\.(webp|jpe?g|png)$/i.test(s)) return true;
  // Images uploaded through the dashboard (local dev or GitHub raw in production).
  if (/^\/?assets\/uploads\/[a-z0-9._-]+$/i.test(s)) return true;
  const rawPrefix = 'https://raw.githubusercontent.com/' + repo() + '/' + branch() + '/assets/uploads/';
  if (s.startsWith(rawPrefix) && /^[a-z0-9._-]+$/i.test(s.slice(rawPrefix.length))) return true;
  return false;
}

function detectMime(buffer) {
  if (buffer.length > 12 && buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buffer.length > 3 && buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'image/jpeg';
  if (buffer.length > 8 && buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return 'image/png';
  return '';
}

function extForMime(mime) {
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/jpeg') return 'jpg';
  if (mime === 'image/png') return 'png';
  return '';
}

function decodeDataUrl(dataUrl, maxBytes, label) {
  if (typeof dataUrl !== 'string') throw new HttpError(400, label + ' is not a valid image.');
  const m = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, label + ' must be a JPG, PNG or WebP image.');
  let buf;
  try { buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64'); } catch (e) { throw new HttpError(400, label + ' could not be read.'); }
  if (!buf.length) throw new HttpError(400, label + ' is empty.');
  if (buf.length > maxBytes) throw new HttpError(413, label + ' is too large after optimisation. Please choose a smaller photograph.');
  const actual = detectMime(buf);
  if (!actual || actual !== m[1]) throw new HttpError(400, label + ' is not a valid JPG, PNG or WebP image.');
  return { buffer: buf, mime: actual, ext: extForMime(actual) };
}

function mediaFilePath(scope, name, kind, ext) {
  const safeScope = String(scope || 'media').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 18) || 'media';
  const rand = require('crypto').randomBytes(6).toString('hex');
  const stamp = Date.now().toString(36);
  return 'assets/uploads/' + safeScope + '-' + stamp + '-' + rand + '-' + kind + '.' + ext;
}

function cleanUploadedSegment(scope, suffix, token) {
  return scope + '-' + token + '-' + suffix;
}

/**
 * Turn a data-URL upload {lg, sm} into committed files and public URLs.
 * `ctx` accumulates bytes/uploads for this request.
 */
function processUpload(upload, scope, ctx) {
  if (!upload || typeof upload !== 'object') throw new HttpError(400, 'Invalid image upload.');
  const lg = decodeDataUrl(upload.lg, MAX_IMAGE_BYTES, 'The full-size photograph');
  const sm = upload.sm ? decodeDataUrl(upload.sm, MAX_THUMB_BYTES, 'The mobile photograph') : null;
  ctx.bytes += lg.buffer.length + (sm ? sm.buffer.length : 0);
  if (ctx.bytes > MAX_UPLOAD_DECODED) {
    throw new HttpError(413, 'These photographs are too large together. Please upload fewer photographs at once.');
  }
  ctx.count += 1;
  if (ctx.count > 30) throw new HttpError(413, 'Too many photographs in one save.');
  const safeScope = String(scope || 'media').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 16) || 'media';
  const rand = require('crypto').randomBytes(5).toString('hex');
  const stamp = Date.now().toString(36);
  const base = 'assets/uploads/' + safeScope + '-' + stamp + '-' + rand;
  const lgPath = base + '-lg.' + lg.ext;
  ctx.files.push({ path: lgPath, content: lg.buffer });
  const out = { lg: publicMediaUrl(lgPath), sm: '' };
  if (sm) {
    const smPath = base + '-sm.' + sm.ext;
    ctx.files.push({ path: smPath, content: sm.buffer });
    out.sm = publicMediaUrl(smPath);
  }
  return out;
}

function resolveImageItem(item, scope, ctx, existingFallback) {
  if (typeof item === 'string') {
    if (!mediaUrlAllowed(item)) throw new HttpError(400, 'One of the image links is not allowed.');
    return { lg: item, sm: '' };
  }
  if (item && typeof item === 'object') {
    const lg = item.lg;
    if (typeof lg === 'string' && lg.startsWith('data:')) {
      return processUpload(item, scope, ctx);
    }
    if (typeof lg === 'string' && mediaUrlAllowed(lg)) {
      const sm = typeof item.sm === 'string' && mediaUrlAllowed(item.sm) ? item.sm : '';
      return { lg, sm };
    }
  }
  if (existingFallback && typeof existingFallback === 'object') {
    if (existingFallback.lg && mediaUrlAllowed(existingFallback.lg)) {
      return { lg: existingFallback.lg, sm: mediaUrlAllowed(existingFallback.sm) ? existingFallback.sm : '' };
    }
  }
  throw new HttpError(400, 'One of the images is not valid. Please re-select the photograph.');
}

function primaryFromMedia(media) {
  const first = media && media[0] ? media[0] : { lg: '', sm: '' };
  return { image: first.lg || '', imageSm: first.sm || '' };
}

function normalizeStatus(status, stock) {
  if (status === 'coming_soon') return 'coming_soon';
  if (stock <= 0) return 'sold_out';
  return 'available';
}

function cleanKeywords(keywords, product) {
  let list = Array.isArray(keywords) ? keywords : [];
  list = list.map((k) => cleanStr(k, 30).toLowerCase()).filter(Boolean);
  if (!list.length && product) {
    list = [product.name, product.category].join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  }
  return Array.from(new Set(list)).slice(0, 20);
}

function validateTags(value, price, oldPrice) {
  const tags = Array.isArray(value) ? value : [];
  const clean = TAGS.filter((t) => tags.indexOf(t) !== -1);
  if (clean.indexOf('sale') !== -1) {
    if (!(price > 0)) throw new HttpError(400, 'A special offer needs a selling price above zero.');
    if (!(oldPrice > price)) throw new HttpError(400, 'For a special offer, the original price must be higher than the discounted price.');
  }
  return clean;
}

function productInput(input, existing, store, ctx) {
  if (!input || typeof input !== 'object') throw new HttpError(400, 'Product details are missing.');
  const name = requireStr(input.name, 2, 90, 'Product name');
  const category = cleanStr(input.category, 60);
  if (!store.categories.some((c) => c.slug === category)) throw new HttpError(400, 'Please choose a valid category.');
  const price = toInt(input.price, 'Price', 0, MAX_PRICE, false);
  let oldPrice = toInt(input.oldPrice, 'Original price', 0, MAX_PRICE, true);
  const stock = toInt(input.stock, 'Stock quantity', 0, MAX_STOCK, false);
  let status = cleanStr(input.status, 20) || 'available';
  if (STATUSES.indexOf(status) === -1) throw new HttpError(400, 'Please choose a valid availability status.');
  status = normalizeStatus(status, stock);
  // Placeholder-priced records (₦00,000) cannot carry a real discount; the
  // sale tag is dropped until a genuine price is entered.
  let requestedTags = Array.isArray(input.tags) ? input.tags.slice() : [];
  if (price === 0) { requestedTags = requestedTags.filter((t) => t !== 'sale'); oldPrice = 0; }
  const tags = validateTags(requestedTags, price, oldPrice);
  if (tags.indexOf('sale') === -1) oldPrice = 0;
  if (oldPrice && oldPrice <= price) throw new HttpError(400, 'The original price must be higher than the discounted price.');

  const description = cleanStr(input.description, 2500);
  const alt = cleanStr(input.alt, 180) || ((existing && existing.alt) || (name + ' — product photograph'));

  let media;
  if (Array.isArray(input.media)) {
    if (input.media.length > MAX_MEDIA) throw new HttpError(400, 'A product can have up to ' + MAX_MEDIA + ' photographs.');
    media = input.media.map((item, i) => resolveImageItem(item, 'prod', ctx, existing && existing.media && existing.media[i]));
  } else if (existing && Array.isArray(existing.media) && existing.media.length) {
    media = existing.media;
  } else {
    media = [];
  }
  if (!media.length) throw new HttpError(400, 'Please add at least one product photograph.');
  const first = primaryFromMedia(media);
  const base = {
    name, category, price, oldPrice, stock, status, tags,
    description, alt, media,
    image: first.image, imageSm: first.imageSm,
    keywords: cleanKeywords(input.keywords, { name, category }),
    updatedAt: new Date().toISOString()
  };
  return base;
}

function normalizeStore(raw) {
  const store = raw && typeof raw === 'object' ? raw : {};
  store.version = 1;
  store.settings = store.settings && typeof store.settings === 'object' ? store.settings : {};
  store.categories = Array.isArray(store.categories) ? store.categories : [];
  store.products = Array.isArray(store.products) ? store.products : [];
  if (!Array.isArray(store.settings.featured)) store.settings.featured = [];
  if (!Array.isArray(store.products)) store.products = [];
  return store;
}

async function readStore() {
  const text = await readText(STORE_PATH);
  if (text == null) throw new HttpError(503, 'The boutique catalogue has not been set up yet.');
  let raw;
  try { raw = JSON.parse(text); } catch (e) { throw new HttpError(503, 'The boutique catalogue could not be read.'); }
  return normalizeStore(raw);
}

function publicStore(store) {
  const s = store.settings || {};
  return {
    WHATSAPP_NUMBER,
    WHATSAPP_URL: 'https://wa.me/' + WHATSAPP_NUMBER,
    SITE_URL,
    PRICE_PLACEHOLDER: '\u20a600,000',
    CATEGORIES: store.categories.map((c) => ({
      slug: c.slug, name: c.name, short: c.short || '', long: c.long || '',
      image: c.image || '', imageSm: c.imageSm || ''
    })),
    PRODUCTS: store.products.map((p) => ({
      id: p.id, name: p.name, category: p.category, price: p.price, oldPrice: p.oldPrice || 0,
      tags: Array.isArray(p.tags) ? p.tags : [], image: p.image || '', imageSm: p.imageSm || '',
      media: Array.isArray(p.media) ? p.media : [], alt: p.alt || '', keywords: p.keywords || [],
      description: p.description || '', status: p.status || 'available', stock: p.stock || 0,
      createdAt: p.createdAt || '', updatedAt: p.updatedAt || ''
    })),
    SIGNATURE_IDS: (s.featured || []).filter((id) => store.products.some((p) => p.id === id)),
    SETTINGS: {
      announcement: s.announcement || '',
      lowStockThreshold: Number.isFinite(s.lowStockThreshold) ? s.lowStockThreshold : 3,
      hero: s.hero || {},
      promo: s.promo || {}
    },
    UPDATED_AT: store.updatedAt || ''
  };
}

function nextProductId(products) {
  let max = 0;
  products.forEach((p) => {
    const m = /^p(\d+)$/.exec(p.id || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  let n = max + 1;
  let id = 'p' + String(n).padStart(2, '0');
  while (products.some((p) => p.id === id)) { n += 1; id = 'p' + String(n).padStart(2, '0'); }
  return id;
}

function commitMessage(action) {
  return 'Boutique update: ' + action;
}

/* ---- Mutations ---------------------------------------------------------- */

async function saveProduct(input) {
  const existingId = input && typeof input.id === 'string' && input.id ? input.id : null;
  if (existingId && !/^[a-z0-9_-]{1,24}$/i.test(existingId)) throw new HttpError(400, 'Invalid product reference.');
  return commitWithRetry(async () => readStore(), async (store) => {
    const ctx = { files: [], bytes: 0, count: 0 };
    const existing = existingId ? store.products.find((p) => p.id === existingId) : null;
    if (existingId && !existing) throw new HttpError(404, 'That product no longer exists. Refresh and try again.');
    if (!existingId && (!input || input.id)) delete input.id;
    const clean = productInput(input, existing, store, ctx);
    const now = new Date().toISOString();
    let product;
    if (existing) {
      product = Object.assign({}, existing, clean, { id: existing.id, createdAt: existing.createdAt || now });
      const idx = store.products.findIndex((p) => p.id === existing.id);
      store.products[idx] = product;
    } else {
      const id = nextProductId(store.products);
      product = Object.assign({ id, createdAt: now }, clean);
      store.products.unshift(product);
    }
    store.updatedAt = now;
    return {
      files: ctx.files.concat([{ path: STORE_PATH, content: JSON.stringify(store, null, 2) + '\n' }]),
      message: commitMessage((existing ? 'edit ' : 'add ') + product.name),
      result: { product, store }
    };
  }, 'Boutique update');
}

async function deleteProduct(id) {
  if (!id || !/^[a-z0-9_-]{1,24}$/i.test(id)) throw new HttpError(400, 'Invalid product reference.');
  return commitWithRetry(async () => readStore(), async (store) => {
    const existing = store.products.find((p) => p.id === id);
    if (!existing) throw new HttpError(404, 'That product no longer exists.');
    store.products = store.products.filter((p) => p.id !== id);
    store.settings.featured = (store.settings.featured || []).filter((x) => x !== id);
    store.updatedAt = new Date().toISOString();
    return {
      files: [{ path: STORE_PATH, content: JSON.stringify(store, null, 2) + '\n' }],
      message: commitMessage('delete ' + existing.name),
      result: { deleted: id, store }
    };
  }, 'Boutique update');
}

async function patchProduct(id, patch) {
  if (!id || !/^[a-z0-9_-]{1,24}$/i.test(id)) throw new HttpError(400, 'Invalid product reference.');
  if (!patch || typeof patch !== 'object') throw new HttpError(400, 'Nothing to update.');
  return commitWithRetry(async () => readStore(), async (store) => {
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new HttpError(404, 'That product no longer exists.');
    const p = store.products[idx];
    if (patch.stock !== undefined) p.stock = toInt(patch.stock, 'Stock quantity', 0, MAX_STOCK, false);
    if (patch.status !== undefined) {
      if (STATUSES.indexOf(patch.status) === -1) throw new HttpError(400, 'Invalid availability status.');
      p.status = patch.status;
    }
    p.status = normalizeStatus(p.status || 'available', p.stock || 0);
    if (patch.tags !== undefined) {
      if (!Array.isArray(patch.tags)) throw new HttpError(400, 'Invalid product tags.');
      if (patch.tags.length > 3) throw new HttpError(400, 'Invalid product tags.');
      const nextTags = Array.from(new Set(patch.tags.filter((t) => TAGS.indexOf(t) !== -1)));
      // If sale is being switched on, require that a genuine discount already exists.
      p.tags = validateTags(nextTags, p.price || 0, p.oldPrice || 0);
      if (p.tags.indexOf('sale') === -1) p.oldPrice = 0;
    }
    p.updatedAt = new Date().toISOString();
    store.updatedAt = p.updatedAt;
    return {
      files: [{ path: STORE_PATH, content: JSON.stringify(store, null, 2) + '\n' }],
      message: commitMessage('update inventory/tags for ' + p.name),
      result: { product: p, store }
    };
  }, 'Boutique update');
}

const HERO_TEXT_FIELDS = {
  eyebrow: [1, 120], title1: [1, 80], title2: [1, 80], lead: [1, 500],
  cta1Label: [1, 40], cta2Label: [1, 40], alt: [0, 180]
};
const PROMO_TEXT_FIELDS = {
  eyebrow: [1, 80], title: [1, 100], emphasis: [1, 100], lead: [1, 400],
  cta1Label: [1, 40], cta2Label: [1, 40]
};

async function updateSettings(patch) {
  if (!patch || typeof patch !== 'object') throw new HttpError(400, 'Nothing to update.');
  return commitWithRetry(async () => readStore(), async (store) => {
    const ctx = { files: [], bytes: 0, count: 0 };
    const s = store.settings;
    const messages = [];
    let changed = false;

    if (patch.announcement !== undefined) {
      s.announcement = requireStr(patch.announcement, 1, 160, 'Announcement message');
      changed = true; messages.push('announcement');
    }
    if (patch.lowStockThreshold !== undefined) {
      s.lowStockThreshold = toInt(patch.lowStockThreshold, 'Low-stock alert level', 1, 50, false);
      changed = true; messages.push('low-stock level');
    }
    if (patch.featured !== undefined) {
      if (!Array.isArray(patch.featured)) throw new HttpError(400, 'Featured products must be a list.');
      const ids = [];
      patch.featured.forEach((id) => {
        if (typeof id === 'string' && store.products.some((p) => p.id === id) && ids.indexOf(id) === -1) ids.push(id);
      });
      if (ids.length > 12) throw new HttpError(400, 'Choose up to 12 featured pieces.');
      s.featured = ids;
      changed = true; messages.push('featured pieces');
    }

    if (patch.hero !== undefined) {
      if (!patch.hero || typeof patch.hero !== 'object') throw new HttpError(400, 'Invalid homepage banner details.');
      const hero = Object.assign({}, s.hero || {});
      for (const key of Object.keys(HERO_TEXT_FIELDS)) {
        if (patch.hero[key] !== undefined) {
          const spec = HERO_TEXT_FIELDS[key];
          hero[key] = requireStr(patch.hero[key], spec[0], spec[1], 'Homepage banner ' + key);
        }
      }
      if (patch.hero.cta1Href !== undefined) hero.cta1Href = validHref(patch.hero.cta1Href, hero.cta1Href || 'collections.html');
      if (patch.hero.cta2Href !== undefined) hero.cta2Href = validHref(patch.hero.cta2Href, hero.cta2Href || 'shop.html');
      if (patch.hero.image !== undefined) {
        if (patch.hero.image && typeof patch.hero.image === 'object') {
          const resolved = processUpload(patch.hero.image, 'hero', ctx);
          hero.image = resolved.lg; hero.imageSm = resolved.sm || '';
        } else if (typeof patch.hero.image === 'string' && !mediaUrlAllowed(patch.hero.image)) {
          throw new HttpError(400, 'The homepage banner image is not valid.');
        } else if (typeof patch.hero.image === 'string') {
          hero.image = patch.hero.image; hero.imageSm = '';
        }
      }
      s.hero = hero; changed = true; messages.push('homepage banner');
    }

    if (patch.promo !== undefined) {
      if (!patch.promo || typeof patch.promo !== 'object') throw new HttpError(400, 'Invalid campaign details.');
      const promo = Object.assign({}, s.promo || {});
      for (const key of Object.keys(PROMO_TEXT_FIELDS)) {
        if (patch.promo[key] !== undefined) {
          const spec = PROMO_TEXT_FIELDS[key];
          promo[key] = requireStr(patch.promo[key], spec[0], spec[1], 'Campaign ' + key);
        }
      }
      if (patch.promo.cta1Href !== undefined) promo.cta1Href = validHref(patch.promo.cta1Href, promo.cta1Href || 'shop.html');
      if (patch.promo.cta2Href !== undefined) promo.cta2Href = validHref(patch.promo.cta2Href, promo.cta2Href || 'collections.html');
      if (patch.promo.image !== undefined) {
        if (patch.promo.image && typeof patch.promo.image === 'object') {
          const resolved = processUpload(patch.promo.image, 'promo', ctx);
          promo.image = resolved.lg; promo.imageSm = resolved.sm || '';
        } else if (typeof patch.promo.image === 'string' && !mediaUrlAllowed(patch.promo.image)) {
          throw new HttpError(400, 'The campaign image is not valid.');
        } else if (typeof patch.promo.image === 'string') {
          promo.image = patch.promo.image; promo.imageSm = '';
        }
      }
      s.promo = promo; changed = true; messages.push('campaign section');
    }

    if (patch.categories !== undefined) {
      if (!patch.categories || typeof patch.categories !== 'object' || Array.isArray(patch.categories)) {
        throw new HttpError(400, 'Invalid collection images.');
      }
      for (const slug of Object.keys(patch.categories)) {
        const cat = store.categories.find((c) => c.slug === slug);
        if (!cat) throw new HttpError(400, 'Unknown collection: ' + slug);
        const val = patch.categories[slug];
        if (val && typeof val === 'object' && typeof val.lg === 'string' && val.lg.startsWith('data:')) {
          const resolved = processUpload(val, 'cat', ctx);
          cat.image = resolved.lg; cat.imageSm = resolved.sm || '';
        } else if (typeof val === 'string' && mediaUrlAllowed(val)) {
          cat.image = val; cat.imageSm = '';
        } else {
          throw new HttpError(400, 'Invalid image for collection ' + slug + '.');
        }
      }
      changed = true; messages.push('collection images');
    }

    if (!changed) throw new HttpError(400, 'Nothing to update.');
    store.updatedAt = new Date().toISOString();
    return {
      files: ctx.files.concat([{ path: STORE_PATH, content: JSON.stringify(store, null, 2) + '\n' }]),
      message: commitMessage(messages.join(', ')),
      result: { store }
    };
  }, 'Boutique update');
}

module.exports = {
  STORE_PATH, STATUSES, TAGS, MAX_MEDIA, WHATSAPP_NUMBER, SITE_URL,
  readStore, publicStore, saveProduct, deleteProduct, patchProduct, updateSettings,
  normalizeStore, mediaUrlAllowed, cleanStr, clone
};
