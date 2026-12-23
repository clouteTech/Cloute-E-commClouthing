import { Injectable, computed, inject } from '@angular/core';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { AdminUser } from './admin.model';

/** Registered accounts in the shape the dashboard and search use. */
@Injectable({ providedIn: 'root' })
export class UserStore {
  private readonly management = inject(UserManagementService);
  /** Newest first. */
  readonly users = computed<readonly AdminUser[]>(() =>
    this.management
      .accounts()
      .map((a) => ({ id: a.id, name: a.name, email: a.email, mobile: a.mobile, role: this.management.roleName(a), active: a.status === 'Active', joinedAt: a.createdAt }))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt)),
  );
}
