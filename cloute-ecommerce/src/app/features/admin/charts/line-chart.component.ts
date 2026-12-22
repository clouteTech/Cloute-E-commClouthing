import {
  Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, linkedSignal, signal, viewChild,
} from '@angular/core';
import { ChartTooltipComponent } from './chart-tooltip.component';
import { niceMax, pointIn } from './chart.utils';

export interface LineSeries {
  name: string;
  values: readonly number[];
  color: string;
  /** Series on the right axis get their own scale. */
  axis?: 'right';
  dashed?: boolean;
  area?: boolean;
  format: (value: number) => string;
  axisFormat: (value: number) => string;
}

const TOP = 10;
const BOTTOM = 26;
let nextId = 0;

@Component({
  selector: 'app-line-chart',
  imports: [ChartTooltipComponent],
  templateUrl: './line-chart.component.html',
  host: { class: 'block min-w-0', '(document:pointerdown)': 'clearOutside($event)' },
})
export class LineChartComponent {
  readonly series = input.required<readonly LineSeries[]>();
  /** Short X-axis text, one per point. */
  readonly labels = input.required<readonly string[]>();
  /** Tooltip heading, one per point. */
  readonly titles = input.required<readonly string[]>();
  /** Extra tooltip lines, one list per point. */
  readonly notes = input<readonly (readonly string[])[]>([]);
  readonly height = input(220);
  /** Number of grid intervals on the Y axis. */
  readonly steps = input(3);
  readonly caption = input.required<string>();

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly id = `line-chart-${nextId++}`;
  protected readonly width = signal(0);
  /** Hovered point. Cleared when the data changes, so it can never point at the wrong value. */
  protected readonly active = linkedSignal<readonly string[], number | null>({ source: this.titles, computation: () => null });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
      observer.observe(this.box().nativeElement);
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  private readonly right = computed(() => this.series().some((s) => s.axis === 'right'));
  protected readonly frame = computed(() => {
    const left = 46;
    const right = this.width() - (this.right() ? 34 : 10);
    const bottom = this.height() - BOTTOM;
    return { left, right, top: TOP, bottom, width: Math.max(0, right - left), height: bottom - TOP };
  });

  private readonly xs = computed(() => {
    const { left, width } = this.frame();
    const n = this.labels().length;
    return this.labels().map((_, i) => (n === 1 ? left + width / 2 : left + (i * width) / (n - 1)));
  });

  private readonly scales = computed(() => {
    const max = (axis?: 'right') => niceMax(Math.max(0, ...this.series().filter((s) => s.axis === axis).flatMap((s) => [...s.values])));
    return { left: max(), right: max('right') };
  });

  protected readonly plotted = computed(() => {
    const { bottom, height } = this.frame();
    const xs = this.xs();
    return this.series().map((series) => {
      const max = series.axis === 'right' ? this.scales().right : this.scales().left;
      const points = series.values.map((value, i) => ({ x: xs[i], y: bottom - (value / max) * height }));
      const line = points.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join('');
      const areaPath = series.area && points.length > 1 ? `${line}L${points[points.length - 1].x},${bottom}L${points[0].x},${bottom}Z` : '';
      return { ...series, points, line, areaPath };
    });
  });

  protected readonly ticks = computed(() => {
    const { bottom, height } = this.frame();
    const left = this.series().find((s) => !s.axis);
    const right = this.series().find((s) => s.axis === 'right');
    const steps = this.steps();
    return Array.from({ length: steps + 1 }, (_, n) => ({
      y: bottom - (n / steps) * height,
      left: left?.axisFormat((this.scales().left * n) / steps) ?? '',
      right: right?.axisFormat((this.scales().right * n) / steps) ?? '',
    }));
  });

  /** As many X labels as fit, always including the first and last. */
  protected readonly xLabels = computed(() => {
    const n = this.labels().length;
    const widest = Math.max(...this.labels().map((l) => l.length), 2) * 7 + 14;
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(this.frame().width / widest))));
    const xs = this.xs();
    // A whole month of days reads 1, 5, 10, … as in the design.
    if (n >= 28 && n <= 31 && this.frame().width / 7 >= widest) {
      return [0, 4, 9, 14, 19, 24, n - 1].map((i) => ({ text: this.labels()[i], i, x: xs[i] }));
    }
    return this.labels()
      .map((text, i) => ({ text, i, x: xs[i] }))
      .filter(({ i }) => i === n - 1 || (i % every === 0 && n - 1 - i >= every * 0.7));
  });

  protected readonly tip = computed(() => {
    const i = this.active();
    if (i === null || i >= this.labels().length) return null;
    const rows = this.plotted().map((s) => ({ name: s.name, color: s.color, text: s.format(s.values[i]), point: s.points[i] }));
    return { x: this.xs()[i], y: Math.min(...rows.map((r) => r.point.y)), title: this.titles()[i], notes: this.notes()[i] ?? [], rows };
  });

  /** Selects the data point nearest to the pointer. */
  protected move(event: PointerEvent): void {
    const n = this.labels().length;
    const { left, width } = this.frame();
    if (!n || !width) return;
    const x = pointIn(event, this.box().nativeElement).x;
    this.active.set(n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((x - left) / width) * (n - 1)))));
  }

  /** A finger lifting also "leaves": keep the tooltip on touch until the next tap elsewhere. */
  protected leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active.set(null);
  }

  protected key(event: Event, step: number): void {
    event.preventDefault();
    const n = this.labels().length;
    this.active.update((i) => Math.max(0, Math.min(n - 1, i === null ? (step > 0 ? 0 : n - 1) : i + step)));
  }

  protected clearOutside(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.active.set(null);
  }
}
