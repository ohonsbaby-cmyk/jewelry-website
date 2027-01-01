# -*- coding: utf-8 -*-
"""Build the Amrite Collections static site into the project root."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from site_data import (  # noqa: E402
    WHATSAPP_NUMBER, WHATSAPP_URL, SITE_URL, PRICE, SOCIAL_LINKS, CATEGORIES, PRODUCTS,
    SIGNATURE_IDS, SEARCH_PAGES, BENEFITS, EMAIL, LOCATION, MAPS_URL,
    INSTAGRAM_URL, FACEBOOK_URL, TIKTOK_URL, TELEGRAM_URL,
    product_by_id, category_by_slug, products_with_tag, products_in_category,
)
from site_shell import V, icon, wa_icon, page  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;").replace("'", "&#39;"))


def wa(text=""):
    from urllib.parse import quote
    return WHATSAPP_URL + ("?text=" + quote(text, safe="")) if text else WHATSAPP_URL


def write_file(rel, content):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(content)
    print("wrote %-28s %7d bytes" % (rel, len(content.encode("utf-8"))))


# ---------------------------------------------------------------------------
# Shared components
# ---------------------------------------------------------------------------
def badges_html(p):
    tags = p["tags"]
    out = []
    if "sale" in tags:
        out.append('<span class="badge badge--gold">Sale</span>')
    if "new" in tags:
        out.append('<span class="badge badge--light">New</span>')
    if "bestseller" in tags and len(out) < 2:
        out.append('<span class="badge">Signature</span>')
    return "".join(out[:2])


def product_card(p, idx=None, reveal=False, heading="h3"):
    cat = category_by_slug(p["category"])
    href = "product.html?id=" + p["id"]
    old = ('<span class="price price--old">%s<span class="sr-only"> previous price</span></span>' % esc(p["oldPrice"])) if p["oldPrice"] else ""
    cls = "product-card reveal" if reveal else "product-card"
    idx_attr = (' data-index="%d"' % idx) if idx is not None else ""
    return (
        '<article class="%s" data-product-card data-id="%s" data-category="%s" data-name="%s"%s>' % (cls, p["id"], p["category"], esc(p["name"]), idx_attr)
        + '<a class="product-card__media" href="%s" aria-label="View %s">' % (href, esc(p["name"]))
        + '<img class="product-card__img" src="%s" alt="%s" width="900" height="1125" loading="lazy">' % (p["image"], esc(p["alt"]))
        + '<span class="product-card__badges">' + badges_html(p) + "</span></a>"
        + '<button class="product-card__wish" type="button" data-wish data-id="%s" aria-pressed="false" aria-label="Add %s to wishlist">' % (p["id"], esc(p["name"])) + icon("heart") + "</button>"
        + '<div class="product-card__body">'
        + '<span class="product-card__cat">%s</span>' % esc(cat["name"])
        + '<%s class="product-card__name"><a href="%s">%s</a></%s>' % (heading, href, esc(p["name"]), heading)
        + '<div class="product-card__prices"><span class="price">%s</span>%s</div>' % (esc(p["price"]), old)
        + '<div class="product-card__actions"><button class="btn btn--card" type="button" data-add-to-cart data-id="%s">Add to Bag</button></div>' % p["id"]
        + "</div></article>"
    )


def product_grid(products, reveal=False, grid_id="", extra_cls=""):
    cards = "".join(product_card(p, idx=i) for i, p in enumerate(products))
    cls = "product-grid" + (" reveal" if reveal else "") + ((" " + extra_cls) if extra_cls else "")
    id_attr = (' id="%s"' % grid_id) if grid_id else ""
    return '<div class="%s"%s>%s</div>' % (cls, id_attr, cards)


def section_head(eyebrow, title, lead="", light=False, left=False, extra_cls="", title_id=""):
    cls = "section-head" + (" section-head--left" if left else "") + (" section-head--light" if light else "") + ((" " + extra_cls) if extra_cls else "")
    out = '<div class="%s reveal">' % cls
    out += '<span class="eyebrow">%s</span>' % eyebrow
    out += '<h2 class="section-title"%s>%s</h2>' % ((' id="%s"' % title_id) if title_id else "", title)
    if lead:
        out += '<p class="section-head__lead">%s</p>' % lead
    out += "</div>"
    return out


def banner(eyebrow, title, lead="", bg="", plain=False, compact=False):
    style = ""
    if bg:
        style = ' style="background-image:url(\'%s\')"' % bg
    return (
        '<section class="page-banner%s"%s>' % (" page-banner--plain" if plain else "", style)
        + '<span class="page-banner__frame" aria-hidden="true"></span>'
        + '<div class="container page-banner__inner">'
        + '<span class="eyebrow eyebrow--light">%s</span>' % eyebrow
        + '<h1 class="page-banner__title">%s</h1>' % title
        + ('<p class="page-banner__lead">%s</p>' % lead if lead else "")
        + "</div></section>"
    )


def breadcrumb(trail):
    parts = []
    for i, (label, href) in enumerate(trail):
        if i:
            parts.append('<span class="sep" aria-hidden="true">\u203a</span>')
        if href:
            parts.append('<a href="%s">%s</a>' % (href, label))
        else:
            parts.append('<span aria-current="page">%s</span>' % label)
    return '<nav class="breadcrumb" aria-label="Breadcrumb">' + "".join(parts) + "</nav>"


def breadcrumb_bar(trail):
    return '<div class="breadcrumb-bar"><div class="container">' + breadcrumb(trail) + "</div></div>"


def grid_note(text, light=False):
    return '<p class="grid-note%s" data-placeholder-note>%s</p>' % (" grid-note--light" if light else "", text)


def cat_card(c):
    return (
        '<a class="cat-card" href="collections.html#%s" aria-label="Explore the %s collection">' % (c["slug"], esc(c["name"]))
        + '<img class="cat-card__img" src="%s" alt="%s collection — placeholder imagery" width="900" height="1125" loading="lazy">' % (c["image"], esc(c["name"]))
        + '<span class="cat-card__body"><span class="cat-card__name">%s</span><span class="cat-card__cta">Explore Collection</span></span></a>' % esc(c["name"])
    )


BENEFIT_ICONS = [b[0] for b in BENEFITS]


def benefits_section(eyebrow, title, lead="", soft=True, extra_cls=""):
    items = ""
    for i, (ic, t, text) in enumerate(BENEFITS, 1):
        items += (
            '<article class="benefit"><span class="benefit__num">0%d</span>' % i
            + '<span class="benefit__icon">' + icon(ic) + "</span>"
            + '<h3 class="benefit__title">%s</h3>' % t
            + '<p class="benefit__text">%s</p></article>' % text
        )
    return (
        '<section class="section %s%s">' % ("section--soft" if soft else "section--white", (" " + extra_cls) if extra_cls else "")
        + '<div class="container">' + section_head(eyebrow, title, lead)
        + '<div class="benefits reveal">' + items + "</div></div></section>"
    )


def promo_section():
    return (
        '<section class="promo" aria-label="The Amrite Collections edit">'
        '<div class="promo__bg" id="promo-bg" aria-hidden="true"></div>'
        '<div class="container"><div class="promo__inner reveal"><div class="promo__frame">'
        '<span class="eyebrow eyebrow--light eyebrow--center" data-promo-eyebrow>The Amrite Edit</span>'
        '<h2 class="promo__title"><span data-promo-title>A Little Sparkle.</span> <em data-promo-emphasis>A Lot of Elegance.</em></h2>'
        '<p class="promo__lead" data-promo-lead>Find beautiful accessories that make every moment special.</p>'
        '<div class="promo__actions">'
        '<a class="btn btn--gold btn--lg" href="shop.html" data-promo-cta1>SHOP THE COLLECTION</a>'
        '<a class="btn btn--outline-light btn--lg" href="collections.html" data-promo-cta2>EXPLORE COLLECTIONS</a>'
        "</div></div></div></div></section>"
    )


def contact_band():
    return (
        '<section class="section section--white" id="contact">'
        '<div class="container"><div class="contact-band__grid">'
        '<div class="wa-card reveal">'
        '<span class="wa-card__icon">' + wa_icon() + "</span>"
        '<span class="eyebrow eyebrow--light eyebrow--plain">Ordering &amp; Enquiries</span>'
        '<h2 class="wa-card__title">Order With <em>Ease on WhatsApp</em></h2>'
        '<p class="wa-card__text">Have a question about a piece, need a little styling advice, or ready to place an order? Send us a message on WhatsApp and our team will take care of the rest — personally.</p>'
        '<div class="wa-card__actions">'
        '<a class="btn btn--gold btn--lg" href="%s" target="_blank" rel="noopener noreferrer">' % wa("Hello Amrite Collections, I'd like to place an order.") + wa_icon() + "START A WHATSAPP CHAT</a>"
        '<a class="btn btn--outline-light btn--lg" href="contact.html">CONTACT PAGE</a>'
        "</div>"
        '<p class="wa-card__small">Tap to chat — we reply as soon as we can.</p>'
        "</div>"
        '<div class="info-card reveal" style="--d:120ms">'
        '<h3 class="info-card__title">We\u2019d Love to Hear From You</h3>'
        '<p class="info-card__sub">Amrite Collections is based in Ibadan, Nigeria — serving clients with personal care and attention.</p>'
        '<ul class="info-list">'
        '<li class="info-list__item"><span class="info-list__icon">' + icon("whatsapp") + '</span><div><span class="info-list__label">WhatsApp</span><span class="info-list__value"><a href="%s" target="_blank" rel="noopener noreferrer">+234 816 888 4379</a><small>Tap to message us directly</small></span></div></li>' % WHATSAPP_URL
        + '<li class="info-list__item"><span class="info-list__icon">' + icon("pin") + '</span><div><span class="info-list__label">Location</span><span class="info-list__value"><a href="' + esc(MAPS_URL) + '" target="_blank" rel="noopener noreferrer">' + esc(LOCATION) + '</a><small>Open in Google Maps \u00b7 delivery arranged personally via WhatsApp</small></span></div></li>'
        + '<li class="info-list__item"><span class="info-list__icon">' + icon("mail") + '</span><div><span class="info-list__label">Email</span><span class="info-list__value"><a href="mailto:' + esc(EMAIL) + '">' + esc(EMAIL) + '</a><small>We reply as soon as we can</small></span></div></li>'
        + '<li class="info-list__item"><span class="info-list__icon">' + icon("instagram") + '</span><div><span class="info-list__label">Social</span><div class="social-inline">'
        + '<a href="' + esc(INSTAGRAM_URL) + '" target="_blank" rel="noopener noreferrer">Instagram</a>'
        + '<a href="' + esc(FACEBOOK_URL) + '" target="_blank" rel="noopener noreferrer">Facebook</a>'
        + '<a href="' + esc(TIKTOK_URL) + '" target="_blank" rel="noopener noreferrer">TikTok</a>'
        + '<a href="' + esc(TELEGRAM_URL) + '" target="_blank" rel="noopener noreferrer">Telegram</a>'
        + '</div><small>Follow us for new pieces and styling inspiration</small></div></li>'
        + "</ul>"
        '<div class="info-card__foot"><a class="text-link" href="contact.html">VISIT OUR CONTACT PAGE ' + icon("arrow-right") + "</a></div>"
        "</div></div></div></section>"
    )


# ---------------------------------------------------------------------------
# Home page
# ---------------------------------------------------------------------------
HERO_SLIDE_LIMIT = 8


def hero_slide_products():
    """Featured pieces first, then best sellers, then the rest of the catalogue."""
    picks, seen = [], set()

    def add(p):
        if p and p["id"] not in seen and p.get("image") and len(picks) < HERO_SLIDE_LIMIT:
            seen.add(p["id"])
            picks.append(p)

    for pid in SIGNATURE_IDS:
        add(product_by_id(pid))
    for p in products_with_tag("bestseller"):
        add(p)
    for p in PRODUCTS:
        add(p)
    return picks


def hero_slides_markup():
    slides = hero_slide_products()
    out = []
    for i, p in enumerate(slides):
        active = " is-active" if i == 0 else ""
        hidden = "" if i == 0 else ' aria-hidden="true" tabindex="-1"'
        img_attrs = (' id="hero-img" fetchpriority="high"' if i == 0
                     else ' loading="lazy" decoding="async"')
        cat = category_by_slug(p["category"])["name"]
        out.append(
            '<a class="hero__slide%s" href="product.html?id=%s" data-hero-slide%s aria-label="View %s">'
            '<img class="hero__img"%s src="%s" alt="%s" width="900" height="1125">'
            '<span class="hero__cat">%s</span>'
            '</a>' % (active, esc(p["id"]), hidden, esc(p["name"]), img_attrs,
                      esc(p["image"]), esc(p["alt"]), esc(cat))
        )
    dots = "".join(
        '<button class="hero__dot%s" type="button" data-hero-dot="%d" aria-label="Show %s"%s></button>'
        % (" is-active" if i == 0 else "", i,
           esc(category_by_slug(p["category"])["name"] + " photo " + str(i + 1)),
           ' aria-current="true"' if i == 0 else "")
        for i, p in enumerate(slides)
    )
    return "".join(out), dots


def home_content():
    cats = "".join(cat_card(c) for c in CATEGORIES)
    sig = product_grid([product_by_id(i) for i in SIGNATURE_IDS], reveal=True, grid_id="signature-grid")
    slides_html, dots_html = hero_slides_markup()

    hero = (
        '<section class="hero" aria-label="Amrite Collections introduction">'
        '<div class="hero__bg" aria-hidden="true"></div>'
        '<div class="container hero__inner">'
        '<div class="hero__copy">'
        '<span class="eyebrow" data-hero-eyebrow>Royal Classic Luxury \u00b7 Ibadan, Nigeria</span>'
        '<h1 class="hero__title"><span data-hero-title1>Timeless Elegance.</span><em data-hero-title2>Beautifully Yours.</em></h1>'
        '<p class="hero__lead" data-hero-lead>Discover exquisite jewellery and beautiful accessories that celebrate your style, confidence and individuality \u2014 thoughtfully selected to bring a little luxury to every day.</p>'
        '<div class="hero__actions">'
        '<a class="btn btn--primary btn--lg" href="collections.html" data-hero-cta1>EXPLORE COLLECTION</a>'
        '<a class="btn btn--gold btn--lg" href="shop.html" data-hero-cta2>SHOP NOW</a>'
        "</div>"
        '<ul class="hero__meta"><li>Curated Jewellery &amp; Accessories</li><li>Personal WhatsApp Ordering</li><li>Ibadan, Nigeria</li></ul>'
        "</div>"
        '<div class="hero__visual">'
        '<div class="hero__frame hero-carousel" data-hero-carousel role="region" aria-roledescription="carousel" aria-label="Featured product photos">'
        '<div class="hero__slides" data-hero-slides>' + slides_html + "</div>"
        '<div class="hero__dots" data-hero-dots role="group" aria-label="Choose a featured product photo">' + dots_html + "</div>"
        "</div>"
        '<div class="hero__tag">' + icon("diamond") + '<span><span class="hero__tag-title">Elegance Within Your Reach.</span><span class="hero__tag-sub">Amrite Collections</span></span></div>'
        "</div></div></section>"
    )

    strip = (
        '<section class="value-strip" aria-label="The Amrite Collections promise"><div class="container"><ul class="value-strip__list">'
        "<li class=\"value-strip__item\">" + icon("diamond") + "Curated Jewellery &amp; Accessories</li>"
        "<li class=\"value-strip__item\">" + icon("crown") + "Elegance Within Your Reach</li>"
        "<li class=\"value-strip__item\">" + icon("chat") + "Personal WhatsApp Ordering</li>"
        "<li class=\"value-strip__item\">" + icon("pin") + "Based in Ibadan, Nigeria</li>"
        "</ul></div></section>"
    )

    collections = (
        '<section class="section section--white" id="collections">'
        '<div class="container">'
        + section_head("SHOP BY COLLECTION", "Explore Our <em>Collections</em>",
                       "Nine thoughtfully curated categories \u2014 from statement earrings to finishing accessories \u2014 each chosen to bring a touch of royal polish to your everyday.")
        + '<div class="cat-grid reveal" id="home-cat-grid">' + cats + "</div>"
        + '<div class="section-foot"><a class="btn btn--outline" href="collections.html">VIEW ALL COLLECTIONS</a></div>'
        + "</div></section>"
    )

    signature = (
        '<section class="section section--soft" id="signature">'
        '<div class="container">'
        + section_head("SIGNATURE PIECES", "Our <em>Best Sellers</em>",
                       "A glimpse of the Amrite signature \u2014 statement earrings, refined rings, graceful timepieces and unforgettable fragrance.")
        + sig
        + grid_note("<strong>Please note:</strong> products, names, prices and images shown are placeholders for demonstration. Final details will be added soon.")
        + '<div class="section-foot"><a class="btn btn--primary" href="best-sellers.html">VIEW ALL BEST SELLERS</a><a class="btn btn--outline" href="shop.html">SHOP ALL PIECES</a></div>'
        + "</div></section>"
    )

    story = (
        '<section class="section section--white" aria-label="Our story">'
        '<div class="container"><div class="story">'
        '<div class="story__visual reveal"><div class="story__frame">'
        '<img class="story__img" src="assets/img/editorial/story-model.webp" alt="Smiling woman wearing a layered gold necklace and gold hoop earrings — Amrite Collections brand story imagery" width="1000" height="1250" loading="lazy">'
        "</div>"
        '<span class="story__seal" aria-hidden="true"><img src="assets/brand/amrite-logo.webp" alt="" width="92" height="92" loading="lazy"></span>'
        "</div>"
        '<div class="story__copy reveal" style="--d:120ms">'
        '<span class="eyebrow">Our Story</span>'
        '<h2 class="section-title">The Art of <em>Everyday Elegance.</em></h2>'
        '<p class="lead">At Amrite Collections, we believe that elegance should be within everyone\u2019s reach. We bring together beautiful jewellery and fashion accessories that add confidence, sparkle and sophistication to every occasion.</p>'
        '<p class="lead">From necklaces and statement earrings to wristwatches, perfume and finishing accessories, every piece is chosen to feel timeless \u2014 refined enough for life\u2019s most precious moments, and effortless enough for every day.</p>'
        '<p class="story__signature">Elegance Within Your Reach.</p>'
        '<a class="btn btn--primary btn--lg" href="about.html">DISCOVER OUR STORY</a>'
        "</div></div></div></section>"
    )

    reviews = (
        '<section class="section section--white" aria-label="Client reviews">'
        '<div class="container">'
        + section_head("CLIENT STORIES", "Words From Our <em>Clients</em>",
                       "Authentic words from our clients will appear here \u2014 never invented, always shared with permission.")
        + '<div class="reviews-empty reveal">'
        '<span class="reviews-empty__mark">' + icon("quote") + "</span>"
        '<h3 class="reviews-empty__title">Our reviews are on their way</h3>'
        '<p class="reviews-empty__text">We have chosen not to invent testimonials. This space is reserved for real words from real Amrite Collections clients \u2014 shared with their permission \u2014 as soon as they arrive.</p>'
        '<div class="reviews-empty__actions">'
        '<a class="btn btn--primary" href="' + wa("Hello Amrite Collections, I\u2019d love to share my experience with my Amrite pieces.") + '" target="_blank" rel="noopener noreferrer">' + wa_icon() + "SHARE YOUR EXPERIENCE</a>"
        '<a class="btn btn--outline" href="shop.html">EXPLORE THE COLLECTION</a>'
        "</div></div></div></section>"
    )

    ig_alts = [
        "Woman with braids wearing layered bracelets — editorial portrait",
        "Close-up of hands wearing an intricate gold cuff bracelet — editorial detail",
        "Woman in green wearing statement gold earrings and rings — editorial portrait",
        "Woman in an evening setting wearing a delicate necklace and drop earrings — editorial portrait",
        "Smiling woman wearing a gold collar necklace and hoop earrings — editorial portrait",
        "Close-up of a woman wearing ornate gold drop earrings — editorial portrait",
    ]
    igs = "".join(
        '<a class="ig-item" href="%s" target="_blank" rel="noopener noreferrer" aria-label="View Amrite Collections on Instagram"><img class="ig-item__img" src="assets/img/instagram/ig%d.webp" alt="%s — Amrite Collections mood imagery" width="800" height="800" loading="lazy">%s</a>'
        % (esc(INSTAGRAM_URL), i + 1, esc(ig_alts[i]), icon("instagram", "icon ig-item__icon"))
        for i in range(6)
    )
    instagram = (
        '<section class="section section--soft" aria-label="Instagram gallery">'
        '<div class="container">'
        + section_head("THE AMRITE COLLECTIONS EXPERIENCE", "The Amrite <em>Edit</em>",
                       "A little inspiration for your everyday elegance \u2014 styling ideas, new pieces and moments of sparkle.")
        + '<div class="ig-grid reveal">' + igs + "</div>"
        + '<div class="ig-foot">'
        + '<a class="btn btn--outline" href="' + esc(INSTAGRAM_URL) + '" target="_blank" rel="noopener noreferrer">' + icon("instagram") + 'FOLLOW ON INSTAGRAM</a>'
        + '<p class="ig-foot__note">Follow <a href="' + esc(INSTAGRAM_URL) + '" target="_blank" rel="noopener noreferrer">@amrite_glam</a> on Instagram \u2014 and find us on '
        + '<a href="' + esc(FACEBOOK_URL) + '" target="_blank" rel="noopener noreferrer">Facebook</a>, '
        + '<a href="' + esc(TIKTOK_URL) + '" target="_blank" rel="noopener noreferrer">TikTok</a> and '
        + '<a href="' + esc(TELEGRAM_URL) + '" target="_blank" rel="noopener noreferrer">Telegram</a>.</p>'
        + "</div></div></section>"
    )

    return hero + strip + collections + signature + story + promo_section() + \
        benefits_section("WHY AMRITE COLLECTIONS", "The Amrite <em>Promise</em>",
                         "A boutique experience built on beautiful pieces, honest value and personal care.") + \
        reviews + instagram + contact_band()


# ---------------------------------------------------------------------------
# Inner pages
# ---------------------------------------------------------------------------
def shop_content():
    chips = '<button class="chip is-active" type="button" data-filter="all" aria-pressed="true">All Pieces</button>' + "".join(
        '<button class="chip" type="button" data-filter="%s" aria-pressed="false">%s</button>' % (c["slug"], esc(c["name"])) for c in CATEGORIES
    )
    cards = "".join(product_card(p, idx=i) for i, p in enumerate(PRODUCTS))
    return (
        banner("The Boutique", "Shop <em>All Pieces</em>",
               "Explore our full collection of jewellery and fashion accessories \u2014 filter by category to find your next signature piece.",
               bg="assets/img/editorial/editorial-ivory.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Shop All", None)])
        + '<section class="section section--white"><div class="container">'
        + '<div class="shop-toolbar"><div class="chips" id="shop-chips" role="group" aria-label="Filter pieces by category">' + chips + "</div>"
        + '<div class="shop-toolbar__right">'
        + '<span class="shop-toolbar__count" aria-live="polite">Showing <strong id="shop-count">%d</strong> pieces</span>' % len(PRODUCTS)
        + '<label class="sr-only" for="shop-sort">Sort pieces</label>'
        + '<select class="select" id="shop-sort"><option value="featured">Sort: Featured</option><option value="name">Name A\u2013Z</option><option value="category">Category</option></select>'
        + "</div></div>"
        + '<div class="product-grid" id="shop-grid">' + cards + "</div>"
        + '<div class="empty-state shop-empty" id="shop-empty" hidden><span class="empty-state__icon">' + icon("diamond") + "</span>"
        + '<h2 class="empty-state__title">Nothing here just yet</h2>'
        + '<p class="empty-state__text">No pieces match this category right now. Try another category or view the full collection.</p>'
        + '<div class="empty-state__actions"><button class="btn btn--primary" type="button" data-filter-reset>VIEW ALL PIECES</button></div></div>'
        + grid_note("<strong>Please note:</strong> all products, names, prices and images in this boutique are placeholders. Final catalogue details will be added soon.")
        + "</div></section>"
    )


def collections_inner():
    chips = "".join('<a class="chip" href="#%s">%s</a>' % (c["slug"], esc(c["name"])) for c in CATEGORIES)
    blocks = ""
    for i, c in enumerate(CATEGORIES, 1):
        items = products_in_category(c["slug"])
        blocks += (
            '<section class="cat-section" id="%s" aria-labelledby="cat-%s">' % (c["slug"], c["slug"])
            + '<div class="cat-section__head reveal">'
            + '<div><span class="eyebrow">Collection %02d</span><h2 class="cat-section__title" id="cat-%s">%s</h2></div>' % (i, c["slug"], esc(c["name"]))
            + '<div class="cat-section__desc"><p>%s</p><p style="margin-top:10px"><a class="text-link cat-section__more" href="shop.html?category=%s">SHOP %s ' % (esc(c["long"]), c["slug"], esc(c["name"]).upper()) + icon("arrow-right") + "</a></p></div>"
            + "</div>"
            + (product_grid(items, reveal=True) if items else
               '<div class="empty-state cat-section__empty"><span class="empty-state__icon">' + icon("diamond") + '</span><h3 class="empty-state__title">New pieces coming soon</h3>'
               '<p class="empty-state__text">This collection is being prepared. Message us on WhatsApp to hear first when new pieces arrive.</p>'
               '<div class="empty-state__actions"><a class="btn btn--outline" href="' + wa("Hello Amrite Collections, I\u2019d like to hear when new pieces arrive in your " + c["name"] + " collection.") + '" target="_blank" rel="noopener noreferrer">ASK ON WHATSAPP</a></div></div>')
            + "</section>"
        )
    return (
        '<nav class="alpha-nav" aria-label="Jump to a collection">' + chips + "</nav>"
        + blocks
    )


def collections_content():
    return (
        banner("Curated Categories", "Our <em>Collections</em>",
               "Nine categories, one philosophy: timeless pieces that bring a little luxury to every day.",
               bg="assets/img/editorial/editorial-gold.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Collections", None)])
        + '<section class="section section--white"><div class="container">'
        + '<div id="collections-root">' + collections_inner() + "</div>"
        + grid_note("<strong>Please note:</strong> all products, names, prices and images shown are placeholders for demonstration.")
        + "</div></section>"
    )


def listing_content(page_id, eyebrow, title, lead, bg, products, note, empty_text, footer_buttons=""):
    return (
        banner(eyebrow, title, lead, bg=bg)
        + breadcrumb_bar([("Home", "index.html"), (title.replace("<em>", "").replace("</em>", ""), None)])
        + '<section class="section section--white"><div class="container">'
        + product_grid(products, reveal=True, grid_id="listing-grid")
        + '<div class="empty-state" id="listing-empty" hidden><span class="empty-state__icon">' + icon("diamond") + '</span>'
        + '<h2 class="empty-state__title">' + esc(empty_text or "New pieces are on their way") + '</h2>'
        + '<p class="empty-state__text">Our boutique team is preparing this edit. Explore all pieces in the meantime, or ask us on WhatsApp for a personal recommendation.</p>'
        + '<div class="empty-state__actions"><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a><a class="btn btn--outline" href="contact.html">CONTACT US</a></div></div>'
        + grid_note(note)
        + (('<div class="section-foot">' + footer_buttons + "</div>") if footer_buttons else "")
        + "</div></section>"
    )


def about_content():
    story = (
        '<section class="section section--white"><div class="container"><div class="about-split">'
        '<div class="about-split__frame reveal">'
        '<img src="assets/img/editorial/editorial-green.webp" alt="Woman in green wearing statement gold earrings and rings \u2014 editorial portrait for the Amrite Collections story" width="1000" height="1250" loading="lazy">'
        "</div>"
        '<div class="reveal" style="--d:120ms">'
        '<span class="eyebrow">Our Story</span>'
        '<h2 class="section-title">The Art of <em>Everyday Elegance.</em></h2>'
        '<p class="lead" style="margin-top:18px">Amrite Collections was created around a simple belief: that elegance should feel within reach. We are a Nigerian jewellery and accessories boutique curating beautiful pieces for women who love to shine \u2014 quietly, confidently, beautifully.</p>'
        '<p class="lead" style="margin-top:12px">From statement earrings and layered necklaces to wristwatches, perfumes and finishing accessories, every piece in our collection is chosen to bring a touch of royal polish to everyday moments and once-in-a-lifetime celebrations alike.</p>'
        '<p class="lead" style="margin-top:12px">We keep things personal. Orders are placed directly with our team on WhatsApp, so you can ask questions, request styling advice and confirm every detail before you pay.</p>'
        '<p class="story__signature">Elegance Within Your Reach.</p>'
        '<a class="btn btn--primary btn--lg" href="shop.html">EXPLORE THE COLLECTION</a>'
        "</div></div></div></section>"
    )
    quote = (
        '<section class="section section--white"><div class="container">'
        '<div class="about-quote reveal">'
        '<span class="eyebrow eyebrow--center">Our Philosophy</span>'
        '<p class="about-quote__text" style="margin-top:18px">A little sparkle. <em>A lot of elegance.</em></p>'
        '<span class="about-quote__by">The Amrite Collections Philosophy</span>'
        "</div></div></section>"
    )
    return (
        banner("About Amrite Collections", "Elegance, <em>Within Your Reach.</em>",
               "A Nigerian boutique built on a simple belief: that timeless elegance should feel personal, graceful and within reach.",
               bg="assets/img/editorial/editorial-ivory.webp")
        + breadcrumb_bar([("Home", "index.html"), ("About Us", None)])
        + story
        + benefits_section("WHAT WE BELIEVE", "The Amrite <em>Philosophy</em>",
                           "Everything we do is shaped by four simple commitments \u2014 to beauty, value, convenience and you.")
        + quote
        + promo_section()
    )


def contact_content():
    states = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
              "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT \u2014 Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
              "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo",
              "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara", "Outside Nigeria"]
    state_opts = "".join('<option value="%s">%s</option>' % (esc(s), esc(s)) for s in states)
    form = (
        '<div class="form-card reveal" style="--d:120ms">'
        '<h2 class="form-section__title" style="margin-bottom:8px">Send Us a Message</h2>'
        '<p class="form-section__sub" style="font-size:12.5px;line-height:1.85;color:var(--muted);margin-bottom:22px">Complete the form below and we\u2019ll open WhatsApp with your message ready to send. Nothing is stored on this website.</p>'
        '<form id="contact-form" data-wa-form data-wa-prefix="Hello Amrite Collections, I have an enquiry." data-wa-status-id="contact-status">'
        '<div class="form-grid">'
        '<div class="field"><label for="c-name">Full Name <span class="req">*</span></label><input id="c-name" name="name" data-label="Name" type="text" autocomplete="name" placeholder="Your name" required></div>'
        '<div class="field"><label for="c-phone">Phone Number</label><input id="c-phone" name="phone" data-label="Phone" type="tel" autocomplete="tel" placeholder="+234 \u2026"></div>'
        '<div class="field field--full"><label for="c-email">Email Address</label><input id="c-email" name="email" data-label="Email" type="email" autocomplete="email" placeholder="you@example.com"></div>'
        '<div class="field field--full"><label for="c-message">Your Message <span class="req">*</span></label><textarea id="c-message" name="message" data-label="Message" placeholder="Tell us which piece you love, or ask us anything\u2026" required></textarea></div>'
        "</div>"
        '<div class="checkout-actions">'
        '<button class="btn btn--whatsapp btn--lg btn--full" type="submit">' + wa_icon() + "SEND VIA WHATSAPP</button>"
        "</div>"
        '<p class="form-note">This opens WhatsApp with your message ready to send \u2014 no payment is taken on this website.</p>'
        '<div class="checkout-status" id="contact-status" data-wa-status hidden></div>'
        '<noscript><p class="form-note">JavaScript is needed to prepare the WhatsApp message. You can also <a href="' + WHATSAPP_URL + '" style="color:var(--purple);border-bottom:1px solid var(--line-gold)">message us directly on WhatsApp</a>.</p></noscript>'
        "</form></div>"
    )
    left = (
        '<div class="contact-stack">'
        '<div class="wa-card reveal">'
        '<span class="wa-card__icon">' + wa_icon() + "</span>"
        '<span class="eyebrow eyebrow--light eyebrow--plain">Fastest Way to Reach Us</span>'
        '<h2 class="wa-card__title">Chat With Us <em>on WhatsApp</em></h2>'
        '<p class="wa-card__text">Questions about a piece, an order or styling advice? Send us a message on WhatsApp and we\u2019ll reply personally.</p>'
        '<div class="wa-card__actions"><a class="btn btn--gold btn--lg" href="' + wa("Hello Amrite Collections, I have an enquiry.") + '" target="_blank" rel="noopener noreferrer">' + wa_icon() + "START A WHATSAPP CHAT</a></div>"
        '<p class="wa-card__small">We reply as soon as we can.</p>'
        "</div>"
        '<div class="info-card reveal" style="--d:100ms"><h3 class="info-card__title">Contact Details</h3><ul class="info-list">'
        '<li class="info-list__item"><span class="info-list__icon">' + icon("whatsapp") + "</span><div><span class=\"info-list__label\">WhatsApp</span><span class=\"info-list__value\"><a href=\"" + WHATSAPP_URL + "\" target=\"_blank\" rel=\"noopener noreferrer\">+234 816 888 4379</a><small>Tap to message us directly</small></span></div></li>"
        '<li class="info-list__item"><span class="info-list__icon">' + icon("pin") + '</span><div><span class="info-list__label">Location</span><span class="info-list__value"><a href="' + esc(MAPS_URL) + '" target="_blank" rel="noopener noreferrer">' + esc(LOCATION) + '</a><small>Open in Google Maps \u00b7 delivery arranged personally via WhatsApp</small></span></div></li>'
        '<li class="info-list__item"><span class="info-list__icon">' + icon("mail") + '</span><div><span class="info-list__label">Email</span><span class="info-list__value"><a href="mailto:' + esc(EMAIL) + '">' + esc(EMAIL) + '</a><small>We reply as soon as we can</small></span></div></li>'
        "</ul>"
        '<div class="info-card__foot"><a class="text-link" href="' + esc(MAPS_URL) + '" target="_blank" rel="noopener noreferrer">OPEN IN GOOGLE MAPS ' + icon("arrow-up-right") + "</a></div>"
        "</div>"
        '<div class="info-card reveal" style="--d:160ms"><h3 class="info-card__title">Follow Amrite Collections</h3>'
        '<p class="info-card__sub">New pieces, styling ideas and behind-the-scenes moments \u2014 join us on your favourite platform.</p>'
        '<div class="social-grid">'
        '<a class="social-link" href="' + esc(INSTAGRAM_URL) + '" target="_blank" rel="noopener noreferrer">' + icon("instagram") + '<span><strong>Instagram</strong><small>@amrite_glam</small></span></a>'
        '<a class="social-link" href="' + esc(FACEBOOK_URL) + '" target="_blank" rel="noopener noreferrer">' + icon("facebook") + '<span><strong>Facebook</strong><small>Amrite Collections</small></span></a>'
        '<a class="social-link" href="' + esc(TIKTOK_URL) + '" target="_blank" rel="noopener noreferrer">' + icon("tiktok") + '<span><strong>TikTok</strong><small>@ajustlawyer</small></span></a>'
        '<a class="social-link" href="' + esc(TELEGRAM_URL) + '" target="_blank" rel="noopener noreferrer">' + icon("telegram") + '<span><strong>Telegram</strong><small>t.me/Amrjewel</small></span></a>'
        "</div>"
        "</div></div>"
    )
    faqs = [
        ("How do I place an order?",
         "Browse the collection, add pieces to your bag, then send your order through WhatsApp from the bag or checkout page. You can also message us directly with the name of the piece you love."),
        ("How do I pay?",
         "No payment is taken on this website. Once we confirm your order on WhatsApp, we will share the payment details with you personally."),
        ("Do you deliver nationwide?",
         "Delivery is arranged personally on WhatsApp. Share your location during checkout and we will confirm delivery options and costs for your area before you pay."),
        ("Are the prices on the website final?",
         "Not yet. Products and prices currently shown are placeholders while our catalogue is being finalised. The final price is always confirmed on WhatsApp before payment."),
        ("Can I request a specific piece?",
         "Yes. Send us a message describing the style you have in mind and we will help you find a close match or let you know when something similar arrives."),
    ]
    faq_html = "".join(
        '<details%s><summary>%s%s</summary><div class="faq__answer">%s</div></details>'
        % (" open" if i == 0 else "", esc(q), icon("plus"), esc(a))
        for i, (q, a) in enumerate(faqs)
    )
    return (
        banner("We\u2019re Here to Help", "Let\u2019s Talk <em>Jewellery</em>",
               "Questions about a piece, an order or styling advice? Reach us on WhatsApp \u2014 we\u2019d love to hear from you.",
               bg="assets/img/editorial/editorial-earrings.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Contact", None)])
        + '<section class="section section--white"><div class="container"><div class="contact-layout">' + left + form + "</div></div></section>"
        + '<section class="section section--soft"><div class="container">'
        + section_head("GOOD TO KNOW", "Frequently Asked <em>Questions</em>", "Everything you need to know before placing your order.")
        + '<div class="faq reveal">' + faq_html + "</div></div></section>"
    )


def product_content():
    p0 = PRODUCTS[0]
    pdp = (
        '<div id="pdp-main">'
        '<section class="section section--white"><div class="container"><div class="pdp">'
        '<div class="pdp__media"><img class="pdp__img" id="pdp-img" src="%s" alt="%s" width="900" height="1125">' % (p0["image"], esc(p0["alt"]))
        + '<div class="pdp__badges" id="pdp-badges">' + badges_html(p0) + "</div>"
        + '<div class="pdp__thumbs" id="pdp-thumbs" hidden></div></div>'
        '<div class="pdp__info">'
        '<a class="pdp__cat" id="pdp-cat" href="collections.html#necklaces">Necklaces</a>'
        '<h1 class="pdp__title" id="pdp-title">%s</h1>' % esc(p0["name"])
        + '<div class="pdp__prices" id="pdp-prices"><span class="pdp__price">%s</span></div>' % PRICE
        + '<p class="pdp__stock" id="pdp-stock" hidden></p>'
        '<p class="pdp__note" id="pdp-price-note">Placeholder price \u2014 final pricing will be confirmed on WhatsApp before payment.</p>'
        '<div class="pdp__rule"></div>'
        '<p class="pdp__desc" id="pdp-desc">%s</p>' % esc(p0["description"])
        + '<p class="pdp__desc" id="pdp-demo-note">This is a demonstration piece. The final name, description, materials, sizing and photography will be added here once the Amrite Collections catalogue is ready.</p>'
        '<div class="pdp__qtyrow"><span class="pdp__qtylabel" id="pdp-qtylabel">Quantity</span>'
        '<div class="qty" role="group" aria-labelledby="pdp-qtylabel">'
        '<button class="qty__btn" type="button" id="pdp-minus" aria-label="Decrease quantity">' + icon("minus") + "</button>"
        '<input class="qty__input" type="number" id="pdp-qty" value="1" min="1" max="99" inputmode="numeric" aria-label="Quantity">'
        '<button class="qty__btn" type="button" id="pdp-plus" aria-label="Increase quantity">' + icon("plus") + "</button>"
        "</div></div>"
        '<div class="pdp__actions">'
        '<button class="btn btn--primary btn--lg" type="button" id="pdp-add" data-add-to-cart data-id="%s">' % p0["id"] + icon("bag") + "ADD TO BAG</button>"
        '<button class="btn btn--wish-lg" type="button" id="pdp-wish" data-wish data-id="%s" aria-pressed="false" aria-label="Add %s to wishlist">' % (p0["id"], esc(p0["name"])) + icon("heart") + "</button>"
        "</div>"
        '<a class="btn btn--whatsapp btn--lg btn--full pdp__whatsapp" id="pdp-wa" href="%s" target="_blank" rel="noopener noreferrer">' % WHATSAPP_URL + wa_icon() + "ORDER ON WHATSAPP</a>"
        '<ul class="pdp__perks">'
        "<li>" + icon("chat") + "Personal ordering through WhatsApp</li>"
        "<li>" + icon("sparkle") + "Ask questions before you pay \u2014 no payment is taken on this site</li>"
        "<li>" + icon("check") + "Final price, availability and delivery confirmed personally on WhatsApp</li>"
        "</ul>"
        '<p class="pdp__note" style="margin-top:18px">Product reference: <span id="pdp-sku">%s</span> &nbsp;\u00b7&nbsp; Category: <span id="pdp-meta-cat">%s</span></p>' % (p0["id"].upper(), category_by_slug(p0["category"])["name"])
        + "</div></div></div></section>"
        '<section class="section section--soft" id="related-section" hidden><div class="container">'
        + section_head("YOU MAY ALSO LIKE", "Complete the <em>Look</em>", "A few more pieces from the Amrite Collections.")
        + '<div class="product-grid" id="related-grid"></div></div></section>'
        "</div>"
    )
    notfound = (
        '<div class="pdp__notfound" id="pdp-notfound" hidden><div class="empty-state">'
        '<span class="empty-state__icon">' + icon("diamond") + "</span>"
        '<h1 class="empty-state__title">Piece not found</h1>'
        '<p class="empty-state__text">The piece you\u2019re looking for isn\u2019t in our sample catalogue right now. Explore all pieces or browse the collections instead.</p>'
        '<div class="empty-state__actions"><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a><a class="btn btn--outline" href="collections.html">BROWSE COLLECTIONS</a></div>'
        "</div></div>"
    )
    crumb = (
        '<div class="breadcrumb-bar"><div class="container">' + breadcrumb([
            ("Home", "index.html"), ("Shop", "shop.html"), ("<span id=\"pdp-crumb-cat\">Necklaces</span>", "collections.html#necklaces"),
            ("<span id=\"pdp-crumb-name\">%s</span>" % esc(p0["name"]), None),
        ]) + "</div></div>"
    )
    return crumb + pdp + notfound


def cart_content():
    fallback = (
        '<div class="empty-state"><span class="empty-state__icon">' + icon("bag") + "</span>"
        '<h2 class="empty-state__title">Your bag is empty</h2>'
        '<p class="empty-state__text">Beautiful pieces are waiting to be discovered. Explore the collection and add your favourites to the bag.</p>'
        '<div class="empty-state__actions"><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a><a class="btn btn--outline" href="collections.html">BROWSE COLLECTIONS</a></div></div>'
    )
    return (
        banner("Almost Yours", "Your <em>Shopping Bag</em>",
               "Review your selected pieces, then send your order to us on WhatsApp for personal confirmation.",
               bg="assets/img/editorial/editorial-gold.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Shopping Bag", None)])
        + '<section class="section section--white"><div class="container">'
        + '<div id="cart-root">' + fallback + "</div>"
        + grid_note("<strong>Please note:</strong> all prices shown are placeholders. Your total, delivery and payment details are confirmed on WhatsApp before any payment is made.")
        + "</div></section>"
    )


def checkout_content():
    states = ["Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta",
              "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT \u2014 Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano",
              "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo",
              "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara", "Outside Nigeria"]
    opts = '<option value="" selected disabled>Select your state</option>' + "".join('<option value="%s">%s</option>' % (esc(s), esc(s)) for s in states)
    form = (
        '<div class="form-card">'
        '<form id="checkout-form" novalidate><div class="form-section">'
        '<h2 class="form-section__title"><span>1</span>Contact Details</h2>'
        '<div class="form-grid">'
        '<div class="field"><label for="co-name">Full Name <span class="req">*</span></label><input id="co-name" name="name" type="text" autocomplete="name" placeholder="Your full name" required></div>'
        '<div class="field"><label for="co-phone">Phone Number <span class="req">*</span></label><input id="co-phone" name="phone" type="tel" autocomplete="tel" placeholder="+234 \u2026" required></div>'
        '<div class="field field--full"><label for="co-email">Email Address</label><input id="co-email" name="email" type="email" autocomplete="email" placeholder="you@example.com"></div>'
        "</div></div>"
        '<div class="form-section"><h2 class="form-section__title"><span>2</span>Delivery Details</h2>'
        '<div class="form-grid">'
        '<div class="field field--full"><label for="co-address">Delivery Address <span class="req">*</span></label><input id="co-address" name="address" type="text" autocomplete="street-address" placeholder="House number, street, area" required></div>'
        '<div class="field"><label for="co-city">City / Town <span class="req">*</span></label><input id="co-city" name="city" type="text" autocomplete="address-level2" placeholder="City or town" required></div>'
        '<div class="field"><label for="co-state">State <span class="req">*</span></label><select id="co-state" name="state" autocomplete="address-level1" required>' + opts + "</select></div>"
        '<div class="field field--full"><label for="co-notes">Order Notes (optional)</label><textarea id="co-notes" name="notes" placeholder="Gift note, preferred delivery time, or anything else we should know\u2026"></textarea></div>'
        "</div></div>"
        '<div class="form-section"><h2 class="form-section__title"><span>3</span>Payment &amp; Confirmation</h2>'
        '<div class="placeholder-note">' + icon("shield") + "<div><strong>No online payment is taken on this website.</strong> When you press the button below, your order is saved securely to our order book and WhatsApp opens with your summary ready to send. We confirm availability, delivery and payment details with you personally before any money is exchanged.</div></div>"
        '<div class="checkout-actions">'
        '<button class="btn btn--whatsapp btn--lg btn--full" type="submit">' + wa_icon() + "PLACE ORDER ON WHATSAPP</button>"
        "</div>"
        '<p class="secure-note" style="margin-top:14px">' + icon("shield") + "Your order details are saved securely for our boutique team and used only to prepare and fulfil your order. No card details are collected on this website.</p>"
        '<div class="checkout-status" id="checkout-status" hidden></div>'
        "</div></form></div>"
    )
    empty = (
        '<div class="empty-state" id="checkout-empty" hidden><span class="empty-state__icon">' + icon("bag") + "</span>"
        '<h2 class="empty-state__title">Your bag is empty</h2>'
        '<p class="empty-state__text">Add a piece to your bag before checking out \u2014 we\u2019ll be right here when you\u2019re ready.</p>'
        '<div class="empty-state__actions"><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a><a class="btn btn--outline" href="wishlist.html">VIEW WISHLIST</a></div></div>'
    )
    return (
        banner("One Step Closer", "Complete Your <em>Order</em>",
               "Share your delivery details and send your order to us on WhatsApp for personal confirmation.",
               bg="assets/img/editorial/editorial-gold.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Shopping Bag", "cart.html"), ("Checkout", None)])
        + '<section class="section section--white"><div class="container">'
        + empty
        + '<div class="cart-layout" id="checkout-layout"><div>' + form + "</div>"
        + '<aside class="order-summary" id="checkout-summary" aria-label="Order summary"><h2 class="summary-title">Order Summary</h2><p class="summary-note">Your order summary will appear here.</p></aside>'
        + "</div>"
        + '<noscript><p class="grid-note">Checkout needs JavaScript to prepare your WhatsApp order. You can also message us directly on <a href="' + WHATSAPP_URL + '" style="color:var(--purple);border-bottom:1px solid var(--line-gold)">WhatsApp</a>.</p></noscript>'
        + "</div></section>"
    )


def wishlist_content():
    fallback = (
        '<div class="empty-state"><span class="empty-state__icon">' + icon("heart") + "</span>"
        '<h2 class="empty-state__title">Your wishlist is empty</h2>'
        '<p class="empty-state__text">Tap the heart on any piece to keep it here for later. Your saved pieces stay on this device while you browse.</p>'
        '<div class="empty-state__actions"><a class="btn btn--primary" href="shop.html">DISCOVER THE COLLECTION</a></div></div>'
    )
    return (
        banner("Saved for Later", "Your <em>Wishlist</em>",
               "Your favourite pieces, kept close. Saved on this device until you\u2019re ready to make them yours.",
               bg="assets/img/editorial/editorial-green.webp")
        + breadcrumb_bar([("Home", "index.html"), ("Wishlist", None)])
        + '<section class="section section--white"><div class="container">'
        + '<p class="wishlist-meta" id="wishlist-count-label">0 pieces saved</p>'
        + '<div id="wishlist-root">' + fallback + "</div>"
        + grid_note("<strong>Please note:</strong> your wishlist is saved only in this browser on this device. All product details shown are placeholders.")
        + "</div></section>"
    )


def legal_content(kind):
    if kind == "privacy":
        eyebrow, title = "Legal", "Privacy <em>Policy</em>"
        body = (
            '<p class="legal__updated">Last updated: December 2026</p>'
            "<h2>Overview</h2>"
            "<p>Amrite Collections respects your privacy. We collect only the information needed to prepare, confirm and deliver your order, and we protect it carefully.</p>"
            "<h2>Information we collect</h2>"
            "<ul>"
            "<li><strong>Order details.</strong> When you place an order at checkout, we save your name, phone number, email address (if you provide one), delivery address, city, state, any order notes and the pieces you have chosen. We use this information only to prepare, confirm and fulfil your order.</li>"
            "<li><strong>Contact and newsletter forms.</strong> These forms prepare a message that opens in WhatsApp on your device. The details you type into those forms are not stored on this website.</li>"
            "<li><strong>WhatsApp conversations.</strong> When you message us on WhatsApp, we receive your phone number and the details you share. We use them only to respond to your enquiry and fulfil your order.</li>"
            "<li><strong>Browser storage.</strong> Your shopping bag and wishlist are saved in your own browser (local storage) so they are still there when you return. You can clear them at any time by removing the items or clearing your browser data.</li>"
            "</ul>"
            "<h2>How we protect your information</h2>"
            "<ul>"
            "<li>Order information is stored in encrypted form and is accessible only to authorised Amrite Collections administrators through a password-protected dashboard.</li>"
            "<li>We do not collect or store card numbers, bank details or mobile-money PINs on this website.</li>"
            "<li>We do not sell or rent your personal information, and we do not use advertising trackers.</li>"
            "</ul>"
            "<h2>Sharing your information</h2>"
            "<p>We only share the information needed to deliver your order (for example, your delivery details with a courier or dispatch rider). WhatsApp processes messages under its own privacy policy.</p>"
            "<h2>Your choices</h2>"
            "<p>You may ask us to correct or delete the details you have shared with us at any time. Contact us on <a href=\"" + WHATSAPP_URL + "\" target=\"_blank\" rel=\"noopener noreferrer\">+234 816 888 4379</a>.</p>"
            "<h2>Changes to this policy</h2>"
            "<p>We may update this policy as our store grows. Any changes will be posted on this page with a new update date.</p>"
        )
    else:
        eyebrow, title = "Legal", "Terms &amp; <em>Conditions</em>"
        body = (
            '<p class="legal__updated">Last updated: December 2026</p>'
            "<h2>About this website</h2>"
            "<p>Welcome to Amrite Collections. By browsing or ordering from this website you agree to these terms. Any item marked ₦00,000 or \u201cProduct Name Placeholder\u201d is a demonstration placeholder and not a final offer; all other pieces are presented by Amrite Collections as part of its live catalogue.</p>"
            "<h2>Products and prices</h2>"
            "<ul>"
            "<li>All products, prices and availability shown are subject to confirmation.</li>"
            "<li>The final price, delivery cost and payment details are always confirmed with you on WhatsApp before you pay.</li>"
            "<li>We reserve the right to correct any errors and to update the catalogue at any time.</li>"
            "</ul>"
            "<h2>Orders and payment</h2>"
            "<ul>"
            "<li>Submitting the checkout form saves an order request in our secure order book and opens WhatsApp with your summary. A binding order is only created once we confirm it with you.</li>"
            "<li>No payment is collected on this website. Payment is arranged personally after confirmation on WhatsApp.</li>"
            "<li>Please do not send payment to any account details that have not been confirmed by our official WhatsApp number.</li>"
            "</ul>"
            "<h2>Delivery</h2>"
            "<p>Delivery options, timelines and costs are agreed with you on WhatsApp before payment. Delivery details shared at checkout are stored securely and used only to prepare and fulfil your order.</p>"
            "<h2>Intellectual property</h2>"
            "<p>The Amrite Collections name, logo, written content and design belong to Amrite Collections and may not be copied or reused without permission.</p>"
            "<h2>Contact</h2>"
            "<p>Questions about these terms? Message us on <a href=\"" + WHATSAPP_URL + "\" target=\"_blank\" rel=\"noopener noreferrer\">WhatsApp</a>.</p>"
        )
    return (
        banner(eyebrow, title, "", plain=True)
        + breadcrumb_bar([("Home", "index.html"), (title.replace("<em>", "").replace("</em>", ""), None)])
        + '<section class="section section--white"><div class="container"><article class="legal">' + body + "</article></div></section>"
    )


def notfound_content():
    return (
        '<section class="notfound"><div class="container">'
        '<p class="notfound__code">404</p>'
        '<h1 class="notfound__title">This page has slipped away.</h1>'
        '<p class="notfound__text">The page you\u2019re looking for doesn\u2019t exist or has been moved. Let\u2019s get you back to something beautiful.</p>'
        '<div class="notfound__actions"><a class="btn btn--primary btn--lg" href="index.html">BACK TO HOME</a><a class="btn btn--gold btn--lg" href="shop.html">SHOP ALL PIECES</a></div>'
        "</div></section>"
    )


# ---------------------------------------------------------------------------
# Store seed (the dashboard edits data/store.json; it is only seeded once)
# ---------------------------------------------------------------------------
DEFAULT_HERO = {
    "eyebrow": "Royal Classic Luxury \u00b7 Ibadan, Nigeria",
    "title1": "Timeless Elegance.",
    "title2": "Beautifully Yours.",
    "lead": "Discover exquisite jewellery and beautiful accessories that celebrate your style, confidence and individuality \u2014 thoughtfully selected to bring a little luxury to every day.",
    "cta1Label": "EXPLORE COLLECTION", "cta1Href": "collections.html",
    "cta2Label": "SHOP NOW", "cta2Href": "shop.html",
    "image": "assets/img/hero-model.webp", "imageSm": "",
    "alt": "Portrait of a woman wearing layered necklaces, earrings and a bracelet against a soft purple backdrop \u2014 editorial hero image",
}
DEFAULT_PROMO = {
    "eyebrow": "The Amrite Edit",
    "title": "A Little Sparkle.",
    "emphasis": "A Lot of Elegance.",
    "lead": "Find beautiful accessories that make every moment special.",
    "cta1Label": "SHOP THE COLLECTION", "cta1Href": "shop.html",
    "cta2Label": "EXPLORE COLLECTIONS", "cta2Href": "collections.html",
    "image": "assets/img/editorial/editorial-gold.webp", "imageSm": "",
}
DEFAULT_ANNOUNCEMENT = "Royal classic jewellery & accessories"


def seed_store():
    now = "2026-12-31T00:00:00.000Z"
    cats = [dict(c, imageSm="") for c in CATEGORIES]
    products = []
    for p in PRODUCTS:
        products.append({
            "id": p["id"], "name": p["name"], "category": p["category"],
            "price": 0, "oldPrice": 0, "tags": list(p["tags"]),
            "status": "available", "stock": 12,
            "description": p["description"], "alt": p["alt"],
            "keywords": list(p["keywords"]), "media": [{"lg": p["image"], "sm": ""}],
            "image": p["image"], "imageSm": "",
            "createdAt": now, "updatedAt": now,
        })
    return {
        "version": 1, "updatedAt": now,
        "settings": {
            "announcement": DEFAULT_ANNOUNCEMENT,
            "lowStockThreshold": 3,
            "hero": dict(DEFAULT_HERO), "promo": dict(DEFAULT_PROMO),
            "featured": list(SIGNATURE_IDS),
        },
        "categories": cats,
        "products": products,
    }


# ---------------------------------------------------------------------------
# Build everything
# ---------------------------------------------------------------------------
def build():
    reset_store = "--reset-store" in sys.argv
    store_path = os.path.join(ROOT, "data", "store.json")
    if reset_store or not os.path.exists(store_path):
        os.makedirs(os.path.dirname(store_path), exist_ok=True)
        with open(store_path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(json.dumps(seed_store(), ensure_ascii=False, indent=2) + "\n")
        print("seeded data/store.json")

    # data.js (fallback seed; live pages hydrate from /api/store on load)
    data = {
        "WHATSAPP_NUMBER": WHATSAPP_NUMBER, "WHATSAPP_URL": WHATSAPP_URL, "SITE_URL": SITE_URL,
        "SOCIAL_LINKS": SOCIAL_LINKS, "PRICE_PLACEHOLDER": PRICE, "CATEGORIES": CATEGORIES,
        "PRODUCTS": PRODUCTS, "SIGNATURE_IDS": SIGNATURE_IDS, "SEARCH_PAGES": SEARCH_PAGES,
        "SETTINGS": {
            "announcement": DEFAULT_ANNOUNCEMENT, "lowStockThreshold": 3,
            "hero": dict(DEFAULT_HERO), "promo": dict(DEFAULT_PROMO),
        },
    }
    data_js = ("/* ==========================================================================\n"
               "   AMRITE COLLECTIONS \u2014 Site data (generated by tools/build_site.py)\n"
               "   All products, prices and descriptions are clearly marked placeholders.\n"
               "   ========================================================================== */\n"
               "(function () {\n  'use strict';\n  window.AMRITE = "
               + json.dumps(data, ensure_ascii=False, indent=2) + ";\n})();\n")
    write_file("assets/js/data.js", data_js)

    new_products = products_with_tag("new")
    best_products = products_with_tag("bestseller")
    sale_products = products_with_tag("sale")

    pages = [
        dict(rel="index.html", title="AMRITE COLLECTIONS \u2014 Elegance Within Your Reach",
             desc="Amrite Collections \u2014 royal classic luxury jewellery and fashion accessories in Ibadan, Nigeria. Necklaces, earrings, bracelets, bangles, rings, wristwatches, perfumes, brooches and more.",
             page_id="home", active="home", content=home_content(),
             extra_head='<link rel="preload" as="image" href="assets/img/products/p03.webp" fetchpriority="high">\n'),
        dict(rel="shop.html", title="Shop All Pieces \u2014 AMRITE COLLECTIONS",
             desc="Shop jewellery and fashion accessories at Amrite Collections. Filter necklaces, earrings, bracelets, bangles, rings, wristwatches, perfumes, brooches and fashion accessories.",
             page_id="shop", active="shop", content=shop_content()),
        dict(rel="collections.html", title="Collections \u2014 AMRITE COLLECTIONS",
             desc="Explore the nine Amrite Collections categories: necklaces, earrings, bracelets, bangles, rings, wristwatches, perfumes, brooches and fashion accessories.",
             page_id="collections", active="collections", content=collections_content()),
        dict(rel="product.html", title="Product Details \u2014 AMRITE COLLECTIONS",
             desc="View product details and order on WhatsApp at Amrite Collections. Sample catalogue \u2014 final details to be confirmed.",
             page_id="product", active="shop", content=product_content()),
        dict(rel="new-arrivals.html", title="New Arrivals \u2014 AMRITE COLLECTIONS",
             desc="The latest additions to Amrite Collections \u2014 new jewellery and fashion accessories, with personal WhatsApp ordering.",
             page_id="new-arrivals", active="new-arrivals",
             content=listing_content("new-arrivals", "Just In", "New <em>Arrivals</em>",
                                     "The latest additions to Amrite Collections \u2014 fresh pieces to bring new light to your look.",
                                     "assets/img/editorial/editorial-earrings.webp", new_products,
                                     "<strong>Please note:</strong> all products, names, prices and images shown are placeholders. Final details will be added soon.",
                                     "", '<a class="btn btn--outline" href="shop.html">VIEW ALL PIECES</a><a class="btn btn--primary" href="best-sellers.html">EXPLORE BEST SELLERS</a>')),
        dict(rel="best-sellers.html", title="Best Sellers \u2014 AMRITE COLLECTIONS",
             desc="The most-loved Amrite Collections silhouettes \u2014 our signature pieces, with personal WhatsApp ordering.",
             page_id="best-sellers", active="new-arrivals",
             content=listing_content("best-sellers", "Signature Pieces", "Best <em>Sellers</em>",
                                     "The most-loved Amrite silhouettes \u2014 the pieces that define our signature of royal elegance.",
                                     "assets/img/editorial/editorial-night.webp", best_products,
                                     "<strong>Please note:</strong> all products, names, prices and images shown are placeholders. Final details will be added soon.",
                                     "", '<a class="btn btn--outline" href="special-offers.html">VIEW SPECIAL OFFERS</a><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a>')),
        dict(rel="special-offers.html", title="Special Offers \u2014 AMRITE COLLECTIONS",
             desc="Discover special offers on selected Amrite Collections jewellery and accessories. Placeholder pricing \u2014 final prices confirmed on WhatsApp.",
             page_id="special-offers", active="new-arrivals",
             content=listing_content("special-offers", "Limited Moments", "Special <em>Offers</em>",
                                     "A selection of pieces with a little something extra \u2014 discover our current sample offers.",
                                     "assets/img/editorial/editorial-green.webp", sale_products,
                                     "<strong>Please note:</strong> offer labels and prices shown are placeholders. Final pricing is confirmed on WhatsApp before payment.",
                                     "", '<a class="btn btn--outline" href="best-sellers.html">VIEW BEST SELLERS</a><a class="btn btn--primary" href="shop.html">SHOP ALL PIECES</a>')),
        dict(rel="about.html", title="About Us \u2014 AMRITE COLLECTIONS",
             desc="Discover the Amrite Collections story and philosophy \u2014 timeless jewellery and fashion accessories, elegance within your reach.",
             page_id="about", active="about", content=about_content()),
        dict(rel="contact.html", title="Contact Us \u2014 AMRITE COLLECTIONS",
             desc="Contact Amrite Collections in Ibadan, Nigeria on WhatsApp, email or social media for orders, styling advice and enquiries.",
             page_id="contact", active="contact", content=contact_content()),
        dict(rel="cart.html", title="Shopping Bag \u2014 AMRITE COLLECTIONS",
             desc="Review your Amrite Collections shopping bag and proceed to checkout via WhatsApp.",
             page_id="cart", active="", content=cart_content()),
        dict(rel="checkout.html", title="Checkout \u2014 AMRITE COLLECTIONS",
             desc="Complete your Amrite Collections order \u2014 share your delivery details and send your order on WhatsApp.",
             page_id="checkout", active="", content=checkout_content()),
        dict(rel="wishlist.html", title="Wishlist \u2014 AMRITE COLLECTIONS",
             desc="Your saved Amrite Collections pieces, kept on this device until you\u2019re ready to order.",
             page_id="wishlist", active="", content=wishlist_content()),
        dict(rel="privacy.html", title="Privacy Policy \u2014 AMRITE COLLECTIONS",
             desc="How Amrite Collections handles your information. We keep data collection to a minimum.",
             page_id="privacy", active="", content=legal_content("privacy")),
        dict(rel="terms.html", title="Terms & Conditions \u2014 AMRITE COLLECTIONS",
             desc="Terms and conditions for using the Amrite Collections website and ordering via WhatsApp.",
             page_id="terms", active="", content=legal_content("terms")),
        dict(rel="404.html", title="Page Not Found \u2014 AMRITE COLLECTIONS",
             desc="This page could not be found. Return to Amrite Collections to explore our jewellery and accessories.",
             page_id="404", active="", content=notfound_content()),
    ]
    for pg in pages:
        html = page(title=pg["title"], desc=pg["desc"], page_id=pg["page_id"], content=pg["content"],
                    active=pg["active"], extra_head=pg.get("extra_head", ""))
        write_file(pg["rel"], html)

    # robots, sitemap, vercel config
    write_file("robots.txt", "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: %s/sitemap.xml\n" % SITE_URL)
    urls = ["index.html", "shop.html", "collections.html", "new-arrivals.html", "best-sellers.html",
            "special-offers.html", "about.html", "contact.html", "wishlist.html", "privacy.html", "terms.html"]
    prio = {"index.html": "1.0", "shop.html": "0.9", "collections.html": "0.9"}
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        loc = SITE_URL + "/" + ("" if u == "index.html" else u)
        sm.append("  <url><loc>%s</loc><lastmod>2026-12-31</lastmod><priority>%s</priority></url>" % (loc, prio.get(u, "0.7")))
    sm.append("</urlset>\n")
    write_file("sitemap.xml", "\n".join(sm))
    vercel_cfg = {
        "headers": [
            {"source": "/assets/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=86400, stale-while-revalidate=604800"}]},
            {"source": "/admin", "headers": [{"key": "Cache-Control", "value": "no-store, max-age=0"}, {"key": "X-Robots-Tag", "value": "noindex, nofollow, noarchive"}]},
            {"source": "/admin/(.*)", "headers": [{"key": "Cache-Control", "value": "no-store, max-age=0"}, {"key": "X-Robots-Tag", "value": "noindex, nofollow, noarchive"}]},
            {"source": "/api/(.*)", "headers": [{"key": "Cache-Control", "value": "no-store, max-age=0"}, {"key": "X-Robots-Tag", "value": "noindex, nofollow, noarchive"}]},
            {"source": "/(.*)", "headers": [
                {"key": "X-Content-Type-Options", "value": "nosniff"},
                {"key": "Referrer-Policy", "value": "strict-origin-when-cross-origin"},
                {"key": "X-Frame-Options", "value": "DENY"},
                {"key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()"},
            ]},
        ],
        "rewrites": [
            {"source": "/admin", "destination": "/admin/index.html"},
            {"source": "/admin/", "destination": "/admin/index.html"},
        ],
        # Saving a product with photos makes several GitHub API calls in one request.
        # Every endpoint is an explicit small function (nested /api/admin/* URLs).
        "functions": {f: {"maxDuration": 30} for f in (
            "api/health.js", "api/store.js", "api/orders.js",
            "api/admin/session.js", "api/admin/login.js", "api/admin/logout.js",
            "api/admin/data.js", "api/admin/products.js", "api/admin/settings.js",
            "api/admin/orders.js",
        )},
    }
    write_file("vercel.json", json.dumps(vercel_cfg, indent=2) + "\n")


if __name__ == "__main__":
    build()
