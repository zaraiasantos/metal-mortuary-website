# Metal Mortuary

The shop for Metal Mortuary's final collection of gothic crucifix necklaces, chokers and earrings.

Live at https://metalmortuary.com

The domain is bought through Cloudflare and connected to this Worker under Settings, Domains & Routes, as a custom domain. The first script on every page sends visitors from the old addresses (metal-mortuary-website.zaraiasantos.workers.dev and the GitHub Pages site), from www.metalmortuary.com and from plain http to https://metalmortuary.com, keeping the page and any #section. Checkout takes its return address and product pictures from whichever address the customer is on, so it needs no change if the domain ever changes; only that script, the canonical links and the og tags name the domain.

Visitor stats come from Cloudflare Web Analytics. It is on for the domain, and Cloudflare adds its script to every page on metalmortuary.com by itself. Don't paste the script into the pages as well, or every visit counts twice. The numbers are in Cloudflare under metalmortuary.com, Analytics, and the privacy policy says what is counted.

## Search engines

- The shop's title and description in `index.html` say what is sold: "Metal Mortuary | Gothic Crucifix Necklaces, Chokers and Earrings". Google shows them in results, so keep them short and without dashes.
- The `application/ld+json` block in `index.html` gives Google the site name, the logo (`images/logo-stacked.png`, which looks right on white), the shop email and the Instagram and TikTok accounts. The page also allows large photo previews.
- `robots.txt` lets every search engine in and points to `sitemap.xml`. Cloudflare adds its own notice about AI crawlers above it when it serves the file.
- Every listing has its own page at `/pieces/` and its `id`, such as https://metalmortuary.com/pieces/golgotha-crimson. The Crimson Drop Crucifix Necklace is one page, `/pieces/sanguis`, and `?size=small`, `?size=medium` or `?size=large` opens it with that size picked; a size's own `id` (`/pieces/sanguis-petite`) leads there too. The old page of a piece folded into another listing (`moved`, under "Changing products") leads to that listing. `worker.js` makes each page from `index.html` and `products.json` when it's opened, so a new piece gets its page by itself. `run_worker_first` in `wrangler.jsonc` lists every address the Worker answers (`/api/*`, the piece pages and `sitemap.xml`); Cloudflare sends the Worker nothing else, so a new address the Worker answers must be added there. The page has the piece's own title (just its name and "| Metal Mortuary", short enough for Google to show whole), description and link preview, the photos (its shop photo, then its lookbook photos), stock as the shop shows it, shipping, returns, "Pair it with" and "More from" its collection, and structured data with the price, stock, shipping and return policy, which Google can show in results. Sold out pieces keep their page and show Sold out. Link to these pages from TikTok, Instagram and ads.
- `index.html` marks the parts the piece pages use: `<!--page:head-->` (the shop's title and description, swapped for the piece's), `<!--page:main-->` (the shop, swapped for the piece), `<!--page:views-->` (the larger views, left out) and `<!--buy-->` (the name, price, choices and Add to bag, used on both). Keep the marks when you change the page. The shop's script sees a piece page by `data-piece` on `<body>`, and the bag, checkout and deals work the same there.
- `sitemap.xml` is made by `worker.js`, so it always lists the shop, every piece page, terms and privacy, with the photos on each page for Google Images. There's no file for it.
- Google only shows price and stock in results for pages about a single piece, so the shop page carries no product structured data; the piece pages do.
- Google Search Console: add the domain property metalmortuary.com and submit `sitemap.xml` there.

## TikTok Shop

`images/tiktok/` holds the photos for the TikTok Shop listings, linked from the TikTok upload spreadsheet: `<id>.jpg` is a piece's main photo, a 1080 x 1080 square (TikTok asks for square main photos), and `look-NN.jpg` is a lookbook photo at 1200 x 1600, cut from the full size shoot original. TikTok copies them when the spreadsheet is uploaded, so keep them while listings are being added. The website itself doesn't use them.

The website and TikTok sell from the same pieces, and neither sees the other's sales, so after every sale the other shop's count is lowered by hand:

