// Women's fashion catalogue: public read, administrator add / edit / delete, stock, jewellery without sizes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { ensureAdmin } from '../src/admin-account.js';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';

const seed = JSON.parse(readFileSync(new URL('../data/catalogue.json', import.meta.url), 'utf8'));
const CLOTHING = seed.find((p) => p.category !== 'jewellery');
const JEWEL = seed.find((p) => p.category === 'jewellery');
let db, server, base, alice, admin;

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const raw = await response.text();
  return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
}
const address = { name: 'Alice', label: 'Home', line: '1 Test Street', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '9000001234', email: '' };
const order = (token, line) => call('POST', '/api/orders', { token, body: { lines: [line], address, payment: 'UPI' } });
const edit = (p, changes = {}) => ({
  name: p.name, category: p.category, description: p.description, price: p.price, originalPrice: p.originalPrice, stock: p.stock,
  sizes: p.sizes ?? [], colors: p.colors ?? [], specs: p.specs ?? [], gallery: p.gallery, badge: p.badge ?? '', type: p.type ?? '',
  trending: p.trending, isNew: !!p.isNew,
  subcategory: p.subcategory ?? 'Other', status: p.status ?? 'active', sold: p.sold ?? 0, rating: p.rating || 4, ...changes,
});
const NEW_IMG = 'data:image/png;base64,iVBORw0KGgo=';

before(async () => {
  db = openDatabase(':memory:');
  await ensureAdmin(db, { name: 'Admin', email: 'admin@test.local', password: 'admin-password-1' });
  server = createApp(db, seed);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
  alice = (await call('POST', '/api/auth/register', { body: { name: 'alice', email: 'alice@test.local', password: 'password-123', mobile: '' } })).body;
  admin = (await call('POST', '/api/auth/login', { body: { email: 'admin@test.local', password: 'admin-password-1' } })).body;
});
after(() => server.close());

test('anyone can read the catalogue, with stock', async () => {
  const list = (await call('GET', '/api/products')).body;
  assert.equal(list.length, seed.length);
  assert.ok(list.every((p) => Number.isInteger(p.stock) && p.stock > 0));
  assert.equal((await call('GET', `/api/products/${CLOTHING.id}`)).status, 200);
  assert.equal((await call('GET', '/api/products/nope')).status, 404);
});

test('only an administrator can add, edit or delete products', async () => {
  const body = edit(CLOTHING);
  assert.equal((await call('POST', '/api/admin/products', { body })).status, 401);
  assert.equal((await call('POST', '/api/admin/products', { token: alice.token, body })).status, 403);
  assert.equal((await call('PUT', `/api/admin/products/${CLOTHING.id}`, { token: alice.token, body })).status, 403);
  assert.equal((await call('DELETE', `/api/admin/products/${CLOTHING.id}`, { token: alice.token })).status, 403);
});

test('product input is validated', async () => {
  const post = (changes) => call('POST', '/api/admin/products', { token: admin.token, body: edit(CLOTHING, changes) });
  assert.equal((await post({ price: 0 })).status, 400);
  assert.equal((await post({ price: 1.5 })).status, 400);
  assert.equal((await post({ originalPrice: CLOTHING.price - 1 })).status, 400);
  assert.equal((await post({ stock: -1 })).status, 400);
  assert.equal((await post({ name: '   ' })).status, 400);
  assert.equal((await post({ category: 'electronics' })).status, 400, 'only the six categories exist');
  assert.equal((await post({ gallery: [] })).status, 400);
  assert.equal((await post({ gallery: [{ src: 'javascript:alert(1)', label: 'x' }] })).status, 400);
  assert.equal((await post({ category: 'jewellery', sizes: ['M'] })).status, 400, 'jewellery has no sizes');
});

