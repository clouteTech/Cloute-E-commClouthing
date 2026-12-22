import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isRevenue } from '../analytics/order.utils';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { DateRangePickerComponent } from '../components/date-range-picker.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-customers',
  imports: [DataSourceToggleComponent, DatePipe, DateRangePickerComponent, PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-page-header heading="Customers" subtitle="Everyone who ordered in the date range.">
      <input #box type="search" class="field !w-64" placeholder="Filter by name" aria-label="Filter customers" [value]="term()" (input)="term.set(box.value)" />
      <app-data-source-toggle />
      <app-date-range-picker />
    </app-page-header>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[520px]">
        <thead><tr><th>Customer</th><th class="text-right">Orders</th><th class="text-right">Spent</th><th>Last order</th><th class="text-right">Actions</th></tr></thead>
        <tbody>
          @for (customer of rows(); track customer.name) {
            <tr>
              <td class="font-medium">{{ customer.name }}</td>
              <td class="text-right">{{ customer.orders }}</td>
              <td class="text-right">{{ customer.spent | rupees }}</td>
              <td class="text-muted">{{ customer.last | date: 'dd MMM yyyy' }}</td>
              <td class="text-right"><a class="font-semibold text-primary underline" routerLink="/admin/orders" [queryParams]="{ q: customer.name }">View orders</a></td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="py-8 text-center text-muted">No customers in this date range.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class CustomersComponent {
  readonly q = input<string>();
  private readonly data = inject(AdminDataService);
  protected readonly term = linkedSignal(() => this.q() ?? '');

  private readonly customers = computed(() => {
    const byName = new Map<string, { name: string; orders: number; spent: number; last: string }>();
    // Orders arrive newest first, so the first one seen is the latest.
    for (const order of this.data.orders()) {
      const name = order.address.name;
      const entry = byName.get(name) ?? { name, orders: 0, spent: 0, last: order.placedAt };
      entry.orders++;
      if (isRevenue(order)) entry.spent += order.summary.total;
      byName.set(name, entry);
    }
    return [...byName.values()].sort((a, b) => b.spent - a.spent);
  });
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.customers().filter((c) => c.name.toLowerCase().includes(term));
  });
}
