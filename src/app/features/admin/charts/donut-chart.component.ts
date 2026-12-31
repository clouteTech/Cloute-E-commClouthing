import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, input, linkedSignal, viewChild } from '@angular/core';
import { ORDER_BUCKETS, OrderBucket } from '../analytics/analytics.models';
import { ChartTooltipComponent } from './chart-tooltip.component';
import { count, pointIn } from './chart.utils';

export const STATUS_COLORS: Record<OrderBucket, string> = {
  Delivered: 'var(--chart-bar)',
  'Courier Placed': '#46a3b4',
  Processing: '#e9a93d',
  Cancelled: '#93a7bd',
};

const RADIUS = 60;
const LENGTH = 2 * Math.PI * RADIUS;

@Component({
  selector: 'app-donut-chart',
  imports: [ChartTooltipComponent, DecimalPipe],
  template: `
    <div #box data-bounds class="relative">
      <svg viewBox="0 0 160 160" class="mx-auto block size-44" role="img" [attr.aria-label]="'Orders by status, ' + format(total()) + ' in total'">
        @for (segment of segments(); track segment.name) {
          @if (segment.value) {
            <circle
              cx="80" cy="80" [attr.r]="radius" fill="none" transform="rotate(-90 80 80)"
              class="cursor-pointer transition-[stroke-width,opacity]"
              [attr.data-status]="segment.name"
              [style.stroke]="segment.color"
              [attr.stroke-width]="active()?.name === segment.name ? 22 : 16"
              [attr.opacity]="active() && active()!.name !== segment.name ? 0.4 : 1"
              [attr.stroke-dasharray]="segment.dash"
              [attr.stroke-dashoffset]="segment.offset"
              (pointermove)="show(segment.name, $event)"
              (pointerdown)="show(segment.name, $event)"
              (pointerleave)="leave($event)"
            />
          }
        }
        <text x="80" y="80" text-anchor="middle" class="fill-ink text-[22px] font-bold">{{ format(total()) }}</text>
        <text x="80" y="98" text-anchor="middle" class="fill-muted text-[10px]">Total orders</text>
      </svg>

      <ul class="mt-3 text-[13px]">
        @for (segment of segments(); track segment.name) {
          <li>
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded-md px-1 py-1 hover:bg-section"
              (pointermove)="show(segment.name, $event)"
              (pointerdown)="show(segment.name, $event)"
              (pointerleave)="leave($event)"
              (focus)="show(segment.name, $event)"
              (blur)="active.set(null)"
            >
              <span class="size-2 rounded-full" [style.background]="segment.color"></span>
              <span class="grow text-left">{{ segment.name }}</span>
              <span class="font-semibold">{{ format(segment.value) }}</span>
            </button>
          </li>
        }
      </ul>

      @if (tip(); as t) {
        <app-chart-tooltip [x]="t.x" [y]="t.y">
          <p class="font-semibold">{{ t.name }}</p>
          <p>{{ format(t.value) }} {{ t.value === 1 ? 'order' : 'orders' }}</p>
          <p class="text-slate-300">{{ t.percent | number: '1.2-2' }}%</p>
        </app-chart-tooltip>
      }
    </div>
  `,
  host: { class: 'block min-w-0' },
})
export class DonutChartComponent {
  readonly counts = input.required<Record<OrderBucket, number>>();
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  protected readonly radius = RADIUS;
  protected readonly format = count;
  protected readonly active = linkedSignal<Record<OrderBucket, number>, { name: OrderBucket; x: number; y: number } | null>({
    source: this.counts,
    computation: () => null,
  });
  protected readonly total = computed(() => ORDER_BUCKETS.reduce((sum, b) => sum + this.counts()[b], 0));

  protected readonly segments = computed(() => {
    let start = 0;
    return ORDER_BUCKETS.map((name) => {
      const value = this.counts()[name];
      const length = this.total() ? (value / this.total()) * LENGTH : 0;
      // A 2px gap separates neighbouring segments.
      const segment = { name, value, color: STATUS_COLORS[name], dash: `${Math.max(1, length - 2)} ${LENGTH}`, offset: -start };
      start += length;
      return segment;
    });
  });

  protected readonly tip = computed(() => {
    const active = this.active();
    if (!active) return null;
    const value = this.counts()[active.name];
    return { ...active, value, percent: this.total() ? (value / this.total()) * 100 : 0 };
  });

  protected show(name: OrderBucket, event: PointerEvent | FocusEvent): void {
    this.active.set({ name, ...pointIn(event, this.box().nativeElement) });
  }

  protected leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active.set(null);
  }
}
