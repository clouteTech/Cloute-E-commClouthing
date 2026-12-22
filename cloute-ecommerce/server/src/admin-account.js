import { createUser, hashPassword, passwordMatches } from './auth.js';

/**
 * Makes sure the administrator in ADMIN_EMAIL / ADMIN_PASSWORD can sign in.
 * Creates it, or, if that email is already an administrator, sets its password to the configured one.
 * A customer account is never turned into an administrator.
 */
export async function ensureAdmin(db, { name, email, password }) {
  if (!email || !password) return 'skipped';
  const login = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id, role, password_hash FROM users WHERE email = ?').get(login);
  if (!existing) {
    await createUser(db, { name, email, password }, 'admin');
    return 'created';
  }
  if (existing.role !== 'admin') return 'taken';
  if (await passwordMatches(password, existing.password_hash)) return 'exists';
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(await hashPassword(password), existing.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
  return 'updated';
}
