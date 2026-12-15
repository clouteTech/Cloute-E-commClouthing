# CLOUTE E-Commerce

Angular 21 storefront (CLOUTE Technology) with standalone components, Signals, Tailwind CSS 4 and three switchable colour themes.

## Requirements

- Node.js 20.19+, 22.12+ or 24+
- npm 10+

## Install and run

```bash
npm install
npm start          # development server on http://localhost:4200
npm run build      # production build in dist/cloute-ecommerce/browser
```

When hosting the build, configure the server to return `index.html` for unknown paths so routes such as `/shop` survive a refresh.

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

## State

| Service | Signals | Computed |
|---|---|---|
| `ThemeService` | `selectedTheme`, `themeList` | `currentTheme` |
| `ProductService` | `products`, `categories`, `searchTerm`, `activeCategory` | `trending`, `filteredProducts` |
| `CartService` | `items` (saved as `cloute.cart`) | `lines`, `totalQuantity`, `totalAmount`, `summary` |
| `OrderService` | `orders`, `addresses` (saved in this browser) | |
| `WishlistService` | `ids` (saved as `cloute.wishlist`) | `products`, `count` |
| `NavigationService` | `mobileMenuOpen` | `activePath` |

## Structure

```
public/assets/   images, icons, fonts, licenses
src/app/
  core/          data, models, services, utils
  shared/        header, footer, navbar, search, product-card, quantity-selector, price-summary, toast
  features/      home, shop, categories, product-details, added-to-cart, shopping-bag, checkout,
                 order-confirmation, orders, order-tracking, wishlist, account, about, contact, info
```

## Connecting a REST API

Mock data is in `src/app/core/data/`. In `ProductService`, replace the `products` signal with an `httpResource` and add `provideHttpClient()` to `app.config.ts`.

## Shopping flow

`/shop` → `/product/:id` → `/added-to-cart` → `/cart` → `/checkout` → `/order-confirmation/:id` → `/orders` → `/track-order/:id`

Also: `/wishlist` (with Move to Cart), `/help`, `/returns`, `/shipping`, `/privacy`.

- Specifications, sizes, colours and gallery images: `src/app/core/data/product-details.data.ts`
- Delivery fee and free-delivery limit: `src/app/core/utils/pricing.ts`
- Demo tracking stages: `src/app/core/utils/order-status.ts`
- Saved in this browser: `cloute.cart`, `cloute.wishlist`, `cloute.orders`, `cloute.addresses`, `cloute.theme`.

## Demo limits

No payment gateway, courier, sign-in or contact-form delivery is connected. Orders are demo orders and tracking stages advance by date. Addresses, reviews, specifications and delivery dates are sample values.

## Before going live

- **Images from the design:** the logo, headphones promo banner, headphones product and the Adidas, Puma and Lenovo marks were cut from the supplied design screenshots and enlarged with an ESRGAN upscaler. The screenshots are only about 430 px wide, so these look soft. Replace them with the original files, keeping the same file names. Confirm you have the right to publish them.
- **Logo:** `public/assets/images/logo/cloute-logo.png` and `public/favicon.png`. Use the official CLOUTE artwork here.
- **Brand logos:** Nike, Adidas, Puma, Samsung, Lenovo and Sony are trademarks of their owners. Show them only if you are authorised to.
- **Content:** prices, ratings, review counts, policy text and offers are sample values. Prices are in INR, but the home page benefit still says "$50" and "30-day returns" as in the design, while the cart uses ₹500 and product pages say 7-day returns. Align these.

## Asset credits

| Files | Source | Licence |
|---|---|---|
| `lipstick`, `makeup-palette`, `teddy-bear`, `ceramic-vase`, `football`, `tea-set`, `ceramic-bowl`, `hero-kitchen`, `hero-cosy-home` | [yavuzceliker/sample-images](https://github.com/yavuzceliker/sample-images), originally Pixabay, modified | [Pixabay Content License](https://pixabay.com/service/license-summary/) |
| Six trending product photos, `promo-home`, `hero-living-room` | Supplied by the project owner, upscaled | Not established |
| Other photos, logo, Adidas/Puma/Lenovo marks | Extracted from the supplied design | Not established; see above |
| Nike, Samsung, Sony SVGs | [Simple Icons](https://simpleicons.org) | CC0 1.0 (trademarks excluded) |
| Social icons | Drawn for this project | |
| Fonts: Inter, Playfair Display | Fontsource | SIL OFL 1.1 |
| UI icons | [Lucide](https://lucide.dev) (`@lucide/angular`) | ISC |

Licence texts are in `public/assets/licenses/`.

## Admin console

Open `http://localhost:4200/admin`. The code is in `src/app/features/admin/` and is lazy-loaded.

| Route | Page | Data source |
|---|---|---|
| `/admin` | Dashboard | Mix of the below |
| `/admin/users` (+ `/new`, `/:id`, `/:id/edit`) | List, add, profile, edit, delete | `UserStore`: sample seed, saved in `localStorage` |
| `/admin/roles` (+ `/new`, `/:id`, `/:id/edit`) | List, two-step add, view, edit, delete | `RoleStore`: sample seed, saved in `localStorage` |
| `/admin/categories`, `/admin/inventory` | Catalogue | `ProductService` |
| `/admin/orders`, `/admin/payments`, `/admin/reports` | Orders and sales | `OrderService` (this browser only) |
| `/admin/settings` | Theme selector | `ThemeService` |

**Sample orders** (switch on the dashboard) fills the console with generated orders for preview. They are held in memory and reset on refresh.

**Themes:** the console uses the store palettes, with its own sidebar and page colours at the end of `src/themes.css`. The selected theme is shared with the store and saved in `localStorage` (`cloute.theme`).

### Before going live

- **`/admin` is not protected.** The project has no sign-in. Add authentication, an auth guard in `admin.routes.ts` and server-side permission checks.
- Passwords on Add New User are validated and then discarded. Role permissions are saved but not enforced.
- Replace the sample users and the fixed "Priya Sharma" profile with the signed-in user (`data/admin-data.service.ts`).
- Replace browser-stored orders with an orders API. Stock levels and a payment gateway are not connected.
