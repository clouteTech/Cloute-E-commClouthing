/** SHA-256 of a password. Demonstration only: a real system hashes with a salt on the server. */
export async function hashPassword(value: string): Promise<string> {
  // crypto.subtle only exists on https and localhost.
  if (!globalThis.crypto?.subtle) return `plain:${btoa(encodeURIComponent(value))}`;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** At least 8 characters with a number and a symbol. */
export const STRONG_PASSWORD = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
