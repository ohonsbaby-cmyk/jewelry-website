# AMRITE COLLECTIONS — Luxury Jewellery & Accessories

Official website and owner dashboard for **Amrite Collections** — royal classic jewellery and fashion accessories for the woman who loves to shine, quietly and confidently.

> **Elegance Within Your Reach.**

**Live site:** https://amritecollections.vercel.app/
**Owner dashboard:** https://amritecollections.vercel.app/admin/

---

## The boutique

A mobile-first storefront with a royal-luxury editorial design: royal purple `#4B064E`, dark plum `#260329`, champagne gold `#D4A536`, warm ivory `#F7EBD7`, and white. Headings are set in **Cormorant Garamond**, body and navigation in **Montserrat** — both self-hosted, no external font requests.

The pages are plain HTML with one shared stylesheet set and a single storefront script. On every visit the storefront fetches the live catalogue from `/api/store`, so anything saved in the dashboard — products, prices, photos, banners, the announcement bar and featured lists — appears on the website straight away. If the API is temporarily unreachable the bundled catalogue is shown as a fallback.

### Storefront pages

| Page | File | Purpose |
| --- | --- | --- |
| Home | `index.html` | Hero, announcement bar, Shop by Category (nine collections), Signature / Featured pieces, brand story, campaign spotlight, Why Amrite, reviews space, gallery, WhatsApp contact band |
| Shop All | `shop.html` | Every live piece with category filter chips and sorting |
| Collections | `collections.html` | Nine collections with jump navigation and product rows |
| Product Details | `product.html?id=p01` | Product page: photo gallery, badges, price, quantity, add to bag, wishlist, WhatsApp order, related pieces |
| New Arrivals | `new-arrivals.html` | Pieces tagged *new* |
| Best Sellers | `best-sellers.html` | Pieces tagged *bestseller* |
| Special Offers | `special-offers.html` | Pieces tagged *sale* (with original and discounted price) |
| About Us | `about.html` | Brand story, philosophy and the Amrite Promise |
| Contact Us | `contact.html` | WhatsApp card, contact form (composes a WhatsApp message), FAQs |
| Shopping Bag | `cart.html` | Bag with quantities, remove, order summary and checkout link |
| Checkout | `checkout.html` | Delivery details form, saved order, and itemised WhatsApp message |
| Wishlist | `wishlist.html` | Saved pieces kept in the browser |
| Privacy Policy | `privacy.html` | How information is handled |
| Terms & Conditions | `terms.html` | Ordering, pricing and delivery terms |
| 404 | `404.html` | Friendly not-found page |

### How ordering works

- **No card or bank payments are taken on this website, and no payment details are ever requested.**
- Bag and wishlist are saved in the visitor's browser (`localStorage`).
- When a customer completes checkout, the order is validated and saved securely to the boutique's order book on the server, then WhatsApp opens with a ready-to-send itemised message to **+234 816 888 4379** (`https://wa.me/2348168884379`). The saved order appears in the dashboard's **Orders** view.
- Availability (including stock quantity), delivery and payment are confirmed personally on WhatsApp. A piece that is sold out or marked "coming soon" can still be seen on the site, but cannot be added to the bag.
- The floating WhatsApp button, header link and every "Order on WhatsApp" button point to the same official number.

### Honest placeholders

The bundled starting catalogue is a demonstration catalogue until the owner publishes real products from the dashboard:

- Product names are shown as **Product Name Placeholder 01–16**, prices as **₦00,000**.
- Product and category photographs are licensed stock imagery used as placeholders.
- The reviews section contains **no invented testimonials** — it holds a reserved space reading "Our reviews are on their way" until real client words are available.
- Email, social profiles and handles are not yet published and are labelled "coming soon" rather than linked to invented accounts.
- Only real known details are shown: Lagos, Nigeria; WhatsApp +234 816 888 4379; the official logo.

---

## Owner dashboard (`/admin/`)

A private, password-protected admin console in black, charcoal and champagne gold, built for a non-technical owner. It works on phones, tablets and computers.

