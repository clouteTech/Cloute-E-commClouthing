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
  trending: p.trending, isNew: !!p.isNew, ...changes,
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
  assert.equal(created.body.rating, 0);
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
