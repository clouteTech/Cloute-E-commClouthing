import { Component, computed, input, signal } from '@angular/core';
import { formatRupees } from '../data/month.utils';

export interface ChartPoint {
  label: string;
  value: number;
}

/** Rounds up to a clean axis step (1, 2, 5 × 10ⁿ). */
export function axisStep(max: number, ticks: number): number {
  const raw = Math.max(max, ticks) / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
}

export function shortNumber(value: number): string {
  if (value >= 100_000) return `${+(value / 100_000).toFixed(1)}L`;
  return value >= 1000 ? `${+(value / 1000).toFixed(1)}K` : `${value}`;
}

@Component({
  selector: 'app-revenue-chart',
  templateUrl: './revenue-chart.component.html',
  host: { class: 'block' },
})
export class RevenueChartComponent {
  readonly points = input.required<readonly ChartPoint[]>();
  protected readonly active = signal<number | null>(null);
  protected readonly format = formatRupees;

  private readonly step = computed(() => axisStep(Math.max(...this.points().map((p) => p.value)), 3));
  protected readonly ticks = computed(() =>
    [3, 2, 1, 0].map((n) => shortNumber(n * this.step())),
  );

  /** Positions as percentages of the plot area. */
  protected readonly plotted = computed(() =>
    this.points().map((point, i) => ({
      ...point,
      x: ((i + 0.5) / this.points().length) * 100,
      y: 100 - (point.value / (this.step() * 3)) * 100,
    })),
  );
  protected readonly line = computed(() => this.plotted().map((p) => `${p.x},${p.y}`).join(' '));
  protected readonly area = computed(() => {
    const points = this.plotted();
    return `${points[0].x},100 ${this.line()} ${points[points.length - 1].x},100`;
  });
}
