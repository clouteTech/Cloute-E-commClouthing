import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { isRevenue } from '../analytics/order.utils';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatCardComponent } from '../components/stat-card.component';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-payments',
  imports: [DatePipe, PageHeaderComponent, RupeesPipe, StatCardComponent],
  template: `
    <app-page-header heading="Payment Management" subtitle="Payment method on each order in the dashboard date range. No payment gateway is connected." />
    <div class="mb-4 grid gap-4 sm:grid-cols-3">
      @for (method of methods(); track method.name) {
        <app-stat-card [label]="method.name" [value]="method.total | rupees" [note]="method.count + ' orders'" />
      }
    </div>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[520px]">
        <thead><tr><th>Order ID</th><th>Date</th><th>Method</th><th class="text-right">Amount</th></tr></thead>
        <tbody>
          @for (order of paid().slice(0, limit()); track order.id) {
            <tr>
              <td class="font-medium">{{ order.id }}</td>
              <td class="text-muted">{{ order.placedAt | date: 'dd MMM yyyy' }}</td>
              <td>{{ order.payment }}</td>
              <td class="text-right">{{ order.summary.total | rupees }}</td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="py-8 text-center text-muted">No payments yet.</td></tr>
          }
        </tbody>
      </table>
      @if (paid().length > limit()) {
        <button type="button" class="btn-cancel mt-3" (click)="limit.set(limit() + 50)">Show more ({{ paid().length - limit() }} left)</button>
      }
    </section>
  `,
})
export class PaymentsComponent {
  protected readonly data = inject(AdminDataService);
  protected readonly limit = signal(50);
  protected readonly paid = computed(() => this.data.orders().filter(isRevenue));
  protected readonly methods = computed(() => {
    const totals = new Map<string, { total: number; count: number }>();
    for (const order of this.paid()) {
      const entry = totals.get(order.payment) ?? { total: 0, count: 0 };
      totals.set(order.payment, { total: entry.total + order.summary.total, count: entry.count + 1 });
    }
    return [...totals].map(([name, value]) => ({ name, ...value }));
  });
}
