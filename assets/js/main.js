/* ==========================================================================
   AMRITE COLLECTIONS — Storefront interactions
   Live catalogue hydration, bag, wishlist, search, filters, product page,
   cart, checkout (saved order + WhatsApp), WhatsApp-compose forms.
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.AMRITE || {};
  var BUNDLED_PRODUCTS = (DATA.PRODUCTS || []).slice();
  var BUNDLED_CATEGORIES = (DATA.CATEGORIES || []).slice();
  var PRODUCTS = [];
  var CATEGORIES = [];
  var PAGES = [];
  var SIGNATURE_IDS = [];
  var SETTINGS = {};
  var WHATSAPP_URL = 'https://wa.me/2348168884379';
  var PRICE = '\u20A600,000';

  var CART_KEY = 'amrite_cart_v2';
  var WISH_KEY = 'amrite_wishlist_v2';
  var DEFAULT_ANNOUNCEMENT = 'Royal classic jewellery & accessories';
  var DEFAULT_HERO_IMAGE = 'assets/img/hero-model.webp';
  var HERO_SLIDE_LIMIT = 8;
  var HERO_INTERVAL = 4800;
  var heroState = { slides: [], index: 0, timer: null, paused: false, bound: false };

  /* ---------------------------------------------------------------------
     Small helpers
     --------------------------------------------------------------------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toNumberPrice(value) {
    if (typeof value === 'number') return isFinite(value) ? value : 0;
    var digits = String(value == null ? '' : value).replace(/[^0-9.]/g, '');
    var n = parseFloat(digits);
    return isNaN(n) ? 0 : n;
  }
  function formatPrice(value) {
    var n = toNumberPrice(value);
    if (n <= 0) return PRICE;
    return '\u20A6' + Math.round(n).toLocaleString('en-NG');
  }
  function dateStamp() {
    var d = new Date();
    return String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }
  function orderRef() {
    var alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var tail = '';
    try {
      var bytes = new Uint8Array(4);
      window.crypto.getRandomValues(bytes);
      for (var i = 0; i < 4; i++) tail += alphabet[bytes[i] % alphabet.length];
    } catch (e) {
      for (var j = 0; j < 4; j++) tail += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return 'AMR-' + dateStamp() + '-' + tail;
  }
  function read(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  }
  function isNumeric(n) { return typeof n === 'number' && !isNaN(n); }

  var toastTimer = null;
  function toast(message) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-visible'); }, 2800);
  }

  function waLink(text) { return WHATSAPP_URL + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function iconMarkup(name, cls) {
    return '<svg class="' + (cls || 'icon') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }
  function waIconMarkup() {
    return '<svg class="icon icon--fill" aria-hidden="true"><use href="#i-whatsapp"></use></svg>';
  }

  /* ---------------------------------------------------------------------
     Data normalisation + hydration
     --------------------------------------------------------------------- */
  function normalizeProduct(raw) {
    var p = raw || {};
    var price = toNumberPrice(p.price);
    var oldPrice = toNumberPrice(p.oldPrice);
    var tags = Array.isArray(p.tags) ? p.tags.slice() : [];
    var media = [];
    if (Array.isArray(p.media)) {
      p.media.forEach(function (m) {
        if (typeof m === 'string' && m) media.push({ lg: m, sm: '' });
        else if (m && (m.lg || m.image)) media.push({ lg: m.lg || m.image || '', sm: m.sm || m.imageSm || '' });
      });
    }
    media = media.filter(function (m) { return !!m.lg; });
    if (!media.length && p.image) media.push({ lg: p.image, sm: p.imageSm || '' });
    var stock = (typeof p.stock === 'number' && isFinite(p.stock)) ? p.stock : 99;
    var status = p.status || (stock <= 0 ? 'sold_out' : 'available');
    if (status === 'available' && stock <= 0) status = 'sold_out';
    return Object.assign({}, p, {
      price: price, oldPrice: oldPrice, tags: tags, media: media,
      image: p.image || (media[0] ? media[0].lg : ''),
      imageSm: p.imageSm || (media[0] ? media[0].sm : ''),
      stock: stock, status: status,
      alt: p.alt || ((p.name || 'Amrite piece') + ' photograph'),
      description: p.description || '',
      keywords: Array.isArray(p.keywords) ? p.keywords : []
    });
  }

  function applyData(data) {
    DATA = Object.assign({}, DATA, data || {});
    PRODUCTS = (DATA.PRODUCTS || []).map(normalizeProduct);
    CATEGORIES = Array.isArray(DATA.CATEGORIES) ? DATA.CATEGORIES : [];
    PAGES = Array.isArray(DATA.SEARCH_PAGES) ? DATA.SEARCH_PAGES : [];
    SIGNATURE_IDS = Array.isArray(DATA.SIGNATURE_IDS) ? DATA.SIGNATURE_IDS : [];
    SETTINGS = DATA.SETTINGS || {};
    WHATSAPP_URL = DATA.WHATSAPP_URL || 'https://wa.me/2348168884379';
    PRICE = DATA.PRICE_PLACEHOLDER || '\u20A600,000';
  }

  function byId(id) {
    for (var i = 0; i < PRODUCTS.length; i++) { if (PRODUCTS[i].id === id) return PRODUCTS[i]; }
    return null;
  }
  function byCategory(slug) {
    for (var i = 0; i < CATEGORIES.length; i++) { if (CATEGORIES[i].slug === slug) return CATEGORIES[i]; }
    return null;
  }
  function catName(slug) { var c = byCategory(slug); return c ? c.name : slug; }
  function isAvailable(p) { return !!p && p.status === 'available' && p.stock > 0; }
  function statusLabel(p) {
    if (!p) return '';
    if (p.status === 'coming_soon') return 'Coming Soon';
    if (p.status === 'sold_out' || p.stock <= 0) return 'Sold Out';
    return '';
  }
  function hasDiscount(p) { return p && p.oldPrice > p.price && p.price > 0; }
  function lowStockThreshold() {
    var n = Number(SETTINGS.lowStockThreshold);
    return (isFinite(n) && n >= 1) ? n : 3;
  }
  function srcsetAttr(sm, lg, sizes) {
    if (sm && lg && sm !== lg) return ' srcset="' + esc(sm) + ' 640w, ' + esc(lg) + ' 1200w" sizes="' + sizes + '"';
    return '';
  }

  /* ---------------------------------------------------------------------
     Product cards
     --------------------------------------------------------------------- */
  function badgesHTML(p) {
    var tags = p.tags || [], out = [];
    var st = statusLabel(p);
    if (st) out.push('<span class="badge badge--sold">' + st + '</span>');
    if (tags.indexOf('sale') !== -1) out.push('<span class="badge badge--gold">Sale</span>');
    if (tags.indexOf('new') !== -1) out.push('<span class="badge badge--light">New</span>');
    if (tags.indexOf('bestseller') !== -1) out.push('<span class="badge">Signature</span>');
    return out.slice(0, 3).join('');
  }

  function productCardHTML(p, idx) {
    if (!p) return '';
    var href = 'product.html?id=' + encodeURIComponent(p.id);
    var old = hasDiscount(p) ? '<span class="price price--old">' + esc(formatPrice(p.oldPrice)) + '<span class="sr-only"> previous price</span></span>' : '';
    var idxAttr = (idx !== undefined && idx !== null) ? ' data-index="' + idx + '"' : '';
    var available = isAvailable(p);
    var action = available
      ? '<button class="btn btn--card" type="button" data-add-to-cart data-id="' + esc(p.id) + '">Add to Bag</button>'
      : '<button class="btn btn--card btn--disabled" type="button" disabled>' + esc(statusLabel(p)) + '</button>';
    return '' +
      '<article class="product-card" data-product-card data-id="' + esc(p.id) + '" data-category="' + esc(p.category) + '" data-name="' + esc(p.name) + '"' + idxAttr + '>' +
        '<a class="product-card__media" href="' + href + '" aria-label="View ' + esc(p.name) + '">' +
          '<img class="product-card__img" src="' + esc(p.image) + '"' + srcsetAttr(p.imageSm, p.image, '(max-width: 720px) 50vw, 25vw') + ' alt="' + esc(p.alt) + '" width="900" height="1125" loading="lazy">' +
          '<span class="product-card__badges">' + badgesHTML(p) + '</span>' +
        '</a>' +
        '<button class="product-card__wish" type="button" data-wish data-id="' + esc(p.id) + '" aria-pressed="false" aria-label="Add ' + esc(p.name) + ' to wishlist">' +
          iconMarkup('heart') +
        '</button>' +
        '<div class="product-card__body">' +
          '<span class="product-card__cat">' + esc(catName(p.category)) + '</span>' +
          '<h3 class="product-card__name"><a href="' + href + '">' + esc(p.name) + '</a></h3>' +
          '<div class="product-card__prices"><span class="price">' + esc(formatPrice(p.price)) + '</span>' + old + '</div>' +
          '<div class="product-card__actions">' + action + '</div>' +
        '</div>' +
      '</article>';
  }

  function productGridHTML(products) {
    return (products || []).map(function (p, i) { return productCardHTML(p, i); }).join('');
  }

  function catCardHTML(c) {
    return '' +
      '<a class="cat-card" href="collections.html#' + esc(c.slug) + '" aria-label="Explore the ' + esc(c.name) + ' collection">' +
        '<img class="cat-card__img" src="' + esc(c.image) + '"' + srcsetAttr(c.imageSm, c.image, '(max-width: 720px) 50vw, 25vw') + ' alt="' + esc(c.name) + ' collection" width="900" height="1125" loading="lazy">' +
        '<span class="cat-card__body"><span class="cat-card__name">' + esc(c.name) + '</span><span class="cat-card__cta">Explore Collection</span></span>' +
      '</a>';
  }

  function setTextAll(sel, text) {
    if (text === undefined || text === null || text === '') return;
    $$(sel).forEach(function (el) { el.textContent = String(text); });
  }
  function setLinkAll(sel, label, href) {
    $$(sel).forEach(function (el) {
      if (label) el.textContent = String(label);
      else if (el.textContent) label = el.textContent;
      if (href) el.setAttribute('href', String(href));
    });
  }
  function setImgSrc(sel, src, sm, sizes) {
    var img = $(sel);
    if (!img || !src) return;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    if (sm && sm !== src) {
      img.setAttribute('srcset', sm + ' 640w, ' + src + ' 1200w');
      img.setAttribute('sizes', sizes);
    } else {
      img.removeAttribute('srcset');
      img.removeAttribute('sizes');
    }
  }

  function heroPrefersReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function heroRoot() { return $('[data-hero-carousel]'); }
  function heroSlideData() {
    var hero = (SETTINGS && SETTINGS.hero) || {};
    var out = [];
    // A custom banner photo uploaded in the dashboard appears as the opening slide.
    if (hero.image && hero.image !== DEFAULT_HERO_IMAGE) {
      out.push({ image: hero.image, imageSm: hero.imageSm || '', alt: hero.alt || 'Amrite Collections', href: hero.cta1Href || 'shop.html', label: 'Amrite Collections', name: 'Amrite Collections' });
    }
    var seen = {};
    function addProduct(p) {
      if (!p || !p.image || seen[p.id] || out.length >= HERO_SLIDE_LIMIT) return;
      seen[p.id] = true;
      out.push({
        image: p.image, imageSm: p.imageSm || '', alt: p.alt || (p.name + ' photograph'),
        href: 'product.html?id=' + encodeURIComponent(p.id), label: catName(p.category), name: p.name, productId: p.id
      });
    }
    (SIGNATURE_IDS || []).forEach(function (id) { addProduct(byId(id)); });
    PRODUCTS.forEach(function (p) { if ((p.tags || []).indexOf('bestseller') !== -1) addProduct(p); });
    PRODUCTS.forEach(addProduct);
    // If the live catalogue has fewer pieces than the hero needs, keep the
    // showcase moving with the boutique's bundled product photography.
    if (out.length < HERO_SLIDE_LIMIT) {
      BUNDLED_PRODUCTS.forEach(function (p) {
        if (!p || !p.image || seen[p.id] || out.length >= HERO_SLIDE_LIMIT) return;
        for (var k = 0; k < out.length; k++) { if (out[k].image === p.image) return; }
        seen[p.id] = true;
        var label = catName(p.category);
        if (!label || label === p.category) {
          for (var c = 0; c < BUNDLED_CATEGORIES.length; c++) {
            if (BUNDLED_CATEGORIES[c].slug === p.category) { label = BUNDLED_CATEGORIES[c].name; break; }
          }
        }
        if (!label) label = 'Collection';
        out.push({
          image: p.image, imageSm: p.imageSm || '', alt: p.alt || (label + ' collection photograph'),
          href: 'shop.html?category=' + encodeURIComponent(p.category), label: label, name: label + ' collection', showcase: true
        });
      });
    }
    if (!out.length && hero.image) {
      out.push({ image: hero.image, imageSm: hero.imageSm || '', alt: hero.alt || 'Amrite Collections', href: hero.cta1Href || 'shop.html', label: 'Amrite Collections', name: 'Amrite Collections' });
    }
    return out;
  }
  function heroSlidesMarkup(slides) {
    return slides.map(function (s, i) {
      var active = i === 0;
      return '<a class="hero__slide' + (active ? ' is-active' : '') + '" href="' + esc(s.href) + '" data-hero-slide' + (active ? '' : ' aria-hidden="true" tabindex="-1"') + ' aria-label="View ' + esc(s.name) + '">' +
        '<img class="hero__img"' + (active ? ' id="hero-img" fetchpriority="high"' : ' loading="lazy" decoding="async"') + ' src="' + esc(s.image) + '"' + srcsetAttr(s.imageSm, s.image, '(max-width: 760px) 100vw, 50vw') + ' alt="' + esc(s.alt) + '" width="900" height="1125">' +
        '<span class="hero__cat">' + esc(s.label) + '</span>' +
      '</a>';
    }).join('');
  }
  function heroDotsMarkup(slides) {
    if (slides.length < 2) return '';
    return slides.map(function (s, i) {
      return '<button class="hero__dot' + (i === 0 ? ' is-active' : '') + '" type="button" data-hero-dot="' + i + '" aria-label="Show ' + esc(s.label) + ' photo ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>';
    }).join('');
  }
  function clearHeroTimer() {
    if (heroState.timer) { clearInterval(heroState.timer); heroState.timer = null; }
  }
  function startHeroTimer() {
    clearHeroTimer();
    if (heroState.paused || heroState.slides.length < 2 || heroPrefersReducedMotion() || document.hidden) return;
    heroState.timer = setInterval(function () { showHeroSlide(heroState.index + 1); }, HERO_INTERVAL);
  }
  function showHeroSlide(n) {
    var slides = heroState.slides;
    if (!slides.length) return;
    var root = heroRoot();
    if (!root) return;
    var i = ((n % slides.length) + slides.length) % slides.length;
    heroState.index = i;
    $$('[data-hero-slide]', root).forEach(function (el, idx) {
      var active = idx === i;
      el.classList.toggle('is-active', active);
      if (active) { el.removeAttribute('aria-hidden'); el.removeAttribute('tabindex'); }
      else { el.setAttribute('aria-hidden', 'true'); el.setAttribute('tabindex', '-1'); }
    });
    $$('[data-hero-dot]', root).forEach(function (dot, idx) {
      var active = idx === i;
      dot.classList.toggle('is-active', active);
      if (active) dot.setAttribute('aria-current', 'true'); else dot.removeAttribute('aria-current');
    });
  }
  function renderHeroCarousel() {
    var root = heroRoot();
    if (!root) return;
    var slidesEl = $('[data-hero-slides]', root);
    if (!slidesEl) return;
    var slides = heroSlideData();
    clearHeroTimer();
    heroState.slides = slides;
    heroState.index = 0;
    slidesEl.innerHTML = heroSlidesMarkup(slides);
    var dotsEl = $('[data-hero-dots]', root);
    if (dotsEl) {
      dotsEl.innerHTML = heroDotsMarkup(slides);
      dotsEl.hidden = slides.length < 2;
    }
    if (slides.length) root.setAttribute('aria-label', slides.length > 1 ? 'Featured product photos, auto-playing' : 'Featured product photo');
    startHeroTimer();
  }
  function initHeroCarousel() {
    var root = heroRoot();
    if (!root || heroState.bound) return;
    heroState.bound = true;
    function pause() { heroState.paused = true; clearHeroTimer(); }
    function resume() { heroState.paused = false; startHeroTimer(); }
    root.addEventListener('mouseenter', pause);
    root.addEventListener('mouseleave', resume);
    root.addEventListener('focusin', pause);
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) resume(); });
    root.addEventListener('click', function (e) {
      var dot = e.target && e.target.closest ? e.target.closest('[data-hero-dot]') : null;
      if (!dot) return;
      var idx = parseInt(dot.getAttribute('data-hero-dot'), 10);
      if (!isNumeric(idx)) return;
      showHeroSlide(idx);
      startHeroTimer();
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      showHeroSlide(heroState.index + (e.key === 'ArrowRight' ? 1 : -1));
      startHeroTimer();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) clearHeroTimer(); else startHeroTimer();
    });
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        var onChange = function () { if (heroPrefersReducedMotion()) clearHeroTimer(); else startHeroTimer(); };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if (mq.addListener) mq.addListener(onChange);
      } catch (e) { /* ignore */ }
    }
  }

  function applySettings() {
    var s = SETTINGS || {};
    var ann = $('#announce');
    if (ann && typeof s.announcement === 'string' && s.announcement) {
      var annText = ann.querySelector('[data-announce-text]');
      if (annText) annText.textContent = s.announcement;
      ann.classList.toggle('announce--custom', s.announcement !== DEFAULT_ANNOUNCEMENT);
    }
    var hero = s.hero || {};
    setTextAll('[data-hero-eyebrow]', hero.eyebrow);
    setTextAll('[data-hero-title1]', hero.title1);
    setTextAll('[data-hero-title2]', hero.title2);
    setTextAll('[data-hero-lead]', hero.lead);
    setLinkAll('[data-hero-cta1]', hero.cta1Label, hero.cta1Href);
    setLinkAll('[data-hero-cta2]', hero.cta2Label, hero.cta2Href);
    renderHeroCarousel();

    var promo = s.promo || {};
    setTextAll('[data-promo-eyebrow]', promo.eyebrow);
    setTextAll('[data-promo-title]', promo.title);
    setTextAll('[data-promo-emphasis]', promo.emphasis);
    setTextAll('[data-promo-lead]', promo.lead);
    setLinkAll('[data-promo-cta1]', promo.cta1Label, promo.cta1Href);
    setLinkAll('[data-promo-cta2]', promo.cta2Label, promo.cta2Href);
    if (promo.image) {
      var bg = $('#promo-bg');
      if (bg) bg.style.backgroundImage = 'url("' + String(promo.image).replace(/["\\\n\r]/g, '') + '")';
    }
  }

  function renderHomeCategories() {
    var root = $('#home-cat-grid');
    if (!root) return;
    root.innerHTML = CATEGORIES.map(catCardHTML).join('');
  }

  function renderSignature() {
    var root = $('#signature-grid');
    if (!root) return;
    var picks = SIGNATURE_IDS.map(byId).filter(Boolean);
    if (!picks.length) picks = PRODUCTS.filter(function (p) { return p.tags.indexOf('bestseller') !== -1; }).slice(0, 4);
    if (!picks.length) { root.innerHTML = '<div class="grid-empty">Our signature edit is being prepared. <a href="shop.html">Explore the boutique</a>.</div>'; return; }
    root.innerHTML = productGridHTML(picks);
  }

  function renderShop() {
    var grid = $('#shop-grid');
    if (!grid) return;
    var chipsRoot = $('#shop-chips');
    if (chipsRoot) {
      chipsRoot.innerHTML = '<button class="chip is-active" type="button" data-filter="all" aria-pressed="true">All Pieces</button>' +
        CATEGORIES.map(function (c) {
          return '<button class="chip" type="button" data-filter="' + esc(c.slug) + '" aria-pressed="false">' + esc(c.name) + '</button>';
        }).join('');
    }
    grid.innerHTML = productGridHTML(PRODUCTS);
    var count = $('#shop-count');
    if (count) count.textContent = String(PRODUCTS.length);
  }

  function renderCollections() {
    var root = $('#collections-root');
    if (!root) return;
    var nav = '<nav class="alpha-nav" aria-label="Jump to a collection">' +
      CATEGORIES.map(function (c) { return '<a class="chip" href="#' + esc(c.slug) + '">' + esc(c.name) + '</a>'; }).join('') + '</nav>';
    var blocks = CATEGORIES.map(function (c, idx) {
      var items = PRODUCTS.filter(function (p) { return p.category === c.slug; });
      var body;
      if (items.length) {
        body = '<div class="product-grid reveal">' + productGridHTML(items) + '</div>';
      } else {
        var ask = waLink('Hello Amrite Collections, I\u2019d like to hear when new pieces arrive in your ' + c.name + ' collection.');
        body = '<div class="empty-state cat-section__empty"><span class="empty-state__icon">' + iconMarkup('diamond') + '</span>' +
          '<h3 class="empty-state__title">New pieces coming soon</h3>' +
          '<p class="empty-state__text">This collection is being prepared. Message us on WhatsApp to hear first when new pieces arrive.</p>' +
          '<div class="empty-state__actions"><a class="btn btn--outline" href="' + esc(ask) + '" target="_blank" rel="noopener noreferrer">ASK ON WHATSAPP</a></div></div>';
      }
      return '<section class="cat-section" id="' + esc(c.slug) + '" aria-labelledby="cat-' + esc(c.slug) + '">' +
        '<div class="cat-section__head reveal">' +
          '<div><span class="eyebrow">Collection ' + String(idx + 1).padStart(2, '0') + '</span><h2 class="cat-section__title" id="cat-' + esc(c.slug) + '">' + esc(c.name) + '</h2></div>' +
          '<div class="cat-section__desc"><p>' + esc(c.long || c.short || '') + '</p><p style="margin-top:10px"><a class="text-link cat-section__more" href="shop.html?category=' + encodeURIComponent(c.slug) + '">SHOP ' + esc(String(c.name).toUpperCase()) + ' ' + iconMarkup('arrow-right') + '</a></p></div>' +
        '</div>' + body + '</section>';
    }).join('');
    root.innerHTML = nav + blocks;
    if (window.location.hash) {
      var target = document.getElementById(window.location.hash.slice(1));
      if (target) setTimeout(function () { target.scrollIntoView(); }, 80);
    }
  }

  function renderListing() {
    var grid = $('#listing-grid');
    if (!grid) return;
    var page = document.body.getAttribute('data-page');
    var tag = page === 'best-sellers' ? 'bestseller' : (page === 'special-offers' ? 'sale' : 'new');
    var items = PRODUCTS.filter(function (p) {
      if (p.tags.indexOf(tag) === -1) return false;
      // A placeholder with no genuine discount should not appear as a special offer.
      if (page === 'special-offers' && !hasDiscount(p)) return false;
      return true;
    });
    grid.innerHTML = productGridHTML(items);
    grid.hidden = items.length === 0;
    var empty = $('#listing-empty');
    if (empty) empty.hidden = items.length !== 0;
  }

  function updatePlaceholderNotes() {
    var hasPlaceholder = PRODUCTS.some(function (p) { return p.price <= 0; });
    $$('[data-placeholder-note]').forEach(function (el) { el.hidden = !hasPlaceholder; });
  }

  function hydrate() {
    applySettings();
    renderHomeCategories();
    renderSignature();
    renderShop();
    renderCollections();
    renderListing();
    updatePlaceholderNotes();
    updateCounts();
    syncWishButtons();
  }

  function fetchStore() {
    if (!window.fetch) return Promise.resolve();
    var ctrl = null;
    var timer = null;
    var options = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
    try {
      if ('AbortController' in window) { ctrl = new AbortController(); options.signal = ctrl.signal; }
    } catch (e) { ctrl = null; }
    return fetch('/api/store', options).then(function (r) {
      if (!r.ok) throw new Error('store unavailable');
      return r.json();
    }).then(function (json) {
      if (json && json.ok && json.store) applyData(json.store);
    }).catch(function () { /* static fallback stays in place */ }).then(function () {
      if (timer) clearTimeout(timer);
    });
  }

  /* ---------------------------------------------------------------------
     Bag
     --------------------------------------------------------------------- */
  function getCart() {
    var raw = read(CART_KEY, []);
    if (!Array.isArray(raw)) return [];
    var clean = [];
    raw.forEach(function (line) {
      var p = line && byId(line.id);
      var q = parseInt(line && line.qty, 10);
      if (p && isAvailable(p) && isNumeric(q) && q > 0) {
        var max = Math.max(1, Math.min(99, p.stock > 0 ? p.stock : 99));
        clean.push({ id: p.id, qty: Math.min(q, max) });
      }
    });
    return clean;
  }
  function saveCart(cart) { write(CART_KEY, cart); updateCounts(); }
  function cartCount() { return getCart().reduce(function (n, l) { return n + l.qty; }, 0); }
  function addToCart(id, qty) {
    var p = byId(id);
    if (!p) return;
    if (!isAvailable(p)) { toast(statusLabel(p) + ' — ' + p.name); return; }
    var cart = getCart();
    var max = Math.max(1, Math.min(99, p.stock > 0 ? p.stock : 99));
    var n = parseInt(qty, 10); if (!isNumeric(n) || n < 1) n = 1;
    var found = null;
    cart.forEach(function (l) { if (l.id === id) found = l; });
    if (found) found.qty = Math.min(found.qty + n, max);
    else cart.push({ id: id, qty: Math.min(n, max) });
    saveCart(cart);
    toast('Added to bag — ' + p.name);
  }
  function setCartQty(id, qty) {
    var cart = getCart();
    var p = byId(id);
    var max = p && p.stock > 0 ? Math.min(99, p.stock) : 99;
    cart.forEach(function (l) { if (l.id === id) l.qty = Math.max(1, Math.min(max, qty)); });
    saveCart(cart);
  }
  function removeFromCart(id) {
    saveCart(getCart().filter(function (l) { return l.id !== id; }));
    toast('Removed from bag');
  }

  /* ---------------------------------------------------------------------
     Wishlist
     --------------------------------------------------------------------- */
  function getWishlist() {
    var raw = read(WISH_KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (id) { return !!byId(id); });
  }
  function saveWishlist(list) { write(WISH_KEY, list); updateCounts(); syncWishButtons(); }
  function inWishlist(id) { return getWishlist().indexOf(id) !== -1; }
  function toggleWish(id) {
    var p = byId(id);
    if (!p) return;
    var list = getWishlist();
    var i = list.indexOf(id);
    if (i === -1) { list.push(id); toast('Saved to wishlist — ' + p.name); }
    else { list.splice(i, 1); toast('Removed from wishlist'); }
    saveWishlist(list);
    if (document.body.getAttribute('data-page') === 'wishlist') renderWishlistPage();
  }
  function syncWishButtons() {
    var list = getWishlist();
    $$('[data-wish]').forEach(function (btn) {
      var id = btn.getAttribute('data-id');
      var active = list.indexOf(id) !== -1;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      var label = active ? 'Remove from wishlist' : 'Add to wishlist';
      if (btn.hasAttribute('data-label-prefix')) label = btn.getAttribute('data-label-prefix') + ' ' + label;
      btn.setAttribute('aria-label', label);
    });
  }

  function updateCounts() {
    var c = cartCount(), w = getWishlist().length;
    $$('[data-cart-count]').forEach(function (el) {
      el.textContent = c; el.setAttribute('data-count', String(c));
    });
    $$('[data-wishlist-count]').forEach(function (el) {
      el.textContent = w; el.setAttribute('data-count', String(w));
    });
  }

  /* ---------------------------------------------------------------------
     Header, mobile drawer, search overlay
     --------------------------------------------------------------------- */
  function initHeader() {
    var header = $('#site-header');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    var drawer = $('#mobile-nav');
    var openBtn = $('[data-nav-open]');
    var closeEls = $$('[data-nav-close]');
    function setDrawer(open) {
      if (!drawer) return;
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      if (openBtn) openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('is-locked', open);
      if (open) { var first = $('a, button', drawer); if (first) first.focus(); }
      else if (openBtn) openBtn.focus();
    }
    if (openBtn && drawer) openBtn.addEventListener('click', function () { setDrawer(!drawer.classList.contains('is-open')); });
    closeEls.forEach(function (el) { el.addEventListener('click', function () { setDrawer(false); }); });

    var overlay = $('#search-overlay');
    var searchOpeners = $$('[data-search-open]');
    var input = $('#search-input');
    var results = $('#search-results');
    var lastFocused = null;

    function renderSearch(query) {
      if (!results) return;
      var q = (query || '').trim().toLowerCase();
      if (!q) {
        results.innerHTML = '';
        var quick = $('#search-quick');
        if (quick) quick.hidden = false;
        var hint = $('#search-hint');
        if (hint) hint.textContent = 'Search the collection';
        return;
      }
      var quickEl = $('#search-quick');
      if (quickEl) quickEl.hidden = true;
      var hintEl = $('#search-hint');
      if (hintEl) hintEl.textContent = 'Results for \u201C' + query.trim() + '\u201D';

      var prodHits = PRODUCTS.filter(function (p) {
        var hay = [p.name, catName(p.category), p.category, (p.keywords || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      }).slice(0, 8);

      var pageHits = PAGES.filter(function (pg) {
        return (pg.title + ' ' + pg.keywords).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 4);

      var html = '';
      if (prodHits.length) {
        html += '<div class="search-panel__hint" style="padding:0 12px 6px">Pieces</div>';
        prodHits.forEach(function (p) {
          html += '<a class="search-result" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
            '<img class="search-result__img" src="' + esc(p.image) + '" alt="" width="54" height="66">' +
            '<span class="search-result__body"><span class="search-result__title">' + esc(p.name) + '</span>' +
            '<span class="search-result__meta">' + esc(catName(p.category)) + '</span></span>' +
            '<span class="search-result__price">' + esc(formatPrice(p.price)) + '</span></a>';
        });
      }
      if (pageHits.length) {
        html += '<div class="search-panel__hint" style="padding:12px 12px 6px">Pages</div>';
        pageHits.forEach(function (pg) {
          html += '<a class="search-result search-result--page" href="' + esc(pg.url) + '">' +
            iconMarkup('arrow-right') +
            '<span class="search-result__body"><span class="search-result__title">' + esc(pg.title) + '</span></span></a>';
        });
      }
      if (!html) {
        html = '<div class="search-empty"><strong>No matches found</strong>Try a category such as \u201Cnecklaces\u201D, \u201Crings\u201D or \u201Cperfumes\u201D, or browse <a href="shop.html" style="color:var(--purple);border-bottom:1px solid var(--line-gold)">all pieces</a>.</div>';
      }
      results.innerHTML = html;
    }

    function setSearch(open) {
      if (!overlay) return;
      overlay.classList.toggle('is-open', open);
      overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.classList.toggle('is-locked', open);
      if (open) {
        lastFocused = document.activeElement;
        setTimeout(function () { if (input) input.focus(); }, 60);
      } else {
        if (input) input.value = '';
        renderSearch('');
        if (lastFocused && lastFocused.focus) lastFocused.focus();
      }
    }
    searchOpeners.forEach(function (btn) { btn.addEventListener('click', function () { setSearch(true); }); });
    $$('[data-search-close]').forEach(function (btn) { btn.addEventListener('click', function () { setSearch(false); }); });
    if (overlay) {
      overlay.addEventListener('click', function (e) { if (e.target === overlay) setSearch(false); });
    }
    if (input) {
      input.addEventListener('input', function () { renderSearch(input.value); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var first = results ? $('a', results) : null;
          if (first) { window.location.href = first.getAttribute('href'); }
        }
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (overlay && overlay.classList.contains('is-open')) setSearch(false);
        if (drawer && drawer.classList.contains('is-open')) setDrawer(false);
      }
    });
  }

  /* ---------------------------------------------------------------------
     Global click handling: add-to-bag & wishlist
     --------------------------------------------------------------------- */
  function initGlobalActions() {
    document.addEventListener('click', function (e) {
      var addBtn = e.target.closest ? e.target.closest('[data-add-to-cart]') : null;
      if (addBtn) {
        e.preventDefault();
        var qtyInput = $('#pdp-qty');
        var qty = 1;
        if (qtyInput && addBtn.id === 'pdp-add') qty = parseInt(qtyInput.value, 10) || 1;
        addToCart(addBtn.getAttribute('data-id'), qty);
        return;
      }
      var wishBtn = e.target.closest ? e.target.closest('[data-wish]') : null;
      if (wishBtn) {
        e.preventDefault();
        toggleWish(wishBtn.getAttribute('data-id'));
      }
    });

    // keep multiple tabs in sync
    window.addEventListener('storage', function (e) {
      if (e.key === CART_KEY || e.key === WISH_KEY) {
        updateCounts();
        syncWishButtons();
        var page = document.body.getAttribute('data-page');
        if (page === 'cart') renderCartPage();
        if (page === 'wishlist') renderWishlistPage();
        if (page === 'checkout') renderCheckoutSummary();
      }
    });
  }

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */
  var revealObserver = null;
  function initReveal() {
    var els = $$('.reveal:not(.is-visible)');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    }
    els.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------------------------------------------------------------------
     Shop page: filter + sort
     --------------------------------------------------------------------- */
  function initShop() {
    var grid = $('#shop-grid');
    if (!grid) return;
    var cards = $$('[data-product-card]', grid);
    var chips = $$('[data-filter]');
    var sortSel = $('#shop-sort');
    var countEl = $('#shop-count');
    var emptyEl = $('#shop-empty');
    var activeFilter = 'all';

    var params = new URLSearchParams(window.location.search);
    var preselect = params.get('category') || (window.location.hash || '').replace('#', '');
    if (preselect && chips.some(function (c) { return c.getAttribute('data-filter') === preselect; })) {
      activeFilter = preselect;
    }

    function apply() {
      var sort = sortSel ? sortSel.value : 'featured';
      var ordered = cards.slice();
      if (sort === 'name') {
        ordered.sort(function (a, b) { return a.getAttribute('data-name').localeCompare(b.getAttribute('data-name')); });
      } else if (sort === 'category') {
        ordered.sort(function (a, b) {
          var c = a.getAttribute('data-category').localeCompare(b.getAttribute('data-category'));
          return c !== 0 ? c : a.getAttribute('data-name').localeCompare(b.getAttribute('data-name'));
        });
      } else {
        ordered.sort(function (a, b) { return parseInt(a.getAttribute('data-index'), 10) - parseInt(b.getAttribute('data-index'), 10); });
      }
      ordered.forEach(function (c) { grid.appendChild(c); });

      var visible = 0;
      ordered.forEach(function (c) {
        var show = activeFilter === 'all' || c.getAttribute('data-category') === activeFilter;
        c.hidden = !show;
        if (show) visible++;
      });
      if (countEl) countEl.textContent = visible;
      if (emptyEl) emptyEl.hidden = visible !== 0;
      chips.forEach(function (c) {
        var on = c.getAttribute('data-filter') === activeFilter;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function updateUrl() {
      if (window.history && window.history.replaceState) {
        var url = window.location.pathname + (activeFilter === 'all' ? '' : '?category=' + encodeURIComponent(activeFilter));
        window.history.replaceState(null, '', url);
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        activeFilter = chip.getAttribute('data-filter');
        apply();
        updateUrl();
      });
    });
    var resetBtn = $('[data-filter-reset]');
    if (resetBtn) resetBtn.addEventListener('click', function () { activeFilter = 'all'; apply(); updateUrl(); });
    if (sortSel) sortSel.addEventListener('change', apply);
    apply();
  }

  /* ---------------------------------------------------------------------
     Product detail page
     --------------------------------------------------------------------- */
  function initProduct() {
    var main = $('#pdp-main');
    if (!main) return;
    var params = new URLSearchParams(window.location.search);
    var id = params.get('id');
    var p = id ? byId(id) : null;
    if (!p) {
      if (id) {
        main.hidden = true;
        var nf = $('#pdp-notfound');
        if (nf) nf.hidden = false;
        return;
      }
      p = PRODUCTS[0];
      if (!p) { main.hidden = true; var nf2 = $('#pdp-notfound'); if (nf2) nf2.hidden = false; return; }
    }
    var cat = catName(p.category);
    var available = isAvailable(p);
    var statusText = statusLabel(p);

    document.title = p.name + ' \u2014 AMRITE COLLECTIONS';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', p.name + ' at Amrite Collections \u2014 ' + cat + '. Elegance Within Your Reach.');

    // Main image + gallery thumbnails
    var img = $('#pdp-img');
    var thumbs = $('#pdp-thumbs');
    function showMedia(index) {
      var m = p.media[index] || { lg: p.image, sm: p.imageSm };
      if (img) {
        img.src = m.lg;
        img.alt = p.alt;
        if (m.sm && m.sm !== m.lg) { img.srcset = m.sm + ' 640w, ' + m.lg + ' 1200w'; img.sizes = '(max-width: 800px) 100vw, 50vw'; }
        else { img.removeAttribute('srcset'); img.removeAttribute('sizes'); }
      }
      if (thumbs) $$('[data-media-index]', thumbs).forEach(function (b, i) { b.classList.toggle('is-active', i === index); });
    }
    if (thumbs) {
      if (p.media.length > 1) {
        thumbs.hidden = false;
        thumbs.innerHTML = p.media.map(function (m, i) {
          return '<button class="pdp__thumb' + (i === 0 ? ' is-active' : '') + '" type="button" data-media-index="' + i + '" aria-label="View photograph ' + (i + 1) + ' of ' + p.media.length + '">' +
            '<img src="' + esc(m.sm || m.lg) + '" alt="" width="74" height="92" loading="lazy"></button>';
        }).join('');
        thumbs.addEventListener('click', function (e) {
          var b = e.target.closest ? e.target.closest('[data-media-index]') : null;
          if (b) showMedia(parseInt(b.getAttribute('data-media-index'), 10) || 0);
        });
        showMedia(0);
      } else {
        thumbs.hidden = true;
        thumbs.innerHTML = '';
        showMedia(0);
      }
    } else if (img) { img.src = p.image; img.alt = p.alt; }

    var badges = $('#pdp-badges');
    if (badges) badges.innerHTML = badgesHTML(p);
    var catEl = $('#pdp-cat');
    if (catEl) { catEl.textContent = cat; catEl.href = 'collections.html#' + p.category; }
    var titleEl = $('#pdp-title');
    if (titleEl) titleEl.textContent = p.name;

    var prices = $('#pdp-prices');
    if (prices) {
      var html = '<span class="pdp__price">' + esc(formatPrice(p.price)) + '</span>';
      if (hasDiscount(p)) html += '<span class="pdp__old">' + esc(formatPrice(p.oldPrice)) + '</span>';
      if (p.tags.indexOf('sale') !== -1) html += '<span class="badge badge--gold">Sale</span>';
      if (p.tags.indexOf('new') !== -1) html += '<span class="badge badge--light">New</span>';
      prices.innerHTML = html;
    }
    var priceNote = $('#pdp-price-note');
    if (priceNote) {
      priceNote.textContent = p.price > 0
        ? 'Price shown in Nigerian Naira. Delivery and payment details are confirmed personally on WhatsApp before any payment is made.'
        : 'Placeholder price \u2014 final pricing will be confirmed on WhatsApp before payment.';
    }
    var stockEl = $('#pdp-stock');
    if (stockEl) {
      stockEl.hidden = false;
      if (p.status === 'coming_soon') {
        stockEl.className = 'pdp__stock pdp__stock--soon';
        stockEl.innerHTML = iconMarkup('clock') + 'Coming soon \u2014 message us on WhatsApp to hear when this piece arrives.';
      } else if (!available) {
        stockEl.className = 'pdp__stock pdp__stock--out';
        stockEl.innerHTML = iconMarkup('bag') + 'Sold out \u2014 message us on WhatsApp and we will let you know when it returns.';
      } else if (p.stock <= lowStockThreshold()) {
        stockEl.className = 'pdp__stock pdp__stock--low';
        stockEl.innerHTML = iconMarkup('sparkle') + 'Only ' + p.stock + ' left in stock';
      } else {
        stockEl.className = 'pdp__stock pdp__stock--in';
        stockEl.innerHTML = iconMarkup('check') + 'In stock \u2014 ready to order';
      }
    }
    var desc = $('#pdp-desc');
    if (desc) desc.textContent = p.description || 'Details for this piece will be confirmed on WhatsApp.';
    var demoNote = $('#pdp-demo-note');
    if (demoNote) demoNote.hidden = p.price > 0;
    var sku = $('#pdp-sku');
    if (sku) sku.textContent = p.id.toUpperCase();
    var catMeta = $('#pdp-meta-cat');
    if (catMeta) catMeta.textContent = cat;
    var crumbCat = $('#pdp-crumb-cat');
    if (crumbCat) { crumbCat.textContent = cat; crumbCat.href = 'collections.html#' + p.category; }
    var crumbName = $('#pdp-crumb-name');
    if (crumbName) crumbName.textContent = p.name;

    var wishBtn = $('#pdp-wish');
    if (wishBtn) {
      wishBtn.setAttribute('data-id', p.id);
      wishBtn.setAttribute('data-label-prefix', p.name + ' \u2014');
      syncWishButtons();
    }

    // Quantity
    var qtyInput = $('#pdp-qty');
    var maxQty = Math.max(1, Math.min(99, available && p.stock > 0 ? p.stock : 99));
    if (qtyInput) qtyInput.max = String(maxQty);
    function qtyVal() { return Math.max(1, Math.min(maxQty, parseInt(qtyInput && qtyInput.value, 10) || 1)); }
    function syncQty() { if (qtyInput) qtyInput.value = qtyVal(); updateWa(); }
    var minus = $('#pdp-minus'), plus = $('#pdp-plus');
    if (minus) minus.addEventListener('click', function () { if (qtyInput) qtyInput.value = qtyVal() - 1; syncQty(); });
    if (plus) plus.addEventListener('click', function () { if (qtyInput) qtyInput.value = qtyVal() + 1; syncQty(); });
    if (qtyInput) qtyInput.addEventListener('change', syncQty);

    // Add to bag
    var addBtn = $('#pdp-add');
    if (addBtn) {
      addBtn.setAttribute('data-id', p.id);
      if (!available) {
        addBtn.disabled = true;
        addBtn.classList.add('btn--disabled');
        addBtn.innerHTML = iconMarkup('bag') + statusText.toUpperCase();
      } else {
        addBtn.innerHTML = iconMarkup('bag') + 'ADD TO BAG';
      }
    }

    // WhatsApp order / enquiry
    var waBtn = $('#pdp-wa');
    function waOrderText() {
      if (p.status === 'coming_soon') {
        return 'Hello Amrite Collections, I\u2019m interested in ' + p.name + ' (' + cat + '). Please let me know when it becomes available.';
      }
      if (!available) {
        return 'Hello Amrite Collections, ' + p.name + ' (' + cat + ') is showing as sold out. Please let me know when it is available again.';
      }
      var q = qtyVal();
      return 'Hello Amrite Collections, I would like to order:\n\n' +
        '\u2022 ' + p.name + ' (' + cat + ') \u00D7 ' + q + ' \u2014 ' + formatPrice(p.price) + (p.price > 0 ? '' : ' (placeholder)') + '\n' +
        'Product reference: ' + p.id.toUpperCase() + '\n\n' +
        'Please confirm availability, delivery and payment details. Thank you.';
    }
    function updateWa() {
      if (!waBtn) return;
      waBtn.href = waLink(waOrderText());
      waBtn.innerHTML = waIconMarkup() + (available ? 'ORDER ON WHATSAPP' : 'ENQUIRE ON WHATSAPP');
    }
    if (waBtn) { waBtn.setAttribute('target', '_blank'); waBtn.setAttribute('rel', 'noopener noreferrer'); }
    updateWa();

    // Related products
    var related = $('#related-grid');
    if (related) {
      var same = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category === p.category; });
      var others = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category !== p.category; });
      var picks = same.concat(others.filter(function (x) { return isAvailable(x); })).slice(0, 4);
      related.innerHTML = picks.map(function (x, i) { return productCardHTML(x, i); }).join('');
      syncWishButtons();
      var relSection = $('#related-section');
      if (relSection) relSection.hidden = picks.length === 0;
    }
  }

  /* ---------------------------------------------------------------------
     Cart page
     --------------------------------------------------------------------- */
  function cartTotals(cart) {
    var count = 0, value = 0, hasPlaceholder = false;
    cart.forEach(function (line) {
      var p = byId(line.id);
      if (!p) return;
      count += line.qty;
      if (p.price > 0) value += p.price * line.qty; else hasPlaceholder = true;
    });
    var display;
    if (hasPlaceholder && value === 0) display = formatPrice(0);
    else if (hasPlaceholder) display = formatPrice(value) + ' + TBC';
    else display = formatPrice(value);
    return { count: count, value: value, hasPlaceholder: hasPlaceholder, display: display };
  }

  function summaryRowsHTML(cart) {
    var t = cartTotals(cart);
    return '' +
      '<div class="summary-row"><span>Items</span><span>' + t.count + '</span></div>' +
      '<div class="summary-row"><span>Subtotal</span><span>' + esc(t.display) + '</span></div>' +
      '<div class="summary-row"><span>Delivery</span><span>Arranged via WhatsApp</span></div>' +
      '<div class="summary-row summary-row--total"><span>Total</span><span>' + esc(t.display) + '</span></div>';
  }

  function renderCartPage() {
    var root = $('#cart-root');
    if (!root) return;
    var cart = getCart();
    if (!cart.length) {
      root.innerHTML = '' +
        '<div class="empty-state">' +
          '<span class="empty-state__icon">' + iconMarkup('bag') + '</span>' +
          '<h2 class="empty-state__title">Your bag is empty</h2>' +
          '<p class="empty-state__text">Beautiful pieces are waiting to be discovered. Explore the collection and add your favourites to the bag.</p>' +
          '<div class="empty-state__actions">' +
            '<a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a>' +
            '<a class="btn btn--outline" href="collections.html">BROWSE COLLECTIONS</a>' +
          '</div>' +
        '</div>';
      return;
    }
    var items = cart.map(function (line) {
      var p = byId(line.id);
      var href = 'product.html?id=' + encodeURIComponent(p.id);
      var old = hasDiscount(p) ? '<span class="cart-item__old">' + esc(formatPrice(p.oldPrice)) + '</span>' : '';
      return '' +
        '<div class="cart-item" data-cart-item data-id="' + esc(p.id) + '">' +
          '<a href="' + href + '" aria-label="View ' + esc(p.name) + '"><img class="cart-item__img" src="' + esc(p.image) + '" alt="' + esc(p.alt) + '" width="96" height="120"></a>' +
          '<div class="cart-item__info">' +
            '<span class="cart-item__cat">' + esc(catName(p.category)) + '</span>' +
            '<a class="cart-item__name" href="' + href + '">' + esc(p.name) + '</a>' +
            '<span class="cart-item__price">' + esc(formatPrice(p.price)) + old + '</span>' +
          '</div>' +
          '<div class="cart-item__controls">' +
            '<div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
              '<button class="qty__btn" type="button" data-cart-dec data-id="' + esc(p.id) + '" aria-label="Decrease quantity">' + iconMarkup('minus') + '</button>' +
              '<input class="qty__input" type="number" min="1" max="' + Math.min(99, p.stock > 0 ? p.stock : 99) + '" value="' + line.qty + '" data-cart-qty data-id="' + esc(p.id) + '" aria-label="Quantity">' +
              '<button class="qty__btn" type="button" data-cart-inc data-id="' + esc(p.id) + '" aria-label="Increase quantity">' + iconMarkup('plus') + '</button>' +
            '</div>' +
            '<button class="link-remove" type="button" data-cart-remove data-id="' + esc(p.id) + '">' + iconMarkup('trash') + 'Remove</button>' +
          '</div>' +
        '</div>';
    }).join('');

    root.innerHTML = '' +
      '<div class="cart-layout">' +
        '<div class="cart-items" aria-label="Items in your bag">' + items + '</div>' +
        '<aside class="order-summary" aria-label="Order summary">' +
          '<h2 class="summary-title">Order Summary</h2>' +
          '<div class="summary-rows">' + summaryRowsHTML(cart) + '</div>' +
          '<p class="summary-note">Delivery and payment details are confirmed personally on WhatsApp before any payment is made. All prices are in Nigerian Naira.</p>' +
          '<div class="summary-actions">' +
            '<a class="btn btn--primary btn--full" href="checkout.html">PROCEED TO CHECKOUT</a>' +
            '<a class="btn btn--outline btn--full" href="shop.html">CONTINUE SHOPPING</a>' +
          '</div>' +
        '</aside>' +
      '</div>';
  }

  function initCartPage() {
    var root = $('#cart-root');
    if (!root) return;
    renderCartPage();
    root.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button') : null;
      if (!t) return;
      var id = t.getAttribute('data-id');
      if (t.hasAttribute('data-cart-dec')) {
        var line = getCart().filter(function (l) { return l.id === id; })[0];
        if (line) { setCartQty(id, line.qty - 1); renderCartPage(); }
      } else if (t.hasAttribute('data-cart-inc')) {
        var line2 = getCart().filter(function (l) { return l.id === id; })[0];
        if (line2) { setCartQty(id, line2.qty + 1); renderCartPage(); }
      } else if (t.hasAttribute('data-cart-remove')) {
        removeFromCart(id); renderCartPage();
      }
    });
    root.addEventListener('change', function (e) {
      var input = e.target;
      if (input && input.hasAttribute && input.hasAttribute('data-cart-qty')) {
        setCartQty(input.getAttribute('data-id'), parseInt(input.value, 10) || 1);
        renderCartPage();
      }
    });
  }

  /* ---------------------------------------------------------------------
     Wishlist page
     --------------------------------------------------------------------- */
  function renderWishlistPage() {
    var root = $('#wishlist-root');
    if (!root) return;
    var list = getWishlist();
    var countEl = $('#wishlist-count-label');
    if (countEl) countEl.textContent = list.length + (list.length === 1 ? ' piece saved' : ' pieces saved');
    if (!list.length) {
      root.innerHTML = '' +
        '<div class="empty-state">' +
          '<span class="empty-state__icon">' + iconMarkup('heart') + '</span>' +
          '<h2 class="empty-state__title">Your wishlist is empty</h2>' +
          '<p class="empty-state__text">Tap the heart on any piece to keep it here for later. Your saved pieces stay on this device while you browse.</p>' +
          '<div class="empty-state__actions">' +
            '<a class="btn btn--primary" href="shop.html">DISCOVER THE COLLECTION</a>' +
            '<a class="btn btn--outline" href="best-sellers.html">VIEW SIGNATURE PIECES</a>' +
          '</div>' +
        '</div>';
      return;
    }
    root.innerHTML = '<div class="product-grid">' + list.map(function (id, i) { return productCardHTML(byId(id), i); }).join('') + '</div>';
    syncWishButtons();
  }

  /* ---------------------------------------------------------------------
     Checkout page
     --------------------------------------------------------------------- */
  function renderCheckoutSummary() {
    var layout = $('#checkout-layout');
    var empty = $('#checkout-empty');
    if (!layout) return;
    var cart = getCart();
    if (!cart.length) {
      layout.hidden = true;
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    layout.hidden = false;
    var box = $('#checkout-summary');
    if (!box) return;
    var items = cart.map(function (line) {
      var p = byId(line.id);
      return '<div class="summary-item">' +
        '<img class="summary-item__img" src="' + esc(p.image) + '" alt="" width="46" height="58">' +
        '<span class="summary-item__body"><span class="summary-item__name">' + esc(p.name) + '</span>' +
        '<span class="summary-item__meta">Qty ' + line.qty + '</span></span>' +
        '<span class="summary-item__price">' + esc(formatPrice(p.price)) + '</span></div>';
    }).join('');
    box.innerHTML = '<h2 class="summary-title">Order Summary</h2>' +
      '<div class="summary-items">' + items + '</div>' +
      '<div class="summary-rows">' + summaryRowsHTML(cart) + '</div>' +
      '<p class="summary-note">No payment is taken on this website. Sending your order saves it securely for our boutique team and opens WhatsApp so we can confirm availability, delivery and payment details with you personally.</p>';
  }

  function initCheckoutPage() {
    if (!$('#checkout-layout')) return;
    renderCheckoutSummary();
    var form = $('#checkout-form');
    if (!form) return;
    var status = $('#checkout-status');
    var submitting = false;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (submitting) return;
      var cart = getCart();
      if (!cart.length) { renderCheckoutSummary(); return; }
      if (!form.reportValidity()) return;

      function val(name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
      var totals = cartTotals(cart);
      var ref = orderRef();
      var lines = cart.map(function (line, i) {
        var p = byId(line.id);
        return (i + 1) + '. ' + p.name + ' \u2014 Qty ' + line.qty + ' \u2014 ' + formatPrice(p.price) + (p.price > 0 ? '' : ' (placeholder)');
      }).join('\n');

      var msg = 'Hello Amrite Collections, I would like to place an order.\n\n' +
        '*ORDER REFERENCE:* ' + ref + '\n' + lines + '\nEstimated total: ' + totals.display + '\n\n' +
        '*DELIVERY DETAILS*\n' +
        'Name: ' + val('name') + '\n' +
        'Phone: ' + val('phone') + '\n' +
        (val('email') ? 'Email: ' + val('email') + '\n' : '') +
        'Address: ' + val('address') + '\n' +
        'City: ' + val('city') + '\n' +
        'State: ' + val('state') + '\n' +
        (val('notes') ? 'Notes: ' + val('notes') + '\n' : '') +
        '\nPlease confirm availability, delivery and payment details. Thank you.';

      var url = waLink(msg);
      window.open(url, '_blank', 'noopener');

      var payload = {
        ref: ref,
        customer: { name: val('name'), phone: val('phone'), email: val('email') },
        delivery: { address: val('address'), city: val('city'), state: val('state'), notes: val('notes') },
        items: cart.map(function (line) { return { id: line.id, qty: line.qty }; })
      };

      function showStatus(html) {
        if (!status) return;
        status.hidden = false;
        status.innerHTML = html;
      }
      showStatus('<strong>Order reference ' + esc(ref) + ' is ready in WhatsApp.</strong> If WhatsApp did not open automatically, ' +
        '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to send your order</a>. ' +
        'We will confirm availability, delivery and payment with you personally.');

      submitting = true;
      try {
        fetch('/api/orders', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload), keepalive: true
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, json: j }; }); })
          .then(function (res) {
            if (res.ok && res.json && res.json.ok) {
              showStatus('<strong>Order ' + esc(ref) + ' received.</strong> Your order is saved securely for our boutique team and WhatsApp is opening with your summary. ' +
                'If WhatsApp did not open automatically, <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to send it</a>. We will confirm availability, delivery and payment with you personally.');
            } else {
              var reason = (res.json && res.json.error) ? res.json.error : 'We could not save your order online just now.';
              showStatus('<strong>Please complete your order on WhatsApp.</strong> ' + esc(reason) + ' ' +
                'If WhatsApp did not open, <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to send your order</a>.');
            }
          }).catch(function () {
            showStatus('<strong>Please complete your order on WhatsApp.</strong> We could not reach our order book just now, but your WhatsApp message still reaches our team. ' +
              'If WhatsApp did not open, <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to send your order</a>.');
          }).then(function () { submitting = false; if (status) status.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      } catch (err) {
        submitting = false;
        if (status) status.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  /* ---------------------------------------------------------------------
     WhatsApp-compose forms (contact, newsletter)
     --------------------------------------------------------------------- */
  function initWaForms() {
    $$('[data-wa-form]').forEach(function (form) {
      var status = form.querySelector('[data-wa-status]') || document.getElementById(form.getAttribute('data-wa-status-id') || '');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!form.reportValidity()) return;
        var prefix = form.getAttribute('data-wa-prefix') || 'Hello Amrite Collections,';
        var lines = [];
        $$('input[name], textarea[name], select[name]', form).forEach(function (el) {
          var v = String(el.value || '').trim();
          if (!v) return;
          var label = el.getAttribute('data-label') || el.getAttribute('name');
          lines.push(label + ': ' + v);
        });
        var msg = prefix + '\n\n' + lines.join('\n');
        var url = waLink(msg);
        window.open(url, '_blank', 'noopener');
        if (status) {
          status.hidden = false;
          status.innerHTML = '<strong>Opening WhatsApp with your message\u2026</strong> If nothing happened, ' +
            '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to open WhatsApp</a>.';
        }
        toast('Opening WhatsApp\u2026');
      });
    });
  }

  /* ---------------------------------------------------------------------
     Init
     --------------------------------------------------------------------- */
  function init() {
    initHeader();
    initGlobalActions();
    initReveal();
    initWaForms();
    initHeroCarousel();
    updateCounts();
    syncWishButtons();

    var page = document.body.getAttribute('data-page') || '';
    if (page === 'shop') initShop();
    if (page === 'product') initProduct();
    if (page === 'cart') initCartPage();
    if (page === 'wishlist') renderWishlistPage();
    if (page === 'checkout') initCheckoutPage();

    $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  }

  function boot() {
    applyData(DATA);
    fetchStore().then(function () {
      hydrate();
      init();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
