// End-to-end API tests with two customers and an administrator, on an in-memory database.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { ensureAdmin } from '../src/admin-account.js';
import { createApp } from '../src/app.js';
import { istDay } from '../src/dates.js';
import { openDatabase } from '../src/db.js';

let db, server, base, alice, bob, admin, aliceOrder, aliceAddress;

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const raw = await response.text();
  return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
}

const address = (name, pincode = '560038') => ({
  name, label: 'Home', line: '1 Test Street', city: 'Bengaluru', state: 'Karnataka', pincode, phone: '9000001234', email: '',
});
const daysAgo = (n) => istDay(new Date(Date.now() - n * 86_400_000));

before(async () => {
  db = openDatabase(':memory:');
  await ensureAdmin(db, { name: 'Admin', email: 'admin@test.local', password: 'admin-password-1' });
  server = createApp(db);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
  const register = async (name) =>
    (await call('POST', '/api/auth/register', { body: { name, email: `${name}@test.local`, password: 'password-123', mobile: '' } })).body;
  alice = await register('alice');
  bob = await register('bob');
  admin = (await call('POST', '/api/auth/login', { body: { email: 'admin@test.local', password: 'admin-password-1' } })).body;
});

after(() => server.close());

test('passwords are hashed and never returned', () => {
  assert.equal(alice.user.passwordHash, undefined);
  assert.ok(!db.prepare('SELECT password_hash FROM users WHERE id = ?').get(alice.user.id).password_hash.includes('password-123'));
});

test('duplicate email and wrong password are rejected', async () => {
  const again = await call('POST', '/api/auth/register', { body: { name: 'x', email: 'ALICE@test.local', password: 'password-123' } });
  assert.equal(again.status, 409);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: 'alice@test.local', password: 'nope-nope' } })).status, 401);
});

test('registering cannot create an administrator', async () => {
  const sneaky = await call('POST', '/api/auth/register', { body: { name: 'm', email: 'm@test.local', password: 'password-123', role: 'admin' } });
  assert.equal(sneaky.body.user.role, 'customer');
});

test('delivery quote by distance', async () => {
  const quote = async (pincode, amount = 100) => (await call('GET', `/api/delivery/quote?pincode=${pincode}&amount=${amount}`)).body;
  const local = await quote('560038');
  assert.equal(local.serviceable, true);
  assert.ok(local.distanceKm < 25);
  assert.deepEqual([local.charge, local.days], [40, 1]);
  assert.equal((await quote('560038', 500)).charge, 0);
  const mumbai = await quote('400001', 5000);
  assert.ok(mumbai.distanceKm > 1000 && mumbai.distanceKm < 1200, String(mumbai.distanceKm));
  assert.equal(mumbai.charge, 130, 'free delivery only applies nearby');
  assert.equal((await quote('744101')).reason, 'OUT_OF_RANGE');
  assert.equal((await quote('781001')).reason, 'OUT_OF_RANGE');
  assert.equal((await quote('999999')).reason, 'UNKNOWN');
  assert.equal((await quote('12ab')).reason, 'INVALID');
});

test('addresses belong to one user', async () => {
  aliceAddress = (await call('POST', '/api/addresses', { token: alice.token, body: address('Alice') })).body;
  assert.equal((await call('GET', '/api/addresses', { token: alice.token })).body.length, 1);
  assert.deepEqual((await call('GET', '/api/addresses', { token: bob.token })).body, []);
  const url = `/api/addresses/${aliceAddress.id}`;
  assert.equal((await call('PUT', url, { token: bob.token, body: address('Bob') })).status, 404);
  assert.equal((await call('DELETE', url, { token: bob.token })).status, 404);
  assert.equal((await call('GET', '/api/addresses', { token: alice.token })).body[0].name, 'Alice');
  assert.equal((await call('GET', '/api/addresses')).status, 401);
});

test('wishlist belongs to one user', async () => {
  await call('PUT', '/api/wishlist/headphones', { token: alice.token });
  await call('PUT', '/api/wishlist/shoes', { token: bob.token });
  await call('DELETE', '/api/wishlist/headphones', { token: bob.token });
  assert.deepEqual((await call('GET', '/api/wishlist', { token: alice.token })).body, ['headphones']);
  assert.deepEqual((await call('GET', '/api/wishlist', { token: bob.token })).body, ['shoes']);
  assert.equal((await call('PUT', '/api/wishlist/nothing', { token: bob.token })).status, 404);
});

