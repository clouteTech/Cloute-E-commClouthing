// Bangalore Master and Chennai Master: admin CRUD, validation, duplicates, and the delivery quote that reads them.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ensureAdmin } from '../src/admin-account.js';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';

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
const location = (changes = {}) => ({ locationName: 'Test Layout', pincode: '560998', distanceKm: 12.5, deliveryDays: 2, status: 'active', ...changes });
const quote = async (pincode) => (await call('GET', `/api/delivery/quote?pincode=${pincode}&amount=100`)).body;

before(async () => {
  db = openDatabase(':memory:');
  await ensureAdmin(db, { name: 'Admin', email: 'admin@test.local', password: 'admin-password-1' });
  server = createApp(db, []);
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
  alice = (await call('POST', '/api/auth/register', { body: { name: 'alice', email: 'alice@test.local', password: 'password-123', mobile: '' } })).body;
  admin = (await call('POST', '/api/auth/login', { body: { email: 'admin@test.local', password: 'admin-password-1' } })).body;
});
after(() => server.close());

test('the masters are filled once from the bundled pincode list', async () => {
  const bangalore = (await call('GET', '/api/admin/masters/bangalore', { token: admin.token })).body;
  const chennai = (await call('GET', '/api/admin/masters/chennai', { token: admin.token })).body;
  assert.ok(bangalore.length > 100 && bangalore.every((l) => l.city === 'Bangalore'));
  assert.ok(chennai.length > 50 && chennai.every((l) => l.city === 'Chennai'));
});

test('only an administrator can use the masters', async () => {
  assert.equal((await call('GET', '/api/admin/masters/bangalore')).status, 401);
  assert.equal((await call('GET', '/api/admin/masters/bangalore', { token: alice.token })).status, 403);
  assert.equal((await call('POST', '/api/admin/masters/bangalore', { token: alice.token, body: location() })).status, 403);
  assert.equal((await call('GET', '/api/admin/masters/mumbai', { token: admin.token })).status, 404);
});

test('location input is validated', async () => {
  const post = (changes, city = 'bangalore') => call('POST', `/api/admin/masters/${city}`, { token: admin.token, body: location(changes) });
  assert.equal((await post({ locationName: '  ' })).status, 400);
  assert.equal((await post({ pincode: '56009' })).status, 400);
  assert.equal((await post({ pincode: '5600AB' })).status, 400);
  assert.equal((await post({ pincode: '060099' })).status, 400);
  assert.equal((await post({ pincode: '600099' })).status, 400, 'a Chennai pincode does not belong in the Bangalore master');
  assert.equal((await post({ pincode: '560998' }, 'chennai')).status, 400);
  assert.equal((await post({ distanceKm: -1 })).status, 400);
  assert.equal((await post({ distanceKm: '12' })).status, 400);
  assert.equal((await post({ distanceKm: 3000 })).status, 400);
  assert.equal((await post({ deliveryDays: 0 })).status, 400);
  assert.equal((await post({ deliveryDays: 1.5 })).status, 400);
  assert.equal((await post({ status: 'maybe' })).status, 400);
});

test('add, view, edit and delete a location, and the quote follows it without any hard-coded dates', async () => {
  assert.equal((await quote('560998')).serviceable, false, 'not in the master yet');
  const created = await call('POST', '/api/admin/masters/bangalore', { token: admin.token, body: location() });
  assert.equal(created.status, 201);
  const { id } = created.body;
  assert.deepEqual([created.body.city, created.body.pincode, created.body.distanceKm, created.body.deliveryDays], ['Bangalore', '560998', 12.5, 2]);
  assert.equal((await call('GET', `/api/admin/masters/bangalore/${id}`, { token: admin.token })).body.locationName, 'Test Layout');
  assert.equal((await call('GET', `/api/admin/masters/chennai/${id}`, { token: admin.token })).status, 404, 'a location is only reachable through its own master');

  const q = await quote('560998');
  assert.deepEqual([q.serviceable, q.city, q.distanceKm, q.days], [true, 'Bangalore', 12.5, 2]);
  const expected = Date.now() + 2 * 86_400_000;
  assert.ok(Math.abs(Date.parse(q.estimatedDate) - expected) < 60_000, 'delivery date = today + configured days');

  // Changing the days changes the date.
  const saved = await call('PUT', `/api/admin/masters/bangalore/${id}`, { token: admin.token, body: location({ deliveryDays: 5, distanceKm: 40 }) });
  assert.equal(saved.status, 200);
  const q5 = await quote('560998');
  assert.deepEqual([q5.days, q5.distanceKm], [5, 40]);
  assert.ok(Math.abs(Date.parse(q5.estimatedDate) - (Date.now() + 5 * 86_400_000)) < 60_000);

  // Inactive pincodes are not deliverable.
  await call('PUT', `/api/admin/masters/bangalore/${id}`, { token: admin.token, body: location({ status: 'inactive' }) });
  const off = await quote('560998');
  assert.deepEqual([off.serviceable, off.message], [false, 'Delivery Not Available']);

  assert.equal((await call('DELETE', `/api/admin/masters/bangalore/${id}`, { token: admin.token })).status, 204);
  assert.equal((await call('GET', `/api/admin/masters/bangalore/${id}`, { token: admin.token })).status, 404);
  assert.equal((await call('DELETE', `/api/admin/masters/bangalore/${id}`, { token: admin.token })).status, 404);
});

test('a pincode cannot be added twice, in either master, or edited into a duplicate', async () => {
  const first = await call('POST', '/api/admin/masters/chennai', { token: admin.token, body: location({ pincode: '600199', locationName: 'First' }) });
  assert.equal(first.status, 201);
  const dup = await call('POST', '/api/admin/masters/chennai', { token: admin.token, body: location({ pincode: '600199', locationName: 'Second' }) });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.code, 'DUPLICATE');
  // 560001 was seeded in Bangalore; adding it again is refused.
  assert.equal((await call('POST', '/api/admin/masters/bangalore', { token: admin.token, body: location({ pincode: '560001' }) })).status, 409);
  const other = await call('POST', '/api/admin/masters/chennai', { token: admin.token, body: location({ pincode: '600198' }) });
  assert.equal((await call('PUT', `/api/admin/masters/chennai/${other.body.id}`, { token: admin.token, body: location({ pincode: '600199' }) })).status, 409);
  // Saving a location with its own pincode is not a duplicate.
  assert.equal((await call('PUT', `/api/admin/masters/chennai/${other.body.id}`, { token: admin.token, body: location({ pincode: '600198', deliveryDays: 4 }) })).status, 200);
});

test('several pincodes can sit under one city and each has its own days', async () => {
  const a = await call('POST', '/api/admin/masters/chennai', { token: admin.token, body: location({ pincode: '600301', deliveryDays: 2 }) });
  const b = await call('POST', '/api/admin/masters/chennai', { token: admin.token, body: location({ pincode: '600302', deliveryDays: 6 }) });
  assert.deepEqual([a.status, b.status], [201, 201]);
  assert.deepEqual([(await quote('600301')).days, (await quote('600302')).days], [2, 6]);
});
