// Return, refund and exchange flow: eligibility, ownership, admin actions, notifications. In-memory database.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { ensureAdmin } from '../src/admin-account.js';
import { createUser } from '../src/auth.js';
import { createApp } from '../src/app.js';
import { istDay } from '../src/dates.js';
import { openDatabase } from '../src/db.js';

let db, server, base, alice, bob, admin2, admin;
const orders = {};

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const raw = await response.text();
  return { status: response.status, body: raw ? JSON.parse(raw) : undefined };
}
const address = (name) => ({ name, label: 'Home', line: '1 Test Street', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '9000001234', email: '' });
const place = async (user, lines) =>
  (await call('POST', '/api/orders', { token: user.token, body: { lines, address: address(user.user.name), payment: 'UPI' } })).body;
/** Moves an order's placed date back, as if it had been placed `days` days ago. */
const age = (id, days) => db.prepare('UPDATE orders SET order_date = ? WHERE id = ?').run(new Date(Date.now() - days * 86_400_000).toISOString(), id);
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

before(async () => {
  db = openDatabase(':memory:');
  await ensureAdmin(db, { name: 'Admin', email: 'admin@test.local', password: 'admin-password-1' });
  // UK 10 is out of stock in this test catalogue, as an inventory feed would mark it.
  const products = JSON.parse(readFileSync(new URL('./fixtures/catalogue.json', import.meta.url), 'utf8'))
    .map((p) => (p.id === 'running-shoes' ? { ...p, unavailable: ['UK 10'] } : p));
  server = createApp(db, products);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
  const register = async (name) =>
    (await call('POST', '/api/auth/register', { body: { name, email: `${name}@test.local`, password: 'password-123', mobile: '' } })).body;
  alice = await register('alice');
  bob = await register('bob');
  admin = (await call('POST', '/api/auth/login', { body: { email: 'admin@test.local', password: 'admin-password-1' } })).body;
  // 1-day delivery in Bengaluru. Delivered orders are therefore at least 1 day old.
  orders.delivered = await place(alice, [{ productId: 'headphones', quantity: 1 }, { productId: 'running-shoes', quantity: 1, size: 'UK 8' }]);
  orders.fresh = await place(alice, [{ productId: 'shoes', quantity: 1 }]);
  orders.old = await place(alice, [{ productId: 'shoes', quantity: 1 }]);
  orders.cancelled = await place(alice, [{ productId: 'shoes', quantity: 1 }]);
  age(orders.delivered.id, 3);
  age(orders.old.id, 20);
  await call('POST', `/api/orders/${orders.cancelled.id}/cancel`, { token: alice.token });
});
after(() => server.close());

const ask = (user, order, extra = {}, line = 0) =>
  call('POST', '/api/returns', { token: user.token, body: { orderId: order.id, lineKey: order.lines[line].key, type: 'return', reason: 'Product damaged', ...extra } });

test('eligibility counts from delivery, not from the order date', async () => {
  const ok = (await call('GET', `/api/orders/${orders.delivered.id}/return-eligibility`, { token: alice.token })).body;
  assert.equal(ok.eligible, true);
  assert.equal(ok.windowDays, 5);
  assert.ok(ok.daysLeft >= 3 && ok.daysLeft <= 5, String(ok.daysLeft)); // placed 3 days ago, delivered 1 day later
  assert.equal(ok.lines.length, 2);
  assert.deepEqual(ok.lines[1].variants.availableSizes, ['UK 7', 'UK 8', 'UK 9']);

  assert.equal((await call('GET', `/api/orders/${orders.fresh.id}/return-eligibility`, { token: alice.token })).body.code, 'NOT_DELIVERED');
  assert.equal((await call('GET', `/api/orders/${orders.old.id}/return-eligibility`, { token: alice.token })).body.code, 'EXPIRED');
  assert.equal((await call('GET', `/api/orders/${orders.cancelled.id}/return-eligibility`, { token: alice.token })).body.code, 'CANCELLED');
});

test('requests are refused before delivery, after 5 days, for cancelled orders and unknown orders', async () => {
  assert.equal((await ask(alice, orders.fresh)).body.code, 'NOT_DELIVERED');
  assert.equal((await ask(alice, orders.old)).body.code, 'EXPIRED');
  assert.equal((await ask(alice, orders.cancelled)).body.code, 'CANCELLED');
  assert.equal((await call('POST', '/api/returns', { token: alice.token, body: { orderId: 'CLT-00000000', lineKey: 'x', type: 'return', reason: 'Product damaged' } })).status, 404);
  assert.equal((await call('POST', '/api/returns', { body: {} })).status, 401);
});

