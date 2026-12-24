import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ACCOUNT_STATUSES } from '../../../core/accounts/account.model';
import { UserManagementService } from '../../../core/accounts/user-management.service';
import { normalizeMobile } from '../../../core/utils/validators';
import { isRevenue } from '../analytics/order.utils';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatusPillComponent } from '../components/status-pill.component';
import { AdminOrdersStore } from '../data/admin-orders.store';

const PAGE_SIZE = 15;

/**
 * Every registered customer account, newest first. A customer appears here as soon as they sign up on the
 * website, because sign-up and this list use the same account store. Each account is one row, so nobody is listed twice.
 */
@Component({
  selector: 'app-admin-customers',
  imports: [DatePipe, PageHeaderComponent, RouterLink, RupeesPipe, StatusPillComponent],
  template: `
    <app-page-header heading="Customers" subtitle="Everyone who has registered on the website, with their orders.">
      <input #box type="search" class="field !w-64" placeholder="Search name, mobile or email" aria-label="Search customers" [value]="term()" (input)="term.set(box.value)" />
      <select #pick class="field !w-auto" aria-label="Filter by status" (change)="status.set(pick.value)">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
      </select>
    </app-page-header>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[860px]" data-testid="customers-table">
        <thead><tr>
          <th>Customer</th><th>Mobile</th><th>Email</th><th>Registered</th><th>Status</th>
          <th class="text-right">Orders</th><th class="text-right">Spent</th><th class="text-right">Actions</th>
        </tr></thead>
        <tbody>
          @for (customer of pageRows(); track customer.id) {
            <tr>
              <td><span class="block font-medium">{{ customer.name }}</span><span class="block text-xs text-muted">{{ customer.id }}</span></td>
              <td class="whitespace-nowrap">{{ customer.mobile ? '+91 ' + customer.mobile : '—' }}</td>
              <td class="max-w-56 truncate">{{ customer.email || '—' }}</td>
              <td class="whitespace-nowrap text-muted">{{ customer.createdAt | date: 'dd MMM yyyy' }}</td>
              <td><app-status-pill [status]="customer.status" /></td>
              <td class="text-right">{{ customer.orders }}</td>
              <td class="text-right">{{ customer.spent | rupees }}</td>
              <td class="whitespace-nowrap text-right">
                <a class="font-semibold text-primary underline" [routerLink]="['/admin/users', customer.id]">Profile</a>
                @if (customer.orders) { · <a class="font-semibold text-primary underline" routerLink="/admin/orders" [queryParams]="{ q: customer.name }">Orders</a> }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="py-8 text-center text-muted">{{ customers().length ? 'No customers match.' : 'No customers have registered yet.' }}</td></tr>
          }
        </tbody>
      </table>
      <div class="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted">
        <span>{{ rows().length }} customer{{ rows().length === 1 ? '' : 's' }} · page {{ current() }} of {{ pageCount() }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === 1" (click)="page.set(current() - 1)">Previous</button>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === pageCount()" (click)="page.set(current() + 1)">Next</button>
        </span>
      </div>
    </section>
  `,
})
export class CustomersComponent {
  readonly q = input<string>();
  private readonly users = inject(UserManagementService);
  /** All real orders, whatever date range or sample setting the dashboard uses. */
  private readonly orders = inject(AdminOrdersStore).orders;
  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly status = signal('');

  protected readonly customers = computed(() => {
    // Orders carry the delivery phone and email, not the account ID, so they are matched by those.
    const byMobile = new Map<string, { orders: number; spent: number }>();
    const byEmail = new Map<string, { orders: number; spent: number }>();
    for (const order of this.orders()) {
      const mobile = normalizeMobile(order.address.phone ?? '');
      const email = (order.address.email ?? '').trim().toLowerCase();
      for (const [map, key] of [[byMobile, mobile], [byEmail, email]] as const) {
        if (!key) continue;
        const entry = map.get(key) ?? { orders: 0, spent: 0 };
        entry.orders++;
        if (isRevenue(order)) entry.spent += order.summary.total;
        map.set(key, entry);
      }
    }
    return this.users
      .accounts()
      .filter((a) => a.accountType === 'customer')
      .map((a) => {
        const mobile = normalizeMobile(a.mobile);
        // The mobile match wins, so an order is never counted twice for one customer.
        const stats = (mobile && byMobile.get(mobile)) || (a.email && byEmail.get(a.email.toLowerCase())) || { orders: 0, spent: 0 };
        return { id: a.id, name: a.name, mobile, email: a.email, createdAt: a.createdAt, status: a.status, ...stats };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    const digits = term.replace(/\D/g, '');
    const status = this.status();
    return this.customers().filter(
      (c) =>
        (!status || c.status === status) &&
        (!term || `${c.name} ${c.email} ${c.id}`.toLowerCase().includes(term) || (digits.length >= 3 && c.mobile.includes(digits))),
    );
  });
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly page = linkedSignal({ source: () => this.rows(), computation: () => 1 });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageRows = computed(() => this.rows().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE));
}