test('orders are priced by the server and belong to one user', async () => {
  const body = { lines: [{ productId: 'shoes', quantity: 2, total: 1, price: 1 }], address: address('Alice'), payment: 'UPI' };
  const placed = await call('POST', '/api/orders', { token: alice.token, body });
  assert.equal(placed.status, 201);
  aliceOrder = placed.body;
  assert.equal(aliceOrder.summary.total, 7998);
  assert.equal((await call('GET', '/api/orders', { token: alice.token })).body.length, 1);
  assert.deepEqual((await call('GET', '/api/orders', { token: bob.token })).body, []);
  assert.equal((await call('GET', `/api/orders/${aliceOrder.id}`, { token: bob.token })).status, 404);
  assert.equal((await call('POST', `/api/orders/${aliceOrder.id}/cancel`, { token: bob.token })).status, 404);

  const far = await call('POST', '/api/orders', { token: bob.token, body: { ...body, address: address('Bob', '744101') } });
  assert.equal(far.status, 422);
  // Bob cannot overwrite Alice's address by sending its id.
  await call('POST', '/api/orders', { token: bob.token, body: { ...body, address: { ...address('Bob'), id: aliceAddress.id } } });
  assert.equal((await call('GET', '/api/addresses', { token: alice.token })).body[0].name, 'Alice');
});

test('only an administrator changes an order date, with validation and history', async () => {
  const url = `/api/admin/orders/${aliceOrder.id}/date`;
  const change = (date, token = admin.token, reason = 'Correction') => call('PATCH', url, { token, body: { date, reason } });
  assert.equal((await change(daysAgo(3), alice.token)).status, 403);
  assert.equal((await change(daysAgo(3), null)).status, 401);
  assert.equal((await change(daysAgo(-1))).status, 400);
  assert.equal((await change('2026-02-30')).status, 400);
  assert.equal((await change(daysAgo(400))).status, 400);
  assert.equal((await change(daysAgo(0))).status, 400);
  assert.equal((await change(daysAgo(3), admin.token, ' ')).status, 400);

  assert.equal((await change(daysAgo(3))).status, 200);
  assert.equal(istDay((await call('GET', `/api/orders/${aliceOrder.id}`, { token: alice.token })).body.placedAt), daysAgo(3));
  assert.equal(istDay((await call('GET', '/api/orders', { token: alice.token })).body[0].placedAt), daysAgo(3));
  const history = (await call('GET', `/api/admin/orders/${aliceOrder.id}/date-history`, { token: admin.token })).body;
  assert.equal(history.length, 1);
  assert.equal(history[0].changedBy, 'Admin');
  assert.equal((await call('GET', '/api/admin/orders', { token: bob.token })).status, 403);
});

test('cancel and return follow the order status', async () => {
  // Alice's order is now 3 days old with 1-day delivery, so it counts as delivered.
  assert.equal((await call('POST', `/api/orders/${aliceOrder.id}/cancel`, { token: alice.token })).status, 409);
  const returned = await call('POST', `/api/orders/${aliceOrder.id}/return`, { token: alice.token, body: { type: 'return', reason: 'Size or fit issue' } });
  assert.equal(returned.status, 200);
});

test('logout revokes the token on the server', async () => {
  const session = (await call('POST', '/api/auth/login', { body: { email: 'bob@test.local', password: 'password-123' } })).body;
  assert.equal((await call('POST', '/api/auth/logout', { token: session.token })).status, 204);
  assert.equal((await call('GET', '/api/orders', { token: session.token })).status, 401);
});

test('server catalogue matches the storefront', () => {
  const source = readFileSync(new URL('../../src/app/core/data/products.data.ts', import.meta.url), 'utf8');
  const stored = JSON.parse(readFileSync(new URL('../data/catalogue.json', import.meta.url), 'utf8'));
  const front = [...source.matchAll(/id: '([\w-]+)',[\s\S]*?price: (\d+), originalPrice: (\d+)/g)].map((m) => [m[1], +m[2], +m[3]]);
  assert.deepEqual(stored.map((p) => [p.id, p.price, p.originalPrice]), front);
});
