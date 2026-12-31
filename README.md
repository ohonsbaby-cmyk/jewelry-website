# AMRITE COLLECTIONS — Luxury Jewellery & Accessories

Official website for **Amrite Collections** — royal classic jewellery and fashion accessories for the woman who loves to shine, quietly and confidently.

> **Elegance Within Your Reach.**

**Live site:** https://amritecollections.vercel.app/

---

## The boutique

A static, mobile-first storefront with a royal-luxury editorial design: royal purple `#4B064E`, dark plum `#260329`, champagne gold `#D4A536`, warm ivory `#F7EBD7`, and white. Headings are set in **Cormorant Garamond**, body and navigation in **Montserrat** — both self-hosted, no external font requests.

Every page is plain HTML with one shared stylesheet set and a single JavaScript file — no build step is required to host it, no frameworks, no trackers.

### Pages

| Page | File | Purpose |
| --- | --- | --- |
| Home | `index.html` | Hero, Shop by Collection (8 categories), Signature / Best Sellers, brand story, promo, Why Amrite, reviews space, Instagram gallery, WhatsApp contact band |
| Shop All | `shop.html` | All 16 sample pieces with category filter chips and sorting |
| Collections | `collections.html` | Eight collections with anchors, jump navigation and product rows |
| Product Details | `product.html?id=p01` | Dynamic product page: gallery image, badges, price, quantity, add to bag, wishlist, WhatsApp order, related pieces |
| New Arrivals | `new-arrivals.html` | Pieces tagged *new* |
| Best Sellers | `best-sellers.html` | Pieces tagged *bestseller* |
| Special Offers | `special-offers.html` | Pieces tagged *sale* |
| About Us | `about.html` | Brand story, philosophy and the Amrite Promise |
| Contact Us | `contact.html` | WhatsApp card, contact form (composes a WhatsApp message), FAQs |
| Shopping Bag | `cart.html` | Bag with quantities, remove, order summary and checkout link |
| Checkout | `checkout.html` | Delivery details form that composes a full itemised WhatsApp order |
| Wishlist | `wishlist.html` | Saved pieces kept in the browser |
| Privacy Policy | `privacy.html` | How information is handled |
| Terms & Conditions | `terms.html` | Ordering, pricing and delivery terms |
| 404 | `404.html` | Friendly not-found page |

### How ordering works

- **No payments are taken on this website.** There is no server and nothing is stored online.
- Bag and wishlist are saved in the visitor's browser (`localStorage`).
- Checkout, product and contact forms compose a ready-to-send WhatsApp message and open a chat with the boutique on **+234 816 888 4379** (`https://wa.me/2348168884379`). Availability, delivery and payment are confirmed personally on WhatsApp.
- The floating WhatsApp button, header link and every "Order on WhatsApp" button point to the same official number.

### Honest placeholders

The catalogue is a demonstration catalogue while final photography and pricing are being prepared:

- Product names are shown as **Product Name Placeholder 01–16**, prices and old prices as **₦00,000**.
- Product and category photographs are licensed stock imagery used as placeholders.
- The reviews section contains **no invented testimonials** — it holds a reserved space reading "Our reviews are on their way" until real client words are available.
- Email, social profiles and handles are not yet published and are labelled "coming soon" rather than linked to invented accounts.
- Only real known details are shown: Lagos, Nigeria; WhatsApp +234 816 888 4379; the official logo.

---

## Project structure

```
.
├── index.html … 404.html          # 15 static pages
├── robots.txt, sitemap.xml        # SEO basics
├── vercel.json                    # Cache + security headers for Vercel
├── assets/
│   ├── brand/                     # Official round logo, favicon, source mark
│   ├── css/
│   │   ├── fonts.css              # @font-face declarations (self-hosted)
│   │   ├── 01-base.css            # Design tokens, reset, type, buttons, forms
│   │   ├── 02-shell.css           # Announcement bar, header, nav, search, footer, float
│   │   ├── 03-home.css            # Home page sections
│   │   ├── 04-pages.css           # Banners, shop, collections, product, cart, checkout, legal
│   │   └── 05-responsive.css      # Tablet and mobile rules
│   ├── fonts/                     # Cormorant Garamond + Montserrat (woff2)
│   ├── img/                       # WebP photography (hero, editorial, products, Instagram)
│   └── js/
│       ├── data.js                # Catalogue data (generated)
│       └── main.js                # Navigation, search, filters, bag, wishlist, checkout
└── tools/
    ├── site_data.py               # Single source of truth for catalogue, categories, copy
    ├── site_shell.py              # Shared HTML shell: icon sprite, header, footer, overlays
    └── build_site.py              # Generates data.js, all HTML pages, sitemap, robots
```

### Rebuilding the pages

The HTML and `assets/js/data.js` are generated from `tools/site_data.py` and `tools/site_shell.py` so the header, footer, icons and catalogue stay consistent.

```bash
py tools/build_site.py
```

Requires Python 3.9+ (standard library only). Edit `tools/site_data.py` to replace placeholder names, prices, tags and descriptions with the final catalogue, then rebuild and commit. Pages can also be edited directly if you prefer.

### Deploying

The repository is connected to Vercel; every push to `main` deploys automatically to https://amritecollections.vercel.app/.

---

## Contact

- **WhatsApp:** +234 816 888 4379 — [start a chat](https://wa.me/2348168884379)
- **Location:** Lagos, Nigeria
- **Email / socials:** coming soon

© Amrite Collections. All rights reserved.
