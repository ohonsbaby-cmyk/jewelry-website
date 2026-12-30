// ==========================================================================
// AMRITE COLLECTIONS — Main JavaScript
// Handles: mobile nav toggle, reveal-on-scroll, cart/wishlist toggles,
// product card interactions, WhatsApp floating button, and data-driven rendering.
// ==========================================================================

(function () {
  'use strict';

  // ---------- Helpers ----------
  var g = function (s) { return document.querySelector(s); }
  , gAll = function (s) { return document.querySelectorAll(s); }
  , ce = function (t, a) { var e = document.createElement(t); for (var k in a) e[k] = a[k]; return e; }
  , qsa = function (s, r) { return (r || document).querySelectorAll(s); };

  // ---------- Mobile nav ----------
  var mnav = g('.mobile__nav');
  var mnavBtn = gAll('.nav__item nav__extra button')[0] || g('.nav__item:first-child button');
  var mclose = g('.mobile__nav__close');
  if (mnav && mnavBtn) {
    mnavBtn.addEventListener('click', function () { mnav.classList.add('mobile__nav--open'); });
    if (mclose) mclose.addEventListener('click', function () { mnav.classList.remove('mobile__nav--open'); });
    // close on link click
    qsa('.mobile__nav__link').forEach(function (l) { l.addEventListener('click', function () { mnav.classList.remove('mobile__nav--open'); }); });
  }

  // ---------- Reveal on scroll ----------
  if ('IntersectionObserver' in window) {
    var reveals = qsa('.reveal');
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); }
      });
    }, { threshold: 0.1, rootMargin: '0px' });
    reveals.forEach(function (el) { el.classList.add('js'); ro.observe(el); });
  }

  // ---------- Wishlist toggle ----------
  qsa('.product__card__wishlist, .btn--wishlist').forEach(function (btn) {
    btn.onclick = function () { btn.classList.toggle('wished'); };
  });

  // ---------- WhatsApp floating button ----------
  var waBtn = g('.whatsapp__icon');
  if (waBtn) {
    waBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var url = 'https://wa.me/2348168884379?text=Hello%20Amrite%20Collections%20-%20I%20would%20like%20to%20order%20or%20inquire%20about%20your%20collection.';
      window.open(url, '_blank');
    });
  }

  // ---------- Data-driven product grid ----------
  var data = window.AMRITE || {};
  var products = data.PRODUCTS || [];
  var categories = data.CATEGORIES || [];

  // Render signature collection
  var sigGrid = g('.signature__grid');
  if (sigGrid) {
    var sigIds = data.SIGNATURE_IDS || ['p01', 'p03', 'p07', 'p08'];
    sigIds.forEach(function (id) {
      var prod = products.find(function (p) { return p.id === id; });
      if (!prod) return;
      var card = ce('article', { class: 'signature__card' });
      card.innerHTML = '<img class="signature__img" src="' + prod.image + '" alt="' + prod.alt + '">' +
        '<div class="signature__card__info">' +
        '<div class="collection__card__name">' + prod.name + '</div>' +
        '<div class="collection__card__price">' + (prod.price || '₦' + (Math.random()*1000000|0).toLocaleString()) + '</div>' +
        (prod.oldPrice ? '<div class="collection__card__price del">' + prod.oldPrice + '</div>' : '') +
        (prod.tags && prod.tags.includes('sale') ? '<span class="badge tag--sale">On Sale</span>' : '') +
        '</div>' +
        '<div class="card__overlay">' +
        '<div class="eyebrow tag ' + (prod.tags && prod.tags.includes('sale') ? 'tag--sale' : 'tag--bestseller') + '">' + (prod.tags && prod.tags.includes('sale') ? 'On Sale' : 'Best Seller') + '</div>' +
        '<div class="display">' + prod.name + '</div>' +
        '<div class="lead">' + (prod.description && prod.description.substring(0, 60) + '...' : 'Placeholder product description.') + '</div>' +
        '</div>';
      sigGrid.appendChild(card);
    });
  }

  // Render category grid (Shop by Collection)
  var catGrid = g('.collection__grid');
  if (catGrid) {
    categories.forEach(function (cat) {
      var prod = products.find(function (p) { return p.category === cat.slug; });
      var card = ce('article', { class: 'collection__card', tabindex: '0', role: 'button', 'aria-label': 'View ' + cat.name + ' collection' });
      card.innerHTML = '<img class="collection__card__img" src="' + (prod ? prod.image : 'assets/img/products/p01.webp') + '" alt="' + (prod ? prod.alt : 'Necklaces collection') + '">' +
        '<div class="collection__card__info">' +
        '<div class="collection__card__name">' + cat.name + '</div>' +
        '<div class="collection__card__price">From ' + (prod ? prod.price : '₦1,200,000') + '</div>' +
        '</div>';
      catGrid.appendChild(card);
    });
  }

  // ---------- Skip link focus restore ----------
  var skip = g('.skip-link');
  if (skip) {
    skip.addEventListener('focus', function () { this.focus(); });
  }

})();
