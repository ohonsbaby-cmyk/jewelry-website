/* ==========================================================================
   AMRITE COLLECTIONS — Boutique Console (admin single-page app)
   Plain ES2017+, no dependencies. All data comes from /api/admin/*.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.prototype.slice.call((ctx || document).querySelectorAll(sel));
  const icon = (name, cls) => '<svg class="' + (cls || 'icon') + '" aria-hidden="true"><use href="#ai-' + name + '"></use></svg>';

  const VIEWS = {
    overview: 'Overview',
    products: 'Products',
    inventory: 'Inventory',
    orders: 'Orders',
    homepage: 'Homepage & campaigns',
    images: 'Website images'
  };
  const STATUS_META = {
    available: { label: 'Available', cls: 'good' },
    sold_out: { label: 'Sold out', cls: 'bad' },
    coming_soon: { label: 'Coming soon', cls: 'info' }
  };
  const ORDER_STATUS = {
    pending: { label: 'Pending', cls: 'warn' },
    confirmed: { label: 'Confirmed', cls: 'info' },
    completed: { label: 'Completed', cls: 'good' },
    cancelled: { label: 'Cancelled', cls: 'bad' }
  };
  const ORDER_FLOW = ['pending', 'confirmed', 'completed', 'cancelled'];
  const TAGS = ['new', 'bestseller', 'sale'];
  const TAG_LABEL = { new: 'New arrival', bestseller: 'Best seller', sale: 'Special offer' };
  const MAX_PHOTOS = 5;
  const MAX_FEATURED = 12;
  const DEFAULTS = { heroImage: 'assets/img/hero-model.webp', promoImage: 'assets/img/editorial/editorial-gold.webp' };
  const HERO_FIELDS = ['eyebrow', 'title1', 'title2', 'lead', 'cta1Label', 'cta1Href', 'cta2Label', 'cta2Href', 'alt'];
  const PROMO_FIELDS = ['eyebrow', 'title', 'emphasis', 'lead', 'cta1Label', 'cta1Href', 'cta2Label', 'cta2Href'];
  const PHOTO_RULES = {
    product: { lgMax: 1280, lgBudget: 380 * 1024, smMax: 640, smBudget: 105 * 1024 },
    banner: { lgMax: 2000, lgBudget: 1100 * 1024, smMax: 900, smBudget: 280 * 1024 }
  };
  const PENDING_BANNER_BUDGET = 2.5 * 1024 * 1024;

  const state = {
    session: null,
    configured: {},
    store: null,
    orders: [],
    ordersError: '',
    loadedAt: 0,
    view: 'overview',
    productQuery: '',
    productCategory: 'all',
    productStatus: 'all',
    inventoryFilter: 'all',
    orderFilter: 'all',
    orderQuery: '',
    merchTab: 'featured',
    merchBusy: false,
    productForm: null,
    loginBusy: false,
    loginLockUntil: 0,
    refreshing: false,
    home: { announcement: '', hero: {}, promo: {} },
    homeUploads: { hero: null, promo: null },
    homeErrors: {},
    homeSaving: {},
    pendingImages: {},
    imageBusy: null,
    imageError: '',
    imagePublishing: false,
    stockBusy: {},
    cardBusy: false
  };

  /* ------------------------------------------------------------------------
     Formatting helpers
     ------------------------------------------------------------------------ */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(value) {
    const n = typeof value === 'number' ? value : parseFloat(String(value == null ? '' : value).replace(/[^0-9.-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function groupNum(n) {
    try { return Math.round(n).toLocaleString('en-NG'); }
    catch (e) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  }
  function fmtNaira(value) {
    const n = num(value);
    if (n <= 0) return '\u20a600,000';
    return '\u20a6' + groupNum(n);
  }
  function fmtPrice(value) {
    const n = num(value);
    return n > 0 ? '\u20a6' + groupNum(n) : '\u20a600,000';
  }
  function compactMoney(value) {
    const n = num(value);
    if (n <= 0) return '';
    if (n >= 1000000) return '\u20a6' + (n / 1000000).toFixed(n >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return '\u20a6' + Math.round(n / 1000) + 'k';
    return '\u20a6' + Math.round(n);
  }
  function asDate(value) {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtDate(value) {
    const d = asDate(value);
    if (!d) return '\u2014';
    try { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return d.toDateString(); }
  }
  function fmtTime(value) {
    const d = asDate(value);
    if (!d) return '';
    try { return d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function fmtDateTime(value) {
    const d = asDate(value);
    if (!d) return '\u2014';
    return fmtDate(d) + ', ' + fmtTime(d);
  }
  function timeAgo(value) {
    const d = asDate(value);
    if (!d) return '';
    const sec = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
    if (sec < 60) return 'just now';
    const min = Math.round(sec / 60);
    if (min < 60) return min + ' min ago';
    const hr = Math.round(min / 60);
    if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
    const day = Math.round(hr / 24);
    if (day < 7) return day + (day === 1 ? ' day ago' : ' days ago');
    return fmtDate(d);
  }
  function hourGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }
  function todayLine() {
    try { return new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }
    catch (e) { return ''; }
  }

  /* ------------------------------------------------------------------------
     Store helpers
     ------------------------------------------------------------------------ */
  function settings() { return (state.store && state.store.settings) || {}; }
  function products() { return (state.store && state.store.products) || []; }
  function categories() { return (state.store && state.store.categories) || []; }
  function productById(id) {
    const list = products();
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function catName(slug) {
    const list = categories();
    for (let i = 0; i < list.length; i++) if (list[i].slug === slug) return list[i].name;
    return slug || 'Uncategorised';
  }
  function threshold() {
    const n = Number(settings().lowStockThreshold);
    return isFinite(n) && n >= 1 ? Math.floor(n) : 3;
  }
  function effectiveStatus(p) {
    if (!p) return 'sold_out';
    if (p.status === 'coming_soon') return 'coming_soon';
    if (p.status === 'sold_out' || num(p.stock) <= 0) return 'sold_out';
    return 'available';
  }
  function isLow(p) {
    return effectiveStatus(p) === 'available' && num(p.stock) > 0 && num(p.stock) <= threshold();
  }
  function statusPill(p) {
    const meta = STATUS_META[effectiveStatus(p)] || STATUS_META.available;
    return '<span class="pill pill--' + meta.cls + '">' + meta.label + '</span>';
  }
  function tagChips(p) {
    const tags = Array.isArray(p.tags) ? p.tags : [];
    if (!tags.length) return '<span class="cell-sub">No badges</span>';
    return tags.map((t) => '<span class="badge-tag badge-tag--' + esc(t) + '">' + esc(TAG_LABEL[t] || t) + '</span>').join('');
  }
  /* Stored artwork paths ("assets/img/...") are relative to the site root, while the
     console lives under /admin/ - make sure every image resolves from the root. */
  function assetUrl(u) {
    const s = String(u == null ? '' : u).trim();
    if (!s) return '';
    if (s.charAt(0) === '/' || /^(?:data:|blob:|https?:)/i.test(s)) return s;
    return '/' + s.replace(/^\.?\//, '');
  }
  function productImg(p, cls) {
    const src = assetUrl(p && (p.image || (p.imageSm || '')));
    if (!src) return '<span class="' + (cls || '') + '"></span>';
    return '<img class="' + (cls || '') + '" src="' + esc(src) + '" alt="" loading="lazy">';
  }
  function accountForDiscount(p) {
    return num(p.price) > 0 && num(p.oldPrice) > num(p.price);
  }

  /* ------------------------------------------------------------------------
     Toast + dialogs
     ------------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(message, isError) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('is-error', !!isError);
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), isError ? 4200 : 2800);
  }
  function showModal(dlg) { if (dlg && !dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); } }
  function closeModal(dlg) { if (dlg && dlg.open) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } }

  function confirmAction(opts) {
    return new Promise((resolve) => {
      const dlg = $('#confirm-dialog');
      const o = opts || {};
      const tone = o.tone === 'bad' ? 'bad' : 'gold';
      dlg.innerHTML =
        '<div class="modal__panel confirm-panel" role="document">' +
          '<span class="empty__icon">' + icon(o.icon || (tone === 'bad' ? 'alert' : 'alert')) + '</span>' +
          '<h2 class="modal__title" id="confirm-title">' + esc(o.title || 'Are you sure?') + '</h2>' +
          '<p>' + esc(o.text || '') + '</p>' +
          '<div class="confirm-actions">' +
            '<button type="button" class="btn btn--outline" data-confirm-no>' + esc(o.cancelLabel || 'Cancel') + '</button>' +
            '<button type="button" class="btn ' + (tone === 'bad' ? 'btn--danger' : 'btn--gold') + '" data-confirm-yes>' + esc(o.confirmLabel || 'Confirm') + '</button>' +
          '</div>' +
        '</div>';
      let done = false;
      const finish = (result) => {
        if (done) return;
        done = true;
        dlg.removeEventListener('close', onClose);
        if (dlg.open) dlg.close();
        resolve(result);
      };
      const onClose = () => { if (!done) { done = true; resolve(false); } };
      dlg.addEventListener('close', onClose);
      dlg.querySelector('[data-confirm-yes]').addEventListener('click', () => finish(true));
      dlg.querySelector('[data-confirm-no]').addEventListener('click', () => finish(false));
      showModal(dlg);
      const no = dlg.querySelector('[data-confirm-no]');
      if (no) no.focus();
    });
  }

  /* ------------------------------------------------------------------------
     API layer
     ------------------------------------------------------------------------ */
  async function api(path, opts) {
    const o = opts || {};
    const headers = { 'Accept': 'application/json' };
    if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    if (o.admin !== false) headers['X-Amrite-Admin'] = '1';
    let res;
    try {
      res = await fetch('/api/' + path, {
        method: o.method || 'GET',
        headers: headers,
        credentials: 'same-origin',
        cache: 'no-store',
        body: o.body !== undefined ? JSON.stringify(o.body) : undefined
      });
    } catch (e) {
      const err = new Error('We could not reach the secure service. Please check your internet connection and try again.');
      err.status = 0;
      throw err;
    }
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    if (!res.ok) {
      const rawErr = data && data.error;
      const errText = typeof rawErr === 'string' ? rawErr : (rawErr && typeof rawErr.message === 'string' ? rawErr.message : '');
      const err = new Error(errText || ('The request could not be completed (' + res.status + ').'));
      err.status = res.status;
      err.retryAfter = res.headers.get('Retry-After');
      if (res.status === 401 && !o.noAuthRedirect && path !== 'admin/login') {
        handleExpired();
      }
      throw err;
    }
    return data || {};
  }

  /* ------------------------------------------------------------------------
     Image optimisation (browser-side, before upload)
     Two variants per photo: lg for desktop and sm for phones. WebP when the
     browser can encode it, high-quality JPEG otherwise.
     ------------------------------------------------------------------------ */
  function dataUrlBytes(dataUrl) {
    const i = dataUrl.indexOf(',');
    const b64 = i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
    let pad = 0;
    if (b64.slice(-2) === '==') pad = 2; else if (b64.slice(-1) === '=') pad = 1;
    return Math.floor(b64.length * 3 / 4) - pad;
  }
  let webpSupport = null;
  function supportsWebp() {
    if (webpSupport !== null) return webpSupport;
    try { webpSupport = document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; }
    catch (e) { webpSupport = false; }
    return webpSupport;
  }
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          URL.revokeObjectURL(url);
          reject(new Error('That photo appears to be empty or damaged. Please choose another one.'));
          return;
        }
        resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('This photo could not be read on this device. Please choose a JPG, PNG or WebP image, or take a new photo with your camera.'));
      };
      img.src = url;
    });
  }
  function drawCanvas(image, srcW, srcH, maxDim, flatten) {
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare this photograph.');
    if (flatten) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, w, h);
    return canvas;
  }
  function shrinkCanvas(canvas, factor) {
    const next = document.createElement('canvas');
    next.width = Math.max(1, Math.round(canvas.width * factor));
    next.height = Math.max(1, Math.round(canvas.height * factor));
    const ctx = next.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, next.width, next.height);
    return next;
  }
  function encodeCanvas(canvas, mime, budget) {
    const top = canvas.toDataURL(mime, 0.9);
    if (dataUrlBytes(top) <= budget) return top;
    let lo = 0.3, hi = 0.9, best = null;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      const out = canvas.toDataURL(mime, mid);
      if (dataUrlBytes(out) <= budget) { best = out; lo = mid; } else { hi = mid; }
    }
    return best;
  }
  function encodeVariant(image, srcW, srcH, maxDim, budget, mime) {
    let canvas = drawCanvas(image, srcW, srcH, maxDim, mime !== 'image/webp');
    let out = encodeCanvas(canvas, mime, budget);
    let attempts = 0;
    while (!out && attempts < 4) {
      canvas = shrinkCanvas(canvas, 0.8);
      out = encodeCanvas(canvas, mime, budget);
      attempts += 1;
    }
    if (!out) throw new Error('This photograph has so much fine detail that it could not be optimised. Please choose a slightly smaller or simpler photo.');
    return out;
  }
  async function optimisePhoto(file, kind) {
    if (!file) throw new Error('No photo was selected.');
    if (file.type && !/^image\//i.test(file.type)) throw new Error('Please choose an image file — JPG, PNG or WebP.');
    if (file.size > 45 * 1024 * 1024) throw new Error('That photo is very large (over 45 MB). Please choose a smaller one.');
    const rules = PHOTO_RULES[kind] || PHOTO_RULES.product;
    const mime = supportsWebp() ? 'image/webp' : 'image/jpeg';
    const loaded = await loadImage(file);
    try {
      const lg = encodeVariant(loaded.source, loaded.width, loaded.height, rules.lgMax, rules.lgBudget, mime);
      let sm = '';
      if (Math.max(loaded.width, loaded.height) > rules.smMax) {
        sm = encodeVariant(loaded.source, loaded.width, loaded.height, rules.smMax, rules.smBudget, mime);
      }
      return { lg: lg, sm: sm, bytes: dataUrlBytes(lg) + (sm ? dataUrlBytes(sm) : 0) };
    } finally {
      loaded.release();
    }
  }
  function fmtBytes(n) {
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  }

  /* ------------------------------------------------------------------------
     Session, login and app shell
     ------------------------------------------------------------------------ */
  let expiryTimer = null;
  let loginLockTimer = null;

  function setLoginError(message) {
    const el = $('#login-error');
    if (!el) return;
    if (!message) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = message;
  }
  function setLoginBusy(busy) {
    const btn = $('#login-submit');
    if (!btn) return;
    btn.disabled = !!busy || !!(state.loginLockUntil && state.loginLockUntil > Date.now());
    btn.classList.toggle('is-busy', !!busy);
    btn.innerHTML = busy ? '<span class="spinner"></span><span>Signing in…</span>' : icon('lock') + '<span>Sign in to console</span>';
  }
  function stopLoginLock() {
    if (loginLockTimer) { clearInterval(loginLockTimer); loginLockTimer = null; }
    state.loginLockUntil = 0;
    const btn = $('#login-submit');
    if (btn) btn.disabled = false;
  }
  function startLoginLock(seconds) {
    const until = Date.now() + Math.max(1, seconds) * 1000;
    state.loginLockUntil = until;
    if (loginLockTimer) clearInterval(loginLockTimer);
    const tick = () => {
      const left = Math.ceil((until - Date.now()) / 1000);
      const btn = $('#login-submit');
      if (left <= 0) {
        stopLoginLock();
        setLoginBusy(false);
        setLoginError('You can try signing in again now.');
        return;
      }
      const mm = Math.floor(left / 60), ss = left % 60;
      const clock = mm + ':' + String(ss).padStart(2, '0');
      setLoginError('Too many attempts. For your security, please wait ' + clock + ' before trying again.');
      if (btn) { btn.disabled = true; btn.classList.remove('is-busy'); btn.innerHTML = icon('lock') + '<span>Please wait ' + clock + '</span>'; }
    };
    tick();
    loginLockTimer = setInterval(tick, 1000);
  }

  function clearExpiryTimer() {
    if (expiryTimer) { clearTimeout(expiryTimer); expiryTimer = null; }
  }
  function updateExpiryLabel() {
    const el = $('#session-expiry');
    if (!el) return;
    el.textContent = state.expiresAt ? 'until ' + fmtTime(state.expiresAt) : '8 hours';
  }
  function scheduleExpiry() {
    clearExpiryTimer();
    updateExpiryLabel();
    if (!state.expiresAt) return;
    const ms = state.expiresAt - Date.now();
    if (ms <= 0) { handleExpired(); return; }
    expiryTimer = setTimeout(handleExpired, Math.min(ms, 2147480000));
  }

  function showLogin(reason) {
    clearExpiryTimer();
    ['#product-dialog', '#order-dialog', '#confirm-dialog'].forEach((s) => { const d = $(s); if (d) closeModal(d); });
    closeSidebar();
    const app = $('#app-view'), login = $('#login-view');
    if (app) app.hidden = true;
    if (login) login.hidden = false;
    document.body.classList.remove('is-locked');
    const unconfigured = reason === 'unconfigured' || (state.configured && state.configured.auth === false);
    const setup = $('#login-setup');
    if (setup) setup.hidden = !unconfigured;
    const pw = $('#login-password');
    if (pw) { pw.value = ''; pw.classList.remove('is-invalid'); pw.disabled = !!unconfigured; }
    stopLoginLock();
    if (unconfigured) {
      setLoginError('');
      const btn = $('#login-submit');
      if (btn) { btn.disabled = true; btn.classList.remove('is-busy'); btn.innerHTML = icon('lock') + '<span>Awaiting secure setup</span>'; }
    } else {
      if (reason === 'expired') setLoginError('Your session has ended. Please sign in again to continue.');
      else if (reason && reason !== 'signedout') setLoginError(reason);
      else setLoginError('');
      setLoginBusy(false);
    }
    document.title = 'Sign in — AMRITE COLLECTIONS';
    if (pw && !unconfigured) setTimeout(() => { try { pw.focus(); } catch (e) { /* ignore */ } }, 60);
  }

  function wipeSensitive() {
    clearExpiryTimer();
    state.store = null; state.orders = []; state.ordersError = ''; state.loadedAt = 0;
    state.productForm = null; state.merchBusy = false; state.cardBusy = false;
    state.pendingImages = {}; state.imageBusy = null; state.imagePublishing = false; state.imageError = '';
    state.homeUploads = { hero: null, promo: null }; state.homeErrors = {}; state.homeSaving = {};
    state.home = { announcement: '', hero: {}, promo: {} };
    state.stockBusy = {}; state.refreshing = false;
    const main = $('#main'); if (main) main.innerHTML = '';
    ['#product-dialog', '#order-dialog', '#confirm-dialog'].forEach((s) => { const d = $(s); if (d) { closeModal(d); d.innerHTML = ''; } });
  }
  function handleExpired() {
    if (!state.session) return;
    state.session = null;
    wipeSensitive();
    showLogin('expired');
  }
  function loadingHTML(text) {
    return '<div class="loading"><span class="loading__ring" aria-hidden="true"></span><span>' + esc(text || 'Loading…') + '</span></div>';
  }
  function loadErrorHTML(message) {
    return '<section class="view"><div class="panel panel--accent"><div class="empty">' +
      '<span class="empty__icon">' + icon('alert') + '</span>' +
      '<h2 class="empty__title">We could not open your boutique</h2>' +
      '<p class="empty__text">' + esc(message || 'Something went wrong while loading your data.') + '</p>' +
      '<div class="empty__actions"><button type="button" class="btn btn--gold" data-action="retry-load">' + icon('refresh') + 'Try again</button>' +
      '<button type="button" class="btn btn--outline" data-action="logout">' + icon('logout') + 'Sign out</button></div>' +
      '</div></div></section>';
  }
  function viewFromHash() {
    const key = String(location.hash || '').replace(/^#\/?/, '').split(/[/?]/)[0];
    return VIEWS[key] ? key : 'overview';
  }
  function applyViewChrome() {
    $$('.nav-item[data-view]').forEach((b) => b.classList.toggle('is-active', b.dataset.view === state.view));
    const t = $('#topbar-title');
    if (t) t.textContent = VIEWS[state.view] || 'Overview';
  }
  function openSidebar() {
    const sb = $('#sidebar'), sc = $('#sidebar-scrim'), b = $('#sidebar-open');
    if (sb) sb.classList.add('is-open');
    if (sc) sc.hidden = false;
    if (b) b.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-locked');
  }
  function closeSidebar() {
    const sb = $('#sidebar'), sc = $('#sidebar-scrim'), b = $('#sidebar-open');
    if (sb) sb.classList.remove('is-open');
    if (sc) sc.hidden = true;
    if (b) b.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
  }

  async function loadData() {
    const res = await api('admin/data');
    if (!res.store) throw new Error('The boutique catalogue could not be read.');
    state.store = res.store;
    state.orders = Array.isArray(res.orders) ? res.orders : [];
    state.ordersError = res.ordersError || '';
    state.configured = res.configured || state.configured || {};
    state.loadedAt = Date.now();
  }
  async function loadApp() {
    ['#product-dialog', '#order-dialog', '#confirm-dialog'].forEach((s) => { const d = $(s); if (d) closeModal(d); });
    state.productForm = null; state.pendingImages = {}; state.imageBusy = null; state.imageError = '';
    state.homeUploads = { hero: null, promo: null }; state.homeErrors = {}; state.homeSaving = {};
    state.merchBusy = false; state.stockBusy = {};
    $('#login-view').hidden = true;
    $('#app-view').hidden = false;
    document.title = 'Boutique Console — AMRITE COLLECTIONS';
    $('#main').innerHTML = loadingHTML('Opening your boutique…');
    closeSidebar();
    try { await loadData(); }
    catch (err) {
      if (err.status === 401) return;
      $('#main').innerHTML = loadErrorHTML(err.message);
      return;
    }
    state.view = viewFromHash();
    resetAllHomeDrafts();
    applyViewChrome();
    render();
    scheduleExpiry();
  }

  async function onLoginSubmit(e) {
    if (e) e.preventDefault();
    if (state.loginBusy) return;
    if (state.loginLockUntil && state.loginLockUntil > Date.now()) return;
    const input = $('#login-password');
    const pw = input ? input.value : '';
    if (!pw) {
      setLoginError('Please enter your password.');
      if (input) { input.classList.add('is-invalid'); input.focus(); }
      return;
    }
    state.loginBusy = true;
    setLoginError('');
    input.classList.remove('is-invalid');
    setLoginBusy(true);
    try {
      const res = await api('admin/login', { method: 'POST', body: { password: pw }, noAuthRedirect: true });
      input.value = '';
      state.session = { authenticated: true };
      state.expiresAt = Number(res.expiresAt) || (Date.now() + 8 * 3600 * 1000);
      state.loginBusy = false;
      await loadApp();
    } catch (err) {
      state.loginBusy = false;
      if (err.status === 429 && err.retryAfter) {
        setLoginBusy(false);
        startLoginLock(Number(err.retryAfter) || 60);
        return;
      }
      setLoginBusy(false);
      if (err.status === 401) setLoginError('Incorrect password. Please try again.');
      else {
        setLoginError(err.message || 'Sign in failed. Please try again.');
        if (err.status === 503) { const setup = $('#login-setup'); if (setup) setup.hidden = false; }
      }
      if (input) { input.classList.add('is-invalid'); input.focus(); input.select(); }
    }
  }

  async function doLogout() {
    try { await api('admin/logout', { method: 'POST', noAuthRedirect: true }); }
    catch (err) {
      if (err.status !== 401) { toast('We could not sign you out. Please check your connection and try again.', true); return; }
    }
    state.session = null;
    wipeSensitive();
    showLogin('signedout');
    toast('You have been signed out securely.');
  }

  async function refreshData() {
    if (state.refreshing || !state.store) return;
    state.refreshing = true;
    const btn = $('#refresh-btn');
    if (btn) btn.classList.add('is-busy');
    try {
      await loadData();
      refreshCleanHomeDrafts();
      render();
      toast('Boutique data refreshed.');
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'Could not refresh data.', true);
    } finally {
      state.refreshing = false;
      if (btn) btn.classList.remove('is-busy');
    }
  }

  async function setView(view) {
    if (!VIEWS[view]) view = 'overview';
    closeSidebar();
    if (!state.store) { loadApp(); return; }
    if (state.view === 'homepage' && view !== 'homepage' && homeAnyDirty()) {
      const ok = await confirmAction({
        title: 'Discard unsaved changes?',
        text: 'You have homepage edits that are not published yet. Leaving this page will discard them.',
        confirmLabel: 'Discard changes', cancelLabel: 'Keep editing', tone: 'bad'
      });
      if (!ok) return;
    }
    state.view = view;
    if (view === 'homepage' && !homeAnyDirty()) resetAllHomeDrafts();
    try { history.replaceState(null, '', '#' + view); } catch (e) { /* ignore */ }
    applyViewChrome();
    render();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------------
     Rendering dispatcher + shared fragments
     ------------------------------------------------------------------------ */
  function render() {
    const main = $('#main');
    if (!main) return;
    if (!state.store) { if (state.session) main.innerHTML = loadingHTML('Opening your boutique…'); return; }
    const views = { overview: viewOverview, products: viewProducts, inventory: viewInventory, orders: viewOrders, homepage: viewHomepage, images: viewImages };
    main.innerHTML = (views[state.view] || viewOverview)();
    updateNavBadges();
  }
  function updateNavBadges() {
    const pc = $('#nav-products-count');
    if (pc) pc.textContent = String(products().length);
    const oc = $('#nav-orders-count');
    if (oc) {
      const pending = (state.orders || []).filter((o) => (o.status || 'pending') === 'pending').length;
      oc.textContent = state.ordersError ? '' : (pending > 0 ? String(pending) : '');
      oc.hidden = !oc.textContent;
      oc.title = pending + ' pending order' + (pending === 1 ? '' : 's');
    }
    const ia = $('#nav-inventory-alert');
    if (ia) {
      const attention = products().filter((p) => effectiveStatus(p) !== 'coming_soon' && (effectiveStatus(p) === 'sold_out' || isLow(p))).length;
      ia.hidden = attention === 0;
      ia.title = attention + ' piece' + (attention === 1 ? '' : 's') + ' need stock attention';
    }
  }
  function statCard(label, valueHtml, sub, ic, variant) {
    return '<article class="stat-card' + (variant ? ' stat-card--' + variant : '') + '">' +
      '<div class="stat-card__top"><span class="stat-card__label">' + esc(label) + '</span><span class="stat-card__icon">' + icon(ic) + '</span></div>' +
      '<div class="stat-card__value">' + valueHtml + '</div>' +
      '<p class="stat-card__sub">' + esc(sub) + '</p></article>';
  }
  function panelHead(eyebrow, titleHtml, sub, right) {
    return '<div class="panel__head"><div>' +
      '<span class="panel__eyebrow">' + esc(eyebrow) + '</span>' +
      '<h2 class="panel__title">' + titleHtml + '</h2>' +
      (sub ? '<p class="panel__sub" style="margin-top:5px">' + esc(sub) + '</p>' : '') +
      '</div>' + (right ? '<div class="panel__head-actions">' + right + '</div>' : '') + '</div>';
  }
  function noticeHTML(tone, text, ico) {
    return '<div class="notice notice--' + tone + '">' + icon(ico || 'alert') + '<div>' + text + '</div></div>';
  }
  function orderPill(status) {
    const meta = ORDER_STATUS[status] || ORDER_STATUS.pending;
    return '<span class="pill pill--' + meta.cls + '">' + meta.label + '</span>';
  }
  function customerName(o) {
    return (o && o.customer && o.customer.name) ? o.customer.name : 'Customer';
  }

  /* ------------------------------------------------------------------------
     Analytics helpers
     ------------------------------------------------------------------------ */
  function orderStats() {
    const list = state.orders || [];
    const out = { total: list.length, pending: 0, confirmed: 0, completed: 0, cancelled: 0, sales: 0, earned: 0, pendingValue: 0, itemsSold: 0, sellers: [], byDay: [] };
    const map = new Map();
    list.forEach((o) => {
      const st = o.status || 'pending';
      if (st === 'cancelled') { out.cancelled += 1; return; }
      const value = num(o.subtotal);
      out.sales += value;
      const items = Array.isArray(o.items) ? o.items : [];
      out.itemsSold += num(o.itemCount) || items.reduce((n, it) => n + num(it.qty), 0);
      if (st === 'pending') { out.pending += 1; out.pendingValue += value; }
      else if (st === 'confirmed') { out.confirmed += 1; out.earned += value; }
      else if (st === 'completed') { out.completed += 1; out.earned += value; }
      items.forEach((it) => {
        const cur = map.get(it.id) || { id: it.id, name: it.name || 'Piece', qty: 0, revenue: 0 };
        cur.qty += num(it.qty);
        cur.revenue += num(it.lineTotal) || (num(it.price) * num(it.qty));
        map.set(it.id, cur);
      });
    });
    out.sellers = Array.from(map.values()).sort((a, b) => (b.qty - a.qty) || (b.revenue - a.revenue));
    out.byDay = lastSevenDays(list);
    return out;
  }
  function lastSevenDays(list) {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      let label = '';
      try { label = d.toLocaleDateString('en-GB', { weekday: 'short' }); } catch (e) { label = ''; }
      days.push({ key: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), label: label, value: 0, orders: 0 });
    }
    const index = {};
    days.forEach((d) => { index[d.key] = d; });
    list.forEach((o) => {
      if ((o.status || 'pending') === 'cancelled') return;
      const d = asDate(o.createdAt);
      if (!d) return;
      const key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (index[key]) { index[key].value += num(o.subtotal); index[key].orders += 1; }
    });
    return days;
  }

  /* ------------------------------------------------------------------------
     View: Overview
     ------------------------------------------------------------------------ */
  function viewOverview() {
    const st = orderStats();
    const list = products();
    const available = list.filter((p) => effectiveStatus(p) === 'available');
    const low = list.filter(isLow);
    const out = list.filter((p) => effectiveStatus(p) === 'sold_out');
    const soon = list.filter((p) => effectiveStatus(p) === 'coming_soon');
    const units = list.reduce((n, p) => n + num(p.stock), 0);
    const ordersKnown = !state.ordersError;

    let notices = '';
    if (state.configured && state.configured.orders === false) {
      notices = noticeHTML('bad', '<strong>Order collection is not fully configured.</strong><br>Customer orders placed at checkout cannot be saved until the order key and repository access are added to this deployment.', 'alert');
    }

    const cards = '<div class="stat-grid stat-grid--four">' +
      statCard('Total sales', esc(fmtPrice(st.sales)), ordersKnown ? (st.total ? fmtPrice(st.earned) + ' confirmed or completed' + (st.pending ? ' · ' + fmtPrice(st.pendingValue) + ' pending' : '') : 'No orders yet') : 'Orders unavailable', 'diamond', 'gold') +
      statCard('Total orders', ordersKnown ? String(st.total) : '\u2014', ordersKnown ? (st.total ? st.pending + ' pending · ' + st.confirmed + ' confirmed · ' + st.completed + ' completed' : 'Orders will appear here') : 'Could not load orders', 'receipt', '') +
      statCard('Pieces in catalogue', String(list.length), available.length + ' available · ' + low.length + ' low stock · ' + out.length + ' out of stock', 'box', '') +
      statCard('Units in stock', String(units), (low.length ? low.length + ' low-stock alert' + (low.length === 1 ? '' : 's') : 'Stock levels look healthy') + (soon.length ? ' · ' + soon.length + ' coming soon' : ''), 'sparkle', (low.length || out.length) ? 'warn' : '') +
    '</div>';

    /* Recent orders */
    let recentBody;
    const recent = ordersKnown ? state.orders.slice(0, 6) : [];
    if (!ordersKnown) {
      recentBody = '<div class="empty"><span class="empty__icon">' + icon('alert') + '</span><h3 class="empty__title">Orders are unavailable</h3><p class="empty__text">' + esc(state.ordersError) + '</p></div>';
    } else if (!recent.length) {
      recentBody = '<div class="empty"><span class="empty__icon">' + icon('receipt') + '</span><h3 class="empty__title">No orders yet</h3><p class="empty__text">When a customer completes checkout on your website, their order appears here — ready for you to confirm on WhatsApp.</p><div class="empty__actions"><a class="btn btn--outline" href="/checkout.html" target="_blank" rel="noopener">' + icon('external') + 'View checkout page</a></div></div>';
    } else {
      recentBody = '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
        recent.map((o) => '<tr>' +
          '<td data-label="Order"><span class="cell-strong">' + esc(o.id) + '</span><span class="cell-sub">' + esc(timeAgo(o.createdAt)) + '</span></td>' +
          '<td data-label="Customer"><span class="cell-strong">' + esc(customerName(o)) + '</span><span class="cell-sub">' + esc((o.customer && o.customer.phone) || '') + '</span></td>' +
          '<td data-label="Total" class="num"><span class="cell-price">' + esc(fmtPrice(o.subtotal)) + '</span></td>' +
          '<td data-label="Status">' + orderPill(o.status) + '</td>' +
          '<td data-label="Actions"><div class="row-actions"><button type="button" class="link-btn link-btn--solid" data-action="view-order" data-id="' + esc(o.id) + '">View ' + icon('arrow-right') + '</button></div></td>' +
        '</tr>').join('') + '</tbody></table></div>';
    }
    const recentPanel = '<div class="panel">' +
      panelHead('Client orders', 'Latest <em>orders</em>', '', ordersKnown && st.total > 6 ? '<button type="button" class="btn btn--outline btn--sm" data-action="goto" data-view="orders">All ' + st.total + ' orders</button>' : '') +
      '<div class="panel__body panel__body--flush">' + recentBody + '</div></div>';

    /* Best sellers */
    let bestBody;
    if (!ordersKnown) {
      bestBody = '<p class="preview-note" style="margin:0">Best sellers will appear once orders can be loaded.</p>';
    } else if (!st.sellers.length) {
      bestBody = '<div class="watch-empty" style="padding:6px 0 2px">' + icon('sparkle') + '<span>No sales yet. Your best-selling pieces will be ranked here as orders arrive.</span></div>';
    } else {
      const maxQty = st.sellers[0].qty || 1;
      bestBody = '<div class="mix-list">' + st.sellers.slice(0, 6).map((s) => '<div class="mix-row">' +
        '<span class="mix-row__name" title="' + esc(s.name) + '">' + esc(s.name) + '</span>' +
        '<div class="mix-row__track"><div class="mix-row__fill" style="width:' + Math.max(8, Math.round((s.qty / maxQty) * 100)) + '%"></div></div>' +
        '<span class="mix-row__val">' + s.qty + ' sold</span></div>').join('') + '</div>' +
        '<p class="preview-note">Ranked by pieces sold across all orders that were not cancelled · ' + esc(fmtPrice(st.sellers.reduce((n, s) => n + s.revenue, 0))) + ' in sales.</p>';
    }
    const bestPanel = '<div class="panel">' + panelHead('What moves', 'Best <em>sellers</em>', '') + '<div class="panel__body">' + bestBody + '</div></div>';

    /* Sales pulse */
    const maxDay = Math.max.apply(null, st.byDay.map((d) => d.value).concat([0]));
    const weekTotal = st.byDay.reduce((n, d) => n + d.value, 0);
    const pulse = '<div class="pulse" role="img" aria-label="Order value over the last seven days">' + st.byDay.map((d) => {
      const h = maxDay > 0 ? Math.max(4, Math.round((d.value / maxDay) * 100)) : 0;
      const tip = d.label + ' · ' + (d.orders ? d.orders + ' order' + (d.orders === 1 ? '' : 's') + ' · ' : '') + fmtPrice(d.value);
      return '<div class="pulse__col' + (d.value > 0 ? '' : ' is-zero') + '" title="' + esc(tip) + '">' +
        '<span class="pulse__val">' + (d.value > 0 ? esc(compactMoney(d.value)) : '') + '</span>' +
        '<div class="pulse__track"><div class="pulse__bar" style="height:' + h + '%"></div></div>' +
        '<span class="pulse__label">' + esc(d.label) + '</span></div>';
    }).join('') + '</div>' +
      '<p class="preview-note">' + (ordersKnown ? (weekTotal > 0 ? 'Order value received over the last seven days · ' + esc(fmtPrice(weekTotal)) + ' in total.' : 'No orders in the last seven days. New orders will light up this chart.') : 'Sales history is unavailable while orders cannot be loaded.') + '</p>';
    const pulsePanel = '<div class="panel">' + panelHead('Momentum', 'Sales <em>pulse</em>', 'The last seven days') + '<div class="panel__body">' + pulse + '</div></div>';

    /* Stock watch */
    const watch = list.filter((p) => effectiveStatus(p) !== 'coming_soon' && (effectiveStatus(p) === 'sold_out' || isLow(p)))
      .sort((a, b) => (num(a.stock) - num(b.stock)));
    let watchBody;
    if (!watch.length) {
      watchBody = '<div class="watch-empty">' + icon('check') + '<span>Every piece on sale is comfortably in stock.</span></div>';
    } else {
      watchBody = '<div class="watch-list">' + watch.slice(0, 6).map((p) => {
        const es = effectiveStatus(p);
        const note = es === 'sold_out' ? 'Out of stock' : 'Only ' + num(p.stock) + ' left';
        return '<div class="watch-item">' + productImg(p, 'watch-item__img') +
          '<div class="watch-item__body"><span class="watch-item__name">' + esc(p.name) + '</span><span class="watch-item__meta">' + esc(note) + ' · ' + esc(catName(p.category)) + '</span></div>' +
          '<button type="button" class="link-btn" data-action="goto" data-view="inventory">Manage</button></div>';
      }).join('') + '</div>';
    }
    const watchPanel = '<div class="panel">' + panelHead('Stock watch', 'Needs <em>attention</em>', 'Low-stock level: ' + threshold() + ' piece' + (threshold() === 1 ? '' : 's')) + '<div class="panel__body">' + watchBody + '</div></div>';

    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">' + esc(hourGreeting()) + (todayLine() ? ' · ' + esc(todayLine()) : '') + '</span>' +
        '<h1 class="view-title" id="view-title">Your boutique, <em>at a glance.</em></h1>' +
        '<p class="view-lead">Here is how Amrite Collections is doing today — sales, orders and the pieces that need your attention.</p></div>' +
        '<div class="view-head__actions"><a class="btn btn--outline" href="/" target="_blank" rel="noopener">' + icon('external') + 'View website</a>' +
        '<button type="button" class="btn btn--gold" data-action="add-product">' + icon('plus') + 'Add product</button></div>' +
      '</div>' +
      notices + cards +
      '<div class="grid-2 grid-2--wide" style="margin-bottom:18px">' + recentPanel + bestPanel + '</div>' +
      '<div class="grid-2">' + pulsePanel + watchPanel + '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     View: Products
     ------------------------------------------------------------------------ */
  function hasProductFilter() {
    return !!state.productQuery.trim() || state.productCategory !== 'all' || state.productStatus !== 'all';
  }
  function filteredProducts() {
    const q = state.productQuery.trim().toLowerCase();
    return products().filter((p) => {
      if (state.productCategory !== 'all' && p.category !== state.productCategory) return false;
      const es = effectiveStatus(p);
      if (state.productStatus === 'low') { if (!isLow(p)) return false; }
      else if (state.productStatus !== 'all' && es !== state.productStatus) return false;
      if (!q) return true;
      const hay = [p.name, p.id, p.category, catName(p.category), p.description, (p.keywords || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  function productsResultsHTML() {
    const all = products();
    if (!all.length) {
      return '<div class="empty"><span class="empty__icon">' + icon('diamond') + '</span><h3 class="empty__title">Your catalogue is waiting</h3><p class="empty__text">Add your first piece — a name, a price and a photograph are all you need to get started.</p><div class="empty__actions"><button type="button" class="btn btn--gold" data-action="add-product">' + icon('plus') + 'Add first product</button></div></div>';
    }
    const list = filteredProducts();
    const meta = '<div class="toolbar-meta"><span>Showing <strong>' + list.length + '</strong> of <strong>' + all.length + '</strong> piece' + (all.length === 1 ? '' : 's') + '</span>' + (hasProductFilter() ? '<span>Filters are active</span>' : '<span>Newest pieces appear first</span>') + '</div>';
    if (!list.length) {
      return meta + '<div class="empty"><span class="empty__icon">' + icon('search') + '</span><h3 class="empty__title">No pieces match</h3><p class="empty__text">Try a different search, or clear the filters to see your whole catalogue again.</p><div class="empty__actions"><button type="button" class="btn btn--outline" data-action="clear-product-filters">Clear filters</button></div></div>';
    }
    return meta + '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Piece</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Availability</th><th scope="col">Stock</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      list.map((p) => {
        const stock = num(p.stock);
        const low = isLow(p);
        const sale = Array.isArray(p.tags) && p.tags.indexOf('sale') !== -1 && num(p.oldPrice) > num(p.price) && num(p.price) > 0;
        const photos = Array.isArray(p.media) ? p.media.length : 0;
        return '<tr>' +
          '<td data-label="Piece"><div class="cell-product">' + productImg(p, 'cell-product__img') +
            '<div><button type="button" class="cell-product__name" data-action="edit-product" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
            '<span class="cell-product__meta">' + esc(p.id) + ' · ' + (photos ? photos + ' photo' + (photos === 1 ? '' : 's') : 'no photos') + '</span>' +
            '<span class="cell-tags" style="margin-top:6px">' + tagChips(p) + '</span></div></div></td>' +
          '<td data-label="Category"><span class="cell-sub" style="font-size:11px;color:var(--text)">' + esc(catName(p.category)) + '</span></td>' +
          '<td data-label="Price" class="num"><span class="cell-price' + (num(p.price) > 0 ? '' : ' cell-price--placeholder') + '">' + esc(fmtPrice(p.price)) + '</span>' + (sale ? '<span class="cell-price__old">' + esc(fmtPrice(p.oldPrice)) + '</span>' : '') + '</td>' +
          '<td data-label="Availability">' + statusPill(p) + '</td>' +
          '<td data-label="Stock" class="num"><span class="cell-strong">' + stock + '</span>' + (low ? '<span class="cell-sub" style="color:var(--warn)">Low stock</span>' : '') + '</td>' +
          '<td data-label="Actions"><div class="row-actions">' +
            '<button type="button" class="link-btn link-btn--solid" data-action="edit-product" data-id="' + esc(p.id) + '">' + icon('edit') + 'Edit</button>' +
            '<button type="button" class="link-btn link-btn--danger" data-action="delete-product" data-id="' + esc(p.id) + '">' + icon('trash') + 'Delete</button>' +
          '</div></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function renderProductsResults() {
    const box = $('#products-results');
    if (box) box.innerHTML = productsResultsHTML();
    const clr = $('#clear-product-filters');
    if (clr) clr.hidden = !hasProductFilter();
  }
  function viewProducts() {
    const cats = categories();
    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">Catalogue</span><h1 class="view-title" id="view-title">Your <em>products.</em></h1>' +
        '<p class="view-lead">Add pieces, refine names, prices, descriptions and photographs, or retire pieces you no longer offer. Every publish shows on the live website straight away.</p></div>' +
        '<div class="view-head__actions"><a class="btn btn--outline" href="/shop.html" target="_blank" rel="noopener">' + icon('external') + 'View shop</a>' +
        '<button type="button" class="btn btn--gold" data-action="add-product">' + icon('plus') + 'Add product</button></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + icon('search') + '<label class="sr-only" for="product-search">Search products</label><input id="product-search" type="search" placeholder="Search by name, code or keyword…" value="' + esc(state.productQuery) + '" autocomplete="off" data-product-search></div>' +
          '<label class="sr-only" for="product-cat">Filter by category</label><select class="select" id="product-cat" data-product-cat><option value="all">All categories</option>' +
            cats.map((c) => '<option value="' + esc(c.slug) + '"' + (state.productCategory === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' +
          '<label class="sr-only" for="product-status">Filter by availability</label><select class="select" id="product-status" data-product-status>' +
            [['all', 'Any availability'], ['available', 'Available'], ['low', 'Low stock'], ['sold_out', 'Sold out'], ['coming_soon', 'Coming soon']].map((o) => '<option value="' + o[0] + '"' + (state.productStatus === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
          '<button type="button" class="btn btn--ghost btn--sm" id="clear-product-filters" data-action="clear-product-filters"' + (hasProductFilter() ? '' : ' hidden') + '>' + icon('x') + 'Clear</button>' +
        '</div>' +
        '<div id="products-results">' + productsResultsHTML() + '</div>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     View: Inventory
     ------------------------------------------------------------------------ */
  function inventoryCounts() {
    const list = products();
    return {
      all: list.length,
      available: list.filter((p) => effectiveStatus(p) === 'available').length,
      low: list.filter(isLow).length,
      out: list.filter((p) => effectiveStatus(p) === 'sold_out').length,
      soon: list.filter((p) => effectiveStatus(p) === 'coming_soon').length
    };
  }
  function inventoryFiltered() {
    const f = state.inventoryFilter;
    return products().filter((p) => {
      const es = effectiveStatus(p);
      if (f === 'low') return isLow(p);
      if (f === 'out') return es === 'sold_out';
      if (f === 'soon') return es === 'coming_soon';
      if (f === 'available') return es === 'available';
      return true;
    });
  }
  function inventoryResultsHTML() {
    const all = products();
    const th = threshold();
    if (!all.length) {
      return '<div class="empty"><span class="empty__icon">' + icon('box') + '</span><h3 class="empty__title">No pieces to track yet</h3><p class="empty__text">Add a product and its stock will be tracked here.</p><div class="empty__actions"><button type="button" class="btn btn--gold" data-action="add-product">' + icon('plus') + 'Add product</button></div></div>';
    }
    const list = inventoryFiltered();
    if (!list.length) {
      const msgs = {
        low: ['No low-stock pieces', 'Every available piece is above your alert level of ' + th + '.'],
        out: ['Nothing is out of stock', 'All of your pieces are available or coming soon.'],
        soon: ['No coming-soon pieces', 'Pieces you mark as coming soon will appear here.'],
        available: ['No pieces available right now', 'Restock a sold-out piece to make it available again.']
      };
      const m = msgs[state.inventoryFilter] || ['Nothing to show', 'Try another filter.'];
      return '<div class="empty"><span class="empty__icon">' + icon('check') + '</span><h3 class="empty__title">' + esc(m[0]) + '</h3><p class="empty__text">' + esc(m[1]) + '</p></div>';
    }
    return '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Piece</th><th scope="col">Price</th><th scope="col">Stock quantity</th><th scope="col">Availability</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      list.map((p) => {
        const es = effectiveStatus(p);
        const stock = num(p.stock);
        const low = isLow(p);
        const busy = !!state.stockBusy[p.id];
        let stockHint = '';
        if (es === 'sold_out') stockHint = '<span class="stock-zero-hint">Out of stock — add units to restore</span>';
        else if (es === 'coming_soon') stockHint = '<span class="cell-sub">Teased, not yet on sale</span>';
        else if (low) stockHint = '<span class="cell-sub" style="color:var(--warn)">Low stock · alert at ' + th + '</span>';
        const actions = [];
        if (es === 'available') {
          actions.push('<button type="button" class="link-btn" data-action="inv-mark-out" data-id="' + esc(p.id) + '"' + (busy ? ' disabled' : '') + '>' + icon('x') + 'Mark out of stock</button>');
        }
        if (es === 'coming_soon') {
          actions.push('<button type="button" class="link-btn link-btn--solid" data-action="inv-open" data-id="' + esc(p.id) + '"' + (busy || stock <= 0 ? ' disabled title="Add stock first"' : '') + '>' + icon('check') + 'Open for sale</button>');
        }
        actions.push('<button type="button" class="link-btn" data-action="edit-product" data-id="' + esc(p.id) + '">' + icon('edit') + 'Edit details</button>');
        const editor = '<div class="stock-cell"><div class="stock-editor">' +
            '<button type="button" class="stock-editor__btn" data-action="stock-step" data-id="' + esc(p.id) + '" data-step="-1" aria-label="Decrease stock for ' + esc(p.name) + '"' + (busy || stock <= 0 ? ' disabled' : '') + '>' + icon('minus') + '</button>' +
            '<input type="number" inputmode="numeric" min="0" max="1000000" step="1" value="' + stock + '" data-stock-input="' + esc(p.id) + '" aria-label="Stock quantity for ' + esc(p.name) + '"' + (busy ? ' disabled' : '') + '>' +
            '<button type="button" class="stock-editor__btn" data-action="stock-step" data-id="' + esc(p.id) + '" data-step="1" aria-label="Increase stock for ' + esc(p.name) + '"' + (busy ? ' disabled' : '') + '>' + icon('plus') + '</button>' +
          '</div>' + (busy ? '<span class="spinner" aria-label="Saving stock"></span>' : '') + '</div>' + stockHint;
        return '<tr>' +
          '<td data-label="Piece"><div class="cell-product">' + productImg(p, 'cell-product__img') +
            '<div><button type="button" class="cell-product__name" data-action="edit-product" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
            '<span class="cell-product__meta">' + esc(catName(p.category)) + ' · ' + esc(p.id) + '</span>' +
            (low ? '<span class="cell-tags" style="margin-top:5px"><span class="pill pill--warn">Low stock</span></span>' : '') + '</div></div></td>' +
          '<td data-label="Price" class="num"><span class="cell-price' + (num(p.price) > 0 ? '' : ' cell-price--placeholder') + '">' + esc(fmtPrice(p.price)) + '</span></td>' +
          '<td data-label="Stock">' + editor + '</td>' +
          '<td data-label="Availability">' + statusPill(p) + '</td>' +
          '<td data-label="Actions"><div class="inv-actions">' + actions.join('') + '</div></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function viewInventory() {
    const c = inventoryCounts();
    const th = threshold();
    const tabs = [['all', 'All pieces', c.all], ['low', 'Low stock', c.low], ['out', 'Out of stock', c.out], ['soon', 'Coming soon', c.soon]];
    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">Stockroom</span><h1 class="view-title" id="view-title">Stock &amp; <em>inventory.</em></h1>' +
        '<p class="view-lead">Keep quantities accurate so customers only order what is truly available. At zero units a piece is marked sold out automatically — add stock again and it returns to sale.</p></div>' +
        '<div class="view-head__actions"><button type="button" class="btn btn--gold" data-action="add-product">' + icon('plus') + 'Add product</button></div>' +
      '</div>' +
      '<div class="stat-grid stat-grid--four">' +
        statCard('Available now', String(c.available), 'Ready for customers to order', 'check', '') +
        statCard('Low stock', String(c.low), 'At or below ' + th + ' unit' + (th === 1 ? '' : 's') + ' remaining', 'alert', c.low ? 'warn' : '') +
        statCard('Out of stock', String(c.out), 'Shown as sold out on the website', 'x', c.out ? 'bad' : '') +
        statCard('Coming soon', String(c.soon), 'Teased, but not yet on sale', 'clock', '') +
      '</div>' +
      '<div class="panel">' +
        panelHead('Stockroom', 'Stock <em>levels</em>', 'Adjust quantities with the – and + buttons, or type a number. Every change saves straight away.',
          '<form class="threshold-form" data-threshold-form novalidate>' +
            '<div class="field"><label for="th-input">Low-stock alert ≤</label><input id="th-input" name="threshold" type="number" inputmode="numeric" min="1" max="50" step="1" value="' + th + '" required></div>' +
            '<button type="submit" class="btn btn--outline btn--sm">' + icon('save') + 'Save level</button>' +
          '</form>') +
        '<div class="filter-tabs" aria-label="Filter inventory">' +
          tabs.map((t) => '<button type="button" class="filter-tab' + (state.inventoryFilter === t[0] ? ' is-active' : '') + '" aria-pressed="' + (state.inventoryFilter === t[0]) + '" data-action="inventory-filter" data-filter="' + t[0] + '">' + esc(t[1]) + '<span class="filter-tab__count">' + t[2] + '</span></button>').join('') +
        '</div>' +
        '<div id="inventory-results">' + inventoryResultsHTML() + '</div>' +
      '</div>' +
    '</section>';
  }
  async function patchStock(id, rawValue) {
    if (state.stockBusy[id]) return;
    const p = productById(id);
    if (!p) return;
    const value = Number(rawValue);
    if (rawValue === '' || !isFinite(value) || Math.floor(value) !== value || value < 0 || value > 1000000) {
      toast('Enter a whole number between 0 and 1,000,000.', true);
      render();
      return;
    }
    const prev = num(p.stock);
    if (value === prev) { render(); return; }
    state.stockBusy[id] = true;
    render();
    let message = '';
    try {
      const res = await api('admin/products', { method: 'PATCH', body: { id: id, stock: value } });
      state.store = res.store;
      const np = res.product || productById(id) || p;
      const wasSoldOut = prev <= 0 && effectiveStatus(p) === 'sold_out';
      if (value === 0) message = np.name + ' is now out of stock and shows as sold out on the website.';
      else if (wasSoldOut) message = np.name + ' is back in stock and available to order.';
      else message = np.name + ': ' + value + ' unit' + (value === 1 ? '' : 's') + ' in stock.';
      if (value > 0 && effectiveStatus(np) === 'sold_out') message = np.name + ': ' + value + ' unit' + (value === 1 ? '' : 's') + ' in stock.';
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'Stock could not be updated.', true);
    } finally {
      delete state.stockBusy[id];
    }
    if (state.store) { render(); if (message) toast(message); }
  }
  async function patchInventoryStatus(id, fields, okMessage) {
    if (state.stockBusy[id]) return;
    const p = productById(id);
    if (!p) return;
    state.stockBusy[id] = true;
    render();
    let message = '';
    try {
      const res = await api('admin/products', { method: 'PATCH', body: Object.assign({ id: id }, fields) });
      state.store = res.store;
      const np = res.product || productById(id) || p;
      message = okMessage || (np.name + ' updated.');
      if (fields.status === 'available' && effectiveStatus(np) === 'sold_out') message = np.name + ' has no stock yet — add units to make it available.';
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'Update failed. Please try again.', true);
    } finally {
      delete state.stockBusy[id];
    }
    if (state.store) { render(); if (message) toast(message); }
  }
  async function saveThreshold(input) {
    const value = Number(input && input.value);
    if (!isFinite(value) || Math.floor(value) !== value || value < 1 || value > 50) {
      toast('Choose a whole number between 1 and 50 for the low-stock alert.', true);
      if (input) { input.focus(); input.select(); }
      return;
    }
    if (value === threshold()) { toast('Low-stock alert is already set to ' + value + '.'); return; }
    const btn = input && input.form ? input.form.querySelector('button[type="submit"]') : null;
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
    try {
      const res = await api('admin/settings', { method: 'PATCH', body: { lowStockThreshold: value } });
      state.store = res.store;
      refreshCleanHomeDrafts();
      toast('Low-stock alert level saved — alerting at ' + value + ' unit' + (value === 1 ? '' : 's') + ' or fewer.');
      render();
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'The alert level could not be saved.', true);
      if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    }
  }

  /* ------------------------------------------------------------------------
     View: Orders
     ------------------------------------------------------------------------ */
  function waNumber(phone) {
    let d = String(phone || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length === 11 && d.charAt(0) === '0') d = '234' + d.slice(1);
    return d;
  }
  function waLink(phone, text) {
    const d = waNumber(phone);
    if (!d) return '';
    return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function orderWaMessage(o) {
    const first = customerName(o).split(/\s+/)[0] || 'there';
    const n = num(o.itemCount);
    return 'Hello ' + first + ', thank you for shopping with Amrite Collections. This is about your order ' + o.id + ' (' + n + ' item' + (n === 1 ? '' : 's') + ', ' + fmtPrice(o.subtotal) + ').';
  }
  function findOrder(id) {
    const list = state.orders || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function filteredOrders() {
    const q = state.orderQuery.trim().toLowerCase();
    return (state.orders || []).filter((o) => {
      const st = o.status || 'pending';
      if (state.orderFilter !== 'all' && st !== state.orderFilter) return false;
      if (!q) return true;
      const c = o.customer || {}, d = o.delivery || {};
      const hay = [o.id, c.name, c.phone, c.email, d.city, d.state, d.address, (o.items || []).map((i) => i.name).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }
  function ordersResultsHTML() {
    if (state.ordersError) {
      return '<div class="empty"><span class="empty__icon">' + icon('alert') + '</span><h3 class="empty__title">Orders are unavailable</h3><p class="empty__text">' + esc(state.ordersError) + '</p></div>';
    }
    const all = state.orders || [];
    if (!all.length) {
      return '<div class="empty"><span class="empty__icon">' + icon('receipt') + '</span><h3 class="empty__title">No orders yet</h3><p class="empty__text">When a customer completes checkout on your website, their order appears here privately. You can then confirm it, mark it completed, or message the customer on WhatsApp.</p><div class="empty__actions"><a class="btn btn--outline" href="/shop.html" target="_blank" rel="noopener">' + icon('external') + 'Open the shop</a></div></div>';
    }
    const list = filteredOrders();
    const meta = '<div class="toolbar-meta"><span>Showing <strong>' + list.length + '</strong> of <strong>' + all.length + '</strong> order' + (all.length === 1 ? '' : 's') + '</span><span>Newest orders appear first</span></div>';
    if (!list.length) {
      return meta + '<div class="empty"><span class="empty__icon">' + icon('search') + '</span><h3 class="empty__title">No orders match</h3><p class="empty__text">Try a different search or clear the status filter.</p><div class="empty__actions"><button type="button" class="btn btn--outline" data-action="clear-order-filters">Clear filters</button></div></div>';
    }
    return meta + '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      list.map((o) => {
        const c = o.customer || {};
        const items = Array.isArray(o.items) ? o.items : [];
        const count = num(o.itemCount) || items.reduce((n, it) => n + num(it.qty), 0);
        const names = items.slice(0, 2).map((it) => (it.name || 'Piece') + ' × ' + it.qty).join(', ') + (items.length > 2 ? ' + ' + (items.length - 2) + ' more' : '');
        const wa = waLink(c.phone, orderWaMessage(o));
        return '<tr>' +
          '<td data-label="Order"><span class="cell-strong">' + esc(o.id) + '</span><span class="cell-sub">' + esc(fmtDateTime(o.createdAt)) + '</span></td>' +
          '<td data-label="Customer"><span class="cell-strong">' + esc(c.name || 'Customer') + '</span><span class="cell-sub">' + esc(c.phone || '') + '</span></td>' +
          '<td data-label="Items"><span class="cell-sub" style="color:var(--text)">' + count + ' item' + (count === 1 ? '' : 's') + '</span><span class="cell-sub">' + esc(names) + '</span></td>' +
          '<td data-label="Total" class="num"><span class="cell-price">' + esc(fmtPrice(o.subtotal)) + '</span></td>' +
          '<td data-label="Status">' + orderPill(o.status) + '</td>' +
          '<td data-label="Actions"><div class="row-actions">' +
            '<button type="button" class="link-btn link-btn--solid" data-action="view-order" data-id="' + esc(o.id) + '">' + icon('eye') + 'View</button>' +
            (wa ? '<a class="link-btn" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer" aria-label="Chat with ' + esc(c.name || 'the customer') + ' on WhatsApp">' + icon('whatsapp') + 'WhatsApp</a>' : '<span class="link-btn" aria-disabled="true" style="opacity:.4" title="No phone number on this order">' + icon('whatsapp') + 'WhatsApp</span>') +
          '</div></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function updateOrdersClearButton() {
    const clr = $('#clear-order-filters');
    if (clr) clr.hidden = !(state.orderQuery.trim() || state.orderFilter !== 'all');
  }
  function renderOrdersResults() {
    const box = $('#orders-results');
    if (box) box.innerHTML = ordersResultsHTML();
    updateOrdersClearButton();
  }
  function viewOrders() {
    const all = state.orders || [];
    const counts = { all: all.length, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
    all.forEach((o) => { const s = o.status || 'pending'; if (counts[s] !== undefined) counts[s] += 1; });
    const tabs = [['all', 'All'], ['pending', 'Pending'], ['confirmed', 'Confirmed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
    const active = state.orderQuery.trim() || state.orderFilter !== 'all';
    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">Client orders</span><h1 class="view-title" id="view-title">Orders &amp; <em>customers.</em></h1>' +
        '<p class="view-lead">Every order placed at checkout arrives here privately. Track each one from pending to completed, and reach your customer on WhatsApp in one tap. Customer details never appear on the public website.</p></div>' +
        '<div class="view-head__actions"><a class="btn btn--outline" href="/checkout.html" target="_blank" rel="noopener">' + icon('external') + 'View checkout</a></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="toolbar">' +
          '<div class="search-box">' + icon('search') + '<label class="sr-only" for="order-search">Search orders</label><input id="order-search" type="search" placeholder="Search order number, name, phone or city…" value="' + esc(state.orderQuery) + '" autocomplete="off" data-order-search></div>' +
          '<button type="button" class="btn btn--ghost btn--sm" id="clear-order-filters" data-action="clear-order-filters"' + (active ? '' : ' hidden') + '>' + icon('x') + 'Clear</button>' +
        '</div>' +
        '<div class="filter-tabs" aria-label="Filter orders by status">' +
          tabs.map((t) => '<button type="button" class="filter-tab' + (state.orderFilter === t[0] ? ' is-active' : '') + '" aria-pressed="' + (state.orderFilter === t[0]) + '" data-action="order-filter" data-filter="' + t[0] + '">' + t[1] + '<span class="filter-tab__count">' + (counts[t[0]] || 0) + '</span></button>').join('') +
        '</div>' +
        '<div id="orders-results">' + ordersResultsHTML() + '</div>' +
      '</div>' +
    '</section>';
  }

  function renderOrderDialog(id) {
    const dlg = $('#order-dialog');
    const o = findOrder(id);
    if (!dlg) return;
    if (!o) { closeModal(dlg); return; }
    const c = o.customer || {};
    const d = o.delivery || {};
    const items = Array.isArray(o.items) ? o.items : [];
    const wa = waLink(c.phone, orderWaMessage(o));
    const tel = String(c.phone || '').replace(/[^+0-9]/g, '');
    const hist = (Array.isArray(o.statusHistory) && o.statusHistory.length ? o.statusHistory : [{ status: o.status || 'pending', at: o.createdAt }]).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const lines = items.map((it) => {
      const p = productById(it.id);
      const thumb = (p && p.image) ? '<img class="order-line__img" src="' + esc(assetUrl(p.image)) + '" alt="" loading="lazy">' : '<span class="order-line__img order-line__img--empty">' + icon('diamond') + '</span>';
      return '<div class="order-line">' + thumb +
        '<div><span class="order-line__name">' + esc(it.name || (p && p.name) || 'Piece') + '</span>' +
        '<span class="order-line__meta">' + esc(fmtPrice(it.price)) + ' × ' + esc(String(it.qty)) + (p ? '' : ' · no longer in catalogue') + '</span></div>' +
        '<span class="order-line__total">' + esc(fmtPrice(num(it.lineTotal) || (num(it.price) * num(it.qty)))) + '</span></div>';
    }).join('');
    const address = [d.address, [d.city, d.state].filter(Boolean).join(', ')].filter(Boolean).join('\n');
    const count = num(o.itemCount) || items.reduce((n, it) => n + num(it.qty), 0);
    dlg.innerHTML = '<div class="modal__panel" role="document">' +
      '<div class="modal__head"><div>' +
        '<span class="modal__eyebrow">Placed ' + esc(fmtDateTime(o.createdAt)) + '</span>' +
        '<h2 class="modal__title" id="order-dialog-title">' + esc(o.id) + '</h2>' +
        '<div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">' + orderPill(o.status) + '<span class="cell-sub">Updated ' + esc(timeAgo(o.updatedAt || o.createdAt)) + '</span></div>' +
      '</div><button type="button" class="icon-btn modal__close" data-od-close aria-label="Close order details">' + icon('x') + '</button></div>' +
      '<div class="modal__body"><div class="order-grid">' +
        '<div>' +
          '<section class="order-block"><h3 class="order-block__title">' + icon('box') + 'Pieces ordered</h3>' +
            '<div class="order-lines">' + (lines || '<p class="cell-sub">No items recorded on this order.</p>') + '</div>' +
            '<div class="order-totals">' +
              '<div class="order-totals__row"><span>Subtotal · ' + count + ' item' + (count === 1 ? '' : 's') + '</span><span>' + esc(fmtPrice(o.subtotal)) + '</span></div>' +
              '<div class="order-totals__row"><span>Delivery</span><span>Arranged on WhatsApp</span></div>' +
              '<div class="order-totals__row order-totals__row--grand"><span>Order total</span><span>' + esc(fmtPrice(o.subtotal)) + '</span></div>' +
            '</div>' +
          '</section>' +
          '<section class="order-block"><h3 class="order-block__title">' + icon('user') + 'Customer &amp; delivery</h3>' +
            '<div class="order-customer__name">' + esc(c.name || 'Customer') + '</div>' +
            '<div class="order-contact" style="margin-top:10px">' +
              (c.phone ? '<div class="order-contact__row">' + icon('phone') + '<span><a href="tel:' + esc(tel) + '">' + esc(c.phone) + '</a></span></div>' : '') +
              (c.email ? '<div class="order-contact__row">' + icon('mail') + '<span><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></span></div>' : '') +
              (address ? '<div class="order-contact__row">' + icon('pin') + '<span class="order-address">' + esc(address).replace(/\n/g, '<br>') + '</span></div>' : '') +
            '</div>' +
            (d.notes ? '<div class="order-notes"><strong>Customer note:</strong> ' + esc(d.notes) + '</div>' : '') +
          '</section>' +
        '</div>' +
        '<div>' +
          '<section class="order-block"><h3 class="order-block__title">' + icon('whatsapp') + 'Reach the customer</h3>' +
            '<p class="cell-sub" style="margin-bottom:2px">Opens WhatsApp with a ready-written message about this order.</p>' +
            '<div class="wa-actions">' +
              (wa ? '<a class="btn btn--whatsapp" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer">' + icon('whatsapp') + 'WhatsApp customer</a>' : '<button type="button" class="btn btn--whatsapp" disabled>' + icon('whatsapp') + 'No phone number</button>') +
              (tel ? '<a class="btn btn--outline" href="tel:' + esc(tel) + '">' + icon('phone') + 'Call</a>' : '') +
            '</div>' +
          '</section>' +
          '<section class="order-block"><h3 class="order-block__title">' + icon('clock') + 'Update order status</h3>' +
            '<form class="status-form" id="order-status-form" data-order-id="' + esc(o.id) + '" novalidate>' +
              '<label class="sr-only" for="order-status-select">Order status</label>' +
              '<select id="order-status-select" name="status">' + ORDER_FLOW.map((s) => '<option value="' + s + '"' + ((o.status || 'pending') === s ? ' selected' : '') + '>' + ORDER_STATUS[s].label + '</option>').join('') + '</select>' +
              '<button type="submit" class="btn btn--gold">' + icon('save') + 'Save status</button>' +
            '</form>' +
            '<p class="form-error" id="order-status-error" role="alert" hidden style="margin-top:9px"></p>' +
            '<p class="cell-sub" style="margin-top:9px">Pending → Confirmed → Completed. Cancelled orders stay in your history but are left out of sales totals.</p>' +
          '</section>' +
          '<section class="order-block"><h3 class="order-block__title">' + icon('receipt') + 'Order history</h3>' +
            '<div class="timeline">' + hist.map((h) => '<div class="timeline__item"><span class="timeline__dot"></span><span><strong>' + esc((ORDER_STATUS[h.status] || { label: h.status }).label) + '</strong></span><span class="timeline__time">' + esc(fmtDateTime(h.at)) + '</span></div>').join('') + '</div>' +
          '</section>' +
        '</div>' +
      '</div></div>' +
      '<div class="modal__foot"><span class="modal__foot-note">Customer details are confidential — stored encrypted and never shown on the public website.</span><button type="button" class="btn btn--outline" data-od-close>Close</button></div>' +
    '</div>';
  }
  function openOrderDialog(id) {
    renderOrderDialog(id);
    const dlg = $('#order-dialog');
    if (dlg && dlg.innerHTML.trim()) showModal(dlg);
  }
  async function updateOrderStatus(id, status, btn) {
    const errEl = $('#order-status-error');
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
    if (!ORDER_STATUS[status]) return;
    const order = findOrder(id);
    if (!order) return;
    if ((order.status || 'pending') === status) {
      toast('This order is already marked ' + ORDER_STATUS[status].label.toLowerCase() + '.');
      return;
    }
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); btn.innerHTML = '<span class="spinner"></span><span>Saving…</span>'; }
    try {
      const res = await api('admin/orders', { method: 'PATCH', body: { id: id, status: status } });
      const idx = state.orders.findIndex((o) => o.id === id);
      if (idx !== -1 && res.order) state.orders[idx] = res.order;
      render();
      const dlg = $('#order-dialog');
      if (dlg && dlg.open) renderOrderDialog(id);
      toast('Order ' + id + ' marked ' + ORDER_STATUS[status].label.toLowerCase() + '.');
    } catch (err) {
      if (err.status !== 401) {
        if (errEl) { errEl.hidden = false; errEl.textContent = err.message || 'The order status could not be updated.'; }
        if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); btn.innerHTML = icon('save') + '<span>Save status</span>'; }
      }
    }
  }

  /* ------------------------------------------------------------------------
     View: Homepage & campaigns (draft-based editing with live preview)
     ------------------------------------------------------------------------ */
  const HOME_SAVE_LABEL = { announcement: 'Save ribbon', hero: 'Save banner', promo: 'Save campaign' };
  function fieldOr(value, fallback) { return value == null ? fallback : String(value); }

  function resetHomeDraft(section) {
    const s = settings();
    if (section === 'announcement' || section === 'all') {
      state.home.announcement = fieldOr(s.announcement, '');
      delete state.homeErrors.announcement;
    }
    if (section === 'hero' || section === 'all') {
      const h = s.hero || {};
      const d = {};
      HERO_FIELDS.forEach((k) => { d[k] = fieldOr(h[k], ''); });
      state.home.hero = d;
      state.homeUploads.hero = null;
      delete state.homeErrors.hero; delete state.homeErrors['upload:hero'];
    }
    if (section === 'promo' || section === 'all') {
      const p = s.promo || {};
      const d = {};
      PROMO_FIELDS.forEach((k) => { d[k] = fieldOr(p[k], ''); });
      state.home.promo = d;
      state.homeUploads.promo = null;
      delete state.homeErrors.promo; delete state.homeErrors['upload:promo'];
    }
  }
  function resetAllHomeDrafts() { resetHomeDraft('all'); }
  function homeDirty(section) {
    const s = settings();
    if (section === 'announcement') return String(state.home.announcement || '').trim() !== String(fieldOr(s.announcement, '')).trim();
    if (section === 'hero') {
      if (state.homeUploads.hero) return true;
      const h = s.hero || {};
      return HERO_FIELDS.some((k) => String(state.home.hero[k] == null ? '' : state.home.hero[k]).trim() !== String(fieldOr(h[k], '')).trim());
    }
    if (section === 'promo') {
      if (state.homeUploads.promo) return true;
      const p = s.promo || {};
      return PROMO_FIELDS.some((k) => String(state.home.promo[k] == null ? '' : state.home.promo[k]).trim() !== String(fieldOr(p[k], '')).trim());
    }
    return false;
  }
  function homeAnyDirty() { return homeDirty('announcement') || homeDirty('hero') || homeDirty('promo'); }
  function refreshCleanHomeDrafts() {
    if (!state.store) return;
    ['announcement', 'hero', 'promo'].forEach((sec) => { if (!homeDirty(sec)) resetHomeDraft(sec); });
  }
  function homeImageSrc(section) {
    const up = state.homeUploads[section];
    if (up) return typeof up === 'string' ? assetUrl(up) : up.lg;
    const obj = section === 'hero' ? (settings().hero || {}) : (settings().promo || {});
    return assetUrl(obj.image || '');
  }
  function heroCarouselPreviewSrc() {
    const up = state.homeUploads.hero;
    if (up) {
      const upSrc = typeof up === 'string' ? up : up.lg;
      if (upSrc && upSrc !== DEFAULTS.heroImage) return assetUrl(upSrc);
    }
    const stored = (settings().hero || {}).image || '';
    if (stored && stored !== DEFAULTS.heroImage) return assetUrl(stored);
    const featured = (state.store && state.store.settings && Array.isArray(state.store.settings.featured)) ? state.store.settings.featured : [];
    const order = featured.concat(products().map((p) => p.id));
    for (let i = 0; i < order.length; i++) {
      const p = productById(order[i]);
      if (p && (p.image || p.imageSm)) return assetUrl(p.image || p.imageSm);
    }
    return assetUrl(stored || DEFAULTS.heroImage);
  }
  function heroPreviewHTML() {
    const h = state.home.hero || {};
    const src = heroCarouselPreviewSrc();
    return '<div class="preview-frame preview-frame--hero">' +
      '<div class="preview-hero__copy">' +
        '<span class="preview-hero__eyebrow">' + esc(h.eyebrow || '') + '</span>' +
        '<div class="preview-hero__title">' + esc(h.title1 || '') + '<em>' + esc(h.title2 || '') + '</em></div>' +
        '<p class="preview-hero__lead">' + esc(h.lead || '') + '</p>' +
        '<div class="preview-hero__btns"><span class="preview-btn">' + esc(h.cta1Label || '') + '</span><span class="preview-btn preview-btn--gold">' + esc(h.cta2Label || '') + '</span></div>' +
      '</div>' +
      '<div class="preview-hero__media">' + (src ? '<img src="' + esc(src) + '" alt="">' : '') + '</div>' +
    '</div>';
  }
  function promoPreviewHTML() {
    const p = state.home.promo || {};
    const src = homeImageSrc('promo');
    return '<div class="preview-frame preview-frame--promo">' +
      (src ? '<div class="preview-promo__bg" style="background-image:url(\'' + esc(src) + '\')"></div>' : '') +
      '<div class="preview-promo__shade"></div>' +
      '<div class="preview-promo__inner">' +
        '<span class="preview-promo__eyebrow">' + esc(p.eyebrow || '') + '</span>' +
        '<div class="preview-promo__title">' + esc(p.title || '') + '<em>' + esc(p.emphasis || '') + '</em></div>' +
        '<p class="preview-promo__lead">' + esc(p.lead || '') + '</p>' +
        '<div class="preview-promo__btns"><span class="preview-btn">' + esc(p.cta1Label || '') + '</span><span class="preview-btn preview-btn--line">' + esc(p.cta2Label || '') + '</span></div>' +
      '</div>' +
    '</div>';
  }
  function homeInput(section, key, value, opts) {
    const o = opts || {};
    return '<div class="field' + (o.full ? ' field--full' : '') + '">' +
      '<label for="' + section + '-' + key + '">' + esc(o.label || key) + '</label>' +
      '<input id="' + section + '-' + key + '" type="text" data-home="' + section + '.' + key + '" value="' + esc(value == null ? '' : value) + '" maxlength="' + (o.max || 120) + '" placeholder="' + esc(o.placeholder || '') + '" autocomplete="off" required>' +
      (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') +
    '</div>';
  }
  function homePhotoHTML(section) {
    const up = state.homeUploads[section];
    const src = section === 'hero' ? heroCarouselPreviewSrc() : homeImageSrc(section);
    const def = DEFAULTS[section + 'Image'];
    const title = section === 'hero' ? 'Opening photo (optional)' : 'Campaign photo';
    const busy = state.imageBusy === 'home:' + section;
    const storedHero = section === 'hero' ? ((settings().hero || {}).image || '') : '';
    const upSrc = up ? (typeof up === 'string' ? up : up.lg) : '';
    const heroCustom = section === 'hero' && (up ? upSrc !== DEFAULTS.heroImage : !!(storedHero && storedHero !== DEFAULTS.heroImage));
    const isDefault = section === 'hero' ? !heroCustom : (!up && src === def);
    const err = state.homeErrors['upload:' + section];
    return '<div class="field">' +
      '<span class="field-label">' + title + '</span>' +
      '<div style="display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap">' +
        (src ? '<img src="' + esc(src) + '" alt="" style="width:78px;height:98px;object-fit:cover;border:1px solid var(--line);background:#0c0a08;flex:none">' : '') +
        '<div style="flex:1 1 200px;min-width:0">' +
          '<label class="upload-zone' + (busy ? ' is-busy' : '') + '">' +
            '<input type="file" accept="image/*" data-home-file="' + section + '"' + (busy ? ' disabled' : '') + '>' +
            '<span class="upload-zone__icon">' + (busy ? '<span class="spinner"></span>' : icon('upload')) + '</span>' +
            '<span class="upload-zone__text"><strong>' + (busy ? 'Optimising photo…' : 'Replace photo') + '</strong><small>From your phone or computer — optimised for mobile &amp; desktop automatically.</small></span>' +
          '</label>' +
          (section === 'hero' ? '<p class="hint" style="margin-top:8px">Your hero automatically plays photos of your featured pieces. A photo added here appears first as an opening slide; choose "Use original artwork" to show product photos only.</p>' : '') +
          (up ? '<p class="preview-note" style="color:var(--gold-pale)">New photo ready — save this section to publish it.</p>' : '') +
          (!isDefault ? '<div style="margin-top:8px"><button type="button" class="btn btn--ghost btn--sm" data-action="home-photo-reset" data-section="' + section + '">' + icon('refresh') + 'Use original artwork</button></div>' : '') +
        '</div>' +
      '</div>' +
      (err ? '<p class="upload-error">' + esc(err) + '</p>' : '') +
    '</div>';
  }
  function homeActionsHTML(section) {
    const busy = !!state.homeSaving[section];
    return '<div class="form-actions" style="justify-content:flex-start">' +
      '<button type="submit" class="btn btn--gold" data-home-save="' + section + '"' + (busy ? ' disabled' : '') + '>' + icon('save') + '<span>' + esc(HOME_SAVE_LABEL[section]) + '</span></button>' +
      '<span class="dirty-flag" data-dirty-flag="' + section + '" hidden>● Unsaved changes</span>' +
    '</div>' +
    '<p class="form-error" data-home-error="' + section + '" role="alert"' + (state.homeErrors[section] ? '' : ' hidden') + ' style="margin-top:10px">' + esc(state.homeErrors[section] || '') + '</p>';
  }

  function heroFieldsHTML() {
    const h = state.home.hero || {};
    return '<div class="form-grid">' +
      homeInput('hero', 'eyebrow', h.eyebrow, { full: true, max: 120, label: 'Small line above the title', placeholder: 'Royal Classic Luxury · Ibadan, Nigeria' }) +
      homeInput('hero', 'title1', h.title1, { max: 80, label: 'Headline · first line' }) +
      homeInput('hero', 'title2', h.title2, { max: 80, label: 'Headline · italic accent' }) +
      '<div class="field field--full"><label for="hero-lead">Short introduction</label><textarea id="hero-lead" data-home="hero.lead" rows="3" maxlength="500" required>' + esc(h.lead || '') + '</textarea></div>' +
      homeInput('hero', 'cta1Label', h.cta1Label, { max: 40, label: 'Primary button text' }) +
      homeInput('hero', 'cta1Href', h.cta1Href, { max: 200, label: 'Primary button link', placeholder: 'collections.html', hint: 'collections.html, shop.html?category=rings, or a full https:// link' }) +
      homeInput('hero', 'cta2Label', h.cta2Label, { max: 40, label: 'Secondary button text' }) +
      homeInput('hero', 'cta2Href', h.cta2Href, { max: 200, label: 'Secondary button link', placeholder: 'shop.html' }) +
      homeInput('hero', 'alt', h.alt, { full: true, max: 180, label: 'Photo description (for accessibility & search engines)', placeholder: 'Describe the banner photo' }) +
    '</div>';
  }
  function promoFieldsHTML() {
    const p = state.home.promo || {};
    return '<div class="form-grid">' +
      homeInput('promo', 'eyebrow', p.eyebrow, { full: true, max: 80, label: 'Small line above the title' }) +
      homeInput('promo', 'title', p.title, { max: 100, label: 'Headline · first line' }) +
      homeInput('promo', 'emphasis', p.emphasis, { max: 100, label: 'Headline · italic accent' }) +
      '<div class="field field--full"><label for="promo-lead">Short introduction</label><textarea id="promo-lead" data-home="promo.lead" rows="3" maxlength="400" required>' + esc(p.lead || '') + '</textarea></div>' +
      homeInput('promo', 'cta1Label', p.cta1Label, { max: 40, label: 'Primary button text' }) +
      homeInput('promo', 'cta1Href', p.cta1Href, { max: 200, label: 'Primary button link', placeholder: 'shop.html' }) +
      homeInput('promo', 'cta2Label', p.cta2Label, { max: 40, label: 'Secondary button text' }) +
      homeInput('promo', 'cta2Href', p.cta2Href, { max: 200, label: 'Secondary button link', placeholder: 'collections.html' }) +
    '</div>';
  }

  function featuredHTML(featured) {
    const picks = featured.map(productById).filter(Boolean);
    const rest = products().filter((p) => featured.indexOf(p.id) === -1);
    let list;
    if (!picks.length) {
      list = '<div class="watch-empty">' + icon('sparkle') + '<span>No featured pieces yet. Add pieces below — they will appear in the signature edit on the homepage, in the order you choose.</span></div>';
    } else {
      list = '<div class="merch-list">' + picks.map((p, i) => {
        const es = effectiveStatus(p);
        return '<div class="merch-item"><span class="merch-item__order">' + (i + 1) + '</span>' + productImg(p, 'merch-item__img') +
          '<div class="merch-item__body"><button type="button" class="merch-item__name" style="text-align:left" data-action="edit-product" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
          '<span class="merch-item__meta">' + esc(catName(p.category)) + ' · ' + esc(fmtPrice(p.price)) + ' · ' + esc((STATUS_META[es] || {}).label || '') + '</span></div>' +
          '<div class="merch-item__actions">' +
            '<button type="button" class="icon-btn" style="width:32px;height:32px" data-action="feat-up" data-index="' + i + '" aria-label="Move ' + esc(p.name) + ' earlier"' + (i === 0 || state.merchBusy ? ' disabled' : '') + '>' + icon('chevron-up') + '</button>' +
            '<button type="button" class="icon-btn" style="width:32px;height:32px" data-action="feat-down" data-index="' + i + '" aria-label="Move ' + esc(p.name) + ' later"' + (i === picks.length - 1 || state.merchBusy ? ' disabled' : '') + '>' + icon('chevron-down') + '</button>' +
            '<button type="button" class="link-btn link-btn--danger" data-action="feat-remove" data-index="' + i + '" aria-label="Remove ' + esc(p.name) + ' from featured"' + (state.merchBusy ? ' disabled' : '') + '>' + icon('x') + 'Remove</button>' +
          '</div></div>';
      }).join('') + '</div>';
    }
    let adder;
    if (featured.length >= MAX_FEATURED) adder = '<p class="merch-help" style="margin:16px 0 0">You have chosen the maximum of ' + MAX_FEATURED + ' featured pieces. Remove one to add another.</p>';
    else if (!rest.length) adder = '<p class="merch-help" style="margin:16px 0 0">Every piece in your catalogue is already featured.</p>';
    else adder = '<form class="merch-add" data-merch-add novalidate><label class="sr-only" for="merch-add-select">Piece to feature</label><select id="merch-add-select" name="product">' + rest.map((p) => '<option value="' + esc(p.id) + '">' + esc(p.name) + ' — ' + esc(fmtPrice(p.price)) + '</option>').join('') + '</select><button type="submit" class="btn btn--outline btn--sm"' + (state.merchBusy ? ' disabled' : '') + '>' + icon('plus') + 'Add to featured</button></form>';
    return '<p class="merch-help">The featured edit appears on the homepage as “The Signature Edit”. Use the arrows to set the order. Up to ' + MAX_FEATURED + ' pieces.</p>' + list + adder;
  }
  function tagTabHTML(tag) {
    const list = products();
    if (!list.length) return '<div class="watch-empty">' + icon('sparkle') + '<span>Add a product first, then curate it here.</span></div>';
    const intros = {
      new: 'Pieces switched on here appear on the “New Arrivals” page. Include or remove each piece with one tap.',
      bestseller: 'Pieces switched on here appear on the “Best Sellers” page and carry a Signature badge in the shop.',
      sale: 'The “Special Offers” page shows pieces on offer. To add a piece, open it and set a Special offer price higher than the selling price — once it is on offer it can be switched on here.'
    };
    let html = '<p class="merch-help">' + esc(intros[tag] || '') + '</p><div class="merch-list">';
    html += list.map((p) => {
      const tags = Array.isArray(p.tags) ? p.tags : [];
      const has = tags.indexOf(tag) !== -1;
      let action;
      if (tag === 'sale' && !has) {
        action = '<button type="button" class="link-btn" data-action="edit-product" data-id="' + esc(p.id) + '">' + icon('edit') + 'Set offer in editor</button>';
      } else {
        action = '<button type="button" class="link-btn' + (has ? ' link-btn--solid' : '') + '" data-action="tag-toggle" data-id="' + esc(p.id) + '" data-tag="' + tag + '" aria-pressed="' + has + '"' + (state.merchBusy ? ' disabled' : '') + '>' + (has ? icon('check') + 'Included' : icon('plus') + 'Add') + '</button>';
      }
      return '<div class="merch-item">' + productImg(p, 'merch-item__img') +
        '<div class="merch-item__body"><button type="button" class="merch-item__name" style="text-align:left" data-action="edit-product" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
        '<span class="merch-item__meta">' + esc(catName(p.category)) + ' · ' + esc(fmtPrice(p.price)) + (tag === 'sale' && accountForDiscount(p) ? ' · was <span style="text-decoration:line-through">' + esc(fmtPrice(p.oldPrice)) + '</span>' : '') + '</span></div>' +
        '<div class="merch-item__actions">' + action + '</div></div>';
    }).join('');
    html += '</div>';
    return html;
  }
  function merchBodyHTML() {
    const s = settings();
    const featured = Array.isArray(s.featured) ? s.featured : [];
    const list = products();
    const counts = {
      featured: featured.length,
      new: list.filter((p) => (p.tags || []).indexOf('new') !== -1).length,
      bestseller: list.filter((p) => (p.tags || []).indexOf('bestseller') !== -1).length,
      sale: list.filter((p) => (p.tags || []).indexOf('sale') !== -1).length
    };
    const tabs = [['featured', 'Featured edit'], ['new', 'New arrivals'], ['bestseller', 'Best sellers'], ['sale', 'Special offers']];
    let body;
    if (state.merchTab === 'featured') body = featuredHTML(featured);
    else body = tagTabHTML(state.merchTab);
    return '<div class="merch-tabs" aria-label="Merchandising lists">' + tabs.map((t) => '<button type="button" class="filter-tab' + (state.merchTab === t[0] ? ' is-active' : '') + '" aria-pressed="' + (state.merchTab === t[0]) + '" data-action="merch-tab" data-tab="' + t[0] + '">' + esc(t[1]) + '<span class="filter-tab__count">' + counts[t[0]] + '</span></button>').join('') + '</div>' +
      '<div id="merch-body">' + body + '</div>';
  }

  function viewHomepage() {
    const annLen = String(state.home.announcement || '').length;
    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">Website editor</span><h1 class="view-title" id="view-title">Homepage &amp; <em>campaigns.</em></h1>' +
        '<p class="view-lead">Shape what visitors see first — the announcement ribbon, the hero banner, the campaign spotlight and the merchandising lists. Each section is edited and published independently.</p></div>' +
        '<div class="view-head__actions"><a class="btn btn--outline" href="/" target="_blank" rel="noopener">' + icon('external') + 'View homepage</a>' +
        '<button type="button" class="btn btn--outline" data-action="goto" data-view="images">' + icon('image') + 'Collection images</button></div>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:18px">' +
        panelHead('Top of every page', 'Announcement <em>ribbon</em>', 'A short message in the thin bar above the navigation on every page of the website.') +
        '<div class="panel__body"><form data-home-form="announcement" novalidate>' +
          '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">' +
            '<div class="field" style="flex:1 1 320px"><label for="announcement-input">Announcement message</label>' +
              '<input id="announcement-input" type="text" maxlength="160" value="' + esc(state.home.announcement) + '" data-home="announcement" placeholder="e.g. Free delivery in Ibadan on orders above ₦150,000" autocomplete="off" required>' +
              '<span class="hint" id="announcement-count">' + annLen + ' / 160 characters</span></div>' +
            '<button type="submit" class="btn btn--gold" data-home-save="announcement">' + icon('save') + '<span>' + esc(HOME_SAVE_LABEL.announcement) + '</span></button>' +
          '</div>' +
          '<p class="form-error" data-home-error="announcement" role="alert"' + (state.homeErrors.announcement ? '' : ' hidden') + ' style="margin-top:10px">' + esc(state.homeErrors.announcement || '') + '</p>' +
          '<div class="preview-note" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center">' +
            '<span class="dirty-flag" data-dirty-flag="announcement"' + (homeDirty('announcement') ? '' : ' hidden') + '>● Unsaved changes</span>' +
            '<span>Live text: <strong id="announce-preview" style="color:var(--ivory);font-weight:500">' + esc(state.home.announcement || 'Your announcement will appear here.') + '</strong></span>' +
          '</div>' +
        '</form></div>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:18px">' +
        panelHead('Homepage banner', 'Hero <em>banner</em>', 'The first words and rotating product gallery visitors see. The hero automatically plays photos of your featured pieces — edit the wording and buttons, or add an optional opening photo without touching the rest of the page.') +
        '<div class="panel__body"><form data-home-form="hero" novalidate><div class="editor-grid">' +
          '<div class="editor-fields">' + heroFieldsHTML() + homePhotoHTML('hero') + homeActionsHTML('hero') + '</div>' +
          '<div class="editor-preview"><span class="preview-label">' + icon('eye') + 'Live preview</span><div id="hero-preview">' + heroPreviewHTML() + '</div>' +
          '<p class="preview-note">Preview is illustrative — the live page crops the portrait to fit each screen size.</p></div>' +
        '</div></form></div>' +
      '</div>' +

      '<div class="panel" style="margin-bottom:18px">' +
        panelHead('Campaign spotlight', 'Seasonal <em>campaign</em>', 'The deep-plum panel mid-homepage for seasonal offers and campaigns — swap the message and background photo any time.') +
        '<div class="panel__body"><form data-home-form="promo" novalidate><div class="editor-grid">' +
          '<div class="editor-fields">' + promoFieldsHTML() + homePhotoHTML('promo') + homeActionsHTML('promo') + '</div>' +
          '<div class="editor-preview"><span class="preview-label">' + icon('eye') + 'Live preview</span><div id="promo-preview">' + promoPreviewHTML() + '</div>' +
          '<p class="preview-note">The campaign photo sits behind a plum overlay on the live homepage.</p></div>' +
        '</div></form></div>' +
      '</div>' +

      '<div class="panel">' +
        panelHead('Homepage rails', 'Merchandising <em>lists</em>', 'Curate the signature edit and decide which pieces fill New arrivals, Best sellers and Special offers.') +
        '<div class="panel__body">' + merchBodyHTML() + '</div>' +
      '</div>' +
    '</section>';
  }

  function updateHomeDirtyUI() {
    ['announcement', 'hero', 'promo'].forEach((sec) => {
      $$('[data-dirty-flag="' + sec + '"]').forEach((el) => { el.hidden = !homeDirty(sec); });
    });
  }
  function updateHomePreview(section) {
    if (section === 'hero') {
      const box = $('#hero-preview');
      if (box) box.innerHTML = heroPreviewHTML();
    } else if (section === 'promo') {
      const box = $('#promo-preview');
      if (box) box.innerHTML = promoPreviewHTML();
    } else if (section === 'announcement') {
      const pv = $('#announce-preview');
      if (pv) pv.textContent = state.home.announcement || 'Your announcement will appear here.';
      const cnt = $('#announcement-count');
      if (cnt) cnt.textContent = String(String(state.home.announcement || '').length) + ' / 160 characters';
    }
  }
  function onHomeInput(el) {
    const path = el.getAttribute('data-home');
    if (!path) return;
    if (path === 'announcement') {
      state.home.announcement = el.value;
      updateHomePreview('announcement');
    } else {
      const parts = path.split('.');
      if (parts.length === 2 && state.home[parts[0]]) state.home[parts[0]][parts[1]] = el.value;
      else return;
      updateHomePreview(parts[0]);
    }
    updateHomeDirtyUI();
  }
  function clearHomeError(section) {
    delete state.homeErrors[section];
    const el = document.querySelector('[data-home-error="' + section + '"]');
    if (el) { el.hidden = true; el.textContent = ''; }
  }
  function homeError(section, message) {
    state.homeErrors[section] = message;
    const el = document.querySelector('[data-home-error="' + section + '"]');
    if (el) {
      el.textContent = message;
      el.hidden = false;
      try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }
    toast(message, true);
  }
  function renderHomeBusy(section, busy) {
    const btn = document.querySelector('[data-home-save="' + section + '"]');
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle('is-busy', !!busy);
    btn.innerHTML = busy ? '<span class="spinner"></span><span>Saving…</span>' : icon('save') + '<span>' + esc(HOME_SAVE_LABEL[section]) + '</span>';
  }
  async function saveHomeSection(section) {
    if (state.homeSaving[section]) return;
    const draft = state.home[section] || {};
    let body = null, okMsg = '';
    if (section === 'announcement') {
      const val = String(state.home.announcement || '').trim();
      if (!val) {
        const input = $('#announcement-input');
        if (input) input.focus();
        homeError('announcement', 'Please write a short announcement message first.');
        return;
      }
      if (val.length > 160) { homeError('announcement', 'Keep the announcement to 160 characters or fewer.'); return; }
      if (!homeDirty('announcement')) { toast('The announcement ribbon is already up to date.'); return; }
      body = { announcement: val };
      okMsg = 'Announcement ribbon saved — now live at the top of every page.';
    } else if (section === 'hero' || section === 'promo') {
      const fields = section === 'hero' ? HERO_FIELDS : PROMO_FIELDS;
      const required = section === 'hero' ? ['eyebrow', 'title1', 'title2', 'lead', 'cta1Label', 'cta2Label'] : ['eyebrow', 'title', 'emphasis', 'lead', 'cta1Label', 'cta2Label'];
      const target = {};
      for (let i = 0; i < fields.length; i++) target[fields[i]] = String(draft[fields[i]] == null ? '' : draft[fields[i]]).trim();
      for (let i = 0; i < required.length; i++) {
        if (!target[required[i]]) {
          const input = document.querySelector('[data-home="' + section + '.' + required[i] + '"]');
          if (input) { try { input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
          homeError(section, 'Please fill in every text field before saving — a headline, introduction or button label is missing.');
          return;
        }
      }
      const up = state.homeUploads[section];
      if (up) target.image = typeof up === 'string' ? up : { lg: up.lg, sm: up.sm || '' };
      const payload = {};
      payload[section] = target;
      body = payload;
      okMsg = section === 'hero' ? 'Hero banner saved — the homepage is updating.' : 'Campaign section saved — the homepage is updating.';
    }
    if (!body) return;
    state.homeSaving[section] = true;
    clearHomeError(section);
    renderHomeBusy(section, true);
    try {
      const res = await api('admin/settings', { method: 'PATCH', body: body });
      state.store = res.store;
      delete state.homeSaving[section];
      resetHomeDraft(section);
      refreshCleanHomeDrafts();
      render();
      toast(okMsg);
    } catch (err) {
      delete state.homeSaving[section];
      if (err.status !== 401) {
        renderHomeBusy(section, false);
        homeError(section, err.message || 'Your changes could not be saved. Please try again.');
      }
    }
  }
  async function onHomePhotoChosen(section, file) {
    if (!file || state.imageBusy) return;
    if (section !== 'hero' && section !== 'promo') return;
    state.imageBusy = 'home:' + section;
    delete state.homeErrors['upload:' + section];
    render();
    try {
      const up = await optimisePhoto(file, 'banner');
      state.imageBusy = null;
      state.homeUploads[section] = up;
      render();
      toast('Photo optimised (' + fmtBytes(up.bytes) + '). Press “' + HOME_SAVE_LABEL[section] + '” to publish it.');
    } catch (err) {
      state.imageBusy = null;
      state.homeErrors['upload:' + section] = err.message || 'That photo could not be processed.';
      render();
      toast(state.homeErrors['upload:' + section], true);
    }
  }
  function resetHomePhoto(section) {
    if (section !== 'hero' && section !== 'promo') return;
    if (state.imageBusy) return;
    state.homeUploads[section] = DEFAULTS[section + 'Image'];
    delete state.homeErrors['upload:' + section];
    render();
    toast('Original artwork selected — press “' + HOME_SAVE_LABEL[section] + '” to publish it.');
  }

  async function saveFeatured(nextIds) {
    if (state.merchBusy) return;
    state.merchBusy = true;
    render();
    try {
      const res = await api('admin/settings', { method: 'PATCH', body: { featured: nextIds } });
      state.store = res.store;
      refreshCleanHomeDrafts();
      toast('Featured pieces updated — the homepage signature edit now shows ' + nextIds.length + ' piece' + (nextIds.length === 1 ? '' : 's') + '.');
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'Featured pieces could not be updated.', true);
    } finally {
      state.merchBusy = false;
    }
    if (state.store) render();
  }
  function onMerchAction(action, btn) {
    const s = settings();
    const cur = (Array.isArray(s.featured) ? s.featured : []).slice();
    if (action === 'feat-up' || action === 'feat-down') {
      const i = Number(btn.dataset.index);
      const j = action === 'feat-up' ? i - 1 : i + 1;
      if (i < 0 || j < 0 || i >= cur.length || j >= cur.length) return;
      const tmp = cur[i]; cur[i] = cur[j]; cur[j] = tmp;
      saveFeatured(cur);
    } else if (action === 'feat-remove') {
      const i = Number(btn.dataset.index);
      if (i < 0 || i >= cur.length) return;
      cur.splice(i, 1);
      saveFeatured(cur);
    }
  }
  function onMerchAdd(form) {
    if (state.merchBusy) return;
    const sel = form.querySelector('select[name="product"]');
    const id = sel ? sel.value : '';
    const s = settings();
    const cur = (Array.isArray(s.featured) ? s.featured : []).slice();
    if (!id || !productById(id) || cur.indexOf(id) !== -1) return;
    if (cur.length >= MAX_FEATURED) { toast('You can feature up to ' + MAX_FEATURED + ' pieces.', true); return; }
    cur.push(id);
    saveFeatured(cur);
  }
  async function onTagToggle(id, tag, btn) {
    if (state.merchBusy) return;
    const p = productById(id);
    if (!p || TAGS.indexOf(tag) === -1) return;
    const tags = Array.isArray(p.tags) ? p.tags.slice() : [];
    const has = tags.indexOf(tag) !== -1;
    if (tag === 'sale' && !has) { toast('Set a special offer price on this piece first.', true); return; }
    const next = has ? tags.filter((t) => t !== tag) : tags.concat([tag]);
    const listLabel = { new: 'New arrivals', bestseller: 'Best sellers', sale: 'Special offers' }[tag];
    state.merchBusy = true;
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
    try {
      const res = await api('admin/products', { method: 'PATCH', body: { id: id, tags: next } });
      state.store = res.store;
      refreshCleanHomeDrafts();
      toast('“' + p.name + '” ' + (has ? 'removed from ' : 'added to ') + listLabel + '.');
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'The list could not be updated.', true);
    } finally {
      state.merchBusy = false;
    }
    if (state.store) render();
  }

  /* ------------------------------------------------------------------------
     View: Website images (banner, campaign + collection portraits)
     ------------------------------------------------------------------------ */
  function pendingImageBytes() {
    return Object.keys(state.pendingImages).reduce((n, k) => n + (state.pendingImages[k].bytes || 0), 0);
  }
  function imageCardHTML(key, title, desc, current, pending, opts) {
    const o = opts || {};
    const busy = state.imageBusy === key || state.imagePublishing;
    const preview = pending ? pending.lg : assetUrl(current);
    return '<article class="image-card' + (pending ? ' has-pending' : '') + '">' +
      '<div class="image-card__media' + (o.portrait ? ' image-card__media--portrait' : '') + '">' +
        (preview ? '<img src="' + esc(preview) + '" alt="' + esc(title) + ' preview" loading="lazy">' : '') +
        (pending ? '<span class="image-card__flag image-card__flag--pending">Preview · not yet published</span>' : '<span class="image-card__flag">Published</span>') +
      '</div>' +
      '<div class="image-card__body">' +
        '<h3 class="image-card__title">' + esc(title) + '</h3>' +
        '<p class="image-card__desc">' + esc(desc) + '</p>' +
        (pending ? '<div class="image-pending-bar">' + icon('sparkle') + '<span>Optimised for web · ' + esc(fmtBytes(pending.bytes)) + ' for desktop + mobile. Publish to make it live.</span></div>' : '') +
        '<label class="upload-zone' + (busy ? ' is-busy' : '') + '">' +
          '<input type="file" accept="image/*" data-image-file="' + esc(key) + '"' + (busy ? ' disabled' : '') + '>' +
          '<span class="upload-zone__icon">' + ((state.imageBusy === key) ? '<span class="spinner"></span>' : icon('upload')) + '</span>' +
          '<span class="upload-zone__text"><strong>' + ((state.imageBusy === key) ? 'Optimising photo…' : (pending ? 'Choose a different photo' : 'Replace photo')) + '</strong><small>From your phone or computer · auto-optimised</small></span>' +
        '</label>' +
        '<div class="image-card__actions">' +
          (pending ? '<button type="button" class="btn btn--gold btn--sm" data-action="image-publish-one" data-key="' + esc(key) + '"' + (busy ? ' disabled' : '') + '>' + icon('check') + 'Publish this image</button>' +
                     '<button type="button" class="btn btn--ghost btn--sm" data-action="image-discard-one" data-key="' + esc(key) + '"' + (busy ? ' disabled' : '') + '>' + icon('x') + 'Discard</button>' : '') +
        '</div>' +
      '</div>' +
    '</article>';
  }
  function viewImages() {
    const pendingKeys = Object.keys(state.pendingImages);
    const s = settings();
    const hero = s.hero || {};
    const promo = s.promo || {};
    const busyAll = state.imagePublishing || !!state.imageBusy;
    return '<section class="view" aria-labelledby="view-title">' +
      '<div class="view-head">' +
        '<div class="view-head__copy"><span class="eyebrow">Visual library</span><h1 class="view-title" id="view-title">Website <em>images.</em></h1>' +
        '<p class="view-lead">Replace the photographs for the homepage banner, the campaign spotlight and every collection card. Choose a photo to preview it first — nothing changes on the website until you press Publish. Every upload is optimised for phones and desktops automatically.</p></div>' +
        '<div class="view-head__actions">' +
          (pendingKeys.length ? '<button type="button" class="btn btn--gold" data-action="image-publish-all"' + (busyAll ? ' disabled' : '') + '>' + (state.imagePublishing ? '<span class="spinner"></span><span>Publishing…</span>' : icon('check') + '<span>Publish ' + pendingKeys.length + ' change' + (pendingKeys.length === 1 ? '' : 's') + '</span>') + '</button>' +
            '<button type="button" class="btn btn--outline" data-action="image-discard-all"' + (busyAll ? ' disabled' : '') + '>' + icon('x') + 'Discard all</button>' : '') +
          '<a class="btn btn--outline" href="/" target="_blank" rel="noopener">' + icon('external') + 'View website</a>' +
        '</div>' +
      '</div>' +
      (state.imageError ? noticeHTML('bad', '<strong>Image update:</strong> ' + esc(state.imageError), 'alert') : '') +
      (pendingKeys.length ? '<p class="preview-note" style="margin:-6px 0 16px">You have unpublished image changes. Publish them to update the live website, or discard them to keep the current images.</p>' : '') +
      '<div class="panel" style="margin-bottom:18px">' +
        panelHead('Homepage', 'Banner &amp; <em>campaign</em>', 'The two large photographs that set the mood of the homepage.') +
        '<div class="panel__body"><div class="images-grid images-grid--two">' +
          imageCardHTML('hero', 'Homepage banner portrait', 'The portrait framed on the right side of the hero banner. A vertical photo at least 1000px wide works best.', hero.image || '', state.pendingImages.hero || null, { portrait: true }) +
          imageCardHTML('promo', 'Campaign spotlight background', 'Sits behind the plum overlay in the seasonal campaign panel. A rich, well-lit landscape photo works best.', promo.image || '', state.pendingImages.promo || null, {}) +
        '</div></div>' +
      '</div>' +
      '<div class="panel">' +
        panelHead('Collections', 'Collection <em>portraits</em>', 'The photo shown on each &ldquo;Shop by category&rdquo; card on the homepage.') +
        '<div class="panel__body"><div class="images-grid">' +
          categories().map((c) => {
            const key = 'cat:' + c.slug;
            return imageCardHTML(key, c.name, String(c.short || c.long || 'Collection portrait').slice(0, 150), c.image || '', state.pendingImages[key] || null, {});
          }).join('') +
        '</div></div>' +
      '</div>' +
    '</section>';
  }
  async function publishImages(keys) {
    if (state.imagePublishing || state.imageBusy) return;
    const list = (keys || []).filter((k) => !!state.pendingImages[k]);
    if (!list.length) return;
    const patch = {};
    list.forEach((key) => {
      const up = state.pendingImages[key];
      const img = { lg: up.lg, sm: up.sm || '' };
      if (key === 'hero') patch.hero = { image: img };
      else if (key === 'promo') patch.promo = { image: img };
      else if (key.indexOf('cat:') === 0) {
        patch.categories = patch.categories || {};
        patch.categories[key.slice(4)] = img;
      }
    });
    if (!patch.hero && !patch.promo && !patch.categories) return;
    state.imagePublishing = true;
    state.imageError = '';
    render();
    try {
      const res = await api('admin/settings', { method: 'PATCH', body: patch });
      state.store = res.store;
      list.forEach((k) => { delete state.pendingImages[k]; });
      refreshCleanHomeDrafts();
      toast(list.length === 1 ? 'Image published — the website is updating.' : list.length + ' images published — the website is updating.');
    } catch (err) {
      if (err.status !== 401) {
        state.imageError = err.message || 'The images could not be published. Please try again.';
        toast(state.imageError, true);
      }
    } finally {
      state.imagePublishing = false;
    }
    if (state.store) render();
  }
  async function onImageFileChosen(key, file) {
    if (!file || state.imageBusy || state.imagePublishing) return;
    const used = Object.keys(state.pendingImages).reduce((n, k) => n + (k === key ? 0 : (state.pendingImages[k].bytes || 0)), 0);
    delete state.pendingImages[key];
    state.imageBusy = key;
    state.imageError = '';
    render();
    try {
      const up = await optimisePhoto(file, 'banner');
      if (used + up.bytes > PENDING_BANNER_BUDGET) {
        throw new Error('You already have unpublished images waiting (' + fmtBytes(used) + '). Publish or discard them before choosing another, so the upload stays within the secure size limit.');
      }
      state.pendingImages[key] = up;
      state.imageBusy = null;
      render();
      toast('Photo optimised (' + fmtBytes(up.bytes) + '). Preview it above, then press Publish to make it live.');
    } catch (err) {
      state.imageBusy = null;
      state.imageError = err.message || 'That photo could not be processed.';
      render();
      toast(state.imageError, true);
    }
  }
  function discardImage(key) {
    if (state.imagePublishing) return;
    delete state.pendingImages[key];
    state.imageError = '';
    render();
  }
  function discardAllImages() {
    if (state.imagePublishing) return;
    state.pendingImages = {};
    state.imageError = '';
    render();
    toast('Unpublished image changes discarded.');
  }

  /* ------------------------------------------------------------------------
     Product editor dialog
     ------------------------------------------------------------------------ */
  function photoSig(photos) {
    return JSON.stringify(photos.map((p) => (p.isNew ? 'n' : 'e') + ':' + String(p.lg).length + ':' + String(p.lg).slice(-28)));
  }
  function productSignature() {
    const form = $('#product-form');
    const pf = state.productForm;
    if (!form || !pf) return '';
    const fd = new FormData(form);
    const data = {};
    fd.forEach((v, k) => { if (k === 'tags') { data.tags = (data.tags || []).concat([String(v)]); } else data[k] = String(v); });
    return JSON.stringify(data) + '|' + photoSig(pf.photos);
  }
  function productDirty() {
    return !!state.productForm && productSignature() !== state.productForm.initial;
  }
  function showProductFormError(message) {
    const el = $('#pf-form-error');
    if (!el) return;
    if (!message) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = message;
    el.hidden = false;
  }
  function focusField(form, name) {
    const el = form.elements[name];
    if (el) { try { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
  }
  function setProductBusy(busy, label) {
    const btn = $('#pf-submit');
    if (!btn) return;
    const isEdit = state.productForm && state.productForm.mode === 'edit';
    btn.disabled = !!busy;
    btn.classList.toggle('is-busy', !!busy);
    btn.innerHTML = busy
      ? '<span class="spinner"></span><span>' + esc(label || 'Saving…') + '</span>'
      : icon(isEdit ? 'save' : 'check') + '<span>' + esc(label || (isEdit ? 'Save changes' : 'Publish product')) + '</span>';
  }
  function isLowPreview(effective, stock) {
    return effective === 'available' && stock > 0 && stock <= threshold();
  }
  function updateProductHints() {
    const form = $('#product-form');
    if (!form) return;
    const priceEl = form.elements.price, oldEl = form.elements.oldPrice, stockEl = form.elements.stock, statusEl = form.elements.status;
    const saleEl = form.querySelector('input[name="tags"][value="sale"]');
    const price = Math.max(0, Math.floor(Number(priceEl && priceEl.value) || 0));
    const oldPrice = Math.max(0, Math.floor(Number(oldEl && oldEl.value) || 0));
    const stock = Math.max(0, Math.floor(Number(stockEl && stockEl.value) || 0));
    const chosen = statusEl ? statusEl.value : 'available';
    if (saleEl) {
      if (price <= 0 && saleEl.checked) saleEl.checked = false;
      if (oldEl) oldEl.disabled = !saleEl.checked;
    }
    const sale = !!(saleEl && saleEl.checked);
    const base = chosen === 'coming_soon' ? 'coming_soon' : (stock <= 0 ? 'sold_out' : 'available');
    const meta = STATUS_META[base] || STATUS_META.available;
    const prev = $('#pf-status-preview');
    if (prev) {
      let note;
      if (base === 'available') note = 'Customers can add up to ' + stock + ' unit' + (stock === 1 ? '' : 's') + ' to their bag at ' + fmtPrice(price) + '.';
      else if (base === 'sold_out') note = 'Shown on the website with a Sold Out badge; ordering is disabled until stock is added.';
      else note = 'Shown as Coming Soon; ordering is disabled until you open it for sale in Inventory.';
      prev.innerHTML = '<span class="pill pill--' + meta.cls + '">' + meta.label + '</span><span>' + esc(note) + '</span>' + (isLowPreview(base, stock) ? '<span class="pill pill--warn">Low stock</span>' : '');
    }
    const pp = $('#pf-price-preview');
    if (pp) {
      if (price <= 0) pp.innerHTML = 'No selling price yet — the website shows the placeholder <b>' + esc(fmtPrice(0)) + '</b>. Special offer is unavailable until a real price is set.';
      else if (sale && oldPrice > price) pp.innerHTML = 'On offer: customers see <b>' + esc(fmtPrice(price)) + '</b> with <b>' + esc(fmtPrice(oldPrice)) + '</b> crossed out (' + Math.round((1 - price / oldPrice) * 100) + '% off).';
      else if (sale) pp.innerHTML = '<span style="color:var(--bad)">Enter an original price higher than ' + esc(fmtPrice(price)) + ' to complete the offer.</span>';
      else pp.innerHTML = 'Customers see <b>' + esc(fmtPrice(price)) + '</b>. Tick “Special offer” to show a crossed-out original price.';
    }
  }
  function productDialogHTML(p, cats, isEdit) {
    const tags = p && Array.isArray(p.tags) ? p.tags : [];
    const price = p ? num(p.price) : 0;
    const oldPrice = p ? num(p.oldPrice) : 0;
    const stock = p ? num(p.stock) : 10;
    const status = p ? (p.status || 'available') : 'available';
    const category = p && p.category ? p.category : cats[0].slug;
    const saleOn = tags.indexOf('sale') !== -1;
    return '<div class="modal__panel" role="document">' +
      '<form id="product-form" novalidate>' +
        '<div class="modal__head"><div>' +
          '<span class="modal__eyebrow">' + (isEdit ? 'Edit piece · ' + esc(p.id) : 'New piece') + '</span>' +
          '<h2 class="modal__title" id="product-dialog-title">' + (isEdit ? 'Refine this <em>piece.</em>' : 'Add a new <em>piece.</em>') + '</h2>' +
          '<p class="modal__sub">' + (isEdit ? 'Update the details, pricing, availability and photos. Changes appear on the website when you save.' : 'Fill in the essentials and add at least one photo. You can refine everything again later.') + '</p>' +
        '</div><button type="button" class="icon-btn modal__close" data-pf-close aria-label="Close product editor">' + icon('x') + '</button></div>' +
        '<div class="modal__body"><div class="form-cols">' +
          '<div class="product-form__main">' +
            '<fieldset class="form-section"><legend class="form-section__legend"><i>1</i>The piece</legend><div class="form-grid">' +
              '<div class="field field--full"><label for="pf-name">Product name</label><input id="pf-name" name="name" type="text" maxlength="90" required value="' + esc(p ? p.name : '') + '" placeholder="e.g. Golden Aura Layered Necklace" autocomplete="off"></div>' +
              '<div class="field"><label for="pf-category">Category</label><select id="pf-category" name="category">' +
                cats.map((c) => '<option value="' + esc(c.slug) + '"' + (c.slug === category ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></div>' +
              '<div class="field"><label for="pf-status">Availability</label><select id="pf-status" name="status">' +
                '<option value="available"' + (status === 'available' ? ' selected' : '') + '>Available — can be ordered</option>' +
                '<option value="coming_soon"' + (status === 'coming_soon' ? ' selected' : '') + '>Coming soon — teased, not yet on sale</option>' +
                '<option value="sold_out"' + (status === 'sold_out' ? ' selected' : '') + '>Sold out — out-of-stock badge</option>' +
              '</select></div>' +
              '<div class="field"><label for="pf-price">Selling price <span class="opt">· Naira</span></label>' +
                '<div class="prefix-input"><span>₦</span><input id="pf-price" name="price" type="number" inputmode="numeric" min="0" max="100000000" step="1" value="' + (price > 0 ? price : '') + '" placeholder="0" autocomplete="off"></div>' +
                '<span class="hint">Leave blank or 0 only for placeholder pieces still awaiting a real price.</span></div>' +
              '<div class="field"><label for="pf-oldprice">Original price <span class="opt">· before discount</span></label>' +
                '<div class="prefix-input"><span>₦</span><input id="pf-oldprice" name="oldPrice" type="number" inputmode="numeric" min="0" max="100000000" step="1" value="' + (oldPrice > 0 ? oldPrice : '') + '" placeholder="0" autocomplete="off"' + (saleOn ? '' : ' disabled') + '></div>' +
                '<span class="hint">Only needed when “Special offer” is ticked below.</span></div>' +
              '<div class="field field--full"><label for="pf-stock">Stock quantity</label><input id="pf-stock" name="stock" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="' + stock + '" required>' +
                '<span class="hint">0 units marks the piece as sold out automatically, whatever availability you choose.</span></div>' +
              '<div class="field field--full"><span class="field-label">Badges &amp; lists</span><div class="check-row">' +
                '<label class="check-chip"><input type="checkbox" name="tags" value="new"' + (tags.indexOf('new') !== -1 ? ' checked' : '') + '><span>New arrival</span></label>' +
                '<label class="check-chip"><input type="checkbox" name="tags" value="bestseller"' + (tags.indexOf('bestseller') !== -1 ? ' checked' : '') + '><span>Best seller</span></label>' +
                '<label class="check-chip"><input type="checkbox" name="tags" value="sale"' + (saleOn ? ' checked' : '') + '><span>Special offer</span></label>' +
              '</div><span class="hint">“Special offer” shows the original price crossed out and lists the piece under Special Offers. It needs a selling price above zero and a higher original price.</span></div>' +
            '</div>' +
            '<div class="status-preview" id="pf-status-preview"></div>' +
            '<p class="price-preview" id="pf-price-preview"></p>' +
            '</fieldset>' +
            '<fieldset class="form-section"><legend class="form-section__legend"><i>2</i>Story &amp; details</legend><div class="form-grid">' +
              '<div class="field field--full"><label for="pf-description">Description <span class="opt">· optional</span></label><textarea id="pf-description" name="description" rows="5" maxlength="2500" placeholder="Describe the materials, styling and occasion — what makes this piece special.">' + esc(p ? (p.description || '') : '') + '</textarea></div>' +
              '<div class="field field--full"><label for="pf-alt">Photo description <span class="opt">· optional</span></label><input id="pf-alt" name="alt" type="text" maxlength="180" value="' + esc(p ? (p.alt || '') : '') + '" placeholder="e.g. Gold-tone layered necklace with crystal pendant" autocomplete="off"><span class="hint">Helps search engines and screen readers understand your photograph. We write one from the product name if left blank.</span></div>' +
            '</div></fieldset>' +
          '</div>' +
          '<aside class="product-form__aside">' +
            '<fieldset class="form-section" style="margin:0"><legend class="form-section__legend"><i>3</i>Photographs</legend>' +
              '<div class="photo-grid" id="pf-photos"></div>' +
              '<label class="upload-zone" id="pf-upload-zone"><input type="file" accept="image/*" multiple id="pf-files">' +
                '<span class="upload-zone__icon">' + icon('upload') + '</span>' +
                '<span class="upload-zone__text"><strong>Add photos</strong><small>Take a photo or choose from your device — up to ' + MAX_PHOTOS + ' per piece</small></span></label>' +
              '<p class="upload-note">The first photo is the <strong style="color:var(--gold-pale);font-weight:600">main photo</strong> shown in the shop, collections and homepage. Use the star to promote a photo, or the arrows to reorder. Every photo is optimised automatically for phones and desktops.</p>' +
              '<p class="upload-error" id="pf-photo-error" role="alert" hidden></p>' +
            '</fieldset>' +
          '</aside>' +
        '</div></div>' +
        '<div class="modal__foot">' +
          '<p class="form-error" id="pf-form-error" role="alert" hidden style="flex-basis:100%;margin:0 0 2px;text-align:left"></p>' +
          '<span class="modal__foot-note">' + (isEdit ? 'Saving publishes the changes to the live website.' : 'The new piece appears on the website as soon as you save.') + '</span>' +
          '<button type="button" class="btn btn--outline" data-pf-close>Cancel</button>' +
          '<button type="submit" class="btn btn--gold" id="pf-submit">' + icon(isEdit ? 'save' : 'check') + '<span>' + (isEdit ? 'Save changes' : 'Publish product') + '</span></button>' +
        '</div>' +
      '</form>' +
    '</div>';
  }
  function openProductDialog(product) {
    if (state.cardBusy) return;
    if (!state.store) return;
    const cats = categories();
    if (!cats.length) { toast('Add a category before adding products.', true); return; }
    if (product && !productById(product.id)) { toast('That piece no longer exists. Refreshing the list.', true); render(); return; }
    const isEdit = !!product;
    const dlg = $('#product-dialog');
    dlg.classList.add('modal--product');
    dlg.innerHTML = productDialogHTML(product, cats, isEdit);
    const photos = [];
    if (product) {
      const media = Array.isArray(product.media) ? product.media : [];
      media.forEach((m) => { if (m && m.lg) photos.push({ lg: m.lg, sm: m.sm || '', isNew: false }); });
      if (!photos.length && product.image) photos.push({ lg: product.image, sm: product.imageSm || '', isNew: false });
    }
    state.productForm = { mode: isEdit ? 'edit' : 'add', id: product ? product.id : '', photos: photos.slice(0, MAX_PHOTOS), initial: '', photoBusy: false, saving: false, error: '' };
    renderProductPhotos();
    updateProductHints();
    state.productForm.initial = productSignature();
    const form = $('#product-form');
    form.addEventListener('submit', onProductSubmit);
    form.addEventListener('input', updateProductHints);
    form.addEventListener('change', updateProductHints);
    const files = $('#pf-files');
    if (files) files.addEventListener('change', () => { const picked = files.files; handleProductFiles(picked); try { files.value = ''; } catch (e) { /* ignore */ } });
    showModal(dlg);
    setTimeout(() => { const n = $('#pf-name'); if (n) { try { n.focus(); } catch (e) { /* ignore */ } } }, 60);
  }
  function renderProductPhotos() {
    const wrap = $('#pf-photos');
    const pf = state.productForm;
    if (!wrap || !pf) return;
    const photos = pf.photos;
    let html = photos.map((ph, i) => {
      const first = i === 0;
      return '<div class="photo-tile">' +
        '<img src="' + esc(assetUrl(ph.lg)) + '" alt="Product photo ' + (i + 1) + '">' +
        (first ? '<span class="photo-tile__cover">Main photo</span>' : '') +
        (ph.isNew ? '<span class="photo-tile__new">New</span>' : '') +
        '<div class="photo-tile__actions">' +
          (!first ? '<button type="button" class="photo-tile__btn" data-photo-action="cover" data-index="' + i + '" title="Use as main photo" aria-label="Use photo ' + (i + 1) + ' as the main photo">' + icon('star') + '</button>' : '') +
          '<button type="button" class="photo-tile__btn photo-tile__btn--remove" data-photo-action="remove" data-index="' + i + '" title="Remove photo" aria-label="Remove photo ' + (i + 1) + '">' + icon('trash') + '</button>' +
        '</div>' +
        (photos.length > 1 ? '<div class="photo-tile__move">' +
          (i > 0 ? '<button type="button" class="photo-tile__btn" data-photo-action="left" data-index="' + i + '" title="Move earlier" aria-label="Move photo ' + (i + 1) + ' earlier">' + icon('arrow-left') + '</button>' : '') +
          (i < photos.length - 1 ? '<button type="button" class="photo-tile__btn" data-photo-action="right" data-index="' + i + '" title="Move later" aria-label="Move photo ' + (i + 1) + ' later">' + icon('arrow-right') + '</button>' : '') +
        '</div>' : '') +
      '</div>';
    }).join('');
    const labels = ['Main photo', 'Photo 2', 'Photo 3', 'Photo 4', 'Photo 5'];
    for (let i = photos.length; i < MAX_PHOTOS; i++) {
      if (pf.photoBusy && i === photos.length) html += '<div class="photo-empty"><span class="spinner"></span><span>Optimising…</span></div>';
      else if (!(pf.photoBusy && i > photos.length)) html += '<div class="photo-empty">' + icon('image') + '<span>' + labels[i] + '</span></div>';
    }
    wrap.innerHTML = html;
    const busy = pf.photoBusy || pf.saving;
    const zone = $('#pf-upload-zone');
    if (zone) zone.classList.toggle('is-busy', busy || photos.length >= MAX_PHOTOS);
    const input = $('#pf-files');
    if (input) input.disabled = busy || photos.length >= MAX_PHOTOS;
    const err = $('#pf-photo-error');
    if (err) {
      if (pf.error) { err.textContent = pf.error; err.hidden = false; }
      else { err.hidden = true; err.textContent = ''; }
    }
  }
  async function handleProductFiles(fileList) {
    const pf = state.productForm;
    if (!pf || pf.photoBusy || pf.saving) return;
    const list = Array.prototype.slice.call(fileList || []);
    if (!list.length) return;
    pf.error = '';
    pf.photoBusy = true;
    showProductFormError('');
    renderProductPhotos();
    const errors = [];
    let skipped = 0;
    for (let i = 0; i < list.length; i++) {
      if (pf !== state.productForm) return;
      if (pf.photos.length >= MAX_PHOTOS) { skipped += 1; continue; }
      try {
        const up = await optimisePhoto(list[i], 'product');
        if (pf !== state.productForm) return;
        const newBytes = pf.photos.reduce((n, p) => n + (p.isNew && p.bytes ? p.bytes : 0), 0) + up.bytes;
        if (newBytes > 2.5 * 1024 * 1024) throw new Error('These new photos are too large to publish together. Remove one photo and save, then add the rest.');
        pf.photos.push({ lg: up.lg, sm: up.sm, isNew: true, bytes: up.bytes });
      } catch (err) {
        errors.push(err.message || 'One photo could not be processed.');
      }
      if (pf === state.productForm) renderProductPhotos();
    }
    if (pf !== state.productForm) return;
    pf.photoBusy = false;
    if (skipped) errors.push('Up to ' + MAX_PHOTOS + ' photos per product — ' + skipped + ' extra photo' + (skipped === 1 ? ' was' : 's were') + ' skipped.');
    pf.error = errors.join(' ');
    renderProductPhotos();
    if (!errors.length) {
      toast(pf.photos.length >= MAX_PHOTOS ? 'Photos optimised. You now have the maximum of ' + MAX_PHOTOS + ' photos.' : 'Photos optimised and ready to publish.');
    } else {
      toast(errors[0], true);
    }
  }
  function onPhotoAction(action, index) {
    const pf = state.productForm;
    if (!pf || pf.photoBusy || pf.saving) return;
    const arr = pf.photos;
    const i = Number(index);
    if (!isFinite(i) || i < 0 || i >= arr.length) return;
    if (action === 'remove') { arr.splice(i, 1); pf.error = ''; }
    else if (action === 'cover') { const item = arr.splice(i, 1)[0]; arr.unshift(item); }
    else if (action === 'left' && i > 0) { const t = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = t; }
    else if (action === 'right' && i < arr.length - 1) { const t = arr[i + 1]; arr[i + 1] = arr[i]; arr[i] = t; }
    else return;
    renderProductPhotos();
  }
  async function requestCloseProductDialog() {
    const pf = state.productForm;
    if (!pf || pf.saving) return;
    if (pf.photoBusy) { showProductFormError('Please wait a moment while your photos finish optimising.'); return; }
    if (productDirty()) {
      const ok = await confirmAction({ title: 'Discard your edits?', text: 'Changes to this piece have not been published and will be lost.', confirmLabel: 'Discard edits', cancelLabel: 'Keep editing', tone: 'bad' });
      if (!ok) return;
    }
    if (state.productForm !== pf) return;
    closeModal($('#product-dialog'));
    state.productForm = null;
  }
  async function onProductSubmit(e) {
    if (e) e.preventDefault();
    const pf = state.productForm;
    if (!pf || pf.saving) return;
    if (pf.photoBusy) { showProductFormError('Please wait a moment while your photos finish optimising.'); return; }
    const form = $('#product-form');
    if (!form) return;
    const val = (name) => { const el = form.elements[name]; return el ? String(el.value || '').trim() : ''; };
    const name = val('name');
    const category = val('category');
    const status = val('status') || 'available';
    const priceRaw = val('price'), oldRaw = val('oldPrice'), stockRaw = val('stock');
    const price = priceRaw === '' ? 0 : Number(priceRaw);
    const oldPrice = oldRaw === '' ? 0 : Number(oldRaw);
    const stock = stockRaw === '' ? NaN : Number(stockRaw);
    const tags = $$('input[name="tags"]:checked', form).map((c) => c.value);
    const description = val('description');
    const alt = val('alt');
    if (name.length < 2) { focusField(form, 'name'); showProductFormError('Please enter the product name (at least 2 characters).'); return; }
    if (!category) { showProductFormError('Please choose a category.'); return; }
    if (!isFinite(price) || Math.floor(price) !== price || price < 0 || price > 100000000) { focusField(form, 'price'); showProductFormError('Enter a whole-number selling price in Naira, or leave it blank for a placeholder price.'); return; }
    if (!isFinite(stock) || Math.floor(stock) !== stock || stock < 0 || stock > 1000000) { focusField(form, 'stock'); showProductFormError('Enter the stock quantity as a whole number (0 or more).'); return; }
    const saleOn = tags.indexOf('sale') !== -1;
    if (saleOn) {
      if (price <= 0) { focusField(form, 'price'); showProductFormError('A Special offer needs a selling price above zero. Add a real price first.'); return; }
      if (!isFinite(oldPrice) || Math.floor(oldPrice) !== oldPrice || oldPrice <= price) { focusField(form, 'oldPrice'); showProductFormError('For a Special offer, enter an original price higher than the selling price.'); return; }
    }
    if (!pf.photos.length) { showProductFormError('Please add at least one product photo.'); return; }
    const payload = {
      name: name, category: category, price: price, oldPrice: saleOn ? oldPrice : 0, stock: stock, status: status, tags: tags,
      description: description, alt: alt,
      media: pf.photos.map((ph) => ({ lg: ph.lg, sm: ph.sm || '' }))
    };
    if (pf.mode === 'edit') payload.id = pf.id;
    pf.saving = true;
    showProductFormError('');
    setProductBusy(true, pf.mode === 'edit' ? 'Saving…' : 'Publishing…');
    renderProductPhotos();
    try {
      const res = await api('admin/products', { method: pf.mode === 'edit' ? 'PUT' : 'POST', body: payload });
      state.store = res.store;
      refreshCleanHomeDrafts();
      const saved = res.product || { name: name };
      const wasEdit = pf.mode === 'edit';
      closeModal($('#product-dialog'));
      state.productForm = null;
      render();
      toast((wasEdit ? 'Changes saved' : 'Product published') + ' — “' + saved.name + '” is now live on the website.');
    } catch (err) {
      pf.saving = false;
      setProductBusy(false, pf.mode === 'edit' ? 'Save changes' : 'Publish product');
      if (pf === state.productForm) renderProductPhotos();
      if (err.status !== 401) {
        showProductFormError(err.message || 'The product could not be saved. Please try again.');
        toast(err.message || 'The product could not be saved.', true);
      }
    }
  }
  async function deleteProductFlow(id) {
    if (state.cardBusy) return;
    const p = productById(id);
    if (!p) return;
    const ok = await confirmAction({
      icon: 'trash', tone: 'bad',
      title: 'Delete “' + p.name + '”?',
      text: 'This removes the piece from the website, the shop and every homepage list. Existing customer orders keep their history. This cannot be undone.',
      confirmLabel: 'Delete product', cancelLabel: 'Keep product'
    });
    if (!ok) return;
    state.cardBusy = true;
    try {
      const res = await api('admin/products?id=' + encodeURIComponent(id), { method: 'DELETE' });
      state.store = res.store;
      refreshCleanHomeDrafts();
      toast('“' + p.name + '” was removed from the website.');
    } catch (err) {
      if (err.status !== 401) toast(err.message || 'The product could not be deleted. Please try again.', true);
    } finally {
      state.cardBusy = false;
    }
    if (state.store) render();
  }

  /* ------------------------------------------------------------------------
     Event wiring
     ------------------------------------------------------------------------ */
  async function onMainClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!btn) return;
    const main = $('#main');
    if (!main || !main.contains(btn)) return;
    if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id') || '';
    switch (action) {
      case 'add-product': openProductDialog(null); break;
      case 'edit-product': { const p = productById(id); if (p) openProductDialog(p); break; }
      case 'delete-product': deleteProductFlow(id); break;
      case 'view-order': openOrderDialog(id); break;
      case 'goto': { const v = btn.getAttribute('data-view'); if (v) setView(v); break; }
      case 'logout': doLogout(); break;
      case 'retry-load': loadApp(); break;
      case 'clear-product-filters':
        state.productQuery = ''; state.productCategory = 'all'; state.productStatus = 'all';
        render();
        break;
      case 'inventory-filter':
        state.inventoryFilter = btn.getAttribute('data-filter') || 'all';
        render();
        break;
      case 'stock-step': {
        const p = productById(id);
        if (!p) return;
        const next = Math.max(0, Math.min(1000000, num(p.stock) + Number(btn.getAttribute('data-step') || 0)));
        patchStock(id, next);
        break;
      }
      case 'inv-mark-out': {
        const p = productById(id);
        if (!p) return;
        confirmAction({
          icon: 'box', tone: 'bad',
          title: 'Mark “' + p.name + '” as out of stock?',
          text: 'Its stock will be set to 0 and customers will see a Sold Out badge. The piece stays in your catalogue — add stock again whenever it is back.',
          confirmLabel: 'Mark out of stock', cancelLabel: 'Keep in stock'
        }).then((ok) => {
          if (ok) patchInventoryStatus(id, { stock: 0 }, '“' + p.name + '” is now out of stock and shows as Sold Out on the website.');
        });
        break;
      }
      case 'inv-open': {
        const p = productById(id);
        if (!p) return;
        patchInventoryStatus(id, { status: 'available' }, '“' + p.name + '” is now open for sale on the website.');
        break;
      }
      case 'order-filter':
        state.orderFilter = btn.getAttribute('data-filter') || 'all';
        render();
        break;
      case 'clear-order-filters':
        state.orderQuery = ''; state.orderFilter = 'all';
        render();
        break;
      case 'merch-tab':
        state.merchTab = btn.getAttribute('data-tab') || 'featured';
        render();
        break;
      case 'feat-up': case 'feat-down': case 'feat-remove':
        onMerchAction(action, btn);
        break;
      case 'tag-toggle':
        onTagToggle(id, btn.getAttribute('data-tag') || '', btn);
        break;
      case 'image-publish-all':
        publishImages(Object.keys(state.pendingImages));
        break;
      case 'image-publish-one':
        publishImages([btn.getAttribute('data-key') || '']);
        break;
      case 'image-discard-all':
        discardAllImages();
        break;
      case 'image-discard-one':
        discardImage(btn.getAttribute('data-key') || '');
        break;
      case 'home-photo-reset':
        resetHomePhoto(btn.getAttribute('data-section') || '');
        break;
      default: break;
    }
  }

  function onMainInput(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.hasAttribute('data-home')) { onHomeInput(el); return; }
    if (el.hasAttribute('data-product-search')) {
      state.productQuery = el.value;
      renderProductsResults();
      return;
    }
    if (el.hasAttribute('data-order-search')) {
      state.orderQuery = el.value;
      renderOrdersResults();
      return;
    }
  }

  function onMainChange(e) {
    const el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.hasAttribute('data-product-cat')) {
      state.productCategory = el.value;
      renderProductsResults();
      return;
    }
    if (el.hasAttribute('data-product-status')) {
      state.productStatus = el.value;
      renderProductsResults();
      return;
    }
    if (el.hasAttribute('data-stock-input')) {
      patchStock(el.getAttribute('data-stock-input'), el.value);
      return;
    }
    if (el.hasAttribute('data-image-file')) {
      const key = el.getAttribute('data-image-file');
      const file = el.files && el.files[0];
      try { el.value = ''; } catch (err) { /* ignore */ }
      if (file) onImageFileChosen(key, file);
      return;
    }
    if (el.hasAttribute('data-home-file')) {
      const section = el.getAttribute('data-home-file');
      const file = el.files && el.files[0];
      try { el.value = ''; } catch (err) { /* ignore */ }
      if (file) onHomePhotoChosen(section, file);
    }
  }

  function onMainSubmit(e) {
    const form = e.target;
    if (!form || !form.matches) return;
    if (form.matches('form[data-home-form]')) {
      e.preventDefault();
      saveHomeSection(form.getAttribute('data-home-form'));
      return;
    }
    if (form.matches('form[data-merch-add]')) {
      e.preventDefault();
      onMerchAdd(form);
      return;
    }
    if (form.matches('form[data-threshold-form]')) {
      e.preventDefault();
      saveThreshold(form.elements.threshold);
    }
  }

  function togglePasswordVisibility() {
    const pw = $('#login-password');
    const toggle = $('#login-toggle');
    if (!pw || !toggle) return;
    const show = pw.type === 'password';
    pw.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
    toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    const use = toggle.querySelector('use');
    if (use) use.setAttribute('href', show ? '#ai-eye-off' : '#ai-eye');
    try { pw.focus(); } catch (e) { /* ignore */ }
  }

  function bindEvents() {
    /* Login */
    const loginForm = $('#login-form');
    if (loginForm) loginForm.addEventListener('submit', onLoginSubmit);
    const toggle = $('#login-toggle');
    if (toggle) toggle.addEventListener('click', togglePasswordVisibility);
    const pw = $('#login-password');
    if (pw) pw.addEventListener('input', () => {
      pw.classList.remove('is-invalid');
      if ($('#login-error') && !$('#login-error').hidden && !(state.loginLockUntil > Date.now())) setLoginError('');
    });

    /* Sidebar + topbar */
    const nav = $('#sidebar-nav');
    if (nav) nav.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('.nav-item[data-view]') : null;
      if (!b) return;
      setView(b.getAttribute('data-view'));
    });
    const logout = $('#logout-btn');
    if (logout) logout.addEventListener('click', doLogout);
    const openBtn = $('#sidebar-open');
    if (openBtn) openBtn.addEventListener('click', openSidebar);
    const closeBtn = $('#sidebar-close');
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    const scrim = $('#sidebar-scrim');
    if (scrim) scrim.addEventListener('click', closeSidebar);
    const refresh = $('#refresh-btn');
    if (refresh) refresh.addEventListener('click', refreshData);

    /* Main delegation (main keeps its identity across renders) */
    const main = $('#main');
    if (main) {
      main.addEventListener('click', onMainClick);
      main.addEventListener('input', onMainInput);
      main.addEventListener('change', onMainChange);
      main.addEventListener('submit', onMainSubmit);
    }

    /* Product dialog */
    const pd = $('#product-dialog');
    if (pd) {
      pd.addEventListener('cancel', (e) => { e.preventDefault(); requestCloseProductDialog(); });
      pd.addEventListener('click', (e) => {
        if (e.target === pd) { requestCloseProductDialog(); return; }
        const closeBtn = e.target.closest ? e.target.closest('[data-pf-close]') : null;
        if (closeBtn) { requestCloseProductDialog(); return; }
        const act = e.target.closest ? e.target.closest('[data-photo-action]') : null;
        if (act) onPhotoAction(act.getAttribute('data-photo-action'), act.getAttribute('data-index'));
      });
    }

    /* Order dialog */
    const od = $('#order-dialog');
    if (od) {
      od.addEventListener('click', (e) => {
        if (e.target === od) { closeModal(od); return; }
        const closeBtn = e.target.closest ? e.target.closest('[data-od-close]') : null;
        if (closeBtn) closeModal(od);
      });
      od.addEventListener('submit', (e) => {
        const form = e.target;
        if (!form || !form.matches || !form.matches('#order-status-form')) return;
        e.preventDefault();
        const sel = form.elements.status;
        updateOrderStatus(form.getAttribute('data-order-id'), sel ? sel.value : '', form.querySelector('button[type="submit"]'));
      });
    }

    /* Wipe dialog content once it closes, so stale forms and customer details do not linger in the page */
    ['#product-dialog', '#order-dialog', '#confirm-dialog'].forEach((sel) => {
      const d = $(sel);
      if (d) d.addEventListener('close', () => { if (!d.open) d.innerHTML = ''; });
    });

    /* Keyboard + history */
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        const sb = $('#sidebar');
        if (sb && sb.classList.contains('is-open')) closeSidebar();
      }
    });
    window.addEventListener('hashchange', () => {
      if (!state.store) return;
      const v = viewFromHash();
      if (v !== state.view) setView(v);
    });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  async function boot() {
    bindEvents();
    try {
      const res = await api('admin/session', { admin: false, noAuthRedirect: true });
      state.configured = res.configured || {};
      if (res.authenticated) {
        state.session = { authenticated: true };
        state.expiresAt = Number(res.expiresAt) || (Date.now() + 8 * 3600 * 1000);
        await loadApp();
      } else {
        showLogin(state.configured.auth === false ? 'unconfigured' : '');
      }
    } catch (err) {
      showLogin('');
      setLoginError(err.message || 'The secure service is unavailable right now. Please try again shortly.');
    }
  }

  boot();
})();
