# -*- coding: utf-8 -*-
"""Amrite Collections — shared HTML shell (sprite, header, footer, overlays)."""
from site_data import (
    WHATSAPP_URL, CATEGORIES, PRICE, EMAIL, LOCATION, MAPS_URL,
    INSTAGRAM_URL, FACEBOOK_URL, TIKTOK_URL, TELEGRAM_URL,
)

V = "20270101b"


def attr(value):
    return (str(value).replace("&", "&amp;").replace('"', "&quot;")
            .replace("<", "&lt;").replace(">", "&gt;"))

ICONS = {
    "heart": '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
    "bag": '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "close": '<path d="M6 6l12 12M18 6 6 18"/>',
    "arrow-right": '<path d="M4 12h15"/><path d="M13 6l6 6-6 6"/>',
    "arrow-up-right": '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    "chevron-down": '<path d="M5 9l7 7 7-7"/>',
    "instagram": '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/>',
    "facebook": '<path d="M17 2h-3a5 5 0 0 0-5 5v3H6v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    "tiktok": '<path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.1v12.2a2.5 2.5 0 1 1-1.79-2.4V9.6a5.7 5.7 0 1 0 4.89 5.65V8.74a7.2 7.2 0 0 0 4.21 1.35V6.94a4.3 4.3 0 0 1-3.15-1.12z"/>',
    "telegram": '<path d="M21.6 4.3 18.5 19c-.2 1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.2L18.7 5c.4-.4-.1-.6-.7-.2L6.3 12.5 1.4 11c-1.1-.3-1.1-1 .2-1.5L20.2 3c.9-.3 1.7.2 1.4 1.3z"/>',
    "x-social": '<path d="M4 4l16 16M20 4 4 20"/>',
    "diamond": '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20"/><path d="M10 3 8 9l4 12 4-12-2-6"/>',
    "crown": '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z"/><path d="M5 21h14"/>',
    "chat": '<path d="M21 14a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>',
    "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    "trash": '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "minus": '<path d="M5 12h14"/>',
    "check": '<path d="M4 12l5 5L20 7"/>',
    "pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    "mail": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "sparkle": '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z"/>',
    "gift": '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9"/><path d="M12 8v13"/><path d="M12 8C10 4 6 5 6 7s4 1 6 1zm0 0c2-4 6-3 6-1s-4 1-6 1z"/>',
    "quote": '<path d="M10 11H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v6c0 4-2 6-5 7"/><path d="M20 11h-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v6c0 4-2 6-5 7"/>',
    "phone": '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.8 2.1z"/>',
    "whatsapp": '<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>',
}

NAV_ITEMS = [
    ("home", "HOME", "index.html"),
    ("shop", "SHOP", "shop.html"),
    ("collections", "COLLECTIONS", "collections.html"),
    ("new-arrivals", "NEW ARRIVALS", "new-arrivals.html"),
    ("about", "ABOUT US", "about.html"),
    ("contact", "CONTACT", "contact.html"),
]

NEW_ARRIVALS_MENU = [
    ("New Arrivals", "new-arrivals.html"),
    ("Best Sellers", "best-sellers.html"),
    ("Special Offers", "special-offers.html"),
]


def icon(name, cls="icon"):
    return '<svg class="%s" aria-hidden="true"><use href="#i-%s"></use></svg>' % (cls, name)


def wa_icon(cls="icon icon--fill"):
    return '<svg class="%s" aria-hidden="true"><use href="#i-whatsapp"></use></svg>' % cls


def sprite():
    syms = []
    for k, v in ICONS.items():
        syms.append('<symbol id="i-%s" viewBox="0 0 24 24">%s</symbol>' % (k, v))
    return '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true" focusable="false">' + "".join(syms) + "</svg>"


def brand(href="index.html", emblem_cls="brand__emblem", emblem_size=58):
    return (
        '<a class="brand" href="%s" aria-label="Amrite Collections — Home">'
        '<img class="%s" src="assets/brand/amrite-logo.webp" alt="Amrite Collections logo" width="%d" height="%d">'
        '<span class="brand__text"><span class="brand__name">AMRITE</span><span class="brand__sub">Collections</span></span>'
        '</a>' % (href, emblem_cls, emblem_size, emblem_size)
    )


