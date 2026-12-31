// Metal Mortuary's checkout and piece pages, run as a Cloudflare Worker (settings in wrangler.jsonc).
// Cloudflare serves the shop page, products.json and the photos by itself. This code answers:
//   GET  /api/stock     how many of each piece are left
//   POST /api/checkout  opens a Stripe Checkout page for the pieces in the bag
//   GET  /pieces/ID     a page for one piece (see "Piece pages" below)
//   GET  /sitemap.xml   the shop's pages and photos, for search engines
// Needs the secret STRIPE_SECRET_KEY, added in the Worker's settings in Cloudflare.
//
// Stock left = "stock" in products.json minus the pieces in this shop's paid and still-open
// Stripe checkouts. An unpaid checkout holds its pieces until it expires (about 30 minutes).
//
// Necklaces come in the chain lengths set by "chainLengths" in products.json. A bag line for one is
// "id@length", for example "sanguis@16"; a piece with "lengths": false (the earrings) is just "id".

const STORE = 'metal-mortuary';
const HOLD_MINUTES = 31; // Stripe's shortest checkout lifetime is 30 minutes
const MAX_PER_PIECE = 20;
const TAX_CODE_GOODS = 'txcd_99999999'; // Stripe's "General - Tangible Goods"
const TAX_CODE_SHIPPING = 'txcd_92010001'; // Stripe's "Shipping"
// The shop's address, for the piece pages' links and structured data and for the sitemap. index.html, terms.html,
// privacy.html and robots.txt name it too. Checkout uses whatever address it was opened from.
const SITE = 'https://metalmortuary.com';
const LOW = 3; // "Only 3 left" shows at this many or fewer, as in index.html
// What the FAQ in index.html says about shipping and returns, for search engines.
const HANDLING_DAYS = [1, 3];
const TRANSIT_DAYS = [5, 7];
const RETURN_DAYS = 14;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');
    const read = request.method === 'GET' || request.method === 'HEAD';
    try {
      if (read && path === '/sitemap.xml') return await sitemap(request, env);
      if (read && (path === '/pieces' || url.pathname.startsWith('/pieces/'))) return await piecePage(request, env);
    } catch (err) {
      console.error(err);
      return new Response('Something went wrong. Please try again in a moment.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '60', 'Cache-Control': 'no-store' } });
    }
    // Anything else that isn't the checkout service goes back to the site's files (a missing page gets a 404).
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (path === '/api/stock' && request.method === 'GET') return await stock(request, env);
      if (path === '/api/checkout' && request.method === 'POST') return await checkout(request, env);
      return json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'Something went wrong. Please try again in a moment.' }, 500);
    }
  },
};

async function stock(request, env) {
  const cat = await catalog(request, env);
  if (!ready(env, cat)) return json({ ready: false });
  return json({ ready: true, left: await leftNow(request, env, cat) }, 200, { 'Cache-Control': 'public, max-age=15' });
}

// How many of each piece are left, asking Stripe at most every 15 seconds: /api/stock and the piece pages share it.
// The short cache only saves Stripe calls. If it isn't available, every visit asks Stripe instead.
async function leftNow(request, env, cat) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL('/api/stock', request.url).toString());
  const hit = cache && (await cache.match(key).catch(() => null));
  const was = hit && (await hit.json().catch(() => null));
  if (was && was.left) return was.left;
  const left = remaining(cat.products, await taken(env, cat));
  if (cache) await cache.put(key, json({ ready: true, left }, 200, { 'Cache-Control': 'public, max-age=15' })).catch(() => {});
  return left;
}

