import { Injectable, computed, inject } from '@angular/core';
import { DEMO_MODE } from '../demo/demo-mode';
import { AuthService } from '../services/auth.service';
import { ALL_PERMISSIONS, SUPER_ADMIN_ROLE, permissionsOf } from './account.model';
import { AccountStore } from './account.store';

/** Admin pages in menu order, with the permission each needs. */
export const ADMIN_PAGES: readonly (readonly [path: string, permission: string])[] = [
  ['/admin', 'dashboard:view'], ['/admin/users', 'users:view'], ['/admin/roles', 'roles:view'], ['/admin/orders', 'orders:view'],
  ['/admin/returns', 'returns:view'], ['/admin/products', 'products:view'], ['/admin/inventory', 'inventory:view'], ['/admin/customers', 'users:view'],
  ['/admin/payments', 'payments:view'], ['/admin/categories', 'categories:view'], ['/admin/reports', 'reports:view'],
  ['/admin/settings', 'settings:view'], ['/admin/masters/warehouses', 'settings:view'], ['/admin/masters/pincodes', 'settings:view'],
];

/** Frontend permission checks. They hide and block screens; they are not security. */
@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly auth = inject(AuthService);
  private readonly store = inject(AccountStore);

  readonly account = computed(() => this.store.accounts().find((a) => a.id === this.auth.user()?.id));
  readonly isSuperAdmin = computed(() => !DEMO_MODE || this.account()?.roleId === SUPER_ADMIN_ROLE);
  readonly roleName = computed(() => this.store.roles().find((r) => r.id === this.account()?.roleId)?.name ?? 'Administrator');

  private readonly granted = computed<ReadonlySet<string>>(() => {
    // With the backend (not used by this build) the server's admin role means everything.
    if (!DEMO_MODE) return new Set(this.auth.user()?.role === 'admin' ? ALL_PERMISSIONS : []);
    return permissionsOf(this.account(), this.store.roles());
  });

  can(permission: string): boolean {
    return this.granted().has(permission);
  }

  home(): string {
    return ADMIN_PAGES.find(([, permission]) => this.can(permission))?.[0] ?? '/admin/no-access';
  }
}
