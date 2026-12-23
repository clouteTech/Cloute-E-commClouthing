import { Injectable, inject } from '@angular/core';
import { ALL_PERMISSIONS, Role, isDefaultRole, isLockedRole, nextId, permissionsOf } from './account.model';
import { AccountStore } from './account.store';
import { PermissionService } from './permission.service';

export type RoleDraft = Pick<Role, 'name' | 'description' | 'status' | 'permissions'>;

@Injectable({ providedIn: 'root' })
export class RoleManagementService {
  private readonly store = inject(AccountStore);
  private readonly permissions = inject(PermissionService);

  readonly roles = this.store.roles;

  getById(id: string | undefined): Role | undefined {
    return this.roles().find((r) => r.id === id);
  }

  userCount(id: string): number {
    return this.store.accounts().filter((a) => a.roleId === id && !a.deletedAt).length;
  }

  nameTaken(name: string, exceptId?: string): boolean {
    const wanted = name.trim().toLowerCase();
    return this.roles().some((r) => r.id !== exceptId && r.name.toLowerCase() === wanted);
  }

  canEdit(role: Role): boolean {
    if (isLockedRole(role.id) || !this.permissions.can('roles:edit')) return false;
    // Nobody but the Super Admin may change the role they hold themselves.
    return this.permissions.isSuperAdmin() || role.id !== this.permissions.account()?.roleId;
  }

  canDelete(role: Role): boolean {
    return !isDefaultRole(role.id) && this.permissions.can('roles:delete');
  }

  save(draft: RoleDraft, id?: string): Role {
    const current = id ? this.getById(id) : undefined;
    if (id && !current) throw new Error('This role no longer exists.');
    if (current ? !this.canEdit(current) : !this.permissions.can('roles:create')) throw new Error('You do not have permission to save this role.');
    const name = current && isDefaultRole(current.id) ? current.name : draft.name.trim();
    if (!name) throw new Error('Enter a role name.');
    if (this.nameTaken(name, id)) throw new Error('A role with this name already exists.');
    const permissions = ALL_PERMISSIONS.filter((p) => draft.permissions.includes(p));
    if (!this.permissions.isSuperAdmin()) {
      const mine = permissionsOf(this.permissions.account(), this.roles());
      if (permissions.some((p) => !mine.has(p) && !current?.permissions.includes(p))) throw new Error('You cannot grant permissions that you do not have.');
    }
    const now = new Date().toISOString();
    const role: Role = {
      id: current?.id ?? nextId('ROL', this.roles().map((r) => r.id), 8, 3),
      name, description: draft.description.trim(), status: draft.status, permissions,
      createdAt: current?.createdAt ?? now, updatedAt: now,
    };
    this.store.updateRoles((list) => (current ? list.map((r) => (r.id === role.id ? role : r)) : [...list, role]));
    return role;
  }

  remove(id: string): void {
    const role = this.getById(id);
    if (!role || !this.canDelete(role)) throw new Error('This role cannot be deleted.');
    if (this.store.accounts().some((a) => a.roleId === id)) throw new Error(`"${role.name}" is assigned to one or more accounts. Give them another role first.`);
    this.store.updateRoles((list) => list.filter((r) => r.id !== id));
  }
}