test('the window ends five days after delivery', async () => {
  const edge = await place(alice, [{ productId: 'shoes', quantity: 1 }]);
  age(edge.id, 1 + 5); // delivered 5 days ago: last day
  assert.equal((await call('GET', `/api/orders/${edge.id}/return-eligibility`, { token: alice.token })).body.daysLeft, 0);
  age(edge.id, 1 + 6); // delivered 6 days ago
  assert.equal((await call('GET', `/api/orders/${edge.id}/return-eligibility`, { token: alice.token })).body.code, 'EXPIRED');
});

test('validation: reason, evidence, and a customer id sent by the browser is ignored', async () => {
  assert.equal((await ask(alice, orders.delivered, { reason: 'Because' })).status, 400);
  assert.equal((await ask(alice, orders.delivered, { reason: 'Other' })).status, 400); // needs a description
  assert.equal((await ask(alice, orders.delivered, { type: 'swap' })).status, 400);
  assert.equal((await ask(alice, orders.delivered, { evidence: ['http://evil/x.png'] })).status, 400);
  assert.equal((await ask(alice, orders.delivered, { evidence: [PNG, PNG, PNG, PNG] })).status, 400);
  assert.equal((await call('POST', '/api/returns', { token: alice.token, body: { orderId: orders.delivered.id, lineKey: 'nope', type: 'return', reason: 'Product damaged' } })).status, 400);
  // Bob cannot file against Alice's order, with or without her user id
  assert.equal((await ask(bob, orders.delivered, { userId: alice.user.id })).status, 404);
});

let firstReturn;
test('a return is created with a server-calculated refund and notifies the admin', async () => {
  const made = await ask(alice, orders.delivered, { note: 'Cracked on arrival', evidence: [PNG], userId: bob.user.id, refundAmount: 999999 });
  assert.equal(made.status, 201);
  firstReturn = made.body;
  assert.equal(firstReturn.status, 'Refund Requested');
  assert.equal(firstReturn.refundAmount, orders.delivered.lines[0].total);
  assert.match(firstReturn.refundMethod, /UPI/);
  assert.equal(firstReturn.evidence.length, 1);
  assert.equal(db.prepare('SELECT user_id FROM return_requests WHERE id = ?').get(firstReturn.id).user_id, alice.user.id);

  const adminFeed = (await call('GET', '/api/notifications', { token: admin.token })).body;
  assert.equal(adminFeed.unread, 1);
  assert.equal(adminFeed.items[0].requestId, firstReturn.id);
  const customerFeed = (await call('GET', '/api/notifications', { token: alice.token })).body;
  assert.equal(customerFeed.items[0].title, 'Refund Requested');
});

test('a second request for the same item is refused', async () => {
  const again = await ask(alice, orders.delivered);
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'DUPLICATE');
  const other = (await call('GET', `/api/orders/${orders.delivered.id}/return-eligibility`, { token: alice.token })).body;
  assert.equal(other.lines[0].canRequest, false);
  assert.equal(other.lines[0].existing.id, firstReturn.id);
  assert.equal(other.lines[1].canRequest, true);
});

test('exchange: only available variants of the same product', async () => {
  const exchange = (size) => ask(alice, orders.delivered, { type: 'exchange', reason: 'Size or fit issue', exchange: { size } }, 1);
  assert.equal((await exchange('XXL')).status, 400); // not a size this product comes in
  assert.equal((await exchange()).status, 400); // a size is required
  const gone = await exchange('UK 10'); // exists, but out of stock
  assert.equal(gone.status, 409);
  assert.equal(gone.body.code, 'VARIANT_UNAVAILABLE');
  const done = await exchange('UK 9');
  assert.equal(done.status, 201);
  assert.equal(done.body.type, 'exchange');
  assert.equal(done.body.status, 'Exchange Requested');
  assert.deepEqual(done.body.exchange, { size: 'UK 9' });
  assert.equal(done.body.refundAmount, 0);
});

