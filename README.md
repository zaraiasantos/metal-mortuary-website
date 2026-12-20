# Metal Mortuary

The shop for Metal Mortuary's final collection of gothic crucifix necklaces.

Live at https://metal-mortuary-website.zaraiasantos.workers.dev

## Changing products

Everything about the pieces lives in `products.json`, one piece per line:

- `price`: the price in US dollars.
- `stock`: how many you had when the shop opened. The site subtracts orders by itself, so you don't change this when something sells.
- `"best": true`: adds a Best seller badge. Only use it for pieces that really sell best.
- `"sold": true`: marks a piece sold out by hand, for example if one gets damaged.
- `pairs`: the two pieces, by `id`, suggested under "Pair it with", below the Add to bag button in this piece's larger view. Each is a piece in a matching color from another collection. If one of them is sold out or already in the bag, the site suggests another piece in stock, from a collection not shown yet where it can. The bag uses the same lists for its one suggestion, under "Complete the look": the first piece from the pairs of the pieces in the bag, starting with the one added last.

Shipping is set at the top of the file: `amount` is the flat charge per order and `countries` lists two-letter country codes (`"US"`). `freeFromPieces` gives free shipping to orders with at least that many pieces: `3` means 3 or more pieces ship free. It has to be a whole number from 2 up. To end free shipping, delete `"freeFromPieces": 3, ` from that line. See "Promotions" below.

Sales tax is the `automaticTax` setting at the top of the file. Leave it `false` until Stripe Tax is set up in Stripe (Settings, then Tax, with at least one registration), because checkout fails if it is on before that. Once it is `true`, Stripe adds sales tax on top of the prices and shipping, based on the customer's address, in the places you are registered.

`checkoutNote`, also at the top of the file, is a short line that Stripe's checkout page shows next to the Pay button. For now it says the order comes with a free pair of earrings. To show no note, set it to `""`.

`promo`, also at the top of the file, is the promotion. See "Promotions" below.

Each piece has two photos, named after its `id`: `images/<id>.webp` for the site and `images/checkout/<id>.jpg` for Stripe's checkout page.

If you refund an order and the piece comes back to you, raise that piece's `stock` by the number returned so it goes back on sale.

## Photos of the pieces being worn

The site can show these in two places. Right now only the homepage gallery is on, with the 58 photos from the "Final Product Photos" folder in Dropbox. No piece has `worn` set, because none of the photos shows one of the 15 pieces exactly: the three black crosses look like Trinity Noir and the white-backdrop crucifix with a red drop looks like Sanguis, but both hang on different chains.

Each photo is saved twice, cropped from 2:3 to 3:4: `images/worn/look-01.webp` at 1080×1440 for the large view and `images/worn/look-01-sm.webp` at 720×960 for the small tiles. The number was the photo's place in the gallery when it was added, and the table at the end of this section says which Dropbox file each one came from. Six files in that folder were the same photo saved twice, so those photos are on the site once each.

- **Worn by the coven** (the homepage gallery, "Lookbook" in the menu): the `gallery` list at the bottom of `products.json`. Each entry has the `photo` name, `alt` (a short description of the photo for people using screen readers) and, if you want one, `collection`: the collection its Shop button filters to (`Sanguis`, `Golgotha & Vigil` or `Trinity`). Order the list the way the photos should appear. The first 12 show (8 on phones) and the rest wait behind a "See all" button. To take a photo off the site, delete its line from the list (and the comma before it, if it was the last line). The section, and its Lookbook link in the menu, only show while the list has photos in it.
- **Photos of pieces you don't sell**: a photo with no `collection`, that no piece uses as its `worn` photo, says "The pieces in this photo aren't part of the final collection" in the large view, with a "Shop the final collection" button. The line under the gallery heading also says the pieces aren't part of the final collection, or "Not every piece worn here is part of the final collection" once some photos are linked to a piece or a collection.
- **Second photo on a piece**: add `"worn": "look-01"` to that piece in `products.json`. Its card then switches to that photo when someone hovers over it, its larger view gets a thumbnail for it, and the gallery photo with the same name links straight to that piece. Only do this when the photo shows exactly that piece, chain included.

