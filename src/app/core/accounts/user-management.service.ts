import { Injectable, computed, inject } from '@angular/core';
import { EMAIL_PATTERN, MOBILE_PATTERN, normalizeMobile } from '../utils/validators';
import { readStorage } from '../utils/storage';
import { Order } from '../models/order.model';
import { Account, AccountStatus, AccountType, CUSTOMER_ROLE, PRIMARY_ADMIN_ID, SUPER_ADMIN_ROLE, nextId, permissionsOf } from './account.model';
import { AccountStore } from './account.store';
import { STRONG_PASSWORD, hashPassword } from './password';
import { PermissionService } from './permission.service';

export interface AccountDraft {
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  accountType: AccountType;
  roleId: string;
  status: AccountStatus;
  /** Only when creating. */
  password?: string;
}

/** Creating, editing and removing accounts. Every rule is checked here, not only in the forms. */
@Injectable({ providedIn: 'root' })
export class UserManagementService {
  private readonly store = inject(AccountStore);
  private readonly permissions = inject(PermissionService);

  readonly all = this.store.accounts;
  readonly accounts = computed(() => this.store.accounts().filter((a) => !a.deletedAt));

  getById(id: string | undefined): Account | undefined {
    return this.store.accounts().find((a) => a.id === id);
  }

  roleName(account: Account): string {
    return this.store.roles().find((r) => r.id === account.roleId)?.name ?? '—';
  }

  emailTaken(email: string, exceptId?: string): boolean {
    const wanted = email.trim().toLowerCase();
    return !!wanted && this.store.accounts().some((a) => a.id !== exceptId && a.email.toLowerCase() === wanted);
  }

  mobileTaken(mobile: string, exceptId?: string): boolean {
    const wanted = normalizeMobile(mobile);
    return !!wanted && this.store.accounts().some((a) => a.id !== exceptId && normalizeMobile(a.mobile) === wanted);
  }

  /** Whether the signed-in admin may change this account at all. */
  canEdit(target: Account): boolean {
    if (target.deletedAt || !this.permissions.can('users:edit') && !(target.accountType === 'admin' && this.permissions.can('admins.manage'))) return false;
    if (target.accountType === 'admin' && !this.permissions.can('admins.manage')) return false;
    return target.roleId !== SUPER_ADMIN_ROLE || this.permissions.isSuperAdmin();
  }

  canDelete(target: Account): boolean {
    return (
      !target.deletedAt && target.roleId !== SUPER_ADMIN_ROLE && target.id !== PRIMARY_ADMIN_ID && target.id !== this.permissions.account()?.id &&
      this.permissions.can('users:delete') && (target.accountType !== 'admin' || this.permissions.can('admins.manage'))
    );
  }

