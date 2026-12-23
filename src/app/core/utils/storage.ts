/**
 * localStorage wrappers that never throw (private mode, quota, blocked site data, corrupted JSON).
 * If localStorage refuses a write, the value is kept in sessionStorage, and in memory as a last
 * resort, so that signing in still works.
 */
const memory = new Map<string, string>();

function attempt<T>(work: () => T): T | undefined {
  try {
    return work();
  } catch {
    return undefined;
  }
}

export function readStorage(key: string): unknown {
  const raw = memory.get(key) ?? attempt(() => sessionStorage.getItem(key)) ?? attempt(() => localStorage.getItem(key));
  return raw == null ? null : (attempt(() => JSON.parse(raw)) ?? null);
}

export function writeStorage(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  // Overwrite in place: removing first would let another tab see the key as missing.
  if (attempt(() => (localStorage.setItem(key, raw), localStorage.getItem(key) === raw))) {
    memory.delete(key);
    attempt(() => sessionStorage.removeItem(key));
    return;
  }
  removeStorage(key); // no older copy may shadow the fallback
  if (attempt(() => (sessionStorage.setItem(key, raw), true))) return;
  memory.set(key, raw);
}

export function removeStorage(key: string): void {
  memory.delete(key);
  attempt(() => localStorage.removeItem(key));
  attempt(() => sessionStorage.removeItem(key));
}