| Section | What the owner can do |
| --- | --- |
| **Overview** | Total orders, total sales, best-selling pieces, available inventory, low-stock alerts and recent orders at a glance |
| **Products** | Add products, choose a category (Necklaces, Earrings, Bracelets, Bangles, Rings, Wristwatches, Perfumes, Brooches, Fashion Accessories), set price and discounted "was" price, upload up to five photos per product from phone or computer, replace or reorder photos, edit name/description/alternative text, tag a piece New / Best Seller / Special Offer, set stock and availability (Available, Sold out, Coming soon), and delete products |
| **Inventory** | Adjust stock quantities, see stock value and low-stock warnings (alert level is configurable), mark pieces sold out and restore them when stock arrives |
| **Orders** | View incoming orders with customer name, phone, optional email, delivery address, notes, items and totals; move orders through Pending → Confirmed → Completed (or Cancelled) with a time-stamped history; open a WhatsApp chat with the customer in one tap |
| **Homepage & campaigns** | Edit the announcement bar, hero banner text and links, seasonal campaign text and links, featured pieces (with ordering), and see everything in a live preview before saving |
| **Website images** | Replace the homepage banner photo, campaign photo and the nine collection portraits. Photos are previewed before publishing — nothing changes on the live site until **Publish** is pressed, and unpublished drafts can be discarded |

### Photos

- Photos are resized and compressed **inside the browser** before upload: a desktop (large) version and a phone (small) WebP version, with an automatic JPEG fallback on browsers that cannot create WebP. This keeps pages fast on mobile data.
- Each save with new photos is limited to roughly 2.5 MB of processed images so uploads stay comfortably inside hosting request limits. Save large batches of photos in a few separate edits.
- Uploaded photos and their small versions live in `assets/uploads/` in the repository and are served through the GitHub raw CDN (fast and global).

### Account security

- Single administrator login at `/admin/` using the password chosen during setup. The password is never stored in the repository or browser — only a one-way **scrypt** hash (in the `ADMIN_PASSWORD_HASH` environment variable) is kept on the server.
- After a correct password, the server sets an **HttpOnly, Secure, SameSite=Strict** signed session cookie (`amrite_admin`) that expires after **8 hours**, and **Log out** clears it and wipes loaded data from the page.
- Failed logins are throttled per IP: six wrong attempts trigger a 15-minute lock. Mutating admin requests also require a custom header and a same-origin check.
- `/admin/` and `/api/` send `no-store`, `noindex` and security headers; they are excluded from search engines.
- Customer details are stored **encrypted with AES-256-GCM** in `data/orders.enc`; the key (`ORDER_ENCRYPTION_KEY`) exists only in the hosting environment. Because the GitHub repository is public, this matters: no names, phone numbers, addresses, emails or order notes are ever committed in readable form.

---

## How the live system fits together

```
Browser ──► Vercel static hosting  ──►  HTML pages + assets/css + assets/js + assets/img
                │
                ├── /api/store   (public, GET)   live catalogue + homepage settings
                ├── /api/orders  (public, POST)  validated order → AES-256-GCM → data/orders.enc
                ├── /api/health  (public, GET)   configuration check (no secrets)
                └── /api/admin/* (private)       login, product/settings/order changes
                          │
                          ▼
  api/*.js + api/admin/*.js  (small Vercel Node.js functions sharing api/_lib/router.js)
                          │
                          ├── reads/writes data/store.json and data/orders.enc through the
                          │   GitHub Git Data API (atomic commits, automatic retry on conflicts)
                          └── commits every write, so each save is versioned and durable
```

- After saving in the dashboard, the API commits the change to `main` on GitHub. Vercel then rebuilds the static site automatically; meanwhile `/api/store` already serves the new data, so the storefront reflects edits immediately on refresh.
- The repository (`ohonsbaby-cmyk/jewelry-website`) is the single durable store. There is no separate database to manage.
- Locally (and in automated tests) setting `AMRITE_LOCAL_DIR` makes the same API read and write files on disk instead of calling GitHub; no GitHub token is needed in that mode.

### Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | Yes | Fine-grained GitHub token with **Contents: Read and write** access to `ohonsbaby-cmyk/jewelry-website`; used by the API to read and commit data and photos |
| `ADMIN_PASSWORD_HASH` | Yes | Admin password hash in the form `scrypt$<salt hex>$<hash hex>` |
| `SESSION_SECRET` | Yes | Long random string used to sign admin session cookies |
| `ORDER_ENCRYPTION_KEY` | Yes | 64 hexadecimal characters (32 bytes) used to encrypt/decrypt `data/orders.enc`. **Keep it safe:** if this key is lost or changed, existing saved orders cannot be decrypted |
| `GITHUB_REPO` | No | Defaults to `ohonsbaby-cmyk/jewelry-website` |
| `GITHUB_BRANCH` | No | Defaults to `main` |

After changing any environment variable, **redeploy** the project so the function picks it up. New values apply only to new deployments.

#### Rotating the admin password or keys

Generate a new hash with Node.js 18+ (run locally, never commit the output):

```bash
node -e "const c=require('crypto');const s=c.randomBytes(16);console.log('scrypt$'+s.toString('hex')+'$'+c.scryptSync(process.argv[1],s,64,{N:16384,r:8,p:1}).toString('hex'))" "YOUR-NEW-LONG-PASSWORD"
```