- A TikTok sale: lower that piece's `stock` in `products.json` by the number sold. On GitHub, open `products.json`, press the pencil, change the number and press Commit changes; the site updates in a couple of minutes. Lower it by what sold, don't replace it with what's left: the site already subtracts its own orders from `stock`.
- A website sale (each one is in Stripe under Payments): in TikTok Seller Center, lower that piece's quantity for the chain length sold. If that length is already at 0 there, lower another length of the same piece, since stock is counted by piece, whatever the length.
- Pieces with only a few left can sell in both shops before the counts are updated, so do those first.
- `703f482c30ef315539b41f26e1fa5a23.txt` is the IndexNow key. It proves to Bing, and the other search engines that use IndexNow, that notices about new or changed pages come from this site, so keep it. To send a notice, POST `{"host":"metalmortuary.com","key":"703f482c30ef315539b41f26e1fa5a23","keyLocation":"https://metalmortuary.com/703f482c30ef315539b41f26e1fa5a23.txt","urlList":[...]}` as JSON to https://www.bing.com/indexnow. Google doesn't use IndexNow.

## Piece names

What each name is, in the order of `products.json`. Stripe orders show the name, so use this when you pack. The Crimson Drop Crucifix Necklace is one listing on the site with three sizes, and each size has its own name, so an order says which size to pack.

The names are plain English made from the words shoppers type into Google and Amazon, such as "crucifix necklace", "triple cross necklace", "spider choker necklace" and "heart dagger earrings", so they are easy to read, say and find. They say crucifix, not Jesus, out of respect for people who wear these pieces as part of their faith: you chose this on December 31, 2026, for the names and for the short line under each one. Keep that style for new pieces. The collections (Sanguis, Golgotha & Vigil and Trinity) kept their names.

| Name | What it is | `id` |
|---|---|---|
| Crimson Drop Crucifix Necklace Small | Crucifix necklace with a red drop, small size | `sanguis-petite` |
| Crimson Drop Crucifix Necklace Medium | Crucifix necklace with a red drop, medium size | `sanguis` |
| Crimson Drop Crucifix Necklace Large | Crucifix necklace with a red drop, large size | `sanguis-antique` |
| Silver Sunburst Crucifix Necklace | Crucifix necklace with two silver sunburst crosses | `golgotha-silver` |
| Black Sunburst Crucifix Necklace | Crucifix necklace with two black sunburst crosses | `golgotha-noir` |
| Pink Sunburst Crucifix Necklace | Crucifix necklace with two pink sunburst crosses | `golgotha-rust` |
| Red Sunburst Crucifix Necklace | Crucifix necklace with two red sunburst crosses | `golgotha-crimson` |
| Black Twin Cross Crucifix Necklace | Crucifix necklace with two black flared crosses | `vigil-noir` |
| Red Twin Cross Crucifix Necklace | Crucifix necklace with two red crosses | `vigil-crimson` |
| White Triple Cross Necklace | Three white crosses on a cable chain | `trinity-bone` |
| White Flared Triple Cross Necklace | Three white flared crosses on a knotted chain | `trinity-ivory` |
| Red Triple Cross Necklace | Three red crosses on a knotted chain | `trinity-crimson` |
| Black Triple Cross Necklace | Three black crosses on a round link chain | `trinity-noir` |
| Black Flared Triple Cross Necklace | Three black flared crosses on a knotted chain | `trinity-noir-flared` |
| Black and Red Triple Cross Necklace | Two black crosses and one red, on a knotted chain | `trinity-ember` |
| Three Blood Drop Crucifix Necklace | Large crucifix necklace with three red drops | `large-crucifix-three-red` |
| Red Teardrop Crucifix Necklace | Crucifix necklace with red glass drops along the chain | `jesus-red-drips` |
| Silver Trio Crucifix Necklace | Three black crosses on a cable chain | `silver-trio-crucifix` |
| Spider Choker Necklace | Spider pendant on a chunky chain | `spider-choker` |
| Large O Ring Skull Dagger Necklace | Large O ring necklace with a skull dagger | `o-ring-skull-dagger` |
| Large O Ring Crucifix Necklace | Large O ring necklace with a crucifix | `o-ring-silver-crucifix` |
| Chainmail O Ring Choker | Chainmail choker with O rings | `o-septum-chainmail-choker` |
| Anatomical Heart Necklace | Anatomical heart pendant on a curb chain | `human-heart` |
| Chain Wrapped Red Crucifix Necklace | Red crucifix wrapped in chain | `red-crucifix-chain-wrapped` |
| Chain Wrapped Black Crucifix Necklace | Black crucifix wrapped in chain | `black-crucifix-chain-wrapped` |
| Crimson Drop Crucifix Earrings | Crucifix earrings with a red drop | `red-jesus-earrings` |
| Red Drop Spider Earrings | Spider earrings with a red drop | `red-spider-earring` |
| Three Blood Drop Earrings | Earrings with three red drops | `three-red-drip-earrings` |
| Heart Dagger Earrings | Dagger and red heart earrings | `heart-knife-earring` |
| Silver Crucifix Earrings | Crucifix earrings hung between chains | `silver-jesus-earring` |