def announce():
    return (
        '<div class="announce" id="announce"><span class="announce__long" data-announce-text>Royal classic jewellery &amp; accessories</span>'
        '<span class="announce__dot" aria-hidden="true"></span>'
        '<a href="%s" target="_blank" rel="noopener noreferrer">Order via WhatsApp</a></div>' % WHATSAPP_URL
    )


def header(active=""):
    nav = []
    for key, label, href in NAV_ITEMS:
        cur = ' class="primary-nav__link is-active" aria-current="page"' if key == active else ' class="primary-nav__link"'
        if key == "collections":
            drops = "".join(
                '<li><a class="dropdown__link" href="collections.html#%s">%s%s</a></li>' % (c["slug"], c["name"], icon("arrow-right"))
                for c in CATEGORIES
            )
            nav.append(
                '<li class="primary-nav__item has-dropdown">'
                '<a%s href="%s">%s%s</a>'
                '<ul class="dropdown" aria-label="Collections">%s</ul></li>' % (cur, href, label, icon("chevron-down"), drops)
            )
        elif key == "new-arrivals":
            drops = "".join(
                '<li><a class="dropdown__link" href="%s">%s%s</a></li>' % (h, l, icon("arrow-right"))
                for l, h in NEW_ARRIVALS_MENU
            )
            nav.append(
                '<li class="primary-nav__item has-dropdown">'
                '<a%s href="%s">%s%s</a>'
                '<ul class="dropdown dropdown--right" aria-label="New Arrivals">%s</ul></li>' % (cur, href, label, icon("chevron-down"), drops)
            )
        else:
            nav.append('<li class="primary-nav__item"><a%s href="%s">%s</a></li>' % (cur, href, label))

    return (
        '<header class="site-header" id="site-header">'
        '<div class="container site-header__inner">'
        + brand()
        + '<nav class="primary-nav" aria-label="Primary navigation"><ul class="primary-nav__list">' + "".join(nav) + "</ul></nav>"
        + '<div class="header-actions">'
        + '<button class="icon-btn" type="button" data-search-open aria-label="Search the collection" aria-haspopup="dialog">' + icon("search") + "</button>"
        + '<a class="icon-btn" href="wishlist.html" aria-label="Wishlist">' + icon("heart") + '<span class="icon-btn__count" data-wishlist-count data-count="0" aria-hidden="true">0</span></a>'
        + '<a class="icon-btn" href="cart.html" aria-label="Shopping bag">' + icon("bag") + '<span class="icon-btn__count" data-cart-count data-count="0" aria-hidden="true">0</span></a>'
        + '<button class="icon-btn nav-toggle" type="button" data-nav-open aria-label="Open menu" aria-controls="mobile-nav" aria-expanded="false">' + icon("menu") + "</button>"
        + "</div></div></header>"
    )


def mobile_nav():
    links = []
    for key, label, href in NAV_ITEMS:
        sub = ""
        if key == "collections":
            sub = '<div class="mobile-nav__sub">' + "".join(
                '<a href="collections.html#%s">%s</a>' % (c["slug"], c["name"]) for c in CATEGORIES
            ) + "</div>"
        elif key == "new-arrivals":
            sub = '<div class="mobile-nav__sub">' + "".join(
                '<a href="%s">%s</a>' % (h, l) for l, h in NEW_ARRIVALS_MENU
            ) + "</div>"
        links.append(
            '<li><a class="mobile-nav__link" href="%s">%s%s</a>%s</li>' % (href, label.title() if key != "new-arrivals" else "New Arrivals", icon("arrow-up-right"), sub)
        )
    return (
        '<div class="mobile-nav" id="mobile-nav" aria-hidden="true">'
        '<div class="mobile-nav__backdrop" data-nav-close></div>'
        '<aside class="mobile-nav__panel" role="dialog" aria-modal="true" aria-label="Site menu">'
        '<div class="mobile-nav__head">' + brand() + '<button class="icon-btn" type="button" data-nav-close aria-label="Close menu">' + icon("close") + "</button></div>"
        '<ul class="mobile-nav__links">' + "".join(links) + "</ul>"
        '<div class="mobile-nav__foot"><p>Personal ordering and styling advice on WhatsApp.</p>'
        '<a class="btn btn--whatsapp btn--full" href="%s" target="_blank" rel="noopener noreferrer">' % WHATSAPP_URL + wa_icon() + 'CHAT ON WHATSAPP</a>'
        "</div></aside></div>"
    )


