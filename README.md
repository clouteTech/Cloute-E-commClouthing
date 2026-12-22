# CLOUTE: Women's Fashion & Jewellery Store

Angular 21 storefront with standalone components, Signals and Tailwind CSS 4, plus a dependency-free Node 22 API with SQLite. The store sells women's fashion and jewellery in six categories only: **Dresses & Gowns, Sarees, Kurtas & Kurta Sets, Winter Wear, Casual Outfits, Women's Jewellery**. The default look is the Rose Gold theme (white, cream, blush pink, rose gold, black, subtle gold).

## What the store has

| Area                     | Details                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
<<<<<<< HEAD
| Header                   | Dark green, one row: logo, Home, Shop, Collections (dropdown with the six collections, New Arrivals and View All Collections), About, Contact, search, Wishlist, Cart, Login/Account. Mobile menu included.                                                                                                              |
| Home                     | Hero ("Elegance Begins With You"), six photo category cards, Treading Products, New Arrivals, offers, benefits.                                                                                                                                                                                  |
| Listing pages            | `/shop`, `/collections`, `/collections/:id`, `/new-arrivals`: search, category chips, price, size, colour, jewellery type, discount and rating filters; sort by featured, popularity, new arrivals, price, discount, rating. 4 / 3 / 2 columns.                                                                   |
| Product page             | Gallery with hover zoom, colour, XS-XXL sizes (one-size for sarees, none for jewellery), size guide, quantity, Add to Cart, Buy Now, Wishlist, PIN-code check, fabric/material details, 5-day return and exchange info, reviews, related products. Quick View on every card.                     |
| Cart / checkout / orders | Size and colour for clothing, colour for jewellery, images, quantity, remove, totals, stock checks.                                                                                                                                                                                              |
| Admin                    | `/admin/products`: add, edit and delete products, upload photos, price, discount (original price), stock, sizes, colours, flags. `/admin/inventory` shows stock; `/admin/collections` shows the six collections with counts. Orders, returns, customers and the rest of the console are unchanged. |
=======
| Header                   | Dark green, one row: logo, Home, Shop, Categories (dropdown with the six categories and New Arrivals), About, Contact, search, Wishlist, Cart, Login/Account. Mobile menu included.                                                                                                              |
| Home                     | Hero ("Elegance Begins With You"), six photo category cards, Treading Products, New Arrivals, offers, benefits.                                                                                                                                                                                  |
| Listing pages            | `/shop`, `/shop/:category`, `/new-arrivals`: search, category chips, price, size, colour, jewellery type, discount and rating filters; sort by featured, popularity, new arrivals, price, discount, rating. 4 / 3 / 2 columns.                                                                   |
| Product page             | Gallery with hover zoom, colour, XS-XXL sizes (one-size for sarees, none for jewellery), size guide, quantity, Add to Cart, Buy Now, Wishlist, PIN-code check, fabric/material details, 5-day return and exchange info, reviews, related products. Quick View on every card.                     |
| Cart / checkout / orders | Size and colour for clothing, colour for jewellery, images, quantity, remove, totals, stock checks.                                                                                                                                                                                              |
| Admin                    | `/admin/products`: add, edit and delete products, upload photos, price, discount (original price), stock, sizes, colours, flags. `/admin/inventory` shows stock; `/admin/categories` shows the six categories with counts. Orders, returns, customers and the rest of the console are unchanged. |
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

### Photos and sample data

- The 39 product photos supplied for this project are in `public/assets/images/fashion/`: 5 dresses and gowns, 7 sarees, 7 kurta sets, 8 winter wear, 7 casual outfits and 5 jewellery items. Extra gallery images ("Upper detail", "Lower detail", jewellery close-ups) are **crops of the same photos**. Four low-resolution photos (the blue gown, sky-blue saree, teal saree and flared-sleeve top) have a single image and look soft when enlarged: replace them with higher-resolution photos in Admin > Products. No placeholder or AI images are used. Some supplied photos carry a retailer's watermark or logo; confirm you hold the rights to every photo before publishing.
- **Ratings, review counts, review quotes, specifications and size-guide measurements are SAMPLE values.** Replace them with real ones (reviews/ratings live in `src/app/core/data/products.data.ts` and `product-details.data.ts`; the size chart is `core/data/size-guide.data.ts`).
- To add more products, use **Admin > Products > Add product** and upload photos there. Products added in the admin are stored in the database; the built-in 39 are seeded into it on first start.
- The six categories are fixed in code (`src/app/core/data/categories.data.ts`, `server/src/categories.js`). The admin cannot add or rename categories.
- No contact e-mail or phone number is configured, so none is shown. Set `COMPANY_EMAIL` and `COMPANY_PHONE` in `server/.env` for invoices.