## Changing products

Everything about the pieces lives in `products.json`, one piece per line:

- `price`: the price in US dollars. You set these prices on December 28, 2026: $36, $40 and $44 for the Crimson Drop Crucifix Necklace sizes; $45 for the sunburst and twin cross crucifix necklaces, the Red Teardrop Crucifix Necklace and the Chainmail O Ring Choker; $40 for the Three Blood Drop Crucifix Necklace; $35 for the triple cross necklaces, the Silver Trio Crucifix and the Large O Ring Crucifix; $30 for the Spider Choker, Anatomical Heart and Chain Wrapped necklaces; $26 for most earrings, $15 for the Three Blood Drop Earrings and $9 for the Heart Dagger Earrings. The sold out Large O Ring Skull Dagger Necklace kept its $55.
- The shop's Sort menu lists the pieces in the order of `products.json` (Featured), by name, or by price, low to high. The price sort goes by the price on each card (for a piece in sizes, its cheapest size on sale), keeps pieces at the same price in the Featured order, and puts sold out pieces last.
- `stock`: how many you had when the shop opened. The site subtracts its own orders by itself, so you don't change this when something sells here. A sale on TikTok is the exception: lower `stock` by the number sold there (see "TikTok Shop" below). Customers only see how many are left once a piece is low: "Only 3 left" or fewer, in red. Above that, no number shows. The cut-off is `LOW` in `index.html`.
- A piece without a `stock` count is shown but not sold yet: its card says "Just added" and "Coming soon" under its price ("Price soon" if it has no `price` either), it has no Add to bag button, and checkout refuses it. To put one on sale, add its stock to its line, for example `"stock": 3, ` right after its price, such as `"price": 45, `, with the real number you have. `"stock": 0` shows the piece as sold out, which is how the Large O Ring Skull Dagger Necklace is set.
- `collection`: the collection it's listed under: `Sanguis`, `Golgotha & Vigil`, `Trinity`, `Chains & Chokers` or `Earrings`. The collection tiles and the collection links in the menu are the `cols` list in `index.html`.
- `name`: the piece's name. Stripe shows the name on its checkout page, on the receipt and in your Stripe orders (see "Piece names" below for what each one is). Keep names free of hyphens and dashes.
- `desc`: the short line under the name on the cards. It says plainly what the piece is, so customers can tell the pieces apart. Stripe's checkout page shows it under the name too.
- `about`: the piece's description, shown in its larger view. Leave it out to show `desc` there instead.
- `details`: the line under that in the larger view, about the chain, or for earrings "Sold as a pair, with stainless steel hooks". Leave it out to show "Stainless steel chain". `""` shows no line.
- `final`: `true` marks a piece as final sale. Its larger view and its line in the bag then say "Final sale". The five earrings are set this way. The FAQ and `terms.html` also say that earrings are final sale, so update them too if that changes.
- `lengths`: `false` for a piece that has no chain to size, which is how the 5 earrings are set. Every other piece asks for a chain length (see "Chain lengths" below).
- `alt`: describes the piece's photo for people using screen readers. Leave it out for the velvet bust wording ("Crimson Drop Crucifix Necklace Medium (crucifix necklace with a red drop) on a black velvet bust").
- `worn`: the piece's second photo. See "Photos of the pieces being worn" below.
- `moved`, near the top of `products.json`: a piece that turned out to be listed twice, with the `id` it is sold under now. On December 31, 2026 the Statement Crucifix Necklace (`large-red-jesus`) turned out to be the same necklace as the Three Blood Drop Crucifix Necklace, so it was folded into that listing and its stock added there (14 in all). Its old page leads to the Three Blood Drop Crucifix Necklace, a bag or checkout that still names it gets that necklace, and its sales count against it. Keep the line so old links keep working.
- `"best": true`: adds a Best seller badge. Only use it for pieces that really sell best.
- `"sold": true`: marks a piece sold out by hand, for example if one gets damaged.
- `pairs`: the two pieces, by `id`, suggested under "Pair it with", below the Add to bag button in this piece's larger view. Each is a piece in a matching color from another collection. If one of them is sold out or already in the bag, the site suggests another piece in stock, from a collection not shown yet where it can. The bag uses the same lists for its one suggestion, under "Complete the look": the first piece from the pairs of the pieces in the bag, starting with the one added last.