def search_overlay():
    quick = "".join(
        '<a href="%s">%s</a>' % (href, label)
        for label, href in [
            ("Shop All", "shop.html"), ("New Arrivals", "new-arrivals.html"), ("Best Sellers", "best-sellers.html"),
            ("Special Offers", "special-offers.html"), ("Necklaces", "shop.html?category=necklaces"),
            ("Earrings", "shop.html?category=earrings"), ("Rings", "shop.html?category=rings"),
            ("Watches", "shop.html?category=wristwatches"),
        ]
    )
    return (
        '<div class="search-overlay" id="search-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Search Amrite Collections">'
        '<div class="search-panel">'
        '<div class="search-panel__form" role="search">' + icon("search")
        + '<input class="search-panel__input" id="search-input" type="search" placeholder="Search pieces, collections, pages\u2026" autocomplete="off" aria-label="Search the collection">'
        + '<button class="icon-btn search-panel__close" type="button" data-search-close aria-label="Close search">' + icon("close") + "</button></div>"
        '<div class="search-panel__hint" id="search-hint">Search the collection</div>'
        '<div class="search-results" id="search-results" aria-live="polite"></div>'
        '<div class="search-panel__quick" id="search-quick">' + quick + "</div>"
        "</div></div>"
    )


def footer():
    explore = [
        ("Home", "index.html"), ("Shop All", "shop.html"), ("Collections", "collections.html"),
        ("New Arrivals", "new-arrivals.html"), ("Best Sellers", "best-sellers.html"),
        ("Special Offers", "special-offers.html"), ("About Us", "about.html"), ("Contact", "contact.html"),
    ]
    exp = "".join('<li><a href="%s">%s</a></li>' % (h, l) for l, h in explore)
    cats = "".join('<li><a href="collections.html#%s">%s</a></li>' % (c["slug"], c["name"]) for c in CATEGORIES)
    socials = [
        ("Instagram", "instagram", INSTAGRAM_URL),
        ("Facebook", "facebook", FACEBOOK_URL),
        ("TikTok", "tiktok", TIKTOK_URL),
        ("Telegram", "telegram", TELEGRAM_URL),
        ("Google Maps", "pin", MAPS_URL),
    ]
    social_spans = "".join(
        '<a class="footer__social" href="%s" target="_blank" rel="noopener noreferrer" aria-label="Amrite Collections on %s" title="%s">%s</a>'
        % (attr(url), name, name, icon(ico))
        for name, ico, url in socials
    )
    return (
        '<footer class="site-footer" aria-label="Footer">'
        '<div class="container">'
        '<div class="footer__grid">'
        '<div class="footer__brand">'
        + brand(emblem_cls="brand__emblem", emblem_size=72)
        + '<p class="footer__tagline">Elegance Within Your Reach.</p>'
        + '<p class="footer__about">Royal classic jewellery and fashion accessories for the woman who loves to shine — quietly, confidently, beautifully.</p>'
        + '<div class="footer__socials">' + social_spans + "</div>"
        + '<p class="footer__socials-note">Follow our boutique on social media</p>'
        + "</div>"
        '<div class="footer__col"><h4 class="footer__title">Explore</h4><ul class="footer__links">' + exp + "</ul></div>"
        '<div class="footer__col"><h4 class="footer__title">Collections</h4><ul class="footer__links">' + cats + "</ul></div>"
        '<div class="footer__col footer__col--contact"><h4 class="footer__title">Stay in Touch</h4>'
        '<div class="footer__contact">'
        '<div class="footer__contact-item">' + icon("whatsapp") + '<div><a href="%s" target="_blank" rel="noopener noreferrer">+234 816 888 4379</a><small>WhatsApp ordering &amp; enquiries</small></div></div>' % WHATSAPP_URL
        + '<div class="footer__contact-item">' + icon("pin") + '<div><a href="%s" target="_blank" rel="noopener noreferrer">%s</a><small>Open in Google Maps</small></div></div>' % (attr(MAPS_URL), attr(LOCATION))
        + '<div class="footer__contact-item">' + icon("mail") + '<div><a href="mailto:%s">%s</a><small>Email us anytime</small></div></div>' % (attr(EMAIL), attr(EMAIL))
        + "</div>"
        '<form class="newsletter" data-wa-form data-wa-prefix="Hello Amrite Collections, please add me to your newsletter list.">'
        '<label class="sr-only" for="newsletter-email">Email address</label>'
        '<div class="newsletter__form">'
        '<input class="newsletter__input" id="newsletter-email" name="email" data-label="Email" type="email" placeholder="Your email address" required>'
        '<button class="newsletter__btn" type="submit">JOIN</button>'
        "</div>"
        '<p class="newsletter__note">Joining opens WhatsApp so we can add you to our list — nothing is stored on this website.</p>'
        '<p class="newsletter__note" data-wa-status hidden></p>'
        "</form>"
        "</div>"
        "</div>"
        '<div class="footer__bottom">'
        '<p>&copy; <span data-year>2026</span> Amrite Collections. All rights reserved.</p>'
        '<ul class="footer__policy">'
        '<li><a href="privacy.html">Privacy Policy</a></li>'
        '<li><a href="terms.html">Terms &amp; Conditions</a></li>'
        '<li><a href="wishlist.html">Wishlist</a></li>'
        '<li><a href="cart.html">Shopping Bag</a></li>'
        "</ul></div>"
        "</div></footer>"
    )


