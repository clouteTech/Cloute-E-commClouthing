import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthSession, AuthUser, Credentials, Registration } from '../models/auth.model';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { AuthApiService } from './auth-api.service';
<<<<<<< HEAD
import { MobileVerificationService } from './mobile-verification.service';
import { ToastService } from './toast.service';

/** The whole login (token, user, expiry) is one entry, so no tab can ever read half of it. */
/** New name, so a tab still running an older version of the site cannot delete this login. */
const SESSION_KEY = 'cloute.auth.session.v2';
/** Keys written by earlier versions. Their data was shared by everyone using the browser, so it is removed. */
const LEGACY_KEYS = [
  'cloute.auth.user', 'cloute.customer', 'cloute.orders', 'cloute.addresses', 'cloute.wishlist',
  'cloute.api.accounts', 'cloute.api.sessions', 'cloute.auth.token', 'cloute.auth.session',
=======
import { ToastService } from './toast.service';

const TOKEN_KEY = 'cloute.auth.token';
const SESSION_KEY = 'cloute.auth.session';
/** Keys written by earlier versions. Their data was shared by everyone using the browser, so it is removed. */
const LEGACY_KEYS = [
  'cloute.auth.user', 'cloute.customer', 'cloute.orders', 'cloute.addresses', 'cloute.wishlist',
  'cloute.api.accounts', 'cloute.api.sessions',
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
];

/** Pages that need a signed-in user. Keep in step with the routes that use authGuard. */
const PROTECTED_PREFIXES = ['/account', '/orders', '/my-returns', '/invoice', '/checkout', '/order-confirmation', '/track-order', '/admin', '/wishlist'];

/**
 * The one source of truth for who is signed in. The token is authoritative: the server re-checks it on
 * start-up, on every guarded navigation and when the tab regains focus; storage is re-read when another
 * tab changes it, so logging out or switching user there applies here too.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApiService);
<<<<<<< HEAD
  private readonly verification = inject(MobileVerificationService);
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly window = inject(DOCUMENT).defaultView;
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly session = signal<AuthSession | null>(this.restore());

  readonly user = computed<AuthUser | null>(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  /** First name, for the compact header label. */
  readonly firstName = computed(() => this.user()?.name.trim().split(/\s+/)[0] ?? '');

  constructor() {
    LEGACY_KEYS.forEach(removeStorage);
    this.scheduleExpiry();
    const w = this.window;
    if (w) {
      w.addEventListener('storage', () => this.check());
      w.addEventListener('focus', () => void this.verify());
      w.document.addEventListener('visibilitychange', () => w.document.visibilityState === 'visible' && void this.verify());
    }
    // Deferred: the HTTP interceptor needs this service to be constructed first.
    queueMicrotask(() => void this.verify());
  }

  async login(credentials: Credentials): Promise<void> {
    this.start(await this.api.login(credentials));
  }

<<<<<<< HEAD
  async loginWithMobile(mobile: string): Promise<void> {
    this.start(await this.api.loginWithMobile(mobile));
  }

=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  async register(registration: Registration): Promise<void> {
    this.start(await this.api.register(registration));
  }

  /** Clears every stored trace of the user, ends the server session and returns to the login page. */
  async logout(message = 'You have been logged out.'): Promise<void> {
    const token = this.token();
    this.clear();
    if (token) await this.api.logout(token).catch(() => undefined);
    this.toast.info(message);
    await this.router.navigateByUrl('/login');
  }

  /** Re-reads storage, so a change made in another tab applies here. Returns whether a user is signed in. */
  check(): boolean {
    const before = this.session();
    const next = this.restore();
    this.session.set(next);
    this.scheduleExpiry();
<<<<<<< HEAD
    if (before && !next) {
      // Said on screen, so a lost login never just silently shows "Login" again.
      this.toast.info('You were signed out: the saved login was removed or expired.');
      this.onSessionLost();
    }
=======
    if (before && !next) this.onSessionLost();
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    // Another account signed in from another tab: leave any page or form belonging to the previous one.
    else if (before && next && before.user.id !== next.user.id) void this.router.navigateByUrl('/');
    return next !== null;
  }

  /** check(), then confirms the token with the server and refreshes the profile and role. */
  async verify(): Promise<boolean> {
    if (!this.check()) return false;
    const token = this.token()!;
    try {
      const { user, expiresAt } = await this.api.me();
      if (token === this.token()) this.persist({ token, user, expiresAt });
    } catch {
      // A rejected token is handled by the interceptor. If the server is unreachable, stay signed in.
    }
    return this.isAuthenticated();
  }

  /** The server refused the token. */
  expire(): void {
    this.clear();
    this.toast.info('Your session has expired. Please log in again.');
    this.onSessionLost();
  }

  async updateProfile(changes: Partial<AuthUser>): Promise<void> {
    const session = this.session();
    if (!session) return;
    // An omitted key would keep the old photo, so removal is sent as null.
    const body = 'avatar' in changes ? { ...changes, avatar: changes.avatar ?? null } : changes;
    const { user } = await this.api.updateProfile(body as Partial<AuthUser>);
    if (session.token === this.token()) this.persist({ ...session, user });
  }

  private start(session: AuthSession): void {
<<<<<<< HEAD
    this.verification.clear(); // the account now identifies the customer
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    this.persist(session);
    this.scheduleExpiry();
  }

  private persist(session: AuthSession): void {
<<<<<<< HEAD
    const changed = JSON.stringify(session) !== JSON.stringify(this.session());
    // Written only when different, so other tabs are not woken on every page change.
    if (JSON.stringify(readStorage(SESSION_KEY)) !== JSON.stringify(session)) writeStorage(SESSION_KEY, session);
    if (changed) this.session.set(session);
  }

  private restore(): AuthSession | null {
    const saved = readStorage(SESSION_KEY) as AuthSession | null;
    if (!saved?.token || !saved.user?.id || !(saved.expiresAt > Date.now())) {
      if (saved !== null) this.clearStorage(); // expired or damaged
      if (this.session?.()) console.warn('[auth] signed out: the saved login is', saved === null ? 'missing' : 'expired or damaged');
=======
    writeStorage(TOKEN_KEY, session.token);
    writeStorage(SESSION_KEY, session);
    if (JSON.stringify(session) !== JSON.stringify(this.session())) this.session.set(session);
  }

  private restore(): AuthSession | null {
    const token = readStorage(TOKEN_KEY);
    const saved = readStorage(SESSION_KEY) as AuthSession | null;
    if (typeof token !== 'string' || !saved?.user?.id || saved.token !== token || !(saved.expiresAt > Date.now())) {
      // Missing, expired or tampered: remove whatever is left over.
      if (readStorage(TOKEN_KEY) !== null || readStorage(SESSION_KEY) !== null) this.clearStorage();
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      return null;
    }
    // Keep the same object when nothing changed, so dependants are not reloaded.
    const current = this.session?.();
    return current && JSON.stringify(current) === JSON.stringify(saved) ? current : saved;
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.clearStorage();
<<<<<<< HEAD
    this.verification.clear();
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    this.session.set(null);
  }

  private clearStorage(): void {
<<<<<<< HEAD
    [SESSION_KEY, 'cloute.pincode'].forEach(removeStorage);
=======
    [TOKEN_KEY, SESSION_KEY, 'cloute.pincode'].forEach(removeStorage);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  }

  private onSessionLost(): void {
    const url = this.router.url;
    if (PROTECTED_PREFIXES.some((p) => url === p || url.startsWith(`${p}/`) || url.startsWith(`${p}?`))) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: url } });
    }
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const expiresAt = this.session()?.expiresAt;
    if (!expiresAt) return;
    // setTimeout overflows past ~24.8 days; sessions are far shorter, but cap anyway.
    const delay = Math.min(expiresAt - Date.now(), 2 ** 31 - 1);
    this.expiryTimer = setTimeout(() => {
      if (!this.check()) this.toast.info('Your session has expired. Please log in again.');
    }, Math.max(delay, 0) + 50);
  }
}
