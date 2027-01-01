# -*- coding: utf-8 -*-
"""Amrite Collections — catalogue data (clearly marked placeholders)."""

WHATSAPP_NUMBER = "2348168884379"
WHATSAPP_URL = "https://wa.me/" + WHATSAPP_NUMBER
SITE_URL = "https://amritecollections.vercel.app"
PRICE = "\u20a600,000"

EMAIL = "ohonsbaby@gmail.com"
LOCATION = "Ibadan, Nigeria"
MAPS_URL = "https://maps.app.goo.gl/Z6TRftWig9xi2At28?g_st=ac"
INSTAGRAM_URL = "https://www.instagram.com/amrite_glam?avpt=NDFtMTN3Z2RzajNj"
FACEBOOK_URL = "https://www.facebook.com/share/1ACEQpESyu/"
TIKTOK_URL = "https://www.tiktok.com/@ajustlawyer?_r=1&_t=ZN-9CiFewrZ1Ak"
TELEGRAM_URL = "https://t.me/Amrjewel/938"
SOCIAL_LINKS = {
    "instagram": INSTAGRAM_URL,
    "facebook": FACEBOOK_URL,
    "tiktok": TIKTOK_URL,
    "telegram": TELEGRAM_URL,
    "maps": MAPS_URL,
}

CATEGORIES = [
    {
        "slug": "necklaces", "name": "Necklaces", "image": "assets/img/products/p02.webp",
        "short": "Layers of light for every neckline.",
        "long": "From delicate chains to statement layers, discover necklaces chosen to frame the collarbone and finish every look with quiet brilliance.",
    },
    {
        "slug": "earrings", "name": "Earrings", "image": "assets/img/products/p03.webp",
        "short": "Finishing touches that catch the light.",
        "long": "Sculptural drops, refined hoops and luminous studs — the finishing touch that turns an outfit into a moment.",
    },
    {
        "slug": "bracelets", "name": "Bracelets", "image": "assets/img/products/p05.webp",
        "short": "Quiet details for wrist and gesture.",
        "long": "Beautifully considered bracelets that add polish to every gesture, whether worn alone or layered with intention.",
    },
    {
        "slug": "bangles", "name": "Bangles", "image": "assets/img/products/p14.webp",
        "short": "Golden circles with a story to tell.",
        "long": "Classic bangles with a touch of brilliance \u2014 beautiful worn alone as a quiet signature or stacked for special occasions.",
    },
    {
        "slug": "rings", "name": "Rings", "image": "assets/img/products/p06.webp",
        "short": "Small statements, beautifully considered.",
        "long": "A collection of rings for marking moments, celebrating milestones and adding a considered touch of sparkle to the everyday.",
    },
    {
        "slug": "wristwatches", "name": "Wristwatches", "image": "assets/img/products/p07.webp",
        "short": "Timeless function, gracefully styled.",
        "long": "Elegant wristwatches that pair practicality with poise — a graceful companion from morning engagements to evening celebrations.",
    },
    {
        "slug": "perfumes", "name": "Perfumes", "image": "assets/img/products/p08.webp",
        "short": "An invisible signature, warmly remembered.",
        "long": "Fragrance is the finishing accessory you wear all day. Explore perfumes selected to become part of your personal signature.",
    },
    {
        "slug": "brooches", "name": "Brooches", "image": "assets/img/products/p09.webp",
        "short": "A final flourish of refinement.",
        "long": "A brooch is a small, expressive detail with timeless appeal. Pin one to a lapel, scarf or bag for an instant note of distinction.",
    },
    {
        "slug": "fashion-accessories", "name": "Fashion Accessories", "image": "assets/img/products/p10.webp",
        "short": "The finishing pieces that complete your look.",
        "long": "From elegant bags to considered finishing touches, discover accessories that bring the whole look together with ease.",
    },
]

_PLACEHOLDER_DESC = ("Placeholder product description. The final story for this piece — its inspiration, "
                     "materials, sizing and styling notes — will be added here once the catalogue is ready.")