test('customers only ever see their own requests', async () => {
  assert.equal((await call('GET', '/api/returns', { token: alice.token })).body.length, 2);
  assert.deepEqual((await call('GET', '/api/returns', { token: bob.token })).body, []);
  assert.equal((await call('GET', `/api/returns/${firstReturn.id}`, { token: bob.token })).status, 404);
  assert.equal((await call('GET', `/api/returns/${firstReturn.id}`, { token: alice.token })).status, 200);
  assert.equal((await call('GET', `/api/orders/${orders.delivered.id}/return-eligibility`, { token: bob.token })).status, 404);
  const bobFeed = (await call('GET', '/api/notifications', { token: bob.token })).body;
  assert.equal(bobFeed.items.length, 0);
  assert.equal((await call('POST', `/api/notifications/${(await call('GET', '/api/notifications', { token: alice.token })).body.items[0].id}/read`, { token: bob.token })).status, 404);
});

test('only administrators reach the admin API', async () => {
  for (const [method, path] of [
    ['GET', '/api/admin/returns'], ['GET', '/api/admin/returns/summary'], ['GET', `/api/admin/returns/${firstReturn.id}`],
    ['POST', `/api/admin/returns/${firstReturn.id}/approve`], ['POST', `/api/admin/returns/${firstReturn.id}/status`],
  ]) {
    const body = method === 'GET' ? undefined : {};
    assert.equal((await call(method, path, { token: alice.token, body })).status, 403, path);
    assert.equal((await call(method, path, { body })).status, 401, path);
  }
  assert.equal(db.prepare('SELECT status FROM return_requests WHERE id = ?').get(firstReturn.id).status, 'Refund Requested');
});

test('admin dashboard summary, search, filters and details', async () => {
  const summary = (await call('GET', '/api/admin/returns/summary', { token: admin.token })).body;
  assert.deepEqual([summary.total, summary.pending, summary.exchanges, summary.rejected], [2, 2, 1, 0]);
  const list = async (query) => (await call('GET', `/api/admin/returns?${query}`, { token: admin.token })).body;
  assert.equal((await list('')).total, 2);
  assert.equal((await list(`q=${orders.delivered.id}`)).total, 2);
  assert.equal((await list('q=alice')).total, 2);
  assert.equal((await list('q=bob')).total, 0);
  assert.equal((await list('type=exchange')).items[0].type, 'exchange');
  assert.equal((await list('status=Refund Requested')).total, 1);
  assert.equal((await list('status=pending')).total, 2); // a dashboard group: return and exchange requests awaiting review
  assert.equal((await list('status=completed')).total, 0);
  assert.equal((await list(`from=${istDay(new Date())}&to=${istDay(new Date())}`)).total, 2);
  assert.equal((await list('from=2999-01-01')).total, 0);
  assert.equal((await list('pageSize=1&page=2')).items.length, 1);
  const detail = (await call('GET', `/api/admin/returns/${firstReturn.id}`, { token: admin.token })).body;
  assert.equal(detail.customer.email, 'alice@test.local');
  assert.equal(detail.order.id, orders.delivered.id);
  assert.equal(detail.events.length, 1);
  assert.equal(detail.eligibilityAtRequest.withinWindow, true);
});

test('status changes follow the flow, are recorded and reach the customer', async () => {
  const url = (action) => `/api/admin/returns/${firstReturn.id}/${action}`;
  const move = (status, extra = {}) => call('POST', url('status'), { token: admin.token, body: { status, ...extra } });
  assert.equal((await move('Refund Completed', { reference: 'x' })).status, 409); // cannot skip steps
  assert.equal((await move('Exchange Approved')).status, 409);
  assert.equal((await call('POST', url('approve'), { token: admin.token, body: {} })).body.status, 'Return Approved');
  assert.equal((await call('POST', url('approve'), { token: admin.token, body: {} })).status, 409); // not twice
  assert.equal((await move('Product Pickup Scheduled', { note: 'Courier tomorrow' })).status, 200);
  assert.equal((await move('Product Received')).status, 200);
  assert.equal((await move('Refund Rejected', { reason: 'late' })).status, 409); // too late to reject once received
  assert.equal((await move('Refund Processing')).status, 200);
  assert.equal((await move('Refund Completed')).status, 400); // needs a reference
  assert.equal(db.prepare('SELECT status FROM return_requests WHERE id = ?').get(firstReturn.id).status, 'Refund Processing');
  const done = await move('Refund Completed', { reference: 'UTR-123' });
  assert.equal(done.body.status, 'Refund Completed');
  assert.equal(done.body.refundReference, 'UTR-123');
  assert.equal((await move('Refund Processing')).status, 409); // finished requests are closed

  const mine = (await call('GET', `/api/returns/${firstReturn.id}`, { token: alice.token })).body;
  assert.deepEqual(mine.events.map((e) => e.status), ['Refund Requested', 'Return Approved', 'Product Pickup Scheduled', 'Product Received', 'Refund Processing', 'Refund Completed']);
  assert.ok(mine.events.every((e) => e.at && e.byName));
  assert.equal(mine.events[1].byRole, 'admin');
  assert.equal((await call('GET', '/api/notifications', { token: alice.token })).body.items[0].title, 'Refund Completed');
});

