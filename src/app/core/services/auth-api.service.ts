import { Injectable } from '@angular/core';
import { AuthError, AuthSession, AuthUser, Credentials, Registration } from '../models/auth.model';
import { readStorage, writeStorage } from '../utils/storage';

const ACCOUNTS_KEY = 'cloute.api.accounts';
const SESSIONS_KEY = 'cloute.api.sessions';
const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;

interface Account {
  user: AuthUser;
  passwordHash: string;
}

interface TokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

/**
 * Stand-in for the authentication backend (POST /auth/login, /auth/register, /auth/logout, GET /auth/me).
 * Accounts and active sessions live in this browser. To connect a real API, replace the method bodies
 * with HttpClient calls; AuthService and everything above it stay unchanged.
 * Demo only: the password hash below is not a substitute for server-side password storage.
 */
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  async register(input: Registration): Promise<AuthSession> {
    const accounts = this.accounts();
    const email = normalise(input.email);
    if (accounts.some((a) => a.user.email === email)) {
      throw new AuthError('EMAIL_TAKEN', 'An account with this email already exists.');
    }
    const user: AuthUser = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      email,
      mobile: input.mobile.trim(),
      gender: '',
      dateOfBirth: '',
      accountType: 'CLOUTE customer',
    };
    this.save([...accounts, { user, passwordHash: await hash(email, input.password) }]);
    return this.issue(user);
  }

  async login({ email, password }: Credentials): Promise<AuthSession> {
    const key = normalise(email);
    const account = this.accounts().find((a) => a.user.email === key);
    if (!account || account.passwordHash !== (await hash(key, password))) {
      throw new AuthError('INVALID_CREDENTIALS', 'Incorrect email or password.');
    }
    return this.issue(account.user);
  }

  /** Returns the user for a token that is well formed, unexpired and still active on the server; otherwise null. */
  verify(token: string | null): AuthUser | null {
    const payload = token ? decode(token) : null;
    if (!payload || payload.exp * 1000 <= Date.now() || !this.sessions().includes(payload.jti)) return null;
    return this.accounts().find((a) => a.user.id === payload.sub)?.user ?? null;
  }

  /** Seconds since epoch at which the token expires, or null if it cannot be read. */
  expiry(token: string): number | null {
    return decode(token)?.exp ?? null;
  }

  /** Ends the session on the "server" so the token stops working even if a copy of it exists elsewhere. */
  logout(token: string | null): void {
    const payload = token ? decode(token) : null;
    if (payload) writeStorage(SESSIONS_KEY, this.sessions().filter((id) => id !== payload.jti));
  }

  updateProfile(token: string, changes: Partial<AuthUser>): AuthUser | null {
    const current = this.verify(token);
    if (!current) return null;
    const next: AuthUser = { ...current, ...changes, id: current.id, email: current.email, accountType: current.accountType };
    this.save(this.accounts().map((a) => (a.user.id === current.id ? { ...a, user: next } : a)));
    return next;
  }

  private issue(user: AuthUser): AuthSession {
    const payload: TokenPayload = {
      sub: user.id,
      jti: crypto.randomUUID(),
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
    };
    writeStorage(SESSIONS_KEY, [...this.sessions(), payload.jti]);
    return { token: `${btoa(JSON.stringify(payload))}.mock`, user };
  }

  private accounts(): Account[] {
    const saved = readStorage(ACCOUNTS_KEY);
    return Array.isArray(saved) ? (saved as Account[]) : [];
  }

  private save(accounts: Account[]): void {
    writeStorage(ACCOUNTS_KEY, accounts);
  }

  private sessions(): string[] {
    const saved = readStorage(SESSIONS_KEY);
    return Array.isArray(saved) ? (saved as string[]) : [];
  }
}

function normalise(email: string): string {
  return email.trim().toLowerCase();
}

function decode(token: string): TokenPayload | null {
  try {
    const p = JSON.parse(atob(token.split('.')[0])) as Partial<TokenPayload>;
    return typeof p.sub === 'string' && typeof p.jti === 'string' && typeof p.exp === 'number' ? (p as TokenPayload) : null;
  } catch {
    return null;
  }
}

async function hash(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${email}:${password}`);
  const digest = await crypto.subtle?.digest('SHA-256', data);
  if (!digest) throw new AuthError('UNAVAILABLE', 'Sign-in needs a secure (https or localhost) connection.');
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
