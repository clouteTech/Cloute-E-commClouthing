import { Component, computed, inject } from '@angular/core';
import { LucideDownload } from '@lucide/angular';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';
import { monthKey } from '../data/month.utils';

@Component({
  selector: 'app-admin-reports',
  imports: [LucideDownload, PageHeaderComponent, RupeesPipe],
  template: `
    <app-page-header heading="Reports" [subtitle]="data.useSampleOrders() ? 'Monthly sales, from sample orders.' : 'Monthly sales, from orders placed in this browser.'">
      <button type="button" class="btn-primary !rounded-lg disabled:opacity-50" [disabled]="!rows().length" (click)="download()">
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
  protected readonly data = inject(AdminDataService);
  protected readonly rows = computed(() =>
    this.data.months
      .map(({ key }) => {
        const orders = this.data.orders().filter((o) => monthKey(o.placedAt) === key);
        const [year, month] = key.split('-').map(Number);
        return {
          month: key,
          label: new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
          orders: orders.length,
          revenue: orders.reduce((sum, o) => sum + o.summary.total, 0),
        };
      })
      .filter((row) => row.orders),
  );

  protected download(): void {
    const csv = ['Month,Orders,Revenue (INR)', ...this.rows().map((r) => `${r.month},${r.orders},${r.revenue}`)].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'cloute-sales-report.csv' });
    link.click();
    URL.revokeObjectURL(url);
  }
}