async function checkout(request, env) {
  const cat = await catalog(request, env);
  if (!ready(env, cat)) return json({ error: "Checkout isn't open yet. Please try again soon." }, 503);

  const body = await request.json().catch(() => null);
  const bag = body && body.items && typeof body.items === 'object' ? body.items : {};
  const lens = chainLengths(cat);
  const lines = [];
  for (const [key, qty] of Object.entries(bag)) {
    const [id, size, extra] = key.split('@');
    const p = cat.products.find((x) => x.id === (movedTo(cat, id) || id));
    const n = Number(qty);
    if (!p || extra !== undefined || !Number.isInteger(n) || n < 1 || n > MAX_PER_PIECE) {
      return json({ error: 'Something in your bag could not be found. Please refresh the page.' }, 400);
    }
    if (!forSale(p)) return json({ error: `${p.name} isn't for sale right now.` }, 400);
    let len = null;
    if (size !== undefined) {
      len = /^\d{1,2}(\.5)?$/.test(size) ? Number(size) : NaN;
      if (!takesLength(lens, p)) return json({ error: 'Something in your bag could not be found. Please refresh the page.' }, 400);
    }
    if (takesLength(lens, p)) {
      if (len === null) return json({ error: `Please choose a chain length for ${p.name}.` }, 400);
      if (!lens.options.includes(len) && !customOK(lens, len)) return json({ error: `${p.name} can't be made in that length. ${lengthRule(lens)}` }, 400);
    }
    lines.push({ p, n, len, custom: len !== null && !lens.options.includes(len) });
  }
  if (!lines.length) return json({ error: 'Your bag is empty.' }, 400);

  // Stock is counted by piece, whatever the chain length.
  const want = {};
  for (const l of lines) want[l.p.id] = (want[l.p.id] || 0) + l.n;
  const left = remaining(cat.products, await taken(env, cat));
  const short = Object.keys(want).filter((id) => want[id] > (left[id] || 0));
  if (short.length) {
    const name = (id) => cat.products.find((x) => x.id === id).name;
    const what = short.map((id) => (left[id] ? `only ${left[id]} left of the ${name(id)}` : `the ${name(id)} just sold out`));
    return json({ error: `Sorry, ${what.join(' and ')}. We've updated your bag.`, left }, 409);
  }

  const origin = new URL(request.url).origin;
  const cur = String(cat.currency || 'usd').toLowerCase();
  const rate = 'shipping_options[0][shipping_rate_data]';
  const label = cat.shipping.label || 'Shipping';
  const free = shipsFree(cat, lines.reduce((t, l) => t + l.n, 0));
  const form = [
    ['mode', 'payment'],
    ['success_url', `${origin}/#thanks`],
    ['cancel_url', `${origin}/#shop`],
    ['expires_at', String(Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60)],
    ['metadata[store]', STORE],
    ['metadata[items]', Object.keys(want).map((id) => `${id}:${want[id]}`).join(',')],
    [`${rate}[type]`, 'fixed_amount'],
    [`${rate}[display_name]`, free ? `Free ${label}` : label],
    [`${rate}[fixed_amount][amount]`, free ? '0' : String(Math.round(cat.shipping.amount * 100))],
    [`${rate}[fixed_amount][currency]`, cur],
  ];
  // Stripe Tax: works out and adds US sales tax from the shipping address. Prices are before tax.
  const tax = cat.automaticTax === true;
  if (tax) form.push(['automatic_tax[enabled]', 'true'], [`${rate}[tax_behavior]`, 'exclusive'], [`${rate}[tax_code]`, TAX_CODE_SHIPPING]);
  cat.shipping.countries.forEach((c, i) => form.push([`shipping_address_collection[allowed_countries][${i}]`, c]));
  // The short note Stripe shows next to its Pay button: "checkoutNote" in products.json. Stripe takes up to 1,200 characters.
  const note = typeof cat.checkoutNote === 'string' ? cat.checkoutNote.trim() : '';
  if (note) form.push(['custom_text[submit][message]', note.slice(0, 1200)]);
  priced(lines, promoPercent(cat)).forEach((r, i) => {
    const item = `line_items[${i}]`;
    form.push([`${item}[quantity]`, String(r.n)]);
    form.push([`${item}[price_data][currency]`, cur]);
    form.push([`${item}[price_data][unit_amount]`, String(r.cents)]);
    form.push([`${item}[price_data][product_data][name]`, r.name]);
    form.push([`${item}[price_data][product_data][images][0]`, `${origin}/images/checkout/${r.p.id}.jpg`]);
    // The short line from products.json ("desc") shows under the name, so the name comes with what the piece is.
    const about = typeof r.p.desc === 'string' ? r.p.desc.trim() : '';
    if (about) form.push([`${item}[price_data][product_data][description]`, about.slice(0, 500)]);
    if (tax) form.push([`${item}[price_data][tax_behavior]`, 'exclusive'], [`${item}[price_data][product_data][tax_code]`, TAX_CODE_GOODS]);
  });
  const session = await stripe(env, 'POST', 'checkout/sessions', form);
  return json({ url: session.url });
}

