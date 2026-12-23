# Cloute E-Commerce: merge notes (23 Dec 2026)

## Branch labels
The ZIPs did not say whose they were.
- Branch 1 = `cloute-ecommerce (3) (1).zip`
- Branch 2 = `cloute-ecommerce (7).zip`

Each ZIP held an older nested copy (`cloute-ecommerce/`). The two copies matched (except server/.env, and line endings) and were used as the comparison base. They are not included here.

## Run
    npm ci
    npm start            # login and invoice as in cloute-ecommerce-final (OTP 123456)
    npm run start:admin  # with backend and admin console (email + password login)
Node 22.13 or newer is needed.

## From branch 1
- Hero slideshow with nine new photographs, and the updated home page
- Product Master changes: subcategory removed from form and table, Active/Inactive radio buttons, newest image becomes main image
- Faster live catalogue refresh (5 s, and across browser tabs)
- Current backend: Product Master fields, Bangalore/Chennai delivery masters

## From branch 2
- Frontend-only demo mode (now a separate command)
- Mobile OTP registration and login, guest checkout with mobile verification
- "Categories" renamed to "Collections", new Collections page, redirects from old URLs
- Account dropdown (My Account, My Orders, Logout)
- Sturdier login/session storage
- New invoice layout (page and PDF)
- Loading / error / empty states on product listings
- `npm start` picks a free backend port
- Email optional at checkout and in profile

## Conflicts and decisions
1. Branch 2 had older versions of shared files (no delivery masters, no product status/sold/rating). Its own tsconfig excluded the screens that no longer compiled. The newer code was kept, so those removals were not applied and the excludes were dropped.
2. Demo mode is ON by default, as in cloute-ecommerce-final. Admin and returns need `npm run start:admin`.
3. Mobile OTP sign-up is shown only in demo mode (the backend has no OTP endpoint). The optional mobile field stays on email sign-up.
4. New invoice layout had dropped per-line GST, the GST-by-rate table, place of supply and customer ID. These were added back.
5. Checkout: guest details and optional email combined with the delivery and out-of-stock checks.
6. Demo delivery quotes have no city, so delivery messages handle that.
7. Hero slide links now point to /collections/...
8. `/checkout/verify` redirects to checkout outside demo mode.

## Data
- `server/data/cloute.db` is branch 1's (current schema).
- Branch 2's database is in `server/data/other-branch-backup/`. Its records were NOT merged.
- `server/.env` holds the admin password, and the databases hold customer data. Do not share this ZIP publicly.

## Test results
- `ng build` (production and demo): success, no warnings or errors
- Type check of all app files: no errors
- Backend tests: 48 of 48 passed
- Browser test, full mode: customer and admin routes, registration, cart, wishlist, order, invoice PDF, tracking, admin edit and Active/Inactive: passed, no console errors
- Browser test, demo mode: guest checkout, OTP register/login, signed-in order and invoice PDF: passed, no console errors

## Known limits
- A guest (demo mode) can track an order but must log in to open its invoice. Same as in branch 2.
- Not clicked through in the browser: return/exchange/refund screens (backend tests cover the API) and colour themes.
- Payments are demo only, as before. Not tested on Windows.
