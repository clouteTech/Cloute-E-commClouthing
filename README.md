# CLOUTE E-Commerce

Angular 21 storefront (CLOUTE Technology) with standalone components, Signals, Tailwind CSS 4 and three switchable colour themes.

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

To create the administrator, copy `server/.env.example` to `server/.env`, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (8+ characters), then run `npm start` again. Sign in with that email and open `/admin`.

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

| Path | Contents |
|---|---|
| `src/` | Angular 21 storefront and admin console |
| `server/src/` | Node HTTP API: sign-in, delivery, addresses, orders, wishlist, admin |
| `server/migrations/` | SQL schema, applied automatically |
| `server/config/delivery.json` | Distance slabs, charges, days, blocked pincodes |
| `server/data/` | Pincode coordinates, product prices, and the database file |
| `server/.env.example` | All settings |

After changing products or prices in `src/app/core/data/`, run `npm run sync:catalogue` and restart the server.

## Delivery rules

Distance = straight line from `WAREHOUSE_PINCODE` (default 560001) to the customer's pincode, x `ROAD_FACTOR` (1.3).
It is an **estimate**, not a routed road distance.

| Distance | Charge | Days |
|---|---|---|
| up to 25 km | ₹40 | 1 |
| up to 150 km | ₹60 | 2 |
| up to 500 km | ₹90 | 3 |
| up to 1200 km | ₹130 | 4 |
| up to 2000 km | ₹180 | 5 |
| up to 2500 km | ₹230 | 7 |
| beyond, Andaman & Nicobar, Lakshadweep | not available | |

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

## Logo

`public/assets/images/logo/cloute-technologies.png` (233x45) and `cloute-mark.png`. Replace with higher-resolution originals if available, keeping the file names.

## Themes

| Theme | id | Primary |
|---|---|---|
| Ocean Teal | `ocean` | `#004F59` |
| Forest Green | `forest` | `#174D3B` |
| Warm Earth Brown | `earth` | `#583722` |

How it works:

1. `src/themes.css` defines one block of CSS variables per theme, selected by `<html data-theme="...">`.
2. `src/styles.css` maps those variables to Tailwind tokens with `@theme inline`, giving classes such as `bg-primary` and `text-ink`.
3. `ThemeService` holds a `selectedTheme` signal. An `effect()` writes the attribute and saves the choice in `localStorage` (`cloute.theme`).
4. A short script in `src/index.html` applies the saved theme before Angular starts, so there is no colour flash on refresh.

Switch themes with the palette icon in the header.

There is one set of templates. To add a theme, add a CSS block, extend `ThemeId`, add it to `themeList`, and allow its id in `ThemeService.restore()` and the `index.html` script.

Tailwind 4 is configured in CSS, so there is no `tailwind.config.js`. The PostCSS plugin is set in `.postcssrc.json`.

## Asset credits

| Files | Source | Licence |
|---|---|---|
| `lipstick`, `makeup-palette`, `teddy-bear`, `ceramic-vase`, `football`, `tea-set`, `ceramic-bowl`, `hero-kitchen`, `hero-cosy-home` | [yavuzceliker/sample-images](https://github.com/yavuzceliker/sample-images), originally Pixabay, modified | [Pixabay Content License](https://pixabay.com/service/license-summary/) |
| Six trending product photos, `promo-home`, `hero-living-room` | Supplied by the project owner, upscaled | Not established |
| Other photos, Adidas/Puma/Lenovo marks | Extracted from the supplied design | Not established; see above |
| Nike, Samsung, Sony SVGs | [Simple Icons](https://simpleicons.org) | CC0 1.0 (trademarks excluded) |
| Social icons | Drawn for this project | |
| Fonts: Inter, Playfair Display | Fontsource | SIL OFL 1.1 |
| UI icons | [Lucide](https://lucide.dev) (`@lucide/angular`) | ISC |

Licence texts are in `public/assets/licenses/`.
| Pincode coordinates and place names | npm packages `pincode-lat-long` 1.0.3 and `india-post-pincode` 1.0.0 (data only) | ISC / MIT, see `server/data/PINCODES-LICENSE.txt` |

Licence texts are in `public/assets/licenses/`.

## Admin console

Sign in as the administrator, then open `/admin`. The code is in `src/app/features/admin/` and is lazy-loaded.

| Route | Page | Data source |
|---|---|---|
| `/admin` | Dashboard, Chart View | `AnalyticsStore` |
| `/admin/graph` | Dashboard, Graph View | `AnalyticsStore` |
| `/admin/orders`, `/payments`, `/reports`, `/customers` | Orders and sales in the selected date range | `AnalyticsStore` |
| `/admin/products` | Best sellers and catalogue | `AnalyticsStore`, `ProductService` |
| `/admin/inventory`, `/admin/categories` | Catalogue | `ProductService` |
| `/admin/users` (+ `/new`, `/:id`, `/:id/edit`) | List, add, profile, edit, delete | `UserStore`: sample seed, saved in `localStorage` |
| `/admin/roles` (+ `/new`, `/:id`, `/:id/edit`) | List, two-step add, view, edit, delete | `RoleStore`: sample seed, saved in `localStorage` |
| `/admin/settings` | Theme selector | `ThemeService` |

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
- Some text is sample content that disagrees (30-day vs 7-day returns). Confirm the policy.