<<<<<<< HEAD
## Frontend-only demo mode (current default)

The storefront runs without the backend. Nothing is sent to a server: products come from `src/app/core/data`, and accounts, wishlist, addresses and orders are kept in this browser's `localStorage` (`cloute.demo.db`).

```bash
npm ci
npm run start:web     # http://localhost:4200
```

- **Demo OTP: `123456`.** No SMS is sent and the mobile number is not really verified.
- Guest checkout: Cart > Proceed to Checkout > mobile number > OTP > payment > Place Order. No email or password.
- Register or log in with **mobile + OTP**, or with **email + password**.
- No payment is taken and no order is shipped. Delivery is demo pricing: Rs 60, free from Rs 500, 3 days.
- Returns and the admin console need the backend and are not available in this mode.
- Invoices: saved with each order in `cloute.demo.db` when it is placed; older orders get one the first time it is opened. No GST is split out in the demo.
- Accounts created earlier in the backend database do not exist in demo mode: register again.
- To go back to the backend, set `DEMO_MODE = false` in `src/app/core/demo/demo-mode.ts`. Mobile OTP login and guest checkout then turn off (checkout asks for a login), and the backend still requires an email and password to register, so the mobile sign-up needs a server endpoint first.

The sections below describe the full setup with the backend.

=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
## Requirements

