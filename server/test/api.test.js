// End-to-end API tests with two customers and an administrator, on an in-memory database.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { ensureAdmin } from '../src/admin-account.js';
import { createApp } from '../src/app.js';
import { istDay } from '../src/dates.js';
import { openDatabase } from '../src/db.js';
import { splitInclusive } from '../src/invoice.js';

let db, server, base, alice, bob, admin, aliceOrder, aliceAddress;
const fixture = JSON.parse(readFileSync(new URL('./fixtures/catalogue.json', import.meta.url), 'utf8'));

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
  server = createApp(db, fixture);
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

<<<<<<< HEAD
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
=======
test('delivery quote comes from the Bangalore and Chennai masters', async () => {
  const quote = async (pincode, amount = 100) => (await call('GET', `/api/delivery/quote?pincode=${pincode}&amount=${amount}`)).body;
  const local = await quote('560038');
  assert.equal(local.serviceable, true);
  assert.equal(local.city, 'Bangalore');
  assert.ok(local.distanceKm < 25);
  assert.deepEqual([local.charge, local.days], [40, 1]);
  assert.equal((await quote('560038', 500)).charge, 0);
  const chennai = await quote('600001', 5000);
  assert.equal(chennai.city, 'Chennai');
  assert.ok(chennai.distanceKm > 250 && chennai.distanceKm < 400, String(chennai.distanceKm));
  assert.equal(chennai.charge, 90, 'free delivery only applies nearby');
  // Anything outside the two masters is not deliverable.
  for (const code of ['400001', '744101', '999999']) {
    const result = await quote(code);
    assert.deepEqual([result.serviceable, result.reason, result.message], [false, 'NOT_AVAILABLE', 'Delivery Not Available']);
  }
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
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
  const returned = await call('POST', '/api/returns', { token: alice.token, body: { orderId: aliceOrder.id, lineKey: aliceOrder.lines[0].key, type: 'return', reason: 'Size or fit issue' } });
  assert.equal(returned.status, 201);
});

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.005, `${actual} != ${expected}`);

test('GST is taken out of the inclusive price, never added on top', () => {
  const intra = splitInclusive(11800, 18, true);
  assert.deepEqual([intra.taxable, intra.tax, intra.cgst, intra.sgst, intra.igst], [10000, 1800, 900, 900, 0]);
  const odd = splitInclusive(799800, 18, true); // an odd number of paise is split without losing one
  assert.equal(odd.taxable + odd.tax, 799800);
  assert.equal(odd.cgst + odd.sgst, odd.tax);
  const inter = splitInclusive(11800, 18, false);
  assert.deepEqual([inter.cgst, inter.sgst, inter.igst], [0, 0, 1800]);
});

test('every order gets an invoice with a unique number and correct GST', async () => {
  const invoice = (await call('GET', `/api/orders/${aliceOrder.id}/invoice`, { token: alice.token })).body;
  const year = istDay(new Date()).slice(0, 4);
  assert.match(invoice.invoiceNumber, new RegExp(`^INV-${year}-\\d{4}$`));
  assert.equal(invoice.orderId, aliceOrder.id);
  assert.equal(invoice.status, 'Issued');
  assert.equal(invoice.customer.name, 'alice');
  assert.equal(invoice.customer.email, 'alice@test.local');
  assert.equal(invoice.shippingAddress.pincode, '560038');
  assert.equal(invoice.supplyType, 'intra-state'); // Bengaluru to Karnataka
  const { totals, lines } = invoice;
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 2);
  assert.equal(lines[0].unitPrice, 6000);
  close(lines[0].discount, 2 * 6000 - 7998);
  close(totals.grandTotal, 7998);
  close(totals.grandTotal, aliceOrder.summary.total);
  close(totals.taxableAmount + totals.totalTax, totals.grandTotal);
  close(totals.cgst + totals.sgst, totals.totalTax);
  assert.equal(totals.igst, 0);
  assert.ok(Math.abs(totals.cgst - totals.sgst) <= 0.011, 'CGST and SGST differ by at most one paisa');
  assert.equal(totals.gstSummary[0].rate, 18);
  // asking again returns the same invoice, it does not issue a second one
  const again = (await call('GET', `/api/orders/${aliceOrder.id}/invoice`, { token: alice.token })).body;
  assert.equal(again.invoiceNumber, invoice.invoiceNumber);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invoices WHERE order_id = ?').get(aliceOrder.id).n, 1);
});

