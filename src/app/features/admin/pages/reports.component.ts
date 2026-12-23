import { PermissionService } from '../../../core/accounts/permission.service';
import { Component, computed, inject } from '@angular/core';
import { LucideDownload } from '@lucide/angular';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { isRevenue } from '../analytics/order.utils';
import { AdminDataService } from '../data/admin-data.service';
import { monthKey } from '../data/month.utils';

@Component({
  selector: 'app-admin-reports',
  imports: [LucideDownload, PageHeaderComponent, RupeesPipe],
  template: `
    <app-page-header heading="Reports" [subtitle]="data.useSampleOrders() ? 'Monthly sales in the dashboard date range, from sample orders.' : 'Monthly sales in the dashboard date range, from real store orders.'">
      <button type="button" class="btn-primary !rounded-lg disabled:opacity-50" [disabled]="!rows().length || !access.can('reports.export')" [title]="access.can('reports.export') ? '' : 'Your role cannot export reports'" (click)="download()">
        <svg lucideDownload [size]="16"></svg>Download CSV
      </button>
    </app-page-header>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table">
        <thead><tr><th>Month</th><th class="text-right">Orders</th><th class="text-right">Revenue</th></tr></thead>
        <tbody>
          @for (row of rows(); track row.month) {
            <tr><td>{{ row.label }}</td><td class="text-right">{{ row.orders }}</td><td class="text-right">{{ row.revenue | rupees }}</td></tr>
          } @empty {
            <tr><td colspan="3" class="py-8 text-center text-muted">No sales to report yet.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class ReportsComponent {
  protected readonly access = inject(PermissionService);
  protected readonly data = inject(AdminDataService);
  /** One row for each month in the dashboard date range that has orders, newest first. */
  protected readonly rows = computed(() => {
    const months = new Map<string, { orders: number; revenue: number }>();
    for (const order of this.data.orders()) {
      const key = monthKey(order.placedAt);
      const row = months.get(key) ?? { orders: 0, revenue: 0 };
      row.orders++;
      if (isRevenue(order)) row.revenue += order.summary.total;
      months.set(key, row);
    }
    return [...months].map(([month, row]) => {
      const [year, m] = month.split('-').map(Number);
      return { month, label: new Date(year, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), ...row };
    });
  });

  protected download(): void {
    const csv = ['Month,Orders,Revenue (INR)', ...this.rows().map((r) => `${r.month},${r.orders},${r.revenue}`)].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'cloute-sales-report.csv' });
    link.click();
    URL.revokeObjectURL(url);
  }
}