<details><summary>Which Dropbox file each photo came from</summary>

| Photo | File in "Final Product Photos" |
|---|---|
| look-01 | Photo Dec 20 2026, 1 02 39 PM (2).jpg |
| look-02 | Photo Dec 20 2026, 1 02 39 PM (13).jpg |
| look-03 | Photo Dec 20 2026, 1 02 39 PM (10).jpg |
| look-04 | Photo Dec 20 2026, 2 10 09 PM (12).jpg |
| look-05 | Photo Dec 20 2026, 1 02 39 PM (5).jpg |
| look-06 | Photo Dec 20 2026, 1 02 39 PM.jpg |
| look-07 | Photo Dec 20 2026, 2 10 09 PM (14).jpg |
| look-08 | Photo Dec 20 2026, 1 02 39 PM (17).jpg (the same photo is also saved as "Photo Dec 20 2026, 2 10 09 PM (12) (1).jpg") |
| look-09 | Photo Dec 20 2026, 2 10 09 PM (21) (1).jpg |
| look-10 | Photo Dec 20 2026, 2 10 09 PM (16) (1).jpg |
| look-11 | Photo Dec 20 2026, 1 02 39 PM (20).jpg |
| look-12 | Photo Dec 20 2026, 2 10 09 PM (3).jpg |
| look-13 | Photo Dec 20 2026, 1 02 39 PM (1).jpg |
| look-14 | Photo Dec 20 2026, 1 02 39 PM (15).jpg |
| look-15 | Photo Dec 20 2026, 2 10 09 PM (5).jpg |
| look-16 | Photo Dec 20 2026, 1 02 39 PM (9).jpg |
| look-17 | Photo Dec 20 2026, 1 02 39 PM (6).jpg (the same photo is also saved as "Photo Dec 20 2026, 1 02 39 PM (7).jpg") |
| look-18 | Photo Dec 20 2026, 2 10 09 PM (8).jpg |
| look-19 | Photo Dec 20 2026, 1 02 39 PM (4).jpg |
| look-20 | Photo Dec 20 2026, 1 02 39 PM (12).jpg |
| look-21 | Photo Dec 20 2026, 2 10 09 PM (13).jpg |
| look-22 | Photo Dec 20 2026, 2 10 09 PM (23).jpg |
| look-23 | Photo Dec 20 2026, 2 10 09 PM (1).jpg (the same photo is also saved as "Photo Dec 20 2026, 2 10 09 PM (4).jpg") |
| look-24 | Photo Dec 20 2026, 2 10 09 PM.jpg |
| look-25 | Photo Dec 20 2026, 1 02 39 PM (18).jpg |
| look-26 | Photo Dec 20 2026, 2 10 09 PM (16).jpg (the same photo is also saved as "Photo Dec 20 2026, 2 10 09 PM (19).jpg") |
| look-27 | Photo Dec 20 2026, 1 02 39 PM (11).jpg (the same photo is also saved as "Photo Dec 20 2026, 2 10 09 PM (13) (1).jpg") |
| look-28 | Photo Dec 20 2026, 2 10 09 PM (18).jpg |
| look-29 | Photo Dec 20 2026, 2 10 09 PM (10) (1).jpg |
| look-30 | Photo Dec 20 2026, 1 02 39 PM (16).jpg |
| look-31 | Photo Dec 20 2026, 2 10 09 PM (6).jpg |
| look-32 | Photo Dec 20 2026, 2 10 09 PM (20).jpg |
| look-33 | Photo Dec 20 2026, 1 02 39 PM (14).jpg |
| look-34 | Photo Dec 20 2026, 2 10 09 PM (1) (1).jpg |
| look-35 | Photo Dec 20 2026, 1 02 39 PM (19).jpg |
| look-36 | Photo Dec 20 2026, 1 02 39 PM (3).jpg |
| look-37 | Photo Dec 20 2026, 2 10 09 PM (15).jpg |
| look-38 | Photo Dec 20 2026, 2 10 09 PM (7).jpg |
| look-39 | Photo Dec 20 2026, 2 10 09 PM (17).jpg |
| look-40 | Photo Dec 20 2026, 2 10 09 PM (9).jpg |
| look-41 | Photo Dec 20 2026, 1 02 39 PM (8).jpg |
| look-42 | Photo Dec 20 2026, 2 10 09 PM (21).jpg |
| look-43 | Photo Dec 20 2026, 1 02 39 PM (3) (1).jpg |
| look-44 | Photo Dec 20 2026, 1 02 39 PM (14) (1).jpg (the same photo is also saved as "Photo Dec 20 2026, 2 10 09 PM (11) (1).jpg") |
| look-45 | Photo Dec 20 2026, 2 10 09 PM (11).jpg |
| look-46 | Photo Dec 20 2026, 2 10 09 PM (2).jpg |
| look-47 | Photo Dec 20 2026, 1 02 39 PM (11) (1).jpg |
| look-48 | Photo Dec 20 2026, 2 10 09 PM (22).jpg |
| look-49 | Photo Dec 20 2026, 2 10 09 PM (15) (1).jpg |
| look-50 | Photo Dec 20 2026, 1 02 39 PM (20) (1).jpg |
| look-51 | Photo Dec 20 2026, 2 10 09 PM (10).jpg |
| look-52 | Photo Dec 20 2026, 2 10 09 PM (23) (1).jpg |
| look-53 | Photo Dec 20 2026, 2 10 09 PM (20) (1).jpg |
| look-54 | Photo Dec 20 2026, 1 02 39 PM (4) (1).jpg |
| look-55 | Photo Dec 20 2026, 2 10 09 PM (14) (1).jpg |
| look-56 | Photo Dec 20 2026, 2 10 09 PM (17) (1).jpg |
| look-57 | Photo Dec 20 2026, 1 02 39 PM (1) (1).jpg |
| look-58 | Photo Dec 20 2026, 2 10 09 PM (19) (1).jpg |

