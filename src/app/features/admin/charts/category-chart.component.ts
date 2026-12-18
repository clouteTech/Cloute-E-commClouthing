import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, input, linkedSignal, viewChild } from '@angular/core';
import { ChartTooltipComponent } from './chart-tooltip.component';
import { niceMax, pointIn, rupees, shortRupees } from './chart.utils';

export interface CategoryValue {
  name: string;
  revenue: number;
  share: number;
}

/** Vertical bars: revenue by category. */
@Component({
  selector: 'app-category-chart',
  imports: [ChartTooltipComponent, DecimalPipe],
  template: `
    <div class="flex gap-2">
      <div class="flex h-48 w-10 flex-col justify-between text-right text-[11px] leading-none text-muted" aria-hidden="true">
        @for (tick of ticks(); track $index) { <span>{{ short(tick) }}</span> }
      </div>
      <div #box data-bounds class="relative min-w-0 grow">
        <div class="pointer-events-none absolute inset-x-0 top-0 flex h-48 flex-col justify-between" aria-hidden="true">
          @for (tick of ticks(); track $index) { <span class="border-t border-line"></span> }
        </div>
        <div class="relative flex">
          @for (item of items(); track item.name; let i = $index) {
            <button
              type="button"
              class="group flex min-w-0 flex-1 touch-pan-y flex-col items-center"
              [attr.aria-label]="item.name + ': ' + money(item.revenue) + ', ' + (item.share | number: '1.1-1') + ' percent'"
              (pointermove)="show(i, $event)"
              (pointerdown)="show(i, $event)"
              (pointerleave)="leave($event)"
              (focus)="show(i, $event)"
              (blur)="active.set(null)"
            >
              <span class="flex h-48 w-full items-end justify-center">
                <span
                  class="w-3/5 max-w-10 rounded-t transition-[height,opacity]"
                  [class]="active()?.index === i || (!active() && item.revenue === top()) ? 'bg-(--chart-strong)' : 'bg-(--chart-bar)'"
                  [class.opacity-50]="active() && active()!.index !== i"
                  [style.height.%]="(item.revenue / max()) * 100"
                ></span>
              </span>
              <span class="mt-2 text-center text-[11px] leading-tight text-muted @max-sm:h-20 @max-sm:rotate-180 @max-sm:[writing-mode:vertical-rl] @max-sm:text-right">{{ item.name }}</span>
            </button>
          }
        </div>
        @if (active(); as a) {
          @let item = items()[a.index];
          <app-chart-tooltip [x]="a.x" [y]="a.y">
            <p class="font-semibold">{{ item.name }}</p>
            <p>Revenue: <b>{{ money(item.revenue) }}</b></p>
            <p class="text-slate-300">{{ item.share | number: '1.1-2' }}% of category sales</p>
          </app-chart-tooltip>
        }
      </div>
    </div>
  `,
  host: { class: '@container block min-w-0' },
})
export class CategoryChartComponent {
  readonly items = input.required<readonly CategoryValue[]>();
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  protected readonly money = rupees;
  protected readonly short = shortRupees;
  protected readonly active = linkedSignal<readonly CategoryValue[], { index: number; x: number; y: number } | null>({
    source: this.items,
    computation: () => null,
  });
  protected readonly top = computed(() => Math.max(0, ...this.items().map((i) => i.revenue)));
  protected readonly max = computed(() => niceMax(Math.max(0, ...this.items().map((i) => i.revenue))));
  protected readonly ticks = computed(() => [3, 2, 1, 0].map((n) => (this.max() * n) / 3));

  protected show(index: number, event: PointerEvent | FocusEvent): void {
    this.active.set({ index, ...pointIn(event, this.box().nativeElement) });
  }

  protected leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active.set(null);
  }
}
