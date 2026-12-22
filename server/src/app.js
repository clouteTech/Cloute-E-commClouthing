import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createLoginLimiter } from './auth.js';
import { createCatalogue } from './catalogue.js';
<<<<<<< HEAD
=======
import { seedDeliveryLocations } from './delivery.js';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { SERVER_ROOT, config } from './config.js';
import { HttpError, send } from './http.js';
import { accountRoutes } from './routes/account.js';
import { invoiceRoutes } from './routes/invoices.js';
<<<<<<< HEAD
=======
import { masterRoutes } from './routes/masters.js';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { orderRoutes } from './routes/orders.js';
import { productRoutes } from './routes/products.js';
import { returnRoutes } from './routes/returns.js';
import { serveStatic } from './static.js';

export function createApp(db, products = JSON.parse(readFileSync(join(SERVER_ROOT, 'data/catalogue.json'), 'utf8'))) {
<<<<<<< HEAD
=======
  seedDeliveryLocations(db);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  const { map: catalogue, reload: reloadCatalogue } = createCatalogue(db, products);
  const context = { db, catalogue, reloadCatalogue, limiter: createLoginLimiter() };
  const routes = [
    ['GET', '/api/health', (req, res) => send(res, 200, { status: 'ok' })],
    ...accountRoutes(context),
    ...productRoutes(context),
<<<<<<< HEAD
=======
    ...masterRoutes(context),
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    ...orderRoutes(context),
    ...invoiceRoutes(context),
    ...returnRoutes(context),
  ].map(([method, path, handler]) => ({
    method,
    pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[\\w-]+)')}$`),
    handler,
  }));

  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        for (const route of routes) {
          const match = route.method === req.method && route.pattern.exec(url.pathname);
          if (match) return await route.handler(req, res, { ...match.groups }, url);
        }
        throw new HttpError(404, 'Not found.');
      }
      if ((req.method === 'GET' || req.method === 'HEAD') && serveStatic(config.staticDir, req, res, url.pathname)) return;
      throw new HttpError(404, 'Not found. Run "npm run build" in the project folder to serve the storefront from here.');
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (status === 500) console.error(error);
      if (!res.headersSent) send(res, status, { message: status === 500 ? 'Something went wrong. Please try again.' : error.message, code: error.code });
    }
  });
}