- Node.js **22.13 or newer** (the backend uses Node's built-in SQLite)
- npm 10+ (only needed to develop or rebuild the storefront)

No database server is needed, and the backend has no npm packages to install.

## Run it

In the project folder:

```bash
npm ci        # first time only
npm start     # starts the API (:3000) and the website (:4200) together
```

Open http://localhost:4200. Press Ctrl+C to stop both.

**Administrator.** `server/.env` is included with a local admin: `admin@cloute.com` / `Admin@12345` (change both in `server/.env`). Every time the server starts it creates that administrator, or resets its password to the one in `.env`, so after editing `.env` just restart `npm start` in `server/`. Sign in at `/login`, then open `/admin`. Use a separate browser window (or Incognito) for the admin, because customer and admin share one sign-in per browser profile.

The database (`server/data/cloute.db`) is created on first start. Customers register from the site.

### Without installing anything

The ZIP includes a built storefront in `dist/`. Run `npm start` inside `server/` and open http://localhost:3000.

### Other commands

```bash
npm run server      # API only
npm run start:web   # website only
npm run build       # rebuild dist/cloute-ecommerce/browser
npm test            # backend tests with two customers and an admin
```

Restart the server after a rebuild. Database commands, from `server/`: `npm run migrate`, `npm run create-admin`.

## Project layout

| Path                                                | Contents                                                                      |
| --------------------------------------------------- | ----------------------------------------------------------------------------- |
| `src/`                                              | Angular 21 storefront and admin console                                       |
| `server/src/`                                       | Node HTTP API: sign-in, delivery, addresses, orders, wishlist, admin          |
| `server/migrations/`                                | SQL schema, applied automatically (`003_returns.sql` adds returns)            |
| `src/app/features/returns/`                         | Customer return, refund and exchange pages                                    |
| `src/app/features/admin/pages/returns.component.ts` | Admin Return & Refund Management                                              |
| `server/config/delivery.json`                       | Distance slabs, charges, days, blocked pincodes                               |
| `server/data/`                                      | Pincode coordinates, seed catalogue (`catalogue.json`), and the database file |
| `server/.env.example`                               | All settings                                                                  |

After changing the built-in products in `src/app/core/data/`, run `npm run sync:catalogue`. Seeding only adds products that are missing from the database, so to change an existing product use the admin page. Stock is kept in the database (new products start at 50 units).

## Returns, refunds and exchanges

A 5-day return, refund and exchange system for customers, with a management section and notifications for administrators. It uses the real backend and database (migration `003_returns.sql`, applied automatically on start); nothing is stored in localStorage or faked.

### Customer

| Where                      | What                                                                                                                                                                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/orders`                  | Each delivered order shows the days left in its return window and a **Return / Exchange** button. After a request it shows the request status and **View Return Status**, **Track Refund** or **Track Exchange**. After the window it shows **Return Period Expired**. Nothing is offered for cancelled or undelivered orders. |
| `/my-returns/new/:orderId` | Request form: choose the item, **Return & refund** or **Exchange**, reason, description, up to 3 photos (resized in the browser), and for exchanges the replacement size/colour (unavailable ones are disabled).                                                                                                               |
| `/my-returns`              | All the customer's requests and notifications.                                                                                                                                                                                                                                                                                 |
| `/my-returns/:id`          | Status, refund or exchange details and a progress timeline. Refreshes itself every 30 seconds.                                                                                                                                                                                                                                 |
| Track Order page           | Same buttons as My Orders (replaces the old one-line return form).                                                                                                                                                                                                                                                             |

Rules, enforced by the server (`server/src/returns.js`):

- The window is **5 days from the delivery date**, not the order date. The store has no courier feed, so the delivery date is the order date plus the quoted delivery days, in IST, exactly as the order status already works. The last day to request is delivery day + 5.
- Only delivered, uncancelled orders. One request per order item (a rejected request is final and cannot be re-filed).
- The refund amount is the item's line total, calculated on the server. Delivery charges are not refunded. A browser-supplied amount or customer ID is ignored.
- Exchange sizes/colours must be listed for the product. A variant can be marked out of stock by adding `"unavailable": ["UK 10"]` to the product in `server/data/catalogue.json`. (`npm run sync:catalogue` regenerates the file and would drop that field.)

Statuses

- Return and refund: Refund Requested, Return Approved, Product Pickup Scheduled, Product Received, Refund Processing, Refund Completed, or Refund Rejected.
- Exchange: Exchange Requested, Exchange Approved, Pickup Scheduled, Product Received, Replacement Processing, Replacement Shipped, Exchange Completed, or Exchange Rejected.

Steps move forward one at a time. Rejection is possible until the product is received. Finished requests are closed.

### Administrator: `/admin/returns`

- Summary cards (click one to filter), a search by order ID, request ID, customer name or email, filters for type, status and date range, and server-side pagination.
- **Request type "Refund"** lists returns that have reached the money stage (Product Received, Refund Processing, Refund Completed). There is no separate refund request: a return carries its refund.
- Request details: customer, order, product and photo, delivery date, deadline and whether the request was inside the window, reason, description, uploaded photos, refund amount and method, exchange variant, status and the full history (who changed what and when).
- Actions: Approve / Reject (reason required, shown to the customer), Approve Refund, Process Refund, Approve Exchange, Mark as … and an Update status selector. Every change is saved with the administrator's name and a timestamp and creates a notification for the customer.
- **Refund Completed needs a refund reference (UTR / transaction ID).** No payment gateway is connected, so _Process Refund_ is the administrator's confirmation that the money was paid out; the system does not move money.
- Notifications: a new request adds a notification to the bell in the admin top bar (unread count, latest requests, click to open and mark as read), a pending badge on the sidebar link and the dashboard cards. The admin console polls every 30 seconds.

### Notifications and email

Customers see in-app notifications (a toast when one arrives, a count in My Account, and the list on `/my-returns`). **No email is sent**: the backend has no mail transport. Sending mail would need an SMTP/provider setting and a call next to `notify(...)` in `server/src/routes/returns.js`.

### API

Customer (any signed-in user; every query is limited to the signed-in user, and another customer's order or request answers 404):

| Method and path                                                                                  | Purpose                                                      |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `GET /api/orders/:id/return-eligibility`                                                         | Window, days left and per-item options                       |
| `POST /api/returns`                                                                              | Create a return or exchange request                          |
| `GET /api/returns`, `GET /api/returns/:id`                                                       | Own requests (with history)                                  |
| `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all` | Own notifications (administrators get the shared admin feed) |

Administrator only (403 for customers, 401 when signed out):

| Method and path                                              | Purpose                                                              |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| `GET /api/admin/returns/summary`                             | Dashboard counts                                                     |
| `GET /api/admin/returns?q&type&status&from&to&page&pageSize` | List (status accepts `pending`, `approved`, `rejected`, `completed`) |
| `GET /api/admin/returns/:id`                                 | Details and history                                                  |
| `POST /api/admin/returns/:id/approve`, `/reject`, `/status`  | Actions                                                              |

The old `POST /api/orders/:id/return` endpoint was removed; it is replaced by `POST /api/returns`. Old requests saved in `orders.return_json` stay in the database but are not shown.

### Limits to know about

- Admin notifications are shared: marking one read marks it read for every administrator.
- There is no payment gateway, as described above. Stock is tracked per product (not per size).
- Photos are stored in the database as small JPEG data URLs, like profile photos. That is fine for this size of store; move them to file storage if volume grows.
- Status changes reach the customer within about 45 seconds (or immediately on opening the page).

## Delivery rules

Distance = straight line from `WAREHOUSE_PINCODE` (default 560001) to the customer's pincode, x `ROAD_FACTOR` (1.3).
It is an **estimate**, not a routed road distance.

| Distance                               | Charge        | Days |
| -------------------------------------- | ------------- | ---- |
| up to 25 km                            | ₹40           | 1    |
| up to 150 km                           | ₹60           | 2    |
| up to 500 km                           | ₹90           | 3    |
| up to 1200 km                          | ₹130          | 4    |
| up to 2000 km                          | ₹180          | 5    |
| up to 2500 km                          | ₹230          | 7    |
| beyond, Andaman & Nicobar, Lakshadweep | not available |      |

Orders of ₹500 or more are free within 150 km. These are starting values: change them to your real rates.

## Sign-in and data

- Passwords are hashed with scrypt. Sessions last 8 hours; only a hash of each token is stored, and logout deletes it.
- Every address, order and wishlist query is filtered by the signed-in user's id. Prices are calculated on the server.
- The bag is emptied on logout, session expiry or a change of user. A guest's bag is kept when they log in.
- `/admin` and `/api/admin/*` need the administrator role.

## Order date changes

Admin > Orders > open an order > **Change order date**. A reason is required, and every change is recorded.
The date cannot be in the future, more than 365 days before the order was placed, after a return request,
or changed on a cancelled order. Tracking status and estimated delivery are worked out from this date, so they move with it.
The admin lists follow the date range picker: widen it if an order moves to an earlier month.

## Invoices

Every order gets an invoice (`INV-<year>-<4 digits>`, e.g. `INV-2026-0001`) when it is placed. The number is unique (database constraint) and the figures are frozen when it is issued. Orders placed before this feature are invoiced the first time they are opened. Cancelled orders keep an existing invoice, marked Cancelled.

| Where                                                          | What                                                                                                |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `/orders`                                                      | View Invoice and Download Invoice for each order that is not cancelled                              |
| `/invoice/:orderId`                                            | Invoice preview, Print, Download Invoice PDF (customers see only their own; administrators see any) |
| Admin > Orders                                                 | Invoice number column; the order dialog shows number, generation date, View and Download            |
| `GET /api/orders/:id/invoice`                                  | The signed-in customer's invoice (404 for anyone else's order)                                      |
| `GET /api/admin/orders/:id/invoice`, `GET /api/admin/invoices` | Administrator only                                                                                  |

**GST.** Prices in the store already include GST, so the invoice takes the tax out of the price (taxable value = price / (1 + rate)); the grand total always equals what the customer was charged. Delivery charges are treated the same way. If the delivery state is the company's state (`company.state` in `server/config/invoice.json`, Karnataka) the tax is split into CGST and SGST; otherwise it is IGST. Rates come from `server/config/invoice.json`: `defaultRate` (18), optional `categoryRates` and `productRates`, and `shippingRate`. **Confirm these rates with your accountant**; the store had no tax configuration before. Set `COMPANY_GSTIN`, `COMPANY_ADDRESS`, `COMPANY_PINCODE`, `COMPANY_EMAIL` and `COMPANY_PHONE` in `server/.env` to print them on every invoice.

The PDF is built in the browser with `jspdf` and `jspdf-autotable`, loaded only when a PDF is requested. It embeds a subset of Carlito (SIL OFL, `public/assets/fonts/INVOICE-FONTS-OFL.txt`) so the rupee sign prints.

## Logo

`public/assets/images/logo/cloute-technologies.png` (233x45) and `cloute-mark.png`. Replace with higher-resolution originals if available, keeping the file names.

## Themes

| Theme               | id       | Primary   |
| ------------------- | -------- | --------- |
| Rose Gold (default) | `rose`   | `#a65d68` |
| Ocean Teal          | `ocean`  | `#004F59` |
| Forest Green        | `forest` | `#174D3B` |
| Warm Earth Brown    | `earth`  | `#583722` |

How it works:

1. `src/themes.css` defines one block of CSS variables per theme, selected by `<html data-theme="...">`.
2. `src/styles.css` maps those variables to Tailwind tokens with `@theme inline`, giving classes such as `bg-primary` and `text-ink`.
3. `ThemeService` holds a `selectedTheme` signal. An `effect()` writes the attribute and saves the choice in `localStorage` (`cloute.theme.v2`).
4. A short script in `src/index.html` applies the saved theme before Angular starts, so there is no colour flash on refresh.

Switch themes with the palette icon in the header.

There is one set of templates. To add a theme, add a CSS block, extend `ThemeId`, add it to `themeList`, and allow its id in `ThemeService.restore()` and the `index.html` script.

Tailwind 4 is configured in CSS, so there is no `tailwind.config.js`. The PostCSS plugin is set in `.postcssrc.json`.

## Asset credits

| Files                            | Source                                                        | Licence                                       |
| -------------------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| `public/assets/images/fashion/*` | Photographs supplied by the project owner (and crops of them) | Confirm you hold the rights before publishing |
| Social icons                     | Drawn for this project                                        |                                               |
| Fonts: Inter, Playfair Display   | Fontsource                                                    | SIL OFL 1.1                                   |
| UI icons                         | [Lucide](https://lucide.dev) (`@lucide/angular`)              | ISC                                           |

Licence texts are in `public/assets/licenses/`.
| Pincode coordinates and place names | npm packages `pincode-lat-long` 1.0.3 and `india-post-pincode` 1.0.0 (data only) | ISC / MIT, see `server/data/PINCODES-LICENSE.txt` |

Licence texts are in `public/assets/licenses/`.

## Admin console

Sign in as the administrator, then open `/admin`. The code is in `src/app/features/admin/` and is lazy-loaded.

| Route                                                  | Page                                        | Data source                                       |
| ------------------------------------------------------ | ------------------------------------------- | ------------------------------------------------- |
| `/admin`                                               | Dashboard, Chart View                       | `AnalyticsStore`                                  |
| `/admin/graph`                                         | Dashboard, Graph View                       | `AnalyticsStore`                                  |
| `/admin/orders`, `/payments`, `/reports`, `/customers` | Orders and sales in the selected date range | `AnalyticsStore`                                  |
| `/admin/products`                                      | Add, edit, delete products                  | `ProductService` and `/api/admin/products`        |
| `/admin/inventory`, `/admin/categories`                | Stock, category counts                      | `ProductService`                                  |
| `/admin/users` (+ `/new`, `/:id`, `/:id/edit`)         | List, add, profile, edit, delete            | `UserStore`: sample seed, saved in `localStorage` |
| `/admin/roles` (+ `/new`, `/:id`, `/:id/edit`)         | List, two-step add, view, edit, delete      | `RoleStore`: sample seed, saved in `localStorage` |
| `/admin/settings`                                      | Theme selector                              | `ThemeService`                                    |

### Data

The console shows **real store orders** from the server. The **Store data / Sample data** button switches to generated sample figures for trying out charts.

Both produce the same `DailyRecord[]` (`analytics/analytics.models.ts`), and every card and chart is an aggregate of it. To connect an API, replace the `days` computed in `analytics/analytics.store.ts` with the response. Cancelled orders are counted as orders but not as revenue.

The period tabs also set a suitable date range: Daily shows one month, Weekly 12 weeks, Monthly one year, Yearly all data. The date picker can then narrow it.

Charts are SVG/HTML components in `charts/`, with no chart library. They support mouse, touch and arrow keys.

**Themes:** the console uses the store palettes, with its own sidebar, page and chart colours at the end of `src/themes.css`.

## Known limitations

- No payment gateway or courier is connected: orders are demo orders and tracking advances by date.
- Accounts, orders, addresses and wishlists saved by the earlier browser-only version are not imported (they could not be safely assigned to a user). Register again.
- Admin **User management** and **Role management** still use sample data in the browser; they do not manage real accounts.
- No password reset or email verification. Changing the login email is not supported.
- Before putting it online: serve it over HTTPS behind a reverse proxy and back up the database file. The login rate limit is per server process.
- The return window is 5 days everywhere in the storefront (`RETURN_WINDOW_DAYS` in `server/src/returns.js`). Confirm the policy.
- The admin dashboard's **Sample data** mode uses made-up fashion product names and figures.
