/* ==========================================================================
   AMRITE COLLECTIONS — Site interactions
   Bag, wishlist, search, filters, product page, cart, checkout, WhatsApp
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.AMRITE || {};
  var PRODUCTS = DATA.PRODUCTS || [];
  var CATEGORIES = DATA.CATEGORIES || [];
  var PAGES = DATA.SEARCH_PAGES || [];
  var WHATSAPP_URL = DATA.WHATSAPP_URL || 'https://wa.me/2348168884379';
  var PRICE = DATA.PRICE_PLACEHOLDER || '\u20A600,000';

  var CART_KEY = 'amrite_cart_v2';
  var WISH_KEY = 'amrite_wishlist_v2';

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
  function byId(id) {
    for (var i = 0; i < PRODUCTS.length; i++) { if (PRODUCTS[i].id === id) return PRODUCTS[i]; }
    return null;
  }
  function byCategory(slug) {
    for (var i = 0; i < CATEGORIES.length; i++) { if (CATEGORIES[i].slug === slug) return CATEGORIES[i]; }
    return null;
  }
  function waLink(text) { return WHATSAPP_URL + (text ? '?text=' + encodeURIComponent(text) : ''); }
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
      if (p && isNumeric(q) && q > 0) clean.push({ id: p.id, qty: Math.min(q, 99) });
    });
    return clean;
  }
  function saveCart(cart) { write(CART_KEY, cart); updateCounts(); }
  function cartCount() { return getCart().reduce(function (n, l) { return n + l.qty; }, 0); }
  function addToCart(id, qty) {
    var p = byId(id);
    if (!p) return;
    var cart = getCart();
    var n = parseInt(qty, 10); if (!isNumeric(n) || n < 1) n = 1;
    var found = null;
    cart.forEach(function (l) { if (l.id === id) found = l; });
    if (found) found.qty = Math.min(found.qty + n, 99);
    else cart.push({ id: id, qty: Math.min(n, 99) });
    saveCart(cart);
    toast('Added to bag — ' + p.name);
  }
  function setCartQty(id, qty) {
    var cart = getCart();
    cart.forEach(function (l) { if (l.id === id) l.qty = Math.max(1, Math.min(99, qty)); });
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
     Product card markup (shared by static pages and JS renders)
     --------------------------------------------------------------------- */
  function badgesHTML(p) {
    var tags = p.tags || [], out = [];
    if (tags.indexOf('sale') !== -1) out.push('<span class="badge badge--gold">Sale</span>');
    if (tags.indexOf('new') !== -1) out.push('<span class="badge badge--light">New</span>');
    if (tags.indexOf('bestseller') !== -1 && out.length < 2) out.push('<span class="badge">Signature</span>');
    return out.slice(0, 2).join('');
  }
  function productCardHTML(p) {
    var cat = byCategory(p.category);
    var catName = cat ? cat.name : p.category;
    var href = 'product.html?id=' + encodeURIComponent(p.id);
    var old = p.oldPrice ? '<span class="price price--old">' + esc(p.oldPrice) + '<span class="sr-only"> previous price</span></span>' : '';
    return '' +
      '<article class="product-card" data-product-card data-id="' + esc(p.id) + '" data-category="' + esc(p.category) + '" data-name="' + esc(p.name) + '">' +
        '<a class="product-card__media" href="' + href + '" aria-label="View ' + esc(p.name) + '">' +
          '<img class="product-card__img" src="' + esc(p.image) + '" alt="' + esc(p.alt) + '" width="900" height="1125" loading="lazy">' +
          '<span class="product-card__badges">' + badgesHTML(p) + '</span>' +
        '</a>' +
        '<button class="product-card__wish" type="button" data-wish data-id="' + esc(p.id) + '" aria-pressed="false" aria-label="Add ' + esc(p.name) + ' to wishlist">' +
          '<svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>' +
        '</button>' +
        '<div class="product-card__body">' +
          '<span class="product-card__cat">' + esc(catName) + '</span>' +
          '<h3 class="product-card__name"><a href="' + href + '">' + esc(p.name) + '</a></h3>' +
          '<div class="product-card__prices"><span class="price">' + esc(p.price) + '</span>' + old + '</div>' +
          '<div class="product-card__actions">' +
            '<button class="btn btn--card" type="button" data-add-to-cart data-id="' + esc(p.id) + '">Add to Bag</button>' +
          '</div>' +
        '</div>' +
      '</article>';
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
        var cat = byCategory(p.category);
        var hay = [p.name, cat ? cat.name : '', p.category, (p.keywords || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      }).slice(0, 8);

      var pageHits = PAGES.filter(function (pg) {
        return (pg.title + ' ' + pg.keywords).toLowerCase().indexOf(q) !== -1;
      }).slice(0, 4);

      var html = '';
      if (prodHits.length) {
        html += '<div class="search-panel__hint" style="padding:0 12px 6px">Pieces</div>';
        prodHits.forEach(function (p) {
          var cat = byCategory(p.category);
          html += '<a class="search-result" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
            '<img class="search-result__img" src="' + esc(p.image) + '" alt="" width="54" height="66">' +
            '<span class="search-result__body"><span class="search-result__title">' + esc(p.name) + '</span>' +
            '<span class="search-result__meta">' + esc(cat ? cat.name : p.category) + '</span></span>' +
            '<span class="search-result__price">' + esc(p.price) + '</span></a>';
        });
      }
      if (pageHits.length) {
        html += '<div class="search-panel__hint" style="padding:12px 12px 6px">Pages</div>';
        pageHits.forEach(function (pg) {
          html += '<a class="search-result search-result--page" href="' + esc(pg.url) + '">' +
            '<svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg>' +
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
  function initReveal() {
    var els = $$('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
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

    // Optional ?category=slug or #slug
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

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        activeFilter = chip.getAttribute('data-filter');
        apply();
        if (window.history && window.history.replaceState) {
          var url = window.location.pathname + (activeFilter === 'all' ? '' : '?category=' + encodeURIComponent(activeFilter));
          window.history.replaceState(null, '', url);
        }
      });
    });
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
      if (id) { // unknown product id
        main.hidden = true;
        var nf = $('#pdp-notfound');
        if (nf) nf.hidden = false;
        return;
      }
      p = PRODUCTS[0]; // no id supplied — show first piece as default
    }
    var cat = byCategory(p.category);
    var catName = cat ? cat.name : p.category;
    var href = 'product.html?id=' + encodeURIComponent(p.id);

    document.title = p.name + ' — AMRITE COLLECTIONS';
    var metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', p.name + ' at Amrite Collections — placeholder product page. Elegance Within Your Reach.');

    var img = $('#pdp-img');
    if (img) { img.src = p.image; img.alt = p.alt; }
    var badges = $('#pdp-badges');
    if (badges) badges.innerHTML = badgesHTML(p);
    var catEl = $('#pdp-cat');
    if (catEl) { catEl.textContent = catName; catEl.href = 'collections.html#' + p.category; }
    var titleEl = $('#pdp-title');
    if (titleEl) titleEl.textContent = p.name;

    var prices = $('#pdp-prices');
    if (prices) {
      var html = '<span class="pdp__price">' + esc(p.price) + '</span>';
      if (p.oldPrice) html += '<span class="pdp__old">' + esc(p.oldPrice) + '</span>';
      if (p.tags.indexOf('sale') !== -1) html += '<span class="badge badge--gold">Sale</span>';
      if (p.tags.indexOf('new') !== -1) html += '<span class="badge badge--light">New</span>';
      prices.innerHTML = html;
    }
    var desc = $('#pdp-desc');
    if (desc) desc.textContent = p.description;
    var sku = $('#pdp-sku');
    if (sku) sku.textContent = p.id.toUpperCase() + ' (sample reference)';
    var catMeta = $('#pdp-meta-cat');
    if (catMeta) { catMeta.textContent = catName; }

    var crumbCat = $('#pdp-crumb-cat');
    if (crumbCat) { crumbCat.textContent = catName; crumbCat.href = 'collections.html#' + p.category; }
    var crumbName = $('#pdp-crumb-name');
    if (crumbName) crumbName.textContent = p.name;

    // Wishlist button
    var wishBtn = $('#pdp-wish');
    if (wishBtn) {
      wishBtn.setAttribute('data-id', p.id);
      wishBtn.setAttribute('data-label-prefix', p.name + ' —');
      syncWishButtons();
    }

    // Quantity
    var qtyInput = $('#pdp-qty');
    function qtyVal() { return Math.max(1, Math.min(99, parseInt(qtyInput && qtyInput.value, 10) || 1)); }
    function syncQty() { if (qtyInput) qtyInput.value = qtyVal(); updateWa(); }
    var minus = $('#pdp-minus'), plus = $('#pdp-plus');
    if (minus) minus.addEventListener('click', function () { if (qtyInput) qtyInput.value = qtyVal() - 1; syncQty(); });
    if (plus) plus.addEventListener('click', function () { if (qtyInput) qtyInput.value = qtyVal() + 1; syncQty(); });
    if (qtyInput) qtyInput.addEventListener('change', syncQty);

    // Add to bag
    var addBtn = $('#pdp-add');
    if (addBtn) addBtn.setAttribute('data-id', p.id);

    // WhatsApp order
    var waBtn = $('#pdp-wa');
    function waOrderText() {
      var q = qtyVal();
      return 'Hello Amrite Collections, I would like to order:\n\n' +
        '\u2022 ' + p.name + ' (' + catName + ') \u00D7 ' + q + '\n' +
        'Listed price: ' + p.price + ' (placeholder)\n\n' +
        'Please confirm availability, delivery and payment details. Thank you.';
    }
    function updateWa() { if (waBtn) waBtn.href = waLink(waOrderText()); }
    if (waBtn) { waBtn.setAttribute('target', '_blank'); waBtn.setAttribute('rel', 'noopener noreferrer'); }
    updateWa();

    // Related products
    var related = $('#related-grid');
    if (related) {
      var same = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category === p.category; });
      var others = PRODUCTS.filter(function (x) { return x.id !== p.id && x.category !== p.category; });
      var picks = same.concat(others).slice(0, 4);
      related.innerHTML = picks.map(productCardHTML).join('');
      syncWishButtons();
      var relSection = $('#related-section');
      if (relSection) relSection.hidden = picks.length === 0;
    }
  }

  /* ---------------------------------------------------------------------
     Cart page
     --------------------------------------------------------------------- */
  function summaryRowsHTML(cart) {
    var count = cart.reduce(function (n, l) { return n + l.qty; }, 0);
    return '' +
      '<div class="summary-row"><span>Items</span><span>' + count + '</span></div>' +
      '<div class="summary-row"><span>Subtotal</span><span>' + esc(PRICE) + '</span></div>' +
      '<div class="summary-row"><span>Delivery</span><span>Arranged via WhatsApp</span></div>' +
      '<div class="summary-row summary-row--total"><span>Total</span><span>' + esc(PRICE) + '</span></div>';
  }

  function renderCartPage() {
    var root = $('#cart-root');
    if (!root) return;
    var cart = getCart();
    if (!cart.length) {
      root.innerHTML = '' +
        '<div class="empty-state">' +
          '<span class="empty-state__icon"><svg class="icon" aria-hidden="true"><use href="#i-bag"></use></svg></span>' +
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
      var cat = byCategory(p.category);
      var href = 'product.html?id=' + encodeURIComponent(p.id);
      var old = p.oldPrice ? '<span class="cart-item__old">' + esc(p.oldPrice) + '</span>' : '';
      return '' +
        '<div class="cart-item" data-cart-item data-id="' + esc(p.id) + '">' +
          '<a href="' + href + '" aria-label="View ' + esc(p.name) + '"><img class="cart-item__img" src="' + esc(p.image) + '" alt="' + esc(p.alt) + '" width="96" height="120"></a>' +
          '<div class="cart-item__info">' +
            '<span class="cart-item__cat">' + esc(cat ? cat.name : p.category) + '</span>' +
            '<a class="cart-item__name" href="' + href + '">' + esc(p.name) + '</a>' +
            '<span class="cart-item__price">' + esc(p.price) + old + '</span>' +
          '</div>' +
          '<div class="cart-item__controls">' +
            '<div class="qty" role="group" aria-label="Quantity for ' + esc(p.name) + '">' +
              '<button class="qty__btn" type="button" data-cart-dec data-id="' + esc(p.id) + '" aria-label="Decrease quantity"><svg class="icon" aria-hidden="true"><use href="#i-minus"></use></svg></button>' +
              '<input class="qty__input" type="number" min="1" max="99" value="' + line.qty + '" data-cart-qty data-id="' + esc(p.id) + '" aria-label="Quantity">' +
              '<button class="qty__btn" type="button" data-cart-inc data-id="' + esc(p.id) + '" aria-label="Increase quantity"><svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg></button>' +
            '</div>' +
            '<button class="link-remove" type="button" data-cart-remove data-id="' + esc(p.id) + '"><svg class="icon" aria-hidden="true"><use href="#i-trash"></use></svg>Remove</button>' +
          '</div>' +
        '</div>';
    }).join('');

    root.innerHTML = '' +
      '<div class="cart-layout">' +
        '<div class="cart-items" aria-label="Items in your bag">' + items + '</div>' +
        '<aside class="order-summary" aria-label="Order summary">' +
          '<h2 class="summary-title">Order Summary</h2>' +
          '<div class="summary-rows">' + summaryRowsHTML(cart) + '</div>' +
          '<p class="summary-note">All prices shown are placeholders. Your total, delivery and payment details are confirmed personally on WhatsApp before any payment is made.</p>' +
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
          '<span class="empty-state__icon"><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg></span>' +
          '<h2 class="empty-state__title">Your wishlist is empty</h2>' +
          '<p class="empty-state__text">Tap the heart on any piece to keep it here for later. Your saved pieces stay on this device while you browse.</p>' +
          '<div class="empty-state__actions">' +
            '<a class="btn btn--primary" href="shop.html">DISCOVER THE COLLECTION</a>' +
            '<a class="btn btn--outline" href="best-sellers.html">VIEW SIGNATURE PIECES</a>' +
          '</div>' +
        '</div>';
      return;
    }
    root.innerHTML = '<div class="product-grid">' + list.map(function (id) { return productCardHTML(byId(id)); }).join('') + '</div>';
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
        '<span class="summary-item__price">' + esc(p.price) + '</span></div>';
    }).join('');
    box.innerHTML = '<h2 class="summary-title">Order Summary</h2>' +
      '<div class="summary-items">' + items + '</div>' +
      '<div class="summary-rows">' + summaryRowsHTML(cart) + '</div>' +
      '<p class="summary-note">No payment is taken on this website. Sending your order opens WhatsApp so we can confirm availability, delivery and payment details with you personally.</p>';
  }

  function initCheckoutPage() {
    if (!$('#checkout-layout')) return;
    renderCheckoutSummary();
    var form = $('#checkout-form');
    if (!form) return;
    var status = $('#checkout-status');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var cart = getCart();
      if (!cart.length) { renderCheckoutSummary(); return; }
      if (!form.reportValidity()) return;

      function val(name) { var el = form.elements[name]; return el ? String(el.value || '').trim() : ''; }
      var lines = cart.map(function (line, i) {
        var p = byId(line.id);
        return (i + 1) + '. ' + p.name + ' \u2014 Qty ' + line.qty + ' \u2014 ' + p.price;
      }).join('\n');

      var msg = 'Hello Amrite Collections, I would like to place an order.\n\n' +
        '*ORDER*\n' + lines + '\nEstimated total: ' + PRICE + ' (placeholder prices)\n\n' +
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
      if (status) {
        status.hidden = false;
        status.innerHTML = '<strong>Your order summary is ready in WhatsApp.</strong> If WhatsApp did not open automatically, ' +
          '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">tap here to send your order</a>. ' +
          'We will confirm availability, delivery and payment with you personally.';
        status.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