  async save(draft: AccountDraft, id?: string): Promise<Account> {
    const current = id ? this.getById(id) : undefined;
    if (id && !current) throw new Error('This account no longer exists.');
    if (current ? !this.canEdit(current) : !this.permissions.can('users:create') && !(draft.accountType === 'admin' && this.permissions.can('admins.manage'))) {
      throw new Error('You do not have permission to save this account.');
    }
    const firstName = draft.firstName.trim();
    const lastName = draft.lastName.trim();
    const email = draft.email.trim().toLowerCase();
    const mobile = normalizeMobile(draft.mobile);
    const roleId = draft.accountType === 'customer' ? CUSTOMER_ROLE : draft.roleId;

    if (!firstName) throw new Error('Enter a name.');
    // Accounts created with a mobile number have no email; it stays optional for them.
    if ((!current || current.email || draft.accountType === 'admin') && !EMAIL_PATTERN.test(email)) throw new Error('Enter a valid email address.');
    if (this.emailTaken(email, id)) throw new Error('Another account already uses this email.');
    if ((!current || current.mobile || draft.mobile) && !MOBILE_PATTERN.test(draft.mobile.trim())) throw new Error('Enter a valid 10-digit mobile number.');
    if (this.mobileTaken(mobile, id)) throw new Error('Another account already uses this mobile number.');
    if (!current && !STRONG_PASSWORD.test(draft.password ?? '')) throw new Error('Password needs 8 or more characters, with a number and a symbol.');
    if (draft.accountType === 'admin' && current && !current.passwordHash) throw new Error('This account has no password, so it cannot become an admin.');

    const typeChanged = !!current && current.accountType !== draft.accountType;
    const roleChanged = !current || current.roleId !== roleId;
    if (draft.accountType === 'admin' || typeChanged) {
      if (!this.permissions.can('admins.manage')) throw new Error('You need the "Manage Admin Accounts" permission.');
    }
    if (roleChanged && draft.accountType === 'admin') {
      if (!this.permissions.can('roles.assign')) throw new Error('You need the "Assign Roles" permission.');
      const role = this.store.roles().find((r) => r.id === roleId);
      if (!role || roleId === CUSTOMER_ROLE) throw new Error('Choose an admin role.');
      if (role.status !== 'Active') throw new Error('Choose an active role.');
      if (!this.permissions.isSuperAdmin()) {
        const mine = permissionsOf(this.permissions.account(), this.store.roles());
        if (roleId === SUPER_ADMIN_ROLE || role.permissions.some((p) => !mine.has(p))) throw new Error('You cannot assign a role with more access than your own.');
      }
    }
    if (current && current.status !== draft.status && !this.permissions.can('users.manage') && !this.permissions.can('admins.manage')) {
      throw new Error('You need the "Manage Users" permission to change the status.');
    }
    if (current && (current.id === PRIMARY_ADMIN_ID || current.id === this.permissions.account()?.id) && (roleId !== current.roleId || draft.status !== 'Active')) {
      throw new Error(current.id === PRIMARY_ADMIN_ID ? 'The main Super Admin cannot be demoted or disabled.' : 'You cannot change your own role or status.');
    }

    const passwordHash = current ? current.passwordHash : await hashPassword(draft.password!);
    const fields = { firstName, lastName, name: `${firstName} ${lastName}`.trim(), email, mobile, accountType: draft.accountType, roleId, status: draft.status };
    const account: Account = current
      ? { ...current, ...fields }
      : {
          ...fields, passwordHash, id: nextId('USR', this.store.accounts().map((a) => a.id), 1001),
          createdAt: new Date().toISOString(), lastLoginAt: null, deletedAt: null, gender: '', dateOfBirth: '',
        };
    this.store.updateAccounts((list) => (current ? list.map((a) => (a.id === account.id ? account : a)) : [...list, account]));
    return account;
  }

  /** Demo credential reset: the administrator types a new password. */
  async resetPassword(id: string, password: string): Promise<void> {
    const target = this.getById(id);
    if (!target || !this.permissions.can('admins.manage') || !this.canEdit(target)) throw new Error('You do not have permission to reset this password.');
    if (!STRONG_PASSWORD.test(password)) throw new Error('Password needs 8 or more characters, with a number and a symbol.');
    this.store.patch(id, { passwordHash: await hashPassword(password) });
  }

  setStatus(id: string, status: AccountStatus): Promise<Account> {
    const a = this.getById(id)!;
    return this.save({ ...a, status }, id);
  }

  /** Soft delete: the account can no longer sign in, and can be restored. */
  remove(id: string): void {
    const target = this.getById(id);
    if (!target || !this.canDelete(target)) throw new Error('This account cannot be deleted.');
    this.store.patch(id, { deletedAt: new Date().toISOString(), status: 'Inactive' });
  }

  restore(id: string): void {
    if (!this.permissions.can('users:delete')) throw new Error('You do not have permission to restore accounts.');
    this.store.patch(id, { deletedAt: null, status: 'Active' });
  }

  /** Orders this customer placed in this browser, newest first. */
  orderHistory(id: string): Order[] {
    const saved = readStorage('cloute.demo.db') as { orders?: Record<string, Order[]> } | null;
    return [...(saved?.orders?.[id] ?? [])].sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  }
}