test('administrator adds, edits and deletes a product', async () => {
  const created = await call('POST', '/api/admin/products', {
    token: admin.token,
    body: edit(CLOTHING, { name: 'Test Winter Shawl', category: 'winter-wear', price: 1500, originalPrice: 2500, stock: 4, gallery: [{ src: NEW_IMG, label: 'Full look' }] }),
  });
  assert.equal(created.status, 201);
  const id = created.body.id;
  assert.notEqual(id, CLOTHING.id);
  assert.equal(created.body.rating, CLOTHING.rating);
  assert.equal(created.body.status, 'active');
  assert.equal(created.body.reviews, 0);
  assert.equal(created.body.image, NEW_IMG, 'first gallery image is the main image');
  assert.equal((await call('GET', '/api/products')).body.length, seed.length + 1);

  const saved = await call('PUT', `/api/admin/products/${id}`, { token: admin.token, body: edit(created.body, { price: 1200, stock: 9, name: 'Test Shawl v2' }) });
  assert.equal(saved.status, 200);
  assert.deepEqual([saved.body.price, saved.body.stock, saved.body.name], [1200, 9, 'Test Shawl v2']);

  assert.equal((await call('DELETE', `/api/admin/products/${id}`, { token: admin.token })).status, 204);
  assert.equal((await call('GET', `/api/products/${id}`)).status, 404);
  assert.equal((await call('GET', '/api/products')).body.length, seed.length);
});

test('orders are priced from the catalogue and use up stock', async () => {
  const size = CLOTHING.sizes[0];
  const before = (await call('GET', `/api/products/${CLOTHING.id}`)).body.stock;
  const placed = await order(alice.token, { productId: CLOTHING.id, quantity: 2, size, color: CLOTHING.colors?.[0] });
  assert.equal(placed.status, 201);
  assert.equal(placed.body.lines[0].total, 2 * CLOTHING.price);
  const after = (await call('GET', `/api/products/${CLOTHING.id}`)).body.stock;
  assert.equal(after, before - 2);

  const tooMany = await order(alice.token, { productId: CLOTHING.id, quantity: 9999, size });
  assert.ok([400, 409].includes(tooMany.status));
  assert.equal((await call('GET', `/api/products/${CLOTHING.id}`)).body.stock, after, 'a refused order takes no stock');

  assert.equal((await call('POST', `/api/orders/${placed.body.id}/cancel`, { token: alice.token })).status, 200);
  assert.equal((await call('GET', `/api/products/${CLOTHING.id}`)).body.stock, before);
});

test('jewellery orders need no size', async () => {
  const placed = await order(alice.token, { productId: JEWEL.id, quantity: 1, color: JEWEL.colors?.[0] });
  assert.equal(placed.status, 201);
  assert.equal(placed.body.lines[0].total, JEWEL.price);
});

test('Product Master fields are validated and the discount is calculated by the server', async () => {
  const post = (changes) => call('POST', '/api/admin/products', { token: admin.token, body: edit(CLOTHING, { name: 'Master Test Kurta', category: 'kurtas-sets', subcategory: 'Kurta Sets', price: 750, originalPrice: 1000, stock: 5, gallery: [{ src: NEW_IMG, label: 'x' }], ...changes }) });
  assert.equal((await post({ subcategory: 'Necklace Sets' })).status, 400, 'subcategory must belong to the category');
  assert.equal((await post({ subcategory: '' })).status, 400);
  assert.equal((await post({ status: 'paused' })).status, 400);
  assert.equal((await post({ rating: 0 })).status, 400);
  assert.equal((await post({ rating: 5.5 })).status, 400);
  assert.equal((await post({ rating: 4.55 })).status, 400);
  assert.equal((await post({ sold: -1 })).status, 400);
  assert.equal((await post({ price: 1001, originalPrice: 1000 })).status, 400, 'offer price cannot exceed MRP');
  const ok = await post({ rating: 3.5, sold: 12, status: 'inactive' });
  assert.equal(ok.status, 201);
  assert.deepEqual([ok.body.discount, ok.body.rating, ok.body.sold, ok.body.status, ok.body.subcategory], [25, 3.5, 12, 'inactive', 'Kurta Sets']);
  assert.equal((await call('DELETE', `/api/admin/products/${ok.body.id}`, { token: admin.token })).status, 204);
});

