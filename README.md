# Metal Mortuary

The shop for Metal Mortuary's final collection of gothic crucifix necklaces.

## Changing products

Everything about the pieces lives in `products.json`, one piece per line:

- `price`: the price in US dollars.
- `stock`: how many you had when the shop opened. The site subtracts orders by itself, so you don't change this when something sells.
- `"best": true`: adds a Best seller badge. Only use it for pieces that really sell best.
- `"sold": true`: marks a piece sold out by hand, for example if one gets damaged.

Shipping is set at the top of the file: `amount` is the flat charge per order and `countries` lists two-letter country codes (`"US"`).

Each piece has two photos, named after its `id`: `images/<id>.webp` for the site and `images/checkout/<id>.jpg` for Stripe's checkout page.

If you refund an order and the piece comes back to you, raise that piece's `stock` by the number returned so it goes back on sale.

## How checkout works

- Customers fill a bag on the site and press Checkout. The bag is kept in their browser.
- `functions/api/[[path]].js` runs on Cloudflare Pages. It checks stock and opens a Stripe Checkout page with the pieces, the $6 shipping and a US shipping address form.
- Stock left is `stock` minus the pieces in paid and still-open checkouts. An unpaid checkout holds its pieces for about 30 minutes, then releases them.
- After paying, Stripe sends the customer back to the site, which shows a thank-you message and empties the bag.
- Without the checkout service (for example on GitHub Pages), the site still shows every piece, price and stock count, with "Online checkout opens soon".

## One-time setup

1. **Cloudflare Pages:** connect this GitHub repository as a Pages project. Use no framework and no build command, and set the build output directory to `/`.
2. **Stripe key:** in Stripe, create a restricted key with *Checkout Sessions: Write*. In the Cloudflare project's settings, add it as an encrypted variable named `STRIPE_SECRET_KEY`, then redeploy. Never put the key in this repository.
3. **Test first:** use a test-mode key and Stripe's test card `4242 4242 4242 4242` to place a pretend order. Then replace it with the live-mode key.
4. **Receipts:** in Stripe's settings, turn on customer emails for successful payments.