// Free shipping: "freeFromPieces" in products.json's "shipping", for example 3 for free shipping on 3 or more pieces.
// It has to be a whole number from 2 up; leave it out for none. index.html reads the same setting for the bag.
function shipsFree(cat, pieces) {
  const from = cat.shipping && cat.shipping.freeFromPieces;
  return Number.isInteger(from) && from > 1 && pieces >= from;
}

// The promotion: "promo" in products.json, {"percentOff": 30} for buy 1, get 1 30% off. Anything else means none.
function promoPercent(cat) {
  const pct = cat.promo && cat.promo.percentOff;
  return typeof pct === 'number' && pct > 0 && pct < 100 ? pct : 0;
}

// Stripe lines for the bag. With a promotion, in every pair of pieces the lower-priced one is pct% off:
// the pieces are lined up from the highest price down, and every second one is discounted. A discounted piece
// gets its own line at the lower price, named "(30% off)", so Stripe's page and the receipt show the discount.
// index.html works out the same discount for the bag, so the two must stay in step.
// A necklace's line names its chain length, for example 'Crimson Drop Crucifix Necklace Large, 16" chain' or 'Crimson Drop Crucifix Necklace Large, custom 18" chain'.
function priced(lines, pct) {
  const units = lines.flatMap((l, k) => Array(l.n).fill({ k, price: l.p.price })).sort((a, b) => b.price - a.price);
  const off = {};
  if (pct) for (let j = 1; j < units.length; j += 2) off[units[j].k] = (off[units[j].k] || 0) + 1;
  const rows = [];
  lines.forEach((l, k) => {
    const cents = Math.round(l.p.price * 100), cut = off[k] || 0;
    const name = l.len === null ? l.p.name : `${l.p.name}, ${l.custom ? 'custom ' : ''}${l.len}" chain`;
    if (l.n > cut) rows.push({ p: l.p, n: l.n - cut, cents, name });
    if (cut) rows.push({ p: l.p, n: cut, cents: Math.round((cents * (100 - pct)) / 100), name: `${name} (${pct}% off)` });
  });
  return rows;
}

// Chain lengths: "chainLengths" in products.json, for example {"options": [14, 15, 16], "customFrom": 14, "customTo": 20}.
// "options" are the lengths to pick from, in inches. "customFrom" and "customTo" allow a length of the customer's own
// in that range, in whole or half inches; leave them out for no custom lengths. Leave "chainLengths" out for none at all.
// Every piece takes a length except one with "lengths": false. index.html reads the same setting.
function chainLengths(cat) {
  const c = cat.chainLengths;
  if (!c || !Array.isArray(c.options)) return null;
  const options = c.options.filter((x) => typeof x === 'number' && x > 0);
  if (!options.length) return null;
  const custom = typeof c.customFrom === 'number' && typeof c.customTo === 'number' && c.customFrom > 0 && c.customFrom < c.customTo;
  return { options, from: custom ? c.customFrom : 0, to: custom ? c.customTo : 0 };
}
const takesLength = (lens, p) => Boolean(lens) && p.lengths !== false;
const customOK = (lens, len) => lens.to > 0 && len >= lens.from && len <= lens.to && Number.isInteger(len * 2);
const lengthRule = (lens) => `Please choose ${lens.options.slice(0, -1).join(', ')}${lens.options.length > 1 ? ' or ' : ''}${lens.options.at(-1)} inches${lens.to ? `, or a custom length from ${lens.from} to ${lens.to} inches` : ''}.`;

// Pieces in this shop's paid ("complete") and still-open checkouts, by product id. A checkout for a piece that has
// moved (see movedTo) counts against the piece it moved to.
async function taken(env, cat) {
  const out = {};
  for (const status of ['complete', 'open']) {
    let after = '';
    do {
      const query = [['status', status], ['limit', '100']];
      if (after) query.push(['starting_after', after]);
      const page = await stripe(env, 'GET', 'checkout/sessions', query);
      for (const s of page.data) {
        if (!s.metadata || s.metadata.store !== STORE) continue;
        for (const part of String(s.metadata.items || '').split(',')) {
          const [was, n] = part.split(':');
          const id = was && (movedTo(cat, was) || was);
          if (id) out[id] = (out[id] || 0) + (parseInt(n, 10) || 0);
        }
      }
      after = page.has_more && page.data.length ? page.data[page.data.length - 1].id : '';
    } while (after);
  }
  return out;
}

