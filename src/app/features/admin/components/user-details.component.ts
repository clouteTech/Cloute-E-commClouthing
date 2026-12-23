import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { orderBucket } from '../analytics/order.utils';
import { AvatarComponent } from './avatar.component';
import { RupeesPipe } from './rupees.pipe';
import { StatusPillComponent } from './status-pill.component';

/** Everything about one account. Used by the details popup and the profile page. */
@Component({
  selector: 'app-user-details',
  imports: [AvatarComponent, DatePipe, RupeesPipe, StatusPillComponent],
  template: `
    @if (account(); as a) {
      <div class="flex items-center gap-3">
        @if (a.avatar) { <img [src]="a.avatar" alt="" class="size-14 rounded-full object-cover" /> } @else { <app-avatar class="!size-14 !text-lg" [name]="a.name" /> }
        <div class="min-w-0">
          <p class="truncate text-lg font-bold">{{ a.name }}</p>
          <app-status-pill [status]="a.deletedAt ? 'Deleted' : a.status" />
        </div>
      </div>
      <dl class="mt-4 grid grid-cols-[8rem_minmax(0,1fr)] gap-y-2 text-[13px]">
        <dt class="text-muted">User ID</dt><dd>{{ a.id }}</dd>
        <dt class="text-muted">Email</dt><dd class="break-all">{{ a.email || '—' }}</dd>
        <dt class="text-muted">Mobile</dt><dd>{{ a.mobile || '—' }}</dd>
        <dt class="text-muted">Account type</dt><dd>{{ a.accountType === 'admin' ? 'Admin' : 'Customer' }}</dd>
        <dt class="text-muted">Assigned role</dt><dd>{{ role() }}</dd>
        <dt class="text-muted">Registered</dt><dd>{{ a.createdAt | date: 'd MMM y, h:mm a' }}</dd>
        <dt class="text-muted">Last login</dt><dd>{{ a.lastLoginAt ? (a.lastLoginAt | date: 'd MMM y, h:mm a') : 'Never' }}</dd>
      </dl>
      @if (a.accountType === 'customer') {
        <h3 class="mt-4 text-sm font-semibold">Order history</h3>
        <ul class="mt-1 max-h-56 overflow-y-auto text-[13px]">
          @for (row of orders(); track row.order.id) {
            <li class="flex justify-between gap-3 border-b border-line py-2">
              <span>#{{ row.order.id }} · {{ row.order.placedAt | date: 'd MMM y' }} · {{ row.status }}</span><span>{{ row.order.summary.total | rupees }}</span>
            </li>
          } @empty {
            <li class="py-2 text-muted">No orders yet.</li>
          }
        </ul>
      }
    } @else {
      <p class="text-sm text-muted">This account no longer exists.</p>
    }
  `,
  host: { class: 'block' },
})
export class UserDetailsComponent {
  readonly userId = input.required<string>();
  private readonly users = inject(UserManagementService);

  protected readonly account = computed(() => this.users.getById(this.userId()));
  protected readonly role = computed(() => (this.account() ? this.users.roleName(this.account()!) : ''));
  protected readonly orders = computed(() => this.users.orderHistory(this.userId()).map((order) => ({ order, status: orderBucket(order) })));
}
