// Metal Mortuary checkout, run as a Cloudflare Worker (settings in wrangler.jsonc).
// Cloudflare serves the page, products.json and the photos by itself. This code answers:
//   GET  /api/stock     how many of each piece are left
//   POST /api/checkout  opens a Stripe Checkout page for the pieces in the bag
// Needs the secret STRIPE_SECRET_KEY, added in the Worker's settings in Cloudflare.
//
// Stock left = "stock" in products.json minus the pieces in this shop's paid and still-open
// Stripe checkouts. An unpaid checkout holds its pieces until it expires (about 30 minutes).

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
  const lines = [];
  for (const [id, qty] of Object.entries(bag)) {
    const p = cat.products.find((x) => x.id === id);
    const n = Number(qty);
    if (!p || !Number.isInteger(n) || n < 1 || n > MAX_PER_PIECE) {
      return json({ error: 'Something in your bag could not be found. Please refresh the page.' }, 400);
    }
    if (!forSale(p)) return json({ error: `${p.name} isn't for sale right now.` }, 400);
    lines.push({ p, n });
  }
  if (!lines.length) return json({ error: 'Your bag is empty.' }, 400);

  const left = remaining(cat.products, await taken(env));
  const short = lines.filter((l) => l.n > (left[l.p.id] || 0));
  if (short.length) {
    const what = short.map((l) => (left[l.p.id] ? `only ${left[l.p.id]} ${l.p.name} left` : `${l.p.name} just sold out`));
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
    ['metadata[items]', lines.map((l) => `${l.p.id}:${l.n}`).join(',')],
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
function priced(lines, pct) {
  const units = lines.flatMap((l) => Array(l.n).fill(l.p)).sort((a, b) => b.price - a.price);
  const off = {};
  if (pct) for (let k = 1; k < units.length; k += 2) off[units[k].id] = (off[units[k].id] || 0) + 1;
  const rows = [];
  for (const { p, n } of lines) {
    const cents = Math.round(p.price * 100), cut = off[p.id] || 0;
    if (n > cut) rows.push({ p, n: n - cut, cents, name: p.name });
    if (cut) rows.push({ p, n: cut, cents: Math.round((cents * (100 - pct)) / 100), name: `${p.name} (${pct}% off)` });
  }
  return rows;
}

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