function remaining(products, used) {
  const left = {};
  for (const p of products) if (forSale(p)) left[p.id] = Math.max(0, p.stock - (used[p.id] || 0));
  return left;
}

const forSale = (p) => p.price > 0 && Number.isInteger(p.stock) && !p.sold;

// "moved" in products.json: pieces folded into another listing (the same piece, listed twice), each with the id it is
// sold under now. Its old page leads there, a bag or checkout naming it gets that piece, and its sales count there.
function movedTo(cat, id) {
  const m = cat.moved && typeof cat.moved === 'object' ? cat.moved : {};
  const to = Object.hasOwn(m, id) ? m[id] : '';
  return typeof to === 'string' && to !== id && cat.products.some((p) => p.id === to) ? to : '';
}

const ready = (env, cat) =>
  Boolean(env.STRIPE_SECRET_KEY && cat.shipping && Number.isFinite(cat.shipping.amount) && Array.isArray(cat.shipping.countries) && cat.shipping.countries.length);

async function catalog(request, env) {
  const res = await env.ASSETS.fetch(new URL('/products.json', request.url).toString());
  if (!res.ok) throw new Error(`products.json: HTTP ${res.status}`);
  return res.json();
}

// ---- Piece pages ----
// /pieces/ID: one page for each listing in the shop. A piece in sizes (the Crimson Drop Crucifix Necklace) is one listing, under the id of the
// size whose photo is on its card, and ?size=small picks a size. A size's own id goes there: /pieces/sanguis-petite
// opens /pieces/sanguis?size=small.
// The page is index.html with the shop swapped for the piece, so its look, the bag, the deals and checkout are the
// shop's own. index.html marks the parts that change with comments:
//   <!--page:head--> … <!--/page:head-->    the title, description, links and structured data
//   <!--page:main--> … <!--/page:main-->    the shop, swapped for the piece's photos and details
//   <!--page:views--> … <!--/page:views-->  the larger views, left out
// The details and Add to bag are the larger view's, between <!--buy--> and <!--/buy-->: filled in here for search
// engines, then index.html's script takes over (data-piece on <body> tells it which piece), as in the larger view.
async function piecePage(request, env) {
  const url = new URL(request.url);
  const m = url.pathname.match(/^\/pieces\/([^/]+)\/?$/);
  if (!m) return redirect(url, '/#shop', 302);
  let slug;
  try {
    slug = decodeURIComponent(m[1]).toLowerCase();
  } catch {
    return env.ASSETS.fetch(request);
  }
  const cat = await catalog(request, env);
  const all = listingsOf(cat);
  const l = all.find((x) => x.id === slug);
  if (!l) {
    for (const x of all) {
      const s = (x.sizes || []).find((y) => y.id === slug);
      if (!s) continue;
      const q = new URLSearchParams(url.search);
      q.set('size', s.size.toLowerCase());
      return redirect(url, `/pieces/${x.id}?${q}`, 301);
    }
    const to = movedTo(cat, slug);
    if (to) return redirect(url, `/pieces/${to}${url.search}`, 301);
    return env.ASSETS.fetch(request); // no such piece: the 404 page
  }
  if (url.pathname !== `/pieces/${l.id}`) return redirect(url, `/pieces/${l.id}${url.search}`, 301);

  const [page, stockNow] = await Promise.all([env.ASSETS.fetch(new URL('/', url).toString()), stockFor(request, env, cat)]);
  if (!page.ok) throw new Error(`index.html: HTTP ${page.status}`);
  const V = shopView(stockNow.open, stockNow.left);
  // ?size=small picks a size, unless it has sold out (the page's script does the same).
  const size = (url.searchParams.get('size') || '').toLowerCase();
  const picked = (l.sizes || []).find((s) => s.size.toLowerCase() === size && !V.gone(s)) || null;
  const html = renderPiece(await page.text(), cat, all, l, picked, V);
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' };
  return new Response(request.method === 'HEAD' ? null : html, { headers });
}

// Stock for the piece pages: as /api/stock has it, or, when Stripe can't be reached, the counts in products.json.
async function stockFor(request, env, cat) {
  if (!ready(env, cat)) return { open: false, left: remaining(cat.products, {}) };
  try {
    return { open: true, left: await leftNow(request, env, cat) };
  } catch (err) {
    console.error(err);
    return { open: true, left: remaining(cat.products, {}) };
  }
}

