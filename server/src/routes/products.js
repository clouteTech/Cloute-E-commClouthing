import { authenticate } from '../auth.js';
import { newProductId, productInput } from '../catalogue.js';
import { HttpError, readJson, send } from '../http.js';

/** A product as the storefront sees it. */
const publicProduct = ({ updatedAt, ...product }) => product;
const BODY_LIMIT = 8_000_000;

export function productRoutes({ db, catalogue, reloadCatalogue }) {
  const admin = (req) => {
    const user = authenticate(db, req);
    if (user.role !== 'admin') throw new HttpError(403, 'Administrator access is required.', 'FORBIDDEN');
    return user;
  };
  const find = (id) => {
    const product = catalogue.get(id);
    if (!product) throw new HttpError(404, 'Product not found.');
    return product;
  };

  return [
    ['GET', '/api/products', (req, res) => send(res, 200, [...catalogue.values()].map(publicProduct))],
    ['GET', '/api/products/:id', (req, res, { id }) => send(res, 200, publicProduct(find(id)))],
    ['POST', '/api/admin/products', async (req, res) => {
      admin(req);
<<<<<<< HEAD
      const { data, stock } = productInput(await readJson(req, BODY_LIMIT));
      const id = newProductId(data.name, (candidate) => catalogue.has(candidate));
      db.prepare('INSERT INTO products (id, data_json, stock, updated_at) VALUES (?, ?, ?, ?)')
        .run(id, JSON.stringify({ ...data, id, rating: 0, reviews: 0 }), stock, new Date().toISOString());
=======
      const { data, stock, sold, status } = productInput(await readJson(req, BODY_LIMIT));
      const id = newProductId(data.name, (candidate) => catalogue.has(candidate));
      db.prepare('INSERT INTO products (id, data_json, stock, status, sold, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, JSON.stringify({ ...data, id, reviews: 0 }), stock, status, sold, new Date().toISOString());
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      reloadCatalogue();
      send(res, 201, publicProduct(find(id)));
    }],
    ['PUT', '/api/admin/products/:id', async (req, res, { id }) => {
      admin(req);
<<<<<<< HEAD
      const { stock: _stock, updatedAt: _updatedAt, ...current } = find(id);
      const { data, stock } = productInput(await readJson(req, BODY_LIMIT), current);
      db.prepare('UPDATE products SET data_json = ?, stock = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(data), stock, new Date().toISOString(), id);
=======
      const { stock: _stock, status: _status, sold: _sold, available: _available, discount: _discount, updatedAt: _updatedAt, ...current } = find(id);
      const { data, stock, sold, status } = productInput(await readJson(req, BODY_LIMIT), current);
      db.prepare('UPDATE products SET data_json = ?, stock = ?, status = ?, sold = ?, updated_at = ? WHERE id = ?')
        .run(JSON.stringify(data), stock, status, sold, new Date().toISOString(), id);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      reloadCatalogue();
      send(res, 200, publicProduct(find(id)));
    }],
    // Past orders keep their own copy of what was bought, so removing a product does not change them.
    ['DELETE', '/api/admin/products/:id', (req, res, { id }) => {
      admin(req);
      find(id);
      db.prepare('DELETE FROM products WHERE id = ?').run(id);
      db.prepare('DELETE FROM wishlist WHERE product_id = ?').run(id);
      reloadCatalogue();
      send(res, 204);
    }],
  ];
}
