/* ==========================================================================
   AMRITE COLLECTIONS — Site data
   --------------------------------------------------------------------------
   All products, prices and product descriptions below are clearly marked
   placeholders. Replace them with the boutique's real catalogue when ready.
   ========================================================================== */
(function () {
  'use strict';

  var WHATSAPP_NUMBER = '2348168884379';
  var WHATSAPP_URL = 'https://wa.me/' + WHATSAPP_NUMBER;

  /* Official social profile links.
     Add the full profile URLs when the handles are confirmed, for example:
     instagram: 'https://www.instagram.com/yourhandle'
     Until then the buttons explain politely that the link is coming soon. */
  var SOCIAL_LINKS = {
    instagram: '',
    facebook: '',
    tiktok: ''
  };

  var PRICE_PLACEHOLDER = '\u20A600,000';

  var CATEGORIES = [
    {
      slug: 'necklaces',
      name: 'Necklaces',
      description: 'Layers of light for every neckline.',
      longDescription: 'From delicate chains to statement layers, discover necklaces chosen to frame the collarbone and finish every look with quiet brilliance.',
      image: 'assets/img/products/p01.webp',
      imagePosition: '50% 50%'
    },
    {
      slug: 'earrings',
      name: 'Earrings',
      description: 'Finishing touches that catch the light.',
      longDescription: 'Sculptural drops, refined hoops and luminous studs — the finishing touch that turns an outfit into a moment.',
      image: 'assets/img/products/p03.webp',
      imagePosition: '50% 58%'
    },
    {
      slug: 'bracelets',
      name: 'Bracelets',
      description: 'Quiet details for wrist and gesture.',
      longDescription: 'Beautifully considered bracelets that add polish to every gesture, whether worn alone or layered with intention.',
      image: 'assets/img/products/p05.webp',
      imagePosition: '50% 55%'
    },
    {
      slug: 'rings',
      name: 'Rings',
      description: 'Small statements, beautifully considered.',
      longDescription: 'A collection of rings for marking moments, celebrating milestones and adding a considered touch of sparkle to the everyday.',
      image: 'assets/img/products/p06.webp',
      imagePosition: '50% 55%'
    },
    {
      slug: 'wristwatches',
      name: 'Wristwatches',
      description: 'Timeless function, gracefully styled.',
      longDescription: 'Elegant wristwatches that pair practicality with poise — a graceful companion from morning engagements to evening celebrations.',
      image: 'assets/img/products/p07.webp',
      imagePosition: '50% 50%'
    },
    {
      slug: 'perfumes',
      name: 'Perfumes',
      description: 'An invisible signature, warmly remembered.',
      longDescription: 'Fragrance is the finishing accessory you wear all day. Explore perfumes selected to become part of your personal signature.',
      image: 'assets/img/products/p08.webp',
      imagePosition: '50% 50%'
    },
    {
      slug: 'brooches',
      name: 'Brooches',
      description: 'A final flourish of refinement.',
      longDescription: 'A brooch is a small, expressive detail with timeless appeal. Pin one to a lapel, scarf or bag for an instant note of distinction.',
      image: 'assets/img/products/p09.webp',
      imagePosition: '50% 52%'
    },
    {
      slug: 'fashion-accessories',
      name: 'Fashion Accessories',
      description: 'The finishing pieces that complete your look.',
      longDescription: 'From elegant bags to considered finishing touches, discover accessories that bring the whole look together with ease.',
      image: 'assets/img/products/p10.webp',
      imagePosition: '50% 50%'
    }
  ];

  /* tags: 'bestseller' | 'new' | 'sale' */
  var PRODUCTS = [
    {
      id: 'p01',
      name: 'Product Name Placeholder 01',
      category: 'necklaces',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['bestseller'],
      image: 'assets/img/products/p01.webp',
      alt: 'Gold-tone necklace set arranged on a soft white surface — placeholder product photography',
      keywords: ['necklace', 'necklaces', 'gold', 'chain', 'pendant', 'layer', 'layered'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p02',
      name: 'Product Name Placeholder 02',
      category: 'necklaces',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['new'],
      image: 'assets/img/products/p02.webp',
      alt: 'Delicate gold-tone chain displayed on a white jewellery stand — placeholder product photography',
      keywords: ['necklace', 'necklaces', 'gold', 'chain', 'delicate', 'minimal'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p03',
      name: 'Product Name Placeholder 03',
      category: 'earrings',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['bestseller', 'sale'],
      image: 'assets/img/products/p03.webp',
      alt: 'Ornate gold-tone chandelier earrings styled on champagne silk — placeholder product photography',
      keywords: ['earrings', 'earring', 'gold', 'drop', 'chandelier', 'statement'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p04',
      name: 'Product Name Placeholder 04',
      category: 'earrings',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['bestseller'],
      image: 'assets/img/products/p04.webp',
      alt: 'Pair of crystal-set gold-tone hoop earrings on a pale satin background — placeholder product photography',
      keywords: ['earrings', 'earring', 'hoops', 'hoop', 'gold', 'crystal', 'studs'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p05',
      name: 'Product Name Placeholder 05',
      category: 'bracelets',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['sale'],
      image: 'assets/img/products/p05.webp',
      alt: 'Ornate gold-tone bracelet with dark stones on a reflective white surface — placeholder product photography',
      keywords: ['bracelet', 'bracelets', 'gold', 'chain', 'stones', 'wrist'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p06',
      name: 'Product Name Placeholder 06',
      category: 'rings',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['bestseller'],
      image: 'assets/img/products/p06.webp',
      alt: 'Gold-tone ring with a clear stone on a white display pedestal — placeholder product photography',
      keywords: ['ring', 'rings', 'gold', 'stone', 'solitaire', 'gem'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p07',
      name: 'Product Name Placeholder 07',
      category: 'wristwatches',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['bestseller'],
      image: 'assets/img/products/p07.webp',
      alt: 'Rose-gold-tone wristwatch worn on a wrist — placeholder product photography',
      keywords: ['watch', 'watches', 'wristwatch', 'wristwatches', 'rose gold', 'timepiece'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p08',
      name: 'Product Name Placeholder 08',
      category: 'perfumes',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['new', 'sale'],
      image: 'assets/img/products/p08.webp',
      alt: 'Sculptural gold-tone perfume bottle on a warm wooden stand — placeholder product photography',
      keywords: ['perfume', 'perfumes', 'fragrance', 'scent', 'gold', 'bottle'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p09',
      name: 'Product Name Placeholder 09',
      category: 'brooches',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['new'],
      image: 'assets/img/products/p09.webp',
      alt: 'Gold-tone flower brooch with delicate petals on an ivory surface — placeholder product photography',
      keywords: ['brooch', 'brooches', 'pin', 'gold', 'flower', 'lapel'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p10',
      name: 'Product Name Placeholder 10',
      category: 'fashion-accessories',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['bestseller', 'sale'],
      image: 'assets/img/products/p10.webp',
      alt: 'Flat lay of gold-tone heels, clutch bag and jewellery — placeholder product photography',
      keywords: ['accessories', 'fashion accessories', 'clutch', 'bag', 'heels', 'flat lay', 'gold'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p11',
      name: 'Product Name Placeholder 11',
      category: 'fashion-accessories',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['new', 'sale'],
      image: 'assets/img/products/p11.webp',
      alt: 'Woman holding a cream clutch bag while wearing layered gold-tone necklaces — placeholder product photography',
      keywords: ['accessories', 'fashion accessories', 'clutch', 'bag', 'gold', 'occasion'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p12',
      name: 'Product Name Placeholder 12',
      category: 'earrings',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['new'],
      image: 'assets/img/products/p12.webp',
      alt: 'Textured gold-tone hoop earrings resting on soft white fabric — placeholder product photography',
      keywords: ['earrings', 'earring', 'hoops', 'hoop', 'gold', 'textured', 'everyday'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p13',
      name: 'Product Name Placeholder 13',
      category: 'necklaces',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['bestseller'],
      image: 'assets/img/products/p13.webp',
      alt: 'Layered gold-tone necklaces draped over a pale teacup — placeholder product photography',
      keywords: ['necklace', 'necklaces', 'gold', 'layered', 'pendant', 'chain'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p14',
      name: 'Product Name Placeholder 14',
      category: 'bracelets',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['bestseller', 'sale'],
      image: 'assets/img/products/p14.webp',
      alt: 'Gold-tone bracelet with light stones presented in a jewellery box — placeholder product photography',
      keywords: ['bracelet', 'bracelets', 'gold', 'crystal', 'gift', 'box'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p15',
      name: 'Product Name Placeholder 15',
      category: 'rings',
      price: PRICE_PLACEHOLDER,
      oldPrice: PRICE_PLACEHOLDER,
      tags: ['new', 'sale'],
      image: 'assets/img/products/p15.webp',
      alt: 'Sculptural gold-tone ring resting on warm silk fabric — placeholder product photography',
      keywords: ['ring', 'rings', 'gold', 'statement', 'silk', 'sculptural'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    },
    {
      id: 'p16',
      name: 'Product Name Placeholder 16',
      category: 'wristwatches',
      price: PRICE_PLACEHOLDER,
      oldPrice: '',
      tags: ['new'],
      image: 'assets/img/products/p16.webp',
      alt: 'Gold-tone wristwatch styled with pearl strands on a warm tray — placeholder product photography',
      keywords: ['watch', 'watches', 'wristwatch', 'wristwatches', 'gold', 'pearl', 'classic'],
      description: 'Placeholder product description. The final story for this piece — its inspiration, materials and styling notes — will be added here.'
    }
  ];

  /* Curated homepage selection */
  var SIGNATURE_IDS = ['p01', 'p03', 'p07', 'p08'];

  /* Pages available through site search */
  var SEARCH_PAGES = [
    { title: 'Shop All', url: 'shop.html', keywords: 'shop all jewellery accessories products catalogue' },
    { title: 'Collections', url: 'collections.html', keywords: 'collections necklaces earrings bracelets rings watches perfumes brooches fashion accessories' },
    { title: 'New Arrivals', url: 'new-arrivals.html', keywords: 'new arrivals latest just in' },
    { title: 'Best Sellers', url: 'best-sellers.html', keywords: 'best sellers signature popular' },
    { title: 'Special Offers', url: 'special-offers.html', keywords: 'special offers sale deals discounts' },
    { title: 'About Us', url: 'about.html', keywords: 'about story house amrite elegance within your reach' },
    { title: 'Contact & Ordering', url: 'contact.html', keywords: 'contact ordering whatsapp support help order' },
    { title: 'Shopping Bag', url: 'cart.html', keywords: 'bag cart basket shopping' },
    { title: 'Wishlist', url: 'wishlist.html', keywords: 'wishlist saved favourites favorites' }
  ];

  window.AMRITE = {
    WHATSAPP_NUMBER: WHATSAPP_NUMBER,
    WHATSAPP_URL: WHATSAPP_URL,
    SOCIAL_LINKS: SOCIAL_LINKS,
    PRICE_PLACEHOLDER: PRICE_PLACEHOLDER,
    CATEGORIES: CATEGORIES,
    PRODUCTS: PRODUCTS,
    SIGNATURE_IDS: SIGNATURE_IDS,
    SEARCH_PAGES: SEARCH_PAGES
  };
})();
