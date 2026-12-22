// Usage: set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env (or the shell), then: npm run create-admin
import { ensureAdmin } from '../src/admin-account.js';
import { config } from '../src/config.js';
import { openDatabase } from '../src/db.js';

const db = openDatabase();
const result = await ensureAdmin(db, config.admin);
db.close();
console.log({
  created: `Administrator created: ${config.admin.email}`,
  exists: 'That administrator already exists with this password.',
  updated: `Administrator password updated: ${config.admin.email}`,
  taken: 'That email belongs to a customer account. Use another email.',
  skipped: 'Set ADMIN_EMAIL and ADMIN_PASSWORD first.',
}[result]);
