import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, computed, inject } from '@angular/core';
import { LucideDownload } from '@lucide/angular';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { DateRangePickerComponent } from '../components/date-range-picker.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatCardComponent } from '../components/stat-card.component';
import { ORDER_BUCKETS } from '../analytics/analytics.models';
import { isRevenue, orderBucket } from '../analytics/order.utils';
import { AdminDataService } from '../data/admin-data.service';
import { AdminReturnsStore } from '../data/admin-returns.store';
import { monthKey } from '../data/month.utils';
import { PAYMENT_STATUSES, paymentStatus } from './payments.component';

@Component({
  selector: 'app-admin-reports',
  imports: [DataSourceToggleComponent, DateRangePickerComponent, LucideDownload, PageHeaderComponent, RupeesPipe, StatCardComponent],
  template: `
    <app-page-header heading="Reports" [subtitle]="data.useSampleOrders() ? 'Sales, orders, payments and returns in the date range, from sample orders.' : 'Sales, orders, payments and returns in the date range, from real store orders.'">
      <app-data-source-toggle />
      <app-date-range-picker />
      <button type="button" class="btn-primary !rounded-lg disabled:opacity-50" [disabled]="!rows().length || !access.can('reports.export')" [title]="access.can('reports.export') ? '' : 'Your role cannot export reports'" (click)="download()">
        <svg lucideDownload [size]="16"></svg>Download CSV
      </button>
    </app-page-header>

    <div class="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="report-totals">
      <app-stat-card label="Revenue" [value]="totals().revenue | rupees" [note]="'From ' + totals().paidOrders + ' orders, cancelled ones excluded'" />
      <app-stat-card label="Orders" [value]="totals().orders + ''" [note]="totals().cancelled + ' cancelled'" />
      <app-stat-card label="Average order value" [value]="totals().average | rupees" note="Revenue ÷ orders that count as revenue" />
      <app-stat-card label="Return requests" [value]="returns().total + ''" [note]="returns().pending + ' waiting for review'" />
    </div>

    <section class="admin-card mb-5 overflow-x-auto">
      <h2 class="mb-3 text-lg font-bold">Sales report</h2>
      <table class="admin-table" data-testid="sales-report">
        <thead><tr><th>Month</th><th class="text-right">Orders</th><th class="text-right">Cancelled</th><th class="text-right">Revenue</th><th class="text-right">Average order</th></tr></thead>
        <tbody>
          @for (row of rows(); track row.month) {
            <tr>
              <td>{{ row.label }}</td><td class="text-right">{{ row.orders }}</td><td class="text-right">{{ row.cancelled }}</td>
              <td class="text-right">{{ row.revenue | rupees }}</td><td class="text-right">{{ row.average | rupees }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="py-8 text-center text-muted">No sales to report yet.</td></tr>
          }
        </tbody>
      </table>
    </section>

    <div class="grid gap-5 xl:grid-cols-3">
      <section class="admin-card overflow-x-auto">
        <h2 class="mb-3 text-lg font-bold">Order summary</h2>
        <table class="admin-table" data-testid="order-summary">
          <thead><tr><th>Status</th><th class="text-right">Orders</th><th class="text-right">Value</th><th class="text-right">Share</th></tr></thead>
          <tbody>
            @for (row of byStatus(); track row.status) {
              <tr><td>{{ row.status }}</td><td class="text-right">{{ row.count }}</td><td class="text-right">{{ row.total | rupees }}</td><td class="text-right">{{ row.share }}%</td></tr>
            }
          </tbody>
        </table>
      </section>

      <section class="admin-card overflow-x-auto">
        <h2 class="mb-3 text-lg font-bold">Payment report</h2>
        <table class="admin-table" data-testid="payment-report">
          <thead><tr><th>Method</th><th class="text-right">Payments</th><th class="text-right">Paid</th><th class="text-right">Pending</th><th class="text-right">Refunded</th></tr></thead>
          <tbody>
            @for (row of byMethod(); track row.method) {
              <tr><td>{{ row.method }}</td><td class="text-right">{{ row.count }}</td><td class="text-right">{{ row.Paid | rupees }}</td><td class="text-right">{{ row.Pending | rupees }}</td><td class="text-right">{{ row.Refunded | rupees }}</td></tr>
            } @empty {
              <tr><td colspan="5" class="py-6 text-center text-muted">No payments in this range.</td></tr>
            }
          </tbody>
        </table>
      </section>

      <section class="admin-card overflow-x-auto">
        <h2 class="mb-3 text-lg font-bold">Returns report</h2>
        <p class="mb-2 text-xs text-muted">All return, refund and exchange requests to date.</p>
        <table class="admin-table" data-testid="returns-report">
          <thead><tr><th>Requests</th><th class="text-right">Count</th></tr></thead>
          <tbody>
            @for (row of returnRows(); track row.label) {
              <tr><td>{{ row.label }}</td><td class="text-right">{{ row.value }}</td></tr>
            }
          </tbody>
        </table>
      </section>
    </div>
  `,
})
export class ReportsComponent {
  protected readonly access = inject(PermissionService);
  protected readonly data = inject(AdminDataService);
  protected readonly returns = inject(AdminReturnsStore).summary;