Generate new random secrets with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (`SESSION_SECRET` can use 48 or 64 bytes). Update the Vercel environment variables and redeploy. Changing `SESSION_SECRET` signs every admin out; changing `ORDER_ENCRYPTION_KEY` makes previously saved orders unreadable, so only do that before real orders exist.

---

## Project structure

```
.
├── index.html … 404.html           # 15 storefront pages
├── robots.txt, sitemap.xml         # SEO basics
├── vercel.json                     # Cache + security headers, /admin rewrites, function settings
├── api/
│   ├── health.js, store.js, orders.js     # Public endpoints (one tiny Vercel function each)
│   ├── admin/                             # session, login, logout, data, products, settings, orders
│   └── _lib/                              # Shared code (not exposed as endpoints)
│       ├── router.js               # Route matching + request handling for every endpoint
│       ├── http.js                 # JSON responses, body limits, same-origin checks
│       ├── auth.js                 # scrypt, signed sessions, cookies, login throttle
│       ├── storage.js              # GitHub Git Data API or local-disk storage
│       ├── store.js                # Catalogue/homepage validation + uploads
│       └── orders.js               # Order validation + AES-256-GCM order file
├── admin/
│   ├── index.html                  # Dashboard shell (login + six views + dialogs)
│   └── assets/
│       ├── admin.css               # Black + champagne-gold dashboard styling
│       └── admin.js                # Dashboard logic, image optimisation, live previews
├── data/
│   └── store.json                  # Live catalogue + homepage settings (owner data; seeded once)
├── assets/
│   ├── brand/                      # Official logo, favicon, source mark
│   ├── css/
│   │   ├── fonts.css               # @font-face declarations (self-hosted)
│   │   ├── 01-base.css … 05-responsive.css
│   │   └── 06-live.css             # Styles for live-hydrated content and states
│   ├── fonts/                      # Cormorant Garamond + Montserrat (woff2)
│   ├── img/                        # Bundled WebP photography (hero, editorial, products)
│   ├── uploads/                    # Photos uploaded through the dashboard (after first upload)
│   └── js/
│       ├── data.js                 # Fallback catalogue (generated)
│       └── main.js                 # Navigation, search, filters, bag, wishlist, checkout, live hydration
└── tools/
    ├── site_data.py                # Source data for the bundled catalogue and copy
    ├── site_shell.py               # Shared HTML shell: icons, header, footer, overlays
    ├── build_site.py               # Generates pages, fallback data.js, seed store, sitemap, robots, vercel.json
    ├── push-github.ps1             # Publishes site + dashboard + first seed to GitHub via API
    ├── check_links.py              # Internal link checker
    └── .env                        # Local GitHub token for publishing (never publish or commit)
```

### Rebuilding the pages

The HTML, `assets/js/data.js` and `vercel.json` are generated from `tools/site_data.py`, `tools/site_shell.py` and `tools/build_site.py` so the header, footer, icons and bundled fallback catalogue stay consistent.

```bash
py tools/build_site.py
```

- Without flags, an existing `data/store.json` is left exactly as it is (the live catalogue is never overwritten by a rebuild).
- `py tools/build_site.py --reset-store` re-seeds `data/store.json` to the original placeholder catalogue — **only for a fresh install; this discards live dashboard changes.**
- Requires Python 3.9+ (standard library only).

### Publishing and deploying

- Pushing to `main` on GitHub triggers an automatic Vercel deployment to https://amritecollections.vercel.app/.
- `tools/push-github.ps1` publishes the storefront, `admin/`, `api/`, the three generator scripts and the initial `data/store.json` through the GitHub API (PowerShell 5.1+).
- **Live data is protected on re-publish:** after the first publish, `data/store.json` on the remote is left alone (pass `-SeedStore` only if you deliberately want to replace the live catalogue with the local file), and `data/orders.enc` plus `assets/uploads/*` are never deleted or overwritten by the publish script. `tools/.env` and helper scripts are never published.
- Do not edit `data/store.json` by hand while the site is live — use the dashboard. The file is owner data managed by the API.

### Backups

Every dashboard save is a Git commit, so the full history of catalogue and order-file changes is versioned in GitHub. For a readable export of orders, use the dashboard. To restore an earlier catalogue, a repository administrator can restore an earlier `data/store.json` from Git history; do not restore `data/orders.enc` from an older commit unless you intend to roll orders back too.

---

## Contact

- **WhatsApp:** +234 816 888 4379 — [start a chat](https://wa.me/2348168884379)
- **Location:** Lagos, Nigeria
- **Email / socials:** coming soon

© Amrite Collections. All rights reserved.
