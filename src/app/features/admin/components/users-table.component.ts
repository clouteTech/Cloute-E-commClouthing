import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideEye } from '@lucide/angular';
import { AdminUser } from '../data/admin.model';
import { AvatarComponent } from './avatar.component';

/** Compact list used on the dashboard. */
@Component({
  selector: 'app-users-table',
  imports: [AvatarComponent, LucideEye, RouterLink],
  template: `
    <div class="overflow-x-auto">
      <table class="admin-table min-w-[560px]">
        <thead>
          <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th class="text-right">Actions</th></tr>
        </thead>
        <tbody>
          @for (user of users(); track user.id) {
            <tr>
              <td><span class="flex items-center gap-2 whitespace-nowrap font-medium"><app-avatar [name]="user.name" />{{ user.name }}</span></td>
              <td class="text-muted">{{ user.email }}</td>
              <td>{{ user.role }}</td>
              <td><span class="badge" [class.badge-off]="!user.active">{{ user.active ? 'Active' : 'Inactive' }}</span></td>
              <td class="text-right">
                <a class="icon-btn" [routerLink]="['/admin/users', user.id]" [attr.aria-label]="'View ' + user.name"><svg lucideEye [size]="17"></svg></a>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="py-8 text-center text-muted">No users yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  host: { class: 'block min-w-0' },
})
export class UsersTableComponent {
  readonly users = input.required<readonly AdminUser[]>();
}
