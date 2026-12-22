import { Component, computed, inject } from '@angular/core';
import { PERIODS, PERIOD_LABELS } from '../analytics/analytics.models';
import { AnalyticsStore } from '../analytics/analytics.store';
import { CategoryChartComponent } from '../charts/category-chart.component';
import { count, percentText, rupees, shortRupees } from '../charts/chart.utils';
import { LineChartComponent, LineSeries } from '../charts/line-chart.component';
import { ProductChartComponent } from '../charts/product-chart.component';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { ViewHeaderComponent } from '../components/view-header.component';

@Component({
  selector: 'app-admin-graph-view',
  imports: [CategoryChartComponent, DataSourceToggleComponent, LineChartComponent, ProductChartComponent, ViewHeaderComponent],
  templateUrl: './graph-view.component.html',
})
export class GraphViewComponent {
  protected readonly store = inject(AnalyticsStore);
  protected readonly periods = PERIODS;
  protected readonly periodLabels = PERIOD_LABELS;
  protected readonly money = rupees;

  private readonly buckets = this.store.buckets;
  protected readonly labels = computed(() => this.buckets().map((b) => b.label));
  protected readonly titles = computed(() => this.buckets().map((b) => b.title));

  private readonly revenue = computed<LineSeries>(() => ({
    name: 'Revenue',
    values: this.buckets().map((b) => b.revenue),
    color: 'var(--chart-revenue)',
    format: rupees,
    axisFormat: shortRupees,
  }));
  protected readonly trend = computed<LineSeries[]>(() => [{ ...this.revenue(), area: true }]);
  protected readonly trendNotes = computed(() => {
    const period = this.store.period();
    const unit = this.store.grouping();
    return this.buckets().map((b) => {
      const change = b.previous && percentText(b.revenue, b.previous.revenue);
      return [
        `Period: ${PERIOD_LABELS[period]}`,
        ...(b.previous ? [`Previous ${unit}: ${rupees(b.previous.revenue)}${change ? ` (${change})` : ''}`] : []),
      ];
    });
  });

  protected readonly combined = computed<LineSeries[]>(() => [
    this.revenue(),
    {
      name: 'Orders',
      values: this.buckets().map((b) => b.orders),
      color: 'var(--chart-orders)',
      axis: 'right',
      dashed: true,
      format: count,
      axisFormat: count,
    },
  ]);
}
