import { Injectable } from '@angular/core';
import { AccessRole, RoleDraft } from './admin.model';
import { SAMPLE_ROLES } from './sample.data';
import { nextId, storedList } from './stored-list';

/** Replace with the roles API. Permissions are recorded here but not enforced. */
@Injectable({ providedIn: 'root' })
export class RoleStore {
  private readonly list = storedList<AccessRole>('cloute.admin.roles', SAMPLE_ROLES, (r) =>
    Boolean(r && typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.userIds) && Array.isArray(r.permissions)),
  );
  readonly roles = this.list.asReadonly();

  getById(id: string | undefined): AccessRole | undefined {
    return this.roles().find((role) => role.id === id);
  }

  add(draft: RoleDraft): AccessRole {
    const role = { ...draft, id: nextId('ROL', this.roles().map((r) => r.id), 3) };
    this.list.update((roles) => [...roles, role]);
    return role;
  }

  update(id: string, draft: RoleDraft): void {
    this.list.update((roles) => roles.map((r) => (r.id === id ? { ...draft, id } : r)));
  }

  remove(id: string): void {
    this.list.update((roles) => roles.filter((r) => r.id !== id));
  }

  unassign(userId: string): void {
    this.list.update((roles) => roles.map((r) => ({ ...r, userIds: r.userIds.filter((u) => u !== userId) })));
  }
}
