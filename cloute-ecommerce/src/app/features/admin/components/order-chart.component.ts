import { Component, computed, input } from '@angular/core';
import { axisStep, shortNumber } from './revenue-chart.component';

export interface WeekOrders {
  label: string;
  delivered: number;
  pending: number;
}

@Component({
  selector: 'app-order-chart',
  templateUrl: './order-chart.component.html',
  host: { class: 'block' },
})
export class OrderChartComponent {
  readonly weeks = input.required<readonly WeekOrders[]>();

  private readonly step = computed(() =>
    axisStep(Math.max(...this.weeks().flatMap((w) => [w.delivered, w.pending])), 3),
  );
  protected readonly max = computed(() => this.step() * 3);
  protected readonly ticks = computed(() => [3, 2, 1, 0].map((n) => shortNumber(n * this.step())));
}