test('inter-state orders carry IGST and shipping is included in the total', async () => {
<<<<<<< HEAD
  const body = { lines: [{ productId: 'headphones', quantity: 1 }, { productId: 'shoes', quantity: 1 }], address: address('Bob', '400001'), payment: 'Cash on Delivery' };
  const placed = await call('POST', '/api/orders', { token: bob.token, body: { ...body, address: { ...body.address, state: 'Maharashtra' } } });
=======
  const body = { lines: [{ productId: 'headphones', quantity: 1 }, { productId: 'shoes', quantity: 1 }], address: address('Bob', '600001'), payment: 'Cash on Delivery' };
  const placed = await call('POST', '/api/orders', { token: bob.token, body: { ...body, address: { ...body.address, state: 'Tamil Nadu' } } });
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  assert.equal(placed.status, 201);
  const invoice = (await call('GET', `/api/orders/${placed.body.id}/invoice`, { token: bob.token })).body;
  assert.equal(invoice.supplyType, 'inter-state');
  assert.equal(invoice.lines.length, 2);
  assert.equal(invoice.totals.cgst, 0);
  assert.equal(invoice.totals.sgst, 0);
  close(invoice.totals.igst, invoice.totals.totalTax);
  assert.ok(invoice.totals.shipping > 0);
  close(invoice.totals.goodsTotal + invoice.totals.shipping, placed.body.summary.total);
  close(invoice.totals.grandTotal, placed.body.summary.total);
  assert.equal(invoice.payment.status, 'Pending'); // cash on delivery, not delivered yet
  assert.notEqual(invoice.invoiceNumber, (await call('GET', `/api/orders/${aliceOrder.id}/invoice`, { token: alice.token })).body.invoiceNumber);
});

test('an invoice belongs to its customer; an administrator can see all', async () => {
  const url = `/api/orders/${aliceOrder.id}/invoice`;
  assert.equal((await call('GET', url, { token: bob.token })).status, 404);
  assert.equal((await call('GET', url)).status, 401);
  assert.equal((await call('GET', '/api/orders/CLT-00000000/invoice', { token: alice.token })).status, 404);
  assert.equal((await call('GET', '/api/orders/not%20an%20id/invoice', { token: alice.token })).status, 404);

  const adminUrl = `/api/admin/orders/${aliceOrder.id}/invoice`;
  assert.equal((await call('GET', adminUrl, { token: alice.token })).status, 403);
  assert.equal((await call('GET', '/api/admin/invoices', { token: bob.token })).status, 403);
  const seen = await call('GET', adminUrl, { token: admin.token });
  assert.equal(seen.status, 200);
  assert.equal(seen.body.customer.email, 'alice@test.local', 'shows the customer, not the administrator');
  assert.equal((await call('GET', '/api/admin/orders/CLT-00000000/invoice', { token: admin.token })).status, 404);
  const list = (await call('GET', '/api/admin/invoices', { token: admin.token })).body;
  assert.ok(list.length >= 2);
  assert.equal(new Set(list.map((i) => i.invoiceNumber)).size, list.length, 'invoice numbers are unique');
});

test('orders from before invoices existed are invoiced when first opened; cancelled ones are not', async () => {
  const place = async (token) =>
    (await call('POST', '/api/orders', { token, body: { lines: [{ productId: 'headphones', quantity: 1 }], address: address('Alice'), payment: 'UPI' } })).body;
  const old = await place(alice.token);
  db.prepare('DELETE FROM invoices WHERE order_id = ?').run(old.id); // as if placed before this feature
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM invoices WHERE order_id = ?').get(old.id).n, 0);
  assert.equal((await call('GET', '/api/admin/invoices', { token: admin.token })).body.some((i) => i.orderId === old.id), false);
  const made = await call('GET', `/api/orders/${old.id}/invoice`, { token: alice.token });
  assert.equal(made.status, 200);
  assert.match(made.body.invoiceNumber, /^INV-\d{4}-\d{4}$/);

  // cancelled after invoicing: the invoice stays, marked Cancelled
  assert.equal((await call('POST', `/api/orders/${old.id}/cancel`, { token: alice.token })).status, 200);
  const cancelled = (await call('GET', `/api/orders/${old.id}/invoice`, { token: alice.token })).body;
  assert.equal(cancelled.status, 'Cancelled');
  assert.equal(cancelled.invoiceNumber, made.body.invoiceNumber);

  // cancelled without an invoice: none is made
  const other = await place(alice.token);
  db.prepare('DELETE FROM invoices WHERE order_id = ?').run(other.id);
  await call('POST', `/api/orders/${other.id}/cancel`, { token: alice.token });
  assert.equal((await call('GET', `/api/orders/${other.id}/invoice`, { token: alice.token })).status, 409);
});

test('the database refuses a duplicate invoice number or a second invoice for an order', () => {
  const row = db.prepare('SELECT * FROM invoices LIMIT 1').get();
  const insert = (number, order) => () =>
    db.prepare('INSERT INTO invoices (invoice_number, invoice_year, sequence, order_id, user_id, generated_at, data_json) VALUES (?, 2099, 1, ?, ?, ?, ?)')
      .run(number, order, row.user_id, row.generated_at, '{}');
  assert.throws(insert(row.invoice_number, 'x'), /UNIQUE|FOREIGN/);
  assert.throws(insert('INV-2099-0001', row.order_id), /UNIQUE/);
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
  assert.ok(stored.every((p) => ['dresses-gowns', 'sarees', 'kurtas-sets', 'winter-wear', 'casual-wear', 'jewellery'].includes(p.category)));
});