Shipping is set at the top of the file: `amount` is the flat charge per order and `countries` lists two-letter country codes (`"US"`). The amount, `8.17`, is Pirate Ship's national average for a USPS Ground Advantage package under 1 lb, from the USPS rates sheet linked on Pirate Ship's rates page (effective December 14, 2026). USPS changes its prices now and then, and a temporary increase ends January 17, 2027, so check that sheet again after that date. If the amount changes, also change the $8.17 in the FAQ in `index.html` and in `terms.html`. `freeFromPieces` gives free shipping to orders with at least that many pieces: `3` means 3 or more pieces ship free. It has to be a whole number from 2 up. To end free shipping, delete `"freeFromPieces": 3, ` from that line. See "Promotions" below.

Sales tax is the `automaticTax` setting at the top of the file. Leave it `false` until Stripe Tax is set up in Stripe (Settings, then Tax, with at least one registration), because checkout fails if it is on before that. Once it is `true`, Stripe adds sales tax on top of the prices and shipping, based on the customer's address, in the places you are registered.

`checkoutNote`, also at the top of the file, is a short line that Stripe's checkout page shows next to the Pay button. For now it says the order comes with a free random pair of earrings. To show no note, set it to `""`.

`promo`, also at the top of the file, is the promotion. See "Promotions" below.

`chainLengths`, also at the top of the file, is the chain lengths. See "Chain lengths" below.

### Chain lengths

`"chainLengths": {"options": [14, 15, 16], "customFrom": 14, "customTo": 20}` gives every necklace and choker a choice of 14, 15 or 16 inches, plus "Customize length", where the customer types a length from 14 to 20 inches, in whole or half inches. Change the numbers to change the choices. Delete `"customFrom": 14, "customTo": 20` for no custom lengths, or the whole line for no lengths at all.

- A necklace's card says "Choose length" instead of "Add to bag", and opens its larger view at the lengths. Add to bag there asks for a length first. The length picked last is picked again in the next larger view, so a customer buying several pieces in one length only picks it once.
- The bag lists each length on its own line ("16" chain", "Custom 17.5" chain"). Stock is counted by piece, whatever the length.
- On Stripe's checkout page, the receipt and the order in your Stripe Dashboard, the length is part of the piece's name: `Crimson Drop Crucifix Necklace Large, 16" chain`, or `Crimson Drop Crucifix Necklace Large, custom 17.5" chain` for a custom one. Read it there before you pack an order.
- The FAQ answer "How long are the chains?" is written from the same setting, and points to the length guide.
- On the "Chain length" line, a "Length guide" button opens a small chart under the lengths, of where 14, 15, 16, 18 and 20 inches usually sit, each with a drawing of the bust and the chain at that length, plus a tip on measuring with a string. Its words are in `index.html` (search for `zGuide`). They aren't written from `chainLengths`, so update them if the range of lengths changes.
- The price is the same for every length, custom ones included.

### Sizes

A piece that comes in several sizes is one listing on the site, with a size picker: the Crimson Drop Crucifix Necklace, in Small, Medium and Large. Each size is still its own line in `products.json`, with its own `id`, `stock`, `price` and photo (`images/<id>.webp`), so stock is counted by size, and a returned size goes back on sale by raising its own `stock`.