test('rejection needs a reason, is final, and the customer sees it', async () => {
  const exchange = db.prepare("SELECT id FROM return_requests WHERE type = 'exchange'").get().id;
  assert.equal((await call('POST', `/api/admin/returns/${exchange}/reject`, { token: admin.token, body: {} })).status, 400);
  assert.equal((await call('POST', `/api/admin/returns/${exchange}/reject`, { token: alice.token, body: { reason: 'no' } })).status, 403);
  const rejected = await call('POST', `/api/admin/returns/${exchange}/reject`, { token: admin.token, body: { reason: 'Item was used' } });
  assert.equal(rejected.body.status, 'Exchange Rejected');
  assert.equal(rejected.body.rejectionReason, 'Item was used');
  assert.deepEqual(rejected.body.nextStatuses, []);
  assert.equal((await call('POST', `/api/admin/returns/${exchange}/approve`, { token: admin.token, body: {} })).status, 409);
  const note = (await call('GET', '/api/notifications', { token: alice.token })).body.items[0];
  assert.equal(note.title, 'Exchange Rejected');
  assert.match(note.message, /Item was used/);
});

test('notifications: mark one and all as read', async () => {
  const feed = (await call('GET', '/api/notifications', { token: admin.token })).body;
  assert.equal(feed.unread, 2);
  assert.equal((await call('POST', `/api/notifications/${feed.items[0].id}/read`, { token: admin.token })).status, 204);
  assert.equal((await call('GET', '/api/notifications', { token: admin.token })).body.unread, 1);
  assert.equal((await call('POST', '/api/notifications/read-all', { token: admin.token })).status, 204);
  assert.equal((await call('GET', '/api/notifications', { token: admin.token })).body.unread, 0);
  assert.equal((await call('GET', '/api/notifications', { token: alice.token })).body.unread > 0, true); // admin's read-all leaves customers alone
});

test('the order date cannot be moved to after its return request', async () => {
  // Requests were made today, so a date in the future is already refused; an earlier date is fine.
  const res = await call('PATCH', `/api/admin/orders/${orders.delivered.id}/date`, { token: admin.token, body: { date: istDay(new Date(Date.now() - 5 * 86_400_000)), reason: 'test' } });
  assert.equal(res.status, 200);
  db.prepare('UPDATE return_requests SET created_at = ? WHERE order_id = ?').run(new Date(Date.now() - 4 * 86_400_000).toISOString(), orders.delivered.id);
  const later = await call('PATCH', `/api/admin/orders/${orders.delivered.id}/date`, { token: admin.token, body: { date: istDay(new Date(Date.now() - 2 * 86_400_000)), reason: 'test' } });
  assert.equal(later.status, 400);
});

test('ensureAdmin creates the admin, then resets its password, and never promotes a customer', async () => {
  const db = openDatabase(':memory:');
  const cfg = { name: 'A', email: 'Boss@Test.local', password: 'first-password-1' };
  assert.equal(await ensureAdmin(db, cfg), 'created');
  assert.equal(await ensureAdmin(db, cfg), 'exists');
  assert.equal(await ensureAdmin(db, { ...cfg, password: 'second-password-2' }), 'updated');
  assert.equal(await ensureAdmin(db, { ...cfg, password: 'second-password-2' }), 'exists');
  await createUser(db, { name: 'C', email: 'cust@test.local', password: 'customer-pass-1' });
  assert.equal(await ensureAdmin(db, { name: 'C', email: 'cust@test.local', password: 'other-pass-123' }), 'taken');
});