// The shop's listings, as index.html makes them: each piece is a listing, except pieces with the same "group" and a
// "size", which are one listing in sizes, named after the group, under the id of the size whose photo is the group's.
function listingsOf(cat) {
  const gs = cat.groups && typeof cat.groups === 'object' ? cat.groups : {};
  const out = [];
  const byG = {};
  for (const p of cat.products) {
    const g = typeof p.group === 'string' ? p.group.trim() : '';
    const size = typeof p.size === 'string' ? p.size.trim() : '';
    if (!g || !size) {
      out.push(p);
      continue;
    }
    const s = { ...p, size };
    if (byG[g]) {
      byG[g].sizes.push(s);
      continue;
    }
    const c = gs[g] && typeof gs[g] === 'object' ? gs[g] : {};
    out.push((byG[g] = { name: g, collection: p.collection, desc: typeof c.desc === 'string' ? c.desc : p.desc, about: typeof c.about === 'string' ? c.about : '', details: p.details, lengths: p.lengths, photo: c.photo, sizes: [s] }));
  }
  for (const l of Object.values(byG)) {
    const f = l.sizes.find((s) => s.id === l.photo) || l.sizes[0];
    const ps = l.sizes.map((s) => s.price).filter((v) => v > 0);
    Object.assign(l, { id: f.id, price: ps.length ? Math.min(...ps) : 0, pairs: f.pairs, alt: f.alt });
  }
  return out;
}

// What the shop's page shows for a listing, worked out the way index.html does it: stock left, sold out, the price
// and the low stock line.
function shopView(open, left) {
  const known = (i) => (i.sizes ? i.sizes.some(known) : Number.isInteger(i.stock));
  const leftOf = (i) => (i.sizes ? i.sizes.reduce((t, s) => t + (leftOf(s) || 0), 0) : known(i) ? (i.id in left ? left[i.id] : i.stock) : null);
  const gone = (i) => (i.sizes ? i.sizes.every(gone) : Boolean(i.sold) || leftOf(i) === 0);
  const canBuy = (i) => (i.sizes ? i.sizes.some(canBuy) : open && !gone(i) && i.price > 0 && known(i));
  const isLow = (i) => {
    const n = leftOf(i);
    return !gone(i) && n > 0 && n <= LOW;
  };
  const lowText = (i) => {
    if (!i.sizes) return isLow(i) ? `Only ${leftOf(i)} left` : '';
    const lo = i.sizes.filter(isLow);
    return lo.length ? `Only ${andList(lo.map((s, k) => `${leftOf(s)}${k ? '' : ' left'} in ${s.size}`))}` : '';
  };
  const stockLine = (i) => {
    const t = lowText(i);
    return t ? `<div class="stk low">${esc(t)}</div>` : !gone(i) && i.price > 0 && !known(i) ? '<div class="stk">Coming soon</div>' : '';
  };
  const priceText = (i) => {
    if (gone(i)) return 'Sold out';
    const ps = (i.sizes || [i]).filter((s) => !gone(s) && s.price > 0).map((s) => s.price);
    if (!ps.length) return 'Price soon';
    const lo = Math.min(...ps);
    return (ps.some((v) => v !== lo) ? 'From ' : '') + money(lo);
  };
  return { gone, canBuy, stockLine, priceText };
}

// The photos on a piece's page: its own photo, then the shoot's photos of it, the one on its card ("worn") first.
// Shoot photos are saved at 720×960 (-sm) and 1080×1440. A piece in sizes shows each size's photo, the picked one first.
function photosOf(cat, l, picked) {
  if (l.sizes) {
    const first = picked || l.sizes.find((s) => s.id === l.id) || l.sizes[0];
    return [first, ...l.sizes.filter((s) => s !== first)].map((s) => ({ id: s.id, src: `images/${s.id}.webp`, alt: altOf(s) }));
  }
  const out = [{ id: l.id, src: `images/${l.id}.webp`, alt: altOf(l) }];
  const worn = safe(l.worn);
  const shots = (Array.isArray(cat.gallery) ? cat.gallery : []).filter((g) => g && safe(g.photo) && (g.piece === l.id || g.photo === worn));
  shots.sort((a, b) => (b.photo === worn) - (a.photo === worn));
  for (const g of shots) {
    if (out.some((x) => x.photo === g.photo)) continue;
    out.push({ photo: g.photo, src: `images/worn/${g.photo}.webp`, small: `images/worn/${g.photo}-sm.webp`, alt: typeof g.alt === 'string' && g.alt ? g.alt : `${l.name} being worn` });
  }
  return out;
}
const safe = (v) => (typeof v === 'string' && /^[\w-]+$/.test(v) ? v : '');
// A photo's description for screen readers, as index.html writes it: the piece's "alt", or else its name and what it
// is, on the velvet bust.
const altOf = (p) => (typeof p.alt === 'string' && p.alt) || (p.desc ? `${p.name} (${/^Jesus/.test(p.desc) ? p.desc : p.desc.charAt(0).toLowerCase() + p.desc.slice(1)}) on a black velvet bust` : `${p.name} on a black velvet bust`);
const aboutOf = (l) => (typeof l.about === 'string' && l.about) || l.desc || '';
const detailsOf = (l) => (typeof l.details === 'string' ? l.details : 'Stainless steel chain');
const finalSale = (l) => (l.sizes ? l.sizes.every((s) => s.final === true) : l.final === true);