- `group`: the listing's name, the same on the line of each size (`"group": "Crimson Drop Crucifix Necklace"`). The listing shows where its first size is in `products.json`.
- `size`: the size's label on the picker ("Small"). The sizes show in the order of their lines.
- `name`: the size's own name ("Crimson Drop Crucifix Necklace Large"), shown in the bag, on Stripe's checkout page, on the receipt and in your Stripe orders: `Crimson Drop Crucifix Necklace Large, 16" chain`.
- `"groups"`, above `"products"`, gives the listing the line on its card (`desc`), its description in the larger view (`about`) and the size whose photo is on its card (`photo`, that size's `id`).
- `pairs`: the listing's "Pair it with" uses the pairs of the size whose photo is on its card, and the bag suggests from the pairs of the size in it.
- The card says "Choose size" and opens the larger view at the sizes. When the sizes cost different amounts, the card and the larger view show the lowest price of the sizes still on sale, after "From" ("From $36"). Picking a size shows its photo, price and stock. Add to bag asks for a size, then a chain length.
- A low size shows on the card: "Only 3 left in Medium". A sold out size stays on the picker, crossed out, and can't be picked. When every size is sold out, the listing says Sold out.
- To sell a size as a piece of its own again, delete its `group` and `size`, and give it its own `name`, `desc` and `about`.

Each piece's main photo is saved twice, named after its `id`: `images/<id>.webp` (720×960) for the site and `images/checkout/<id>.jpg` for Stripe's checkout page. The 15 pieces the shop opened with are on a black velvet bust, and each piece from the shoot has a close-up cropped from one of its shoot photos.

If you refund an order and the piece comes back to you, raise that piece's `stock` by the number returned so it goes back on sale.

## Photos of the pieces being worn

The photos from the shoot are in Dropbox, in "Final Product Photos", with one folder per piece. Each of those 16 pieces is listed in the shop with two photos: its close-up (see above) and one photo of it being worn, set by `worn`. All 58 photos are in the Lookbook.

Each photo is saved twice, cropped from 2:3 to 3:4: `images/worn/look-01.webp` at 1080×1440 for the large view and `images/worn/look-01-sm.webp` at 720×960 for the small tiles. The number was the photo's place in the gallery when it was added, and the table at the end of this section says which Dropbox folder and file each one came from. A few files in the folders are the same photo saved twice, so those photos are on the site once each.

- **On the body** (the homepage gallery, "Lookbook" in the menu): the `gallery` list at the bottom of `products.json`. Each entry has the `photo` name, `alt` (a short description of the photo for people using screen readers) and `piece`: the `id` of the piece in the photo. The photos of one piece share a tile, which shows the first of them with the piece's name and how many photos it has. The large view goes through all of a piece's photos and then on to the next piece, and its "See this piece" button opens the piece's listing. Keep each piece's photos together, in the order the tiles should appear. The first 16 tiles show (8 on phones) and the rest wait behind a "See all" button. To take a photo off the site, delete its line from the list (and the comma before it, if it was the last line). The section, and its Lookbook link in the menu, only show while the list has photos in it.
- **Photos without a piece**: an entry can have `collection` in place of `piece` (`Sanguis`, `Golgotha & Vigil`, `Trinity`, `Chains & Chokers` or `Earrings`), for example for a group photo. It gets a tile of its own, and its button goes to that collection. A photo with neither gets a tile of its own with a "Find your piece" button to the shop, or "See this piece" if a piece uses it as its `worn` photo.
- **The words**: the line under the "On the body" heading is the `gSub` line in `index.html`, and the line in the large view, "Part of the final collection. No restocks, ever.", is the `lClub` line.
- **Second photo on a piece**: `"worn": "look-01"` on a piece in `products.json`. Its card switches to that photo when someone hovers over it, and its larger view gets a thumbnail for it. Only use a photo that shows exactly that piece, chain included. The 15 pieces the shop opened with have none yet, because no shoot photo shows one of them exactly.

<details><summary>Which Dropbox file each photo came from</summary>

| Photo | Piece on the site | Folder in "Final Product Photos" | File |
|---|---|---|---|
| look-01 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 1 02 39 PM (2).jpg |
| look-02 | Large O Ring Skull Dagger Necklace | Large O ring Large clasps skull dagger | Photo Dec 20 2026, 1 02 39 PM (13).jpg |
| look-03 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 1 02 39 PM (10).jpg |
| look-04 | Three Blood Drop Crucifix Necklace | Large jesus red necklace | Photo Dec 20 2026, 2 10 09 PM (12).jpg |
| look-05 | Red Teardrop Crucifix Necklace | Jesus necklace red drips | Photo Dec 20 2026, 1 02 39 PM (5).jpg |
| look-06 | Chain Wrapped Red Crucifix Necklace | Red crucifix chain wrapped | Photo Dec 20 2026, 1 02 39 PM.jpg |
| look-07 | Red Teardrop Crucifix Necklace | Jesus necklace red drips | Photo Dec 20 2026, 2 10 09 PM (14).jpg |
| look-08 | Chainmail O Ring Choker | O septum chainmail choker | Photo Dec 20 2026, 2 10 09 PM (12) (1).jpg |
| look-09 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM (21) (1).jpg |
| look-10 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM (16) (1).jpg |
| look-11 | Large O Ring Crucifix Necklace | Large O ring Large clasp silver crucifix | Photo Dec 20 2026, 1 02 39 PM (20).jpg |
| look-12 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM (3).jpg |
| look-13 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 1 02 39 PM (1).jpg |
| look-14 | Chainmail O Ring Choker | O septum chainmail choker | Photo Dec 20 2026, 1 02 39 PM (15).jpg |
| look-15 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (5).jpg |
| look-16 | Red Drop Spider Earrings | Spider earring red | Photo Dec 20 2026, 1 02 39 PM (9).jpg |
| look-17 | Red Teardrop Crucifix Necklace | Jesus necklace red drips | Photo Dec 20 2026, 1 02 39 PM (7).jpg |
| look-18 | Three Blood Drop Crucifix Necklace | Large crucifix 3red | Photo Dec 20 2026, 2 10 09 PM (8).jpg |
| look-19 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 1 02 39 PM (4).jpg |
| look-20 | Chainmail O Ring Choker | O septum chainmail choker | Photo Dec 20 2026, 1 02 39 PM (12).jpg |
| look-21 | Red Teardrop Crucifix Necklace | Jesus necklace red drips | Photo Dec 20 2026, 2 10 09 PM (13).jpg |
| look-22 | Large O Ring Crucifix Necklace | Large O ring Large clasp silver crucifix | Photo Dec 20 2026, 2 10 09 PM (23).jpg |
| look-23 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (1).jpg (also saved as "Photo Dec 20 2026, 2 10 09 PM (4).jpg") |
| look-24 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM.jpg |
| look-25 | Heart Dagger Earrings | Heart knife earring | Photo Dec 20 2026, 1 02 39 PM (18).jpg |
| look-26 | Red Teardrop Crucifix Necklace | Jesus necklace red drips | Photo Dec 20 2026, 2 10 09 PM (16).jpg (also saved as "Photo Dec 20 2026, 2 10 09 PM (19).jpg") |
| look-27 | Chain Wrapped Black Crucifix Necklace | Black crucifix chain wrapped | Photo Dec 20 2026, 1 02 39 PM (11).jpg (also saved as "Photo Dec 20 2026, 2 10 09 PM (13) (1).jpg") |
| look-28 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 2 10 09 PM (18).jpg |
| look-29 | Three Blood Drop Crucifix Necklace and Red Drop Spider Earrings | Large jesus red necklace | Photo Dec 20 2026, 2 10 09 PM (10) (1).jpg (also saved as "Spider earring red/Photo Dec 20 2026, 2 10 09 PM (10) (1) (1).jpg") |
| look-30 | Large O Ring Skull Dagger Necklace | Large O ring Large clasps skull dagger | Photo Dec 20 2026, 1 02 39 PM (16).jpg |
| look-31 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (6).jpg |
| look-32 | Large O Ring Crucifix Necklace | Large O ring Large clasp silver crucifix | Photo Dec 20 2026, 2 10 09 PM (20).jpg |
| look-33 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 1 02 39 PM (14).jpg |
| look-34 | Chain Wrapped Red Crucifix Necklace | Red crucifix chain wrapped | Photo Dec 20 2026, 2 10 09 PM (1) (1).jpg |
| look-35 | Heart Dagger Earrings | Heart knife earring | Photo Dec 20 2026, 1 02 39 PM (19).jpg |
| look-36 | Crimson Drop Crucifix Earrings | Red jesus earrings | Photo Dec 20 2026, 1 02 39 PM (3).jpg |
| look-37 | Silver Crucifix Earrings | Jesus earring no red | Photo Dec 20 2026, 2 10 09 PM (15).jpg |
| look-38 | Red Drop Spider Earrings | Spider earring red | Photo Dec 20 2026, 2 10 09 PM (7).jpg |
| look-39 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 2 10 09 PM (17).jpg |
| look-40 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (9).jpg |
| look-41 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 1 02 39 PM (8).jpg |
| look-42 | Large O Ring Crucifix Necklace | Large O ring Large clasp silver crucifix | Photo Dec 20 2026, 2 10 09 PM (21).jpg |
| look-43 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 1 02 39 PM (3) (1).jpg |
| look-44 | Large O Ring Skull Dagger Necklace | Large O ring Large clasps skull dagger | Photo Dec 20 2026, 1 02 39 PM (14) (1).jpg (also saved as "Photo Dec 20 2026, 2 10 09 PM (11) (1).jpg") |
| look-45 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (11).jpg |
| look-46 | Heart Dagger Earrings | Heart knife earring | Photo Dec 20 2026, 2 10 09 PM (2).jpg |
| look-47 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 1 02 39 PM (11) (1).jpg |
| look-48 | Spider Choker Necklace | Spider choker | Photo Dec 20 2026, 2 10 09 PM (22).jpg |
| look-49 | Three Blood Drop Earrings | 3red drip earrings | Photo Dec 20 2026, 2 10 09 PM (15) (1).jpg |
| look-50 | Large O Ring Skull Dagger Necklace | Large O ring Large clasps skull dagger | Photo Dec 20 2026, 1 02 39 PM (20) (1).jpg |
| look-51 | Anatomical Heart Necklace | Human heart | Photo Dec 20 2026, 2 10 09 PM (10).jpg |
| look-52 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM (23) (1).jpg |
| look-53 | Red Drop Spider Earrings | Spider earring red | Photo Dec 20 2026, 2 10 09 PM (20) (1).jpg |
| look-54 | Crimson Drop Crucifix Earrings | Red jesus earrings | Photo Dec 20 2026, 1 02 39 PM (4) (1).jpg |
| look-55 | Crimson Drop Crucifix Earrings | Red jesus earrings | Photo Dec 20 2026, 2 10 09 PM (14) (1).jpg |
| look-56 | Chain Wrapped Black Crucifix Necklace | Black crucifix chain wrapped | Photo Dec 20 2026, 2 10 09 PM (17) (1).jpg |
| look-57 | Crimson Drop Crucifix Earrings | Red jesus earrings | Photo Dec 20 2026, 1 02 39 PM (1) (1).jpg |
| look-58 | Silver Trio Crucifix Necklace | Silver trio crucifix | Photo Dec 20 2026, 2 10 09 PM (19) (1).jpg |

look-08 and look-17 were first saved from "Photo Dec 20 2026, 1 02 39 PM (17).jpg" and "Photo Dec 20 2026, 1 02 39 PM (6).jpg", which have since been deleted from Dropbox. They were the same photos as the files listed above.

</details>

## Social media section

The "See it styled" section at the very top of the page, above "The final collection" banner, previews the shop's Instagram and TikTok. It shows the handle, an Instagram and a TikTok button, and six photos from the shoot (three on phones) that link to the Instagram profile; the last one says "More on Instagram". The links are the same ones as in the footer, so if a handle changes, change both.

The photos are small copies (360 by 480 pixels) in `images/social/` of lookbook photos look-06, look-04, look-03, look-15, look-25 and look-27. To show different ones, make copies of the same size from `images/worn/` and change the file names in the `social` section of `index.html`. They aren't real posts and show no likes or follower counts, so they never go out of date.

## Other pages and files

- `terms.html` and `privacy.html`: the terms of sale and the privacy policy. Change the "Last updated" date at the top whenever you edit one.
- `404.html`: shown for any address that doesn't exist on the site, such as a mistyped link.
- `images/logo.png`: the logo in the header of every page (the cross beside the name). `images/logo-stacked.png`: the cross above the name, in the footer.
- `favicon.ico`, `favicon-32.png`, `icon-192.png` and `apple-touch-icon.png`: the cross shown in browser tabs and on phone home screens.
- `images/share.jpg`: the picture shown when someone shares the shop's link.
- The full logo kit, with every logo in SVG, PDF, EPS, PNG and JPG, is a separate zip file and is not part of the site.

## How checkout works

- Customers fill a bag on the site and press Checkout. The bag is kept in their browser. A bag line is a piece's `id`, with `@` and the chain length for a necklace: `sanguis@16`.
- `worker.js` runs on Cloudflare as a Worker, with its settings in `wrangler.jsonc`. It checks stock and opens a Stripe Checkout page with the pieces (less any promotion), the $8.17 shipping (free for 3 or more pieces), a US shipping address form and the `checkoutNote` line. Cloudflare serves the page and photos by itself; the Worker makes the piece pages and `sitemap.xml`.
- Stock left is `stock` minus the pieces in paid and still-open checkouts. An unpaid checkout holds its pieces for about 30 minutes, then releases them.
- After paying, Stripe sends the customer back to the site, which shows a thank-you message and empties the bag.
- The old GitHub Pages address sends visitors on to the Cloudflare address.
- Without the checkout service, the site still shows every piece and price, and "Only 3 left" or fewer on pieces that are low, with "Online checkout opens soon".
- A piece missing its `price` or its `stock` isn't in `/api/stock`, and `worker.js` refuses a bag that has one, before anything is sent to Stripe. It also refuses a necklace with no length or a length outside `chainLengths`, and earrings with a length.
- `.assetsignore` lists the files Cloudflare keeps off the public site, such as `worker.js` and this README. If you add a private file, list it there too.

## Policies

`privacy.html` is the privacy policy and `terms.html` the terms of sale, linked from the footer. They repeat the shipping, returns and tax details from the FAQ in `index.html`, so if one of those changes, update all three and the "Last updated" dates.

## Free earrings with every order

Every order comes with a free random pair of earrings. The shop says so in six places: the top bar (the `ann` list in `index.html`), the black deals band near the top of the page while a deal is on (the `band` list in `drawText` in `index.html`), the bag (the line with `class="gift"` in `index.html`), the FAQ (the `faqs` list in `index.html`), the "Your order" section of `terms.html`, and Stripe's checkout page, next to the Pay button (`checkoutNote` in `products.json`). To end the offer, remove it from all six (set `checkoutNote` to `""`), and update the "Last updated" date in `terms.html`. Stripe shows the note while customers pay, but the earrings don't appear in your Stripe orders or on receipts, so remember to pack a random pair with each order.

## Promotions

The promotion is the `promo` setting at the top of `products.json`. `{"percentOff": 30}` means buy 1, get 1 30% off: in every pair of pieces in a bag, the lower priced one is 30% off (the pieces are lined up from the highest price down, and every second one is discounted). Change the number to change the discount, for example `50` for buy 1, get 1 half price. To end the promotion, delete the `promo` line.

While it's on, the site shows it in the top bar, in the black deals band under the red "Last chance" band, in the box under the Add to bag button and in the FAQ. The bag has a progress bar toward the deals and says what the next piece gets, shows a red "Save" tag with the old subtotal struck through, and its "Complete the look" piece, when adding it would make a new pair, shows its price struck through and what adding it really costs. The discount comes off the lower priced piece of each pair, so with a $35 necklace in the bag, a suggested $45 necklace shows "$45" struck through and "$34.50": the bag goes from $35 to $69.50 ($45 plus $35 less 30%). For a piece in sizes, it uses the cheapest size, after "From" when the sizes cost different amounts. At checkout, `worker.js` gives each discounted piece its own line at the lower price, named for example "Crimson Drop Crucifix Necklace Medium, 16" chain (30% off)", so Stripe's page and the receipt show the discount. Sales tax is worked out on the lower price. `index.html` and `worker.js` work out the discount the same way, so change both if the rule itself ever changes.

The terms of sale describe promotions in general, so they don't need changing when the promotion does. If someone returns some of the pieces from an order that got the promotion, refund the difference between what they paid for the pieces and what the pieces they keep cost with the promotion. For two $45 pieces with one returned, that's $31.50. For a $45 necklace and $26 earrings (paid $45 + $18.20 = $63.20), a returned necklace is refunded $37.20, since the earrings kept cost their full $26. Earrings are final sale, so they can't be returned.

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
