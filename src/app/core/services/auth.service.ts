import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthSession, AuthUser, Credentials, Registration } from '../models/auth.model';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { AuthApiService } from './auth-api.service';
import { ToastService } from './toast.service';

const TOKEN_KEY = 'cloute.auth.token';
const USER_KEY = 'cloute.auth.user';
/** Keys written by earlier versions that hold a previous user's profile. */
const LEGACY_KEYS = ['cloute.customer'];

/** Pages that need a signed-in user. Keep in step with the routes that use authGuard. */
const PROTECTED_PREFIXES = ['/account', '/orders', '/checkout', '/order-confirmation', '/track-order', '/admin'];

/**
 * The one source of truth for who is signed in. The token is authoritative: it is re-checked against
 * storage and the API on start-up, on every guarded navigation, when the tab regains focus, and when
 * another tab changes storage, so clearing storage signs the user out without a manual refresh.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApiService);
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
    this.scheduleExpiry();
    const w = this.window;
    if (w) {
      w.addEventListener('storage', () => this.check());
      w.addEventListener('focus', () => this.check());
      w.document.addEventListener('visibilitychange', () => w.document.visibilityState === 'visible' && this.check());
    }
  }

  async login(credentials: Credentials): Promise<void> {
    this.start(await this.api.login(credentials));
  }

  async register(registration: Registration): Promise<void> {
    this.start(await this.api.register(registration));
  }

  /** Ends the server session, clears every stored trace of the user and returns to the login page. */
  async logout(message = 'You have been logged out.'): Promise<void> {
    this.api.logout(this.token());
    this.clear();
    this.toast.info(message);
    await this.router.navigateByUrl('/login');
  }

  /** Re-reads storage and re-validates the token. Returns whether the user is signed in. */
  check(): boolean {
    const had = this.session() !== null;
    const next = this.restore();
    this.session.set(next);
    this.scheduleExpiry();
    if (had && !next) this.onSessionLost();
    return next !== null;
  }

  updateProfile(changes: Partial<AuthUser>): void {
    const token = this.token();
    const user = token ? this.api.updateProfile(token, changes) : null;
    if (token && user) this.persist({ token, user });
  }

  private start(session: AuthSession): void {
    this.persist(session);
    this.scheduleExpiry();
  }

  private persist(session: AuthSession): void {
    writeStorage(TOKEN_KEY, session.token);
    writeStorage(USER_KEY, session.user);
    this.session.set(session);
  }

  private restore(): AuthSession | null {
    const token = readStorage(TOKEN_KEY);
    const user = typeof token === 'string' ? this.api.verify(token) : null;
    if (typeof token !== 'string' || !user) {
      // Missing, expired, revoked or tampered: remove whatever is left over.
      if (readStorage(TOKEN_KEY) !== null || readStorage(USER_KEY) !== null) this.clearStorage();
      return null;
    }
    if (JSON.stringify(readStorage(USER_KEY)) !== JSON.stringify(user)) writeStorage(USER_KEY, user);
    return { token, user };
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.clearStorage();
    this.session.set(null);
  }

  private clearStorage(): void {
    [TOKEN_KEY, USER_KEY, ...LEGACY_KEYS].forEach(removeStorage);
  }

  private onSessionLost(): void {
    const url = this.router.url;
    if (PROTECTED_PREFIXES.some((p) => url === p || url.startsWith(`${p}/`) || url.startsWith(`${p}?`))) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: url } });
    }
  }

  private scheduleExpiry(): void {
    clearTimeout(this.expiryTimer);
    const token = this.token();
    const exp = token ? this.api.expiry(token) : null;
    if (!exp) return;
    // setTimeout overflows past ~24.8 days; sessions are far shorter, but cap anyway.
    const delay = Math.min(exp * 1000 - Date.now(), 2 ** 31 - 1);
    this.expiryTimer = setTimeout(() => {
      if (!this.check()) this.toast.info('Your session has expired. Please log in again.');
    }, Math.max(delay, 0) + 50);
  }
}
