import { Injectable, inject } from '@angular/core';
import { AdminUser, USER_ROLES, UserDraft } from './admin.model';
import { RoleStore } from './role.store';
import { SAMPLE_USERS } from './sample.data';
import { nextId, storedList } from './stored-list';

/** Replace with the users API. Passwords are never stored here. */
@Injectable({ providedIn: 'root' })
export class UserStore {
  private readonly roleStore = inject(RoleStore);
  private readonly list = storedList<AdminUser>('cloute.admin.users', SAMPLE_USERS, (u) =>
    Boolean(u && typeof u.id === 'string' && typeof u.name === 'string' && typeof u.email === 'string' && USER_ROLES.includes(u.role) && !Number.isNaN(Date.parse(u.joinedAt))),
  );
  /** Newest first. */
  readonly users = this.list.asReadonly();

  getById(id: string | undefined): AdminUser | undefined {
    return this.users().find((user) => user.id === id);
  }

  emailTaken(email: string, exceptId?: string): boolean {
    const wanted = email.trim().toLowerCase();
    return this.users().some((u) => u.id !== exceptId && u.email.toLowerCase() === wanted);
  }

  add(draft: UserDraft): AdminUser {
    const user = { ...draft, id: nextId('USR', this.users().map((u) => u.id)), joinedAt: new Date().toISOString() };
    this.list.update((users) => [user, ...users]);
    return user;
  }

  update(id: string, draft: UserDraft): void {
    this.list.update((users) => users.map((u) => (u.id === id ? { ...u, ...draft } : u)));
  }

  remove(id: string): void {
    this.list.update((users) => users.filter((u) => u.id !== id));
    this.roleStore.unassign(id);
  }
}