def wa_float():
    return (
        '<a class="wa-float" href="%s?text=%s" target="_blank" rel="noopener noreferrer" aria-label="Chat with Amrite Collections on WhatsApp">'
        % (WHATSAPP_URL, "Hello%20Amrite%20Collections%2C%20I%27d%20like%20to%20make%20an%20enquiry.")
        + wa_icon() + "</a>"
    )


def page(*, title, desc, page_id, content, active="", extra_head="", body_class=""):
    css = [
        "assets/css/fonts.css",
        "assets/css/01-base.css?v=" + V,
        "assets/css/02-shell.css?v=" + V,
        "assets/css/03-home.css?v=" + V,
        "assets/css/04-pages.css?v=" + V,
        "assets/css/05-responsive.css?v=" + V,
        "assets/css/06-live.css?v=" + V,
    ]
    css_html = "".join('<link rel="stylesheet" href="%s">' % c for c in css)
    return (
        "<!DOCTYPE html>\n"
        '<html lang="en">\n<head>\n'
        '<meta charset="UTF-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
        "<title>%s</title>\n"
        '<meta name="description" content="%s">\n'
        '<meta name="theme-color" content="#4B064E">\n'
        '<meta property="og:title" content="%s">\n'
        '<meta property="og:description" content="%s">\n'
        '<meta property="og:type" content="website">\n'
        '<link rel="icon" type="image/png" sizes="64x64" href="assets/brand/favicon.png">\n'
        '<link rel="apple-touch-icon" sizes="180x180" href="assets/brand/apple-touch-icon.png">\n'
        '<script>document.documentElement.classList.add("js");</script>\n'
        "%s%s</head>\n"
        '<body data-page="%s"%s>\n'
        '<a class="skip-link" href="#main-content">Skip to main content</a>\n'
        "%s%s%s%s%s"
        '<main id="main-content" class="site-main">\n%s\n</main>\n'
        "%s%s"
        '<div class="toast" id="toast" role="status" aria-live="polite"></div>\n'
        '<script src="assets/js/data.js?v=%s" defer></script>\n'
        '<script src="assets/js/main.js?v=%s" defer></script>\n'
        "</body>\n</html>\n"
    ) % (
        title, desc, title, desc, extra_head, css_html,
        page_id, (' class="%s"' % body_class) if body_class else "",
        sprite(), announce(), header(active), mobile_nav(), search_overlay(),
        content,
        footer(), wa_float(),
        V, V,
    )
