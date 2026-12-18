import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideClipboardList, LucideCreditCard, LucidePackage, LucideUsers } from '@lucide/angular';
import { AnalyticsStore } from '../analytics/analytics.store';
import { endOfMonth, fromKey, rangeLabel } from '../analytics/date.utils';
import { niceMax, percentText, rupees, shortRupees } from '../charts/chart.utils';
import { DonutChartComponent } from '../charts/donut-chart.component';
import { LineChartComponent, LineSeries } from '../charts/line-chart.component';
import { ProductChartComponent } from '../charts/product-chart.component';
import { RecentOrdersComponent } from '../components/recent-orders.component';
import { SummaryCardComponent } from '../components/summary-card.component';
import { ViewHeaderComponent } from '../components/view-header.component';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [
    DonutChartComponent, LineChartComponent, LucideClipboardList, LucideCreditCard,
    LucidePackage, LucideUsers, ProductChartComponent, RecentOrdersComponent, RouterLink, SummaryCardComponent,
    ViewHeaderComponent,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  protected readonly data = inject(AdminDataService);
  protected readonly store = inject(AnalyticsStore);
  protected readonly money = rupees;

  /** Users and products at the end of the range, and on the day before it starts. */
  protected readonly snapshots = computed(() => {
    const before = this.store.previousRange();
    return {
      now: this.store.snapshot(this.store.range().to) ?? { users: 0, products: 0 },
      before: before ? this.store.snapshot(before.to) : null,
    };
  });

  protected readonly sparks = computed(() => {
    const buckets = this.store.overview().slice(-16);
    const at = buckets.map((b) => ({ title: b.title, ...(this.store.snapshot(b.to) ?? { users: 0, products: 0 }) }));
    return {
      users: at.map((a) => ({ title: a.title, value: a.users })),
      products: at.map((a) => ({ title: a.title, value: a.products })),
      orders: buckets.map((b) => ({ title: b.title, value: b.orders })),
      revenue: buckets.map((b) => ({ title: b.title, value: b.revenue })),
    };
  });

  protected readonly growth = computed(() => {
    const text = percentText(this.store.totals().revenue, this.store.previousTotals()?.revenue ?? 0);
    return text && `${text} ${this.store.comparisonLabel()}`;
  });

  protected readonly salesSubtitle = computed(() => {
    const unit = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' }[this.store.autoPeriod()];
    const { from, to } = this.store.range();
    return from.slice(0, 7) === to.slice(0, 7) ? `${unit} revenue this month` : `${unit} revenue · ${this.store.label()}`;
  });

  /** "Sep–Dec 2026" for whole months, otherwise the dates. */
  protected readonly statisticsLabel = computed(() => {
    const range = this.store.statisticsRange();
    const month = (key: string) => fromKey(key).toLocaleDateString('en-IN', { month: 'short' }).slice(0, 3);
    return range.from.endsWith('-01') && range.to === endOfMonth(range.to) && range.from.slice(0, 4) === range.to.slice(0, 4) && range.from.slice(0, 7) !== range.to.slice(0, 7)
      ? `${month(range.from)}–${month(range.to)} ${range.to.slice(0, 4)}`
      : rangeLabel(range);
  });

  protected readonly sales = computed(() => {
    const buckets = this.store.overview();
    const series: LineSeries[] = [
      {
        name: 'Revenue',
        values: buckets.map((b) => b.revenue),
        color: 'var(--chart-sales)',
        area: true,
        format: rupees,
        axisFormat: (value) => (value ? shortRupees(value).slice(1) : '0'),
      },
    ];
    // Day of month without the leading zero, as in the design.
    const labels = buckets.map((b) => (/^\d\d$/.test(b.label) ? String(Number(b.label)) : b.label));
    // Half-lakh grid lines when the axis tops out at a multiple that divides cleanly.
    const top = niceMax(Math.max(0, ...series[0].values));
    return { series, labels, titles: buckets.map((b) => b.title), steps: top % 3 === 0 || String(top).startsWith('3') ? 6 : 3 };
  });
}
