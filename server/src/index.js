import { ensureAdmin } from './admin-account.js';
import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db.js';
import { assertWarehouse } from './delivery.js';

assertWarehouse();
const db = openDatabase();
const admin = await ensureAdmin(db, config.admin);
if (admin === 'created') console.log(`Administrator created: ${config.admin.email}`);
if (admin === 'updated') console.log(`Administrator password set from server/.env: ${config.admin.email}`);
if (admin === 'taken') console.warn('ADMIN_EMAIL belongs to a customer account, so no administrator was created. Use another email.');
if (!db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get()) {
  console.warn('No administrator yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env and restart.');
}

createApp(db).listen(config.port, config.host, () => console.log(`CLOUTE API on http://${config.host}:${config.port}`));