test('products saved before subcategories existed are given one', () => {
  assert.ok(seed.every((p) => !p.subcategory), 'the bundled catalogue has none');
  const stored = db.prepare('SELECT data_json FROM products').all().map((r) => JSON.parse(r.data_json)).filter((p) => ['dresses-gowns', 'sarees', 'kurtas-sets', 'winter-wear', 'casual-wear', 'jewellery'].includes(p.category));
  assert.ok(stored.length > 0 && stored.every((p) => p.subcategory));
});

test('an Inactive product is out of stock for customers and cannot be bought; Active makes it available again', async () => {
  const id = CLOTHING.id;
  const size = CLOTHING.sizes[0];
  const body = (changes) => edit((awaitedProduct), changes);
  const awaitedProduct = (await call('GET', `/api/products/${id}`)).body;
  assert.equal(awaitedProduct.available, true);

  const off = await call('PUT', `/api/admin/products/${id}`, { token: admin.token, body: body({ status: 'inactive' }) });
  assert.equal(off.status, 200);
  const shown = (await call('GET', `/api/products/${id}`)).body;
  assert.deepEqual([shown.status, shown.available], ['inactive', false]);
  assert.ok(shown.stock > 0, 'stock is kept; only availability changes');
  assert.equal((await call('GET', '/api/products')).body.find((p) => p.id === id).available, false);

  const color = CLOTHING.colors?.[0];
  const refused = await order(alice.token, { productId: id, quantity: 1, size, color });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.code, 'OUT_OF_STOCK');
  assert.equal((await call('GET', `/api/products/${id}`)).body.stock, shown.stock, 'a refused order takes no stock');

  assert.equal((await call('PUT', `/api/admin/products/${id}`, { token: admin.token, body: body({ status: 'active' }) })).status, 200);
  assert.equal((await call('GET', `/api/products/${id}`)).body.available, true);
  assert.equal((await order(alice.token, { productId: id, quantity: 1, size, color })).status, 201);

  // Active but no stock is still not available.
  assert.equal((await call('PUT', `/api/admin/products/${id}`, { token: admin.token, body: body({ stock: 0 }) })).body.available, false);
  assert.equal((await call('PUT', `/api/admin/products/${id}`, { token: admin.token, body: body({ stock: 20 }) })).body.available, true);
});

test('sold quantity goes up with an order and back down when it is cancelled', async () => {
  const id = JEWEL.id;
  const before = (await call('GET', `/api/products/${id}`)).body.sold;
  const placed = await order(alice.token, { productId: id, quantity: 3, color: JEWEL.colors?.[0] });
  assert.equal(placed.status, 201);
  assert.equal((await call('GET', `/api/products/${id}`)).body.sold, before + 3);
  assert.equal((await call('POST', `/api/orders/${placed.body.id}/cancel`, { token: alice.token })).status, 200);
  assert.equal((await call('GET', `/api/products/${id}`)).body.sold, before);
});

test('an order cannot be placed to an unlisted or inactive delivery pincode', async () => {
  const line = { productId: JEWEL.id, quantity: 1, color: JEWEL.colors?.[0] };
  const place = (pincode) => call('POST', '/api/orders', { token: alice.token, body: { lines: [line], address: { ...address, pincode }, payment: 'UPI' } });
  const unlisted = await place('400001');
  assert.deepEqual([unlisted.status, unlisted.body.code, unlisted.body.message], [422, 'NOT_SERVICEABLE', 'Delivery Not Available']);

  const row = db.prepare('SELECT id FROM delivery_locations WHERE pincode = ?').get('560038');
  db.prepare("UPDATE delivery_locations SET status = 'inactive' WHERE id = ?").run(row.id);
  assert.equal((await place('560038')).status, 422);
  db.prepare("UPDATE delivery_locations SET status = 'active' WHERE id = ?").run(row.id);
  assert.equal((await place('560038')).status, 201);
});