_PRODUCTS_RAW = [
    ("p01", "necklaces", ["bestseller"], "Gold-tone necklace set arranged on a soft white surface — placeholder product photography",
     ["necklace", "necklaces", "gold", "chain", "pendant", "layer", "set"]),
    ("p02", "necklaces", ["new"], "Delicate gold-tone chain displayed on a white jewellery stand — placeholder product photography",
     ["necklace", "necklaces", "gold", "chain", "delicate", "minimal"]),
    ("p03", "earrings", ["bestseller", "sale"], "Ornate gold-tone chandelier earrings styled on champagne silk — placeholder product photography",
     ["earrings", "earring", "gold", "drop", "chandelier", "statement"]),
    ("p04", "earrings", ["bestseller"], "Pair of crystal-set gold-tone hoops on a pale satin background — placeholder product photography",
     ["earrings", "earring", "hoops", "hoop", "gold", "crystal", "studs"]),
    ("p05", "bracelets", ["sale"], "Ornate gold-tone bracelet with dark stones on a reflective white surface — placeholder product photography",
     ["bracelet", "bracelets", "gold", "chain", "stones", "wrist"]),
    ("p06", "rings", ["bestseller"], "Gold-tone ring with a clear stone on a white display pedestal — placeholder product photography",
     ["ring", "rings", "gold", "stone", "solitaire", "gem"]),
    ("p07", "wristwatches", ["bestseller"], "Rose-gold-tone wristwatch worn on a wrist — placeholder product photography",
     ["watch", "watches", "wristwatch", "wristwatches", "rose gold", "timepiece"]),
    ("p08", "perfumes", ["new", "sale"], "Sculptural gold-tone perfume bottle on a warm wooden stand — placeholder product photography",
     ["perfume", "perfumes", "fragrance", "scent", "gold", "bottle"]),
    ("p09", "brooches", ["new"], "Gold-tone flower brooch with delicate petals on an ivory surface — placeholder product photography",
     ["brooch", "brooches", "pin", "gold", "flower", "lapel"]),
    ("p10", "fashion-accessories", ["bestseller", "sale"], "Flat lay of gold-tone heels, clutch bag and jewellery — placeholder product photography",
     ["accessories", "fashion accessories", "clutch", "bag", "heels", "flat lay", "gold"]),
    ("p11", "fashion-accessories", ["new", "sale"], "Woman holding a cream clutch bag while wearing layered gold-tone necklaces — placeholder product photography",
     ["accessories", "fashion accessories", "clutch", "bag", "gold", "occasion"]),
    ("p12", "earrings", ["new"], "Textured gold-tone hoop earrings with a pearl accent resting on soft white fabric — placeholder product photography",
     ["earrings", "earring", "hoops", "hoop", "gold", "pearl", "everyday"]),
    ("p13", "necklaces", ["bestseller"], "Layered gold-tone necklaces draped over a pale teacup — placeholder product photography",
     ["necklace", "necklaces", "gold", "layered", "pendant", "chain"]),
    ("p14", "bangles", ["bestseller", "sale"], "Gold-tone bangle with light stones presented in a jewellery box — placeholder product photography",
     ["bangle", "bangles", "bracelet", "gold", "crystal", "gift", "box"]),
    ("p15", "rings", ["new", "sale"], "Sculptural gold-tone ring resting on warm silk fabric — placeholder product photography",
     ["ring", "rings", "gold", "statement", "silk", "sculptural"]),
    ("p16", "wristwatches", ["new"], "Gold-tone wristwatch styled with gold bead strands on a warm tray — placeholder product photography",
     ["watch", "watches", "wristwatch", "wristwatches", "gold", "bead", "classic"]),
]

PRODUCTS = []
for _id, _cat, _tags, _alt, _kw in _PRODUCTS_RAW:
    _n = int(_id[1:])
    PRODUCTS.append({
        "id": _id,
        "name": "Product Name Placeholder %02d" % _n,
        "category": _cat,
        "price": PRICE,
        "oldPrice": PRICE if "sale" in _tags else "",
        "tags": _tags,
        "image": "assets/img/products/%s.webp" % _id,
        "alt": _alt,
        "keywords": _kw,
        "description": _PLACEHOLDER_DESC,
    })

SIGNATURE_IDS = ["p03", "p06", "p07", "p08"]

SEARCH_PAGES = [
    {"title": "Shop All", "url": "shop.html", "keywords": "shop all jewellery accessories products catalogue boutique"},
    {"title": "Collections", "url": "collections.html", "keywords": "collections necklaces earrings bracelets bangles rings watches perfumes brooches fashion accessories categories"},
    {"title": "New Arrivals", "url": "new-arrivals.html", "keywords": "new arrivals latest just in fresh"},
    {"title": "Best Sellers", "url": "best-sellers.html", "keywords": "best sellers signature popular loved pieces"},
    {"title": "Special Offers", "url": "special-offers.html", "keywords": "special offers sale deals discounts offers"},
    {"title": "About Us", "url": "about.html", "keywords": "about story house amrite collections elegance within your reach philosophy"},
    {"title": "Contact & Ordering", "url": "contact.html", "keywords": "contact ordering whatsapp support help order faq"},
    {"title": "Shopping Bag", "url": "cart.html", "keywords": "bag cart basket shopping checkout"},
    {"title": "Wishlist", "url": "wishlist.html", "keywords": "wishlist saved favourites favorites"},
]

BENEFITS = [
    ("diamond", "Beautifully Curated",
     "From delicate necklaces to statement earrings, every piece is chosen to bring beauty and polish to every occasion."),
    ("crown", "Elegance Within Reach",
     "Timeless luxury that respects your budget — so genuine elegance is always accessible, never out of reach."),
    ("chat", "Convenient Ordering",
     "Order easily through WhatsApp with personal attention from your first question to final delivery."),
    ("shield", "Customer-First Service",
     "From styling advice to after-care, our team is here to make every Amrite experience effortless."),
]


def product_by_id(pid):
    for p in PRODUCTS:
        if p["id"] == pid:
            return p
    raise KeyError(pid)


def category_by_slug(slug):
    for c in CATEGORIES:
        if c["slug"] == slug:
            return c
    raise KeyError(slug)


def products_with_tag(tag):
    return [p for p in PRODUCTS if tag in p["tags"]]


def products_in_category(slug):
    return [p for p in PRODUCTS if p["category"] == slug]