</details>

## Other pages and files

- `terms.html` and `privacy.html`: the terms of sale and the privacy policy. Change the "Last updated" date at the top whenever you edit one.
- `404.html`: shown for any address that doesn't exist on the site, such as a mistyped link.
- `images/logo.png`: the logo in the header of every page (the cross beside the name). `images/logo-stacked.png`: the cross above the name, in the footer.
- `favicon.ico`, `favicon-32.png`, `icon-192.png` and `apple-touch-icon.png`: the cross shown in browser tabs and on phone home screens.
- `images/share.jpg`: the picture shown when someone shares the shop's link.
- The full logo kit, with every logo in SVG, PDF, EPS, PNG and JPG, is a separate zip file and is not part of the site.

## How checkout works

- Customers fill a bag on the site and press Checkout. The bag is kept in their browser.
- `worker.js` runs on Cloudflare as a Worker, with its settings in `wrangler.jsonc`. It checks stock and opens a Stripe Checkout page with the pieces (less any promotion), the $6 shipping (free for 3 or more pieces), a US shipping address form and the `checkoutNote` line. Cloudflare serves the page and photos by itself.
- Stock left is `stock` minus the pieces in paid and still-open checkouts. An unpaid checkout holds its pieces for about 30 minutes, then releases them.
- After paying, Stripe sends the customer back to the site, which shows a thank-you message and empties the bag.
- The old GitHub Pages address sends visitors on to the Cloudflare address.
- Without the checkout service, the site still shows every piece, price and stock count, with "Online checkout opens soon".
- `.assetsignore` lists the files Cloudflare keeps off the public site, such as `worker.js` and this README. If you add a private file, list it there too.

