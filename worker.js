// Metal Mortuary checkout, run as a Cloudflare Worker (settings in wrangler.jsonc).
// Cloudflare serves the page, products.json and the photos by itself. This code answers:
//   GET  /api/stock     how many of each piece are left
//   POST /api/checkout  opens a Stripe Checkout page for the pieces in the bag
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

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    // Anything that isn't the checkout service goes back to the site's files (a missing page gets a 404).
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
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL('/api/stock', request.url).toString());
  // The short cache only saves Stripe calls. If it isn't available, every visit asks Stripe instead.
  const hit = cache && (await cache.match(key).catch(() => null));
  if (hit) return hit;
  const res = json({ ready: true, left: remaining(cat.products, await taken(env)) }, 200, { 'Cache-Control': 'public, max-age=15' });
  if (cache) await cache.put(key, res.clone()).catch(() => {});
  return res;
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
    const p = cat.products.find((x) => x.id === id);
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
  const left = remaining(cat.products, await taken(env));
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
// A necklace's line names its chain length, for example 'Sanguis Large, 16" chain' or 'Sanguis Large, custom 18" chain'.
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

// Pieces in this shop's paid ("complete") and still-open checkouts, by product id.
async function taken(env) {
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
          const [id, n] = part.split(':');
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

const ready = (env, cat) =>
  Boolean(env.STRIPE_SECRET_KEY && cat.shipping && Number.isFinite(cat.shipping.amount) && Array.isArray(cat.shipping.countries) && cat.shipping.countries.length);

async function catalog(request, env) {
  const res = await env.ASSETS.fetch(new URL('/products.json', request.url).toString());
  if (!res.ok) throw new Error(`products.json: HTTP ${res.status}`);
  return res.json();
}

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
