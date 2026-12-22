import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, input, linkedSignal, viewChild } from '@angular/core';
import { ProductSales } from '../analytics/analytics.models';
import { ChartTooltipComponent } from './chart-tooltip.component';
import { count, pointIn, rupees } from './chart.utils';

/**
 * Horizontal product bars. `ranked` is the dashboard list (progress against the best seller);
 * `axis` is the analytics chart with a units scale.
 */
@Component({
  selector: 'app-product-chart',
  imports: [ChartTooltipComponent, DecimalPipe],
  template: `
    <div #box data-bounds class="relative">
      @if (variant() === 'axis' && products().length) {
        <div class="pointer-events-none absolute inset-y-0 left-[calc(min(9.5rem,40%)+0.75rem)] right-0 flex justify-between" aria-hidden="true">
          @for (tick of ticks(); track $index) { <span class="border-l border-line"></span> }
        </div>
      }
      @for (product of products(); track product.name; let i = $index) {
        <button
          type="button"
          class="block w-full touch-pan-y rounded-md text-left"
          [class]="variant() === 'ranked' ? 'py-2' : 'relative grid grid-cols-[min(9.5rem,40%)_minmax(0,1fr)] items-center gap-3 py-2'"
          [attr.aria-label]="'Rank ' + (i + 1) + ', ' + product.name + ': ' + product.units + ' units, ' + money(product.revenue)"
          (pointermove)="show(i, $event)"
          (pointerdown)="show(i, $event)"
          (pointerleave)="leave($event)"
          (focus)="show(i, $event)"
          (blur)="active.set(null)"
        >
          @if (variant() === 'ranked') {
            <span class="flex items-center gap-3">
              <span class="w-4 shrink-0 text-xs text-muted">{{ i + 1 }}</span>
              <span class="min-w-0 grow">
                <span class="flex flex-wrap justify-between gap-x-2 text-[13px]">
                  <span class="truncate font-semibold">{{ product.name }}</span>
                  <span class="text-xs text-muted">{{ units(product.units) }} units · {{ money(product.revenue) }}</span>
                </span>
                <span class="mt-1.5 block h-1.5 rounded-full bg-section">
                  <span class="block h-full rounded-full transition-[width]" [class]="barClass(i)" [style.width.%]="(product.units / best()) * 100"></span>
                </span>
              </span>
            </span>
          } @else {
            <span class="truncate text-[13px]">{{ product.name }}</span>
            <span class="block h-5">
              <span class="block h-full rounded-r transition-[width]" [class]="barClass(i)" [style.width.%]="(product.units / max()) * 100"></span>
            </span>
          }
        </button>
      } @empty {
        <p class="py-10 text-center text-[13px] text-muted">No products sold in this date range.</p>
      }
      @if (active(); as a) {
        @let product = products()[a.index];
        <app-chart-tooltip [x]="a.x" [y]="a.y">
          <p class="font-semibold">#{{ a.index + 1 }} {{ product.name }}</p>
          <p>Units sold: <b>{{ units(product.units) }}</b></p>
          <p>Revenue: <b>{{ money(product.revenue) }}</b></p>
          <p class="text-slate-300">{{ (product.units / best()) * 100 | number: '1.0-1' }}% of top seller's units</p>
        </app-chart-tooltip>
      }
    </div>
    @if (variant() === 'axis' && products().length) {
      <div class="grid grid-cols-[min(9.5rem,40%)_minmax(0,1fr)] gap-3" aria-hidden="true">
        <span></span>
        <span class="flex justify-between border-t border-line pt-1 text-[11px] text-muted">
          @for (tick of ticks(); track $index) { <span>{{ units(tick) }}</span> }
        </span>
      </div>
    }
  `,
  host: { class: 'block min-w-0' },
})
export class ProductChartComponent {
  readonly products = input.required<readonly ProductSales[]>();
  readonly variant = input<'ranked' | 'axis'>('axis');
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  protected readonly money = rupees;
  protected readonly units = count;
  protected readonly active = linkedSignal<readonly ProductSales[], { index: number; x: number; y: number } | null>({
    source: this.products,
    computation: () => null,
  });
  protected readonly best = computed(() => Math.max(1, ...this.products().map((p) => p.units)));
  /** About five round steps, for example 0 to 250 in fifties. */
  private readonly step = computed(() => {
    const raw = Math.max(5, this.best()) / 5;
    const power = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw)!;
  });
  protected readonly max = computed(() => Math.ceil(this.best() / this.step()) * this.step());
  protected readonly ticks = computed(() => Array.from({ length: Math.round(this.max() / this.step()) + 1 }, (_, i) => i * this.step()));

  protected barClass(index: number): string {
    const active = this.active()?.index;
    const leader = active === undefined && index === 0 && this.variant() === 'axis';
    return active === index || leader ? 'bg-(--chart-strong)' : 'bg-(--chart-bar)';
  }

  protected show(index: number, event: PointerEvent | FocusEvent): void {
    this.active.set({ index, ...pointIn(event, this.box().nativeElement) });
  }

  protected leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active.set(null);
  }
}