  protected readonly totals = computed(() => {
    const orders = this.data.orders();
    const paid = orders.filter(isRevenue);
    const revenue = paid.reduce((sum, o) => sum + o.summary.total, 0);
    return { orders: orders.length, paidOrders: paid.length, cancelled: orders.length - paid.length, revenue, average: paid.length ? Math.round(revenue / paid.length) : 0 };
  });

  /** One row for each month in the date range that has orders, newest first. */
  protected readonly rows = computed(() => {
    const months = new Map<string, { orders: number; cancelled: number; revenue: number }>();
    for (const order of this.data.orders()) {
      const key = monthKey(order.placedAt);
      const row = months.get(key) ?? { orders: 0, cancelled: 0, revenue: 0 };
      row.orders++;
      if (isRevenue(order)) row.revenue += order.summary.total;
      else row.cancelled++;
      months.set(key, row);
    }
    return [...months].map(([month, row]) => {
      const [year, m] = month.split('-').map(Number);
      const counted = row.orders - row.cancelled;
      return {
        month, ...row,
        label: new Date(year, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
        average: counted ? Math.round(row.revenue / counted) : 0,
      };
    });
  });

  protected readonly byStatus = computed(() => {
    const orders = this.data.orders();
    return ORDER_BUCKETS.map((status) => {
      const list = orders.filter((o) => orderBucket(o) === status);
      return {
        status,
        count: list.length,
        total: list.reduce((sum, o) => sum + o.summary.total, 0),
        share: orders.length ? Math.round((list.length / orders.length) * 1000) / 10 : 0,
      };
    });
  });

  protected readonly byMethod = computed(() => {
    const methods = new Map<string, Record<(typeof PAYMENT_STATUSES)[number], number> & { method: string; count: number }>();
    for (const order of this.data.orders()) {
      const row = methods.get(order.payment) ?? { method: order.payment, count: 0, Paid: 0, Pending: 0, Refunded: 0, Cancelled: 0 };
      row.count++;
      row[paymentStatus(order)] += order.summary.total;
      methods.set(order.payment, row);
    }
    return [...methods.values()].sort((a, b) => b.count - a.count);
  });

  protected readonly returnRows = computed(() => {
    const s = this.returns();
    return [
      { label: 'Total requests', value: s.total },
      { label: 'Waiting for review', value: s.pending },
      { label: 'Approved, in progress', value: s.approved },
      { label: 'Refund processing', value: s.refundProcessing },
      { label: 'Completed', value: s.completed },
      { label: 'Rejected', value: s.rejected },
      { label: 'Exchanges', value: s.exchanges },
    ];
  });

  protected download(): void {
    const csv = [
      'Month,Orders,Cancelled,Revenue (INR),Average order (INR)',
      ...this.rows().map((r) => `${r.month},${r.orders},${r.cancelled},${r.revenue},${r.average}`),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'cloute-sales-report.csv' });
    link.click();
    URL.revokeObjectURL(url);
  }
}