function renderPiece(html, cat, all, l, picked, V) {
  const page = `${SITE}/pieces/${l.id}`;
  const shown = picked || l;
  const photos = photosOf(cat, l, picked);
  const head = [
    '<base href="/">',
    `<link rel="canonical" href="${page}">`,
    // The name alone: it already says what the piece is, in the words people search for, and keeps the title short
    // enough (under 60 characters) for search results to show it whole. The description goes in the meta description.
    `<title>${esc(`${l.name} | Metal Mortuary`)}</title>`,
    `<meta name="description" content="${esc(metaDescription(cat, l))}">`,
    '<meta name="robots" content="max-image-preview:large">',
    '<meta property="og:type" content="product">',
    `<meta property="og:title" content="${esc(l.name)} | Metal Mortuary">`,
    `<meta property="og:description" content="${esc(metaDescription(cat, l))}">`,
    `<meta property="og:url" content="${page}">`,
    `<meta property="og:image" content="${SITE}/images/checkout/${esc(photos[0].id || l.id)}.jpg">`,
    '<meta property="og:image:width" content="480">',
    '<meta property="og:image:height" content="640">',
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  const ld = structuredData(cat, l, V, photos);
  if (ld) head.push(`<script type="application/ld+json">\n${JSON.stringify(ld, null, 1).replace(/</g, '\\u003c')}\n</script>`);

  // The larger view's details and Add to bag, filled in.
  let buy = part(html, 'buy');
  buy = buy.replace('<h2 id="zName"></h2>', '<h1 id="zName"></h1>');
  buy = fill(buy, 'zCol', esc(l.collection));
  buy = fill(buy, 'zName', esc(l.name), l.name.length > 26 ? ' class="long"' : '');
  buy = fill(buy, 'zPrice', esc(V.priceText(shown)));
  buy = fill(buy, 'zStock', V.stockLine(shown));
  buy = fill(buy, 'zDesc', esc(aboutOf(l)));
  buy = fill(buy, 'zMat', esc([detailsOf(l), finalSale(l) ? 'Final sale' : ''].filter(Boolean).join(' · ')));
  if (!V.canBuy(l)) buy = buy.replace('<button class="btn" id="zAdd" type="button">', '<button class="btn" id="zAdd" type="button" hidden>');
  buy = buy.replace('<!--facts-->', facts(cat, l));

  const n = photos.length;
  const gallery = photos
    .map((ph, k) => {
      const big = k === 0 && n % 2 === 1;
      const set = ph.small ? ` srcset="${ph.small} 720w, ${ph.src} 1080w" sizes="(max-width: 760px) 86vw, ${big ? 760 : 380}px"` : '';
      return `<img src="${ph.small || ph.src}"${set} alt="${esc(ph.alt)}" width="720" height="960"${ph.id ? ` data-id="${esc(ph.id)}"` : ''}${k ? ' loading="lazy"' : ' fetchpriority="high"'}>`;
    })
    .join('');
  const crumbs = `<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="#shop">Shop all</a></li><li><a href="?collection=${encodeURIComponent(l.collection)}#shop">${esc(l.collection)}</a></li><li><span aria-current="page">${esc(l.name)}</span></li></ol></nav>`;
  const main = `
<section class="pview pad" id="piece" aria-labelledby="zName">
  <div class="wrap">
    ${crumbs}
    <div class="pgrid">
      <div class="pgal${n % 2 ? ' odd' : ''}" id="pGal" role="group" aria-label="Photos of ${esc(l.name)}">${gallery}</div>
      <div class="zinfo">${buy}</div>
    </div>
  </div>
</section>
${more(all, l, V)}
`;
  let out = swap(html, 'page:head', head.join('\n'));
  out = swap(out, 'page:main', main);
  out = swap(out, 'page:views', '');
  if (!out.includes('<body>')) throw new Error('index.html has no <body>');
  return out.replace('<body>', `<body data-piece="${esc(l.id)}">`);
}

// Shipping, returns and the free earrings, under Add to bag.
function facts(cat, l) {
  const ship = cat.shipping || {};
  const free = Number.isInteger(ship.freeFromPieces) && ship.freeFromPieces > 1 ? ship.freeFromPieces : 0;
  const cost = Number.isFinite(ship.amount) ? ` ${ship.amount ? `A flat ${money(ship.amount)}` : 'Free'} within the US${ship.amount && free ? `, free on ${free} or more pieces` : ''}.` : '';
  const rows = [
    ['Shipping', `Sent out within ${HANDLING_DAYS.join('–')} days, and delivery takes ${TRANSIT_DAYS.join('–')} days.${cost}`],
    ['Returns', finalSale(l) ? 'Earrings are final sale, so they can’t be returned.' : 'Within two weeks of receiving your order, and we pay for the return shipping.'],
    ['Free earrings', 'A random pair with every order.'],
  ];
  return `<dl class="pfacts">${rows.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`;
}

// Up to four more pieces from the same collection that haven't sold out.
function more(all, l, V) {
  const list = all.filter((x) => x !== l && x.collection === l.collection && !V.gone(x)).slice(0, 4);
  if (!list.length) return '';
  const card = (x) => `<article class="card"><a class="pic" href="pieces/${esc(x.id)}" tabindex="-1" aria-hidden="true"><img src="images/${esc(x.id)}.webp" alt="" loading="lazy" width="720" height="960"></a><h3><a href="pieces/${esc(x.id)}">${esc(x.name)}</a></h3><div class="m">${esc(x.desc || '')}</div><div class="pr">${esc(V.priceText(x))}</div>${V.stockLine(x)}</article>`;
  return `<section class="pad pmore" aria-labelledby="pMoreH"><div class="wrap"><h2 id="pMoreH">More from ${esc(l.collection)}</h2><div class="grid">${list.map(card).join('')}</div></div></section>`;
}

// The search result description: the piece's description, then its chain or hooks and the final collection, as much
// as fits in 160 characters.
function metaDescription(cat, l) {
  const lens = chainLengths(cat);
  const said = aboutOf(l).trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  let out = said.shift() || l.name;
  for (const s of said) {
    if ((out + ' ' + s).length > 160) break;
    out += ' ' + s;
  }
  const extra = [takesLength(lens, l) ? `${detailsOf(l)} in ${orList(lens.options)} inches${lens.to ? ', or a custom length' : ''}.` : `${detailsOf(l)}.`, 'From the final collection, with no restocks.'];
  for (const s of extra) if ((out + ' ' + s).length <= 160) out += ' ' + s;
  return out;
}

// Product structured data for Google: price, stock, shipping and returns, as the page and checkout have them.
// A piece in sizes is a ProductGroup with a Product for each size.
function structuredData(cat, l, V, photos) {
  const page = `${SITE}/pieces/${l.id}`;
  const cur = String(cat.currency || 'usd').toUpperCase();
  const ship = cat.shipping || {};
  const days = ([a, b]) => ({ '@type': 'QuantitativeValue', minValue: a, maxValue: b, unitCode: 'DAY' });
  const shippingDetails = Number.isFinite(ship.amount) && Array.isArray(ship.countries)
    ? { '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: ship.amount.toFixed(2), currency: cur }, shippingDestination: ship.countries.map((c) => ({ '@type': 'DefinedRegion', addressCountry: c })), deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: days(HANDLING_DAYS), transitTime: days(TRANSIT_DAYS) } }
    : undefined;
  const returns = (p) => (p.final === true
    ? { '@type': 'MerchantReturnPolicy', applicableCountry: 'US', returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' }
    : { '@type': 'MerchantReturnPolicy', applicableCountry: 'US', returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: RETURN_DAYS, returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/FreeReturn' });
  const offer = (p, at) => (p.price > 0 && Number.isInteger(p.stock)
    ? { '@type': 'Offer', url: at, price: p.price.toFixed(2), priceCurrency: cur, availability: `https://schema.org/${V.canBuy(p) ? 'InStock' : 'OutOfStock'}`, itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'OnlineStore', '@id': `${SITE}/#store`, name: 'Metal Mortuary', url: `${SITE}/` }, shippingDetails, hasMerchantReturnPolicy: returns(p) }
    : null);
  const brand = { '@type': 'Brand', name: 'Metal Mortuary' };
  const image = photos.map((ph) => `${SITE}/${ph.src}`);
  const description = aboutOf(l);
  if (l.sizes) {
    const hasVariant = l.sizes
      .map((s) => {
        const o = offer(s, `${page}?size=${encodeURIComponent(s.size.toLowerCase())}`);
        return o && { '@type': 'Product', '@id': `${page}#${s.id}`, name: s.name, sku: s.id, size: s.size, description, image: [`${SITE}/images/${s.id}.webp`], brand, offers: o };
      })
      .filter(Boolean);
    if (!hasVariant.length) return null;
    return { '@context': 'https://schema.org', '@type': 'ProductGroup', '@id': `${page}#product`, name: l.name, description, url: page, image, brand, productGroupID: l.id, variesBy: ['https://schema.org/size'], hasVariant };
  }
  const offers = offer(l, page);
  return offers && { '@context': 'https://schema.org', '@type': 'Product', '@id': `${page}#product`, name: l.name, description, url: page, sku: l.id, image, brand, offers };
}

// ---- Sitemap ----
// Every page and photo, for search engines: the shop (with all the photos), each piece's page (with its own) and the
// terms and privacy pages. It's made from products.json, so it changes with it.
async function sitemap(request, env) {
  const cat = await catalog(request, env);
  const all = listingsOf(cat);
  const shop = [...new Set([...cat.products.map((p) => `images/${p.id}.webp`), ...(Array.isArray(cat.gallery) ? cat.gallery : []).filter((g) => g && safe(g.photo)).map((g) => `images/worn/${g.photo}.webp`)])];
  const pages = [[`${SITE}/`, shop], ...all.map((l) => [`${SITE}/pieces/${l.id}`, photosOf(cat, l, null).map((ph) => ph.src)]), [`${SITE}/terms`, []], [`${SITE}/privacy`, []]];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map(([loc, imgs]) => `  <url>\n    <loc>${esc(loc)}</loc>\n${imgs.map((src) => `    <image:image><image:loc>${esc(`${SITE}/${src}`)}</image:loc></image:image>\n`).join('')}  </url>`).join('\n')}
</urlset>
`;
  return new Response(request.method === 'HEAD' ? null : xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

// ---- Helpers ----
// The part of index.html between <!--NAME--> and <!--/NAME-->, and the page with that part, marks included, swapped.
function part(html, name) {
  const a = html.indexOf(`<!--${name}-->`);
  const b = html.indexOf(`<!--/${name}-->`);
  if (a < 0 || b < a) throw new Error(`index.html has no <!--${name}--> … <!--/${name}--> marks`);
  return html.slice(a + `<!--${name}-->`.length, b);
}
function swap(html, name, text) {
  const inner = part(html, name);
  const at = html.indexOf(`<!--${name}-->`);
  return html.slice(0, at) + text + html.slice(at + `<!--${name}-->`.length + inner.length + `<!--/${name}-->`.length);
}
// Puts text in the empty element with this id (and attributes on it).
function fill(html, id, inner, attrs = '') {
  const re = new RegExp(`<([a-z0-9]+)([^>]*\\sid="${id}"[^>]*)></\\1>`);
  if (!re.test(html)) throw new Error(`index.html has no empty #${id}`);
  return html.replace(re, (all, tag, at) => `<${tag}${at}${attrs}>${inner}</${tag}>`);
}
const redirect = (url, to, status) => new Response(null, { status, headers: { Location: new URL(to, url.origin).toString() } });
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = (n) => '$' + (n % 1 ? n.toFixed(2) : n.toFixed(0));
const andList = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : String(a[0]));
const orList = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}` : String(a[0]));

async function stripe(env, method, path, pairs) {
  const qs = new URLSearchParams(pairs).toString();
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === 'GET' ? `?${qs}` : ''}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method === 'POST' ? qs : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Stripe ${path}: ${(data.error && data.error.message) || res.status}`);
  return data;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}