## Policies

`privacy.html` is the privacy policy and `terms.html` the terms of sale, linked from the footer. They repeat the shipping, returns and tax details from the FAQ in `index.html`, so if one of those changes, update all three and the "Last updated" dates.

## Free earrings with every order

Every order comes with a free pair of earrings. The shop says so in six places: the top bar (the `ann` list in `index.html`), the black deals band near the top of the page while a deal is on (the `band` list in `drawText` in `index.html`), the bag (the line with `class="gift"` in `index.html`), the FAQ (the `faqs` list in `index.html`), the "Your order" section of `terms.html`, and Stripe's checkout page, next to the Pay button (`checkoutNote` in `products.json`). To end the offer, remove it from all six (set `checkoutNote` to `""`), and update the "Last updated" date in `terms.html`. Stripe shows the note while customers pay, but the earrings don't appear in your Stripe orders or on receipts, so remember to pack a pair with each order.

## Promotions

The promotion is the `promo` setting at the top of `products.json`. `{"percentOff": 30}` means buy 1, get 1 30% off: in every pair of pieces in a bag, the lower-priced one is 30% off. Change the number to change the discount, for example `50` for buy 1, get 1 half price. To end the promotion, delete the `promo` line.

While it's on, the site shows it in the top bar, in the black deals band under the red "Last chance" band, in the box under the Add to bag button and in the FAQ. The bag has a progress bar toward the deals and says what the next piece gets, shows a red "Save" tag with the old subtotal struck through, and its "Complete the look" piece shows its lower price when adding it would get the discount. At checkout, `worker.js` gives each discounted piece its own line at the lower price, named for example "Sanguis (30% off)", so Stripe's page and the receipt show the discount. Sales tax is worked out on the lower price. `index.html` and `worker.js` work out the discount the same way, so change both if the rule itself ever changes.

The terms of sale describe promotions in general, so they don't need changing when the promotion does. If someone returns some of the pieces from an order that got the promotion, refund the difference between what they paid for the pieces and what the pieces they keep cost with the promotion. For two $25 pieces with one returned, that's $17.50.

Free shipping is the `freeFromPieces` setting in `shipping`, also at the top of `products.json`. While it's on, it shows in the same places as the promotion: the top bar, the deals band, the box under Add to bag, the FAQ and the bag's progress bar, whose "Complete the look" piece says "Unlocks free shipping" when adding it would. At checkout, Stripe's page lists the shipping as "Free US shipping", marked Free. `index.html` and `worker.js` both read the setting, so they always agree. If someone returns pieces from an order that shipped free, refund it the same way as any other order: the shipping isn't taken off the refund.

## One-time setup

1. **Cloudflare:** in Workers & Pages, create an application from this GitHub repository. The Worker's name must match `name` in `wrangler.jsonc` (`metal-mortuary-website`). Leave the build command empty and set the deploy command to `npx wrangler deploy`. Each push to `main` then updates the site by itself.
2. **Stripe key:** in Stripe, create a restricted key with *Checkout Sessions: Write*. In Cloudflare, open the Worker, then Settings, then Variables and Secrets, and add it with the type *Secret* and the name `STRIPE_SECRET_KEY`, then press Deploy. Never put the key in this repository.
3. **Test first:** use a test-mode key and Stripe's test card `4242 4242 4242 4242` to place a pretend order. Then replace it with the live-mode key.
4. **Receipts:** in Stripe's settings, turn on customer emails for successful payments.

## Checking the checkout

Open `/api/stock` on the site's address:

- `{"ready":false}`: Cloudflare can't find the Stripe key. Check the secret's name and that you pressed Deploy.
- `{"error":"Something went wrong..."}`: Stripe refused the key. The Worker's Logs in Cloudflare give the reason, for example a mistyped key or a missing permission.
- `{"ready":true,"left":{...}}`: checkout is working, and these are the pieces left.
