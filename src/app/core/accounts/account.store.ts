import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { readStorage, writeStorage } from '../utils/storage';
import { Account, CUSTOMER_ROLE, Role, SUPER_ADMIN_ROLE, splitName } from './account.model';
import { defaultRoles, firstSuperAdmin } from './default-data';

export const USERS_KEY = 'cloute_users';
export const ROLES_KEY = 'cloute_roles';
/** Where earlier versions kept customer accounts. */
const OLD_DB_KEY = 'cloute.demo.db';

const readList = <T>(key: string): T[] | null => {
  const saved = readStorage(key);
  return Array.isArray(saved) ? (saved as T[]) : null;
};

/**
 * Accounts and roles in localStorage (two separate entities). Every change re-reads storage first, so
 * one tab never overwrites another, and the signals update the screens at once.
 */
@Injectable({ providedIn: 'root' })
export class AccountStore {
  private readonly accountList = signal<readonly Account[]>([]);
  private readonly roleList = signal<readonly Role[]>([]);
  readonly accounts = this.accountList.asReadonly();
  readonly roles = this.roleList.asReadonly();

  constructor() {
    this.seed();
    this.refresh();
    inject(DOCUMENT).defaultView?.addEventListener('storage', (event) => {
      if (event.key === null || event.key === USERS_KEY || event.key === ROLES_KEY) this.refresh();
    });
  }

  refresh(): void {
    this.accountList.set(readList<Account>(USERS_KEY) ?? []);
    this.roleList.set(readList<Role>(ROLES_KEY) ?? []);
  }

  updateAccounts(change: (list: Account[]) => Account[]): void {
    this.refresh();
    writeStorage(USERS_KEY, change([...this.accountList()]));
    this.refresh();
  }

  updateRoles(change: (list: Role[]) => Role[]): void {
    this.refresh();
    writeStorage(ROLES_KEY, change([...this.roleList()]));
    this.refresh();
  }

  patch(id: string, changes: Partial<Account>): void {
    this.updateAccounts((list) => list.map((a) => (a.id === id ? { ...a, ...changes } : a)));
  }

  private seed(): void {
    if (!readList(ROLES_KEY)) writeStorage(ROLES_KEY, defaultRoles());
    const saved = readList<Account>(USERS_KEY);
    const list = saved ?? this.fromOlderVersion();
    if (!list.some((a) => a.roleId === SUPER_ADMIN_ROLE && !a.deletedAt)) list.unshift(firstSuperAdmin());
    else if (saved) return;
    writeStorage(USERS_KEY, list);
  }

  /** Customers who registered before User Management keep their ID, password and orders. */
  private fromOlderVersion(): Account[] {
    const old = (readStorage(OLD_DB_KEY) as { accounts?: { user: Record<string, any>; passwordHash?: string }[] } | null)?.accounts ?? [];
    return old.filter((a) => a.user?.['id'] && a.user['role'] === 'customer').map(({ user, passwordHash }) => {
      // Old IDs begin with the creation time in base 36.
      const time = parseInt(String(user['id']).slice(5, 13), 36);
      return {
        ...splitName(String(user['name'] ?? '')),
        id: user['id'], email: user['email'] ?? '', mobile: user['mobile'] ?? '', accountType: 'customer', roleId: CUSTOMER_ROLE,
        status: 'Active', createdAt: new Date(time > 1.5e12 && time < Date.now() ? time : Date.now()).toISOString(),
        lastLoginAt: null, deletedAt: null, passwordHash, gender: user['gender'] ?? '', dateOfBirth: user['dateOfBirth'] ?? '', avatar: user['avatar'],
      } as Account;
    });
  }
}
