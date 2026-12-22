import { Component, ElementRef, computed, input, linkedSignal, viewChild } from '@angular/core';
import { ChartTooltipComponent } from './chart-tooltip.component';
import { pointIn } from './chart.utils';

export interface SparkPoint {
  title: string;
  value: number;
}

/** Small bar trend inside a summary card. The newest bar is emphasised. */
@Component({
  selector: 'app-spark-bars',
  imports: [ChartTooltipComponent],
  template: `
    <div #box class="relative flex h-11 items-end gap-[3px]" role="img" [attr.aria-label]="label()">
      @for (bar of bars(); track $index; let i = $index; let last = $last) {
        <span
          class="flex h-full flex-1 items-end"
          (pointermove)="show(i, $event)"
          (pointerdown)="show(i, $event)"
          (pointerleave)="leave($event)"
        >
          <span
            class="w-full rounded-t-sm"
            [style.height.%]="bar.height"
            [style.background]="(active() ? active()!.index === i : last) ? activeColor() : color()"
          ></span>
        </span>
      }
      @if (active(); as a) {
        @let point = points()[a.index];
        <app-chart-tooltip [x]="a.x" [y]="a.y">
          <p class="font-semibold">{{ point.title }}</p>
          <p>{{ label() }}: <b>{{ format()(point.value) }}</b></p>
        </app-chart-tooltip>
      }
    </div>
  `,
  host: { class: 'block' },
})
export class SparkBarsComponent {
  readonly points = input.required<readonly SparkPoint[]>();
  readonly label = input.required<string>();
  readonly format = input.required<(value: number) => string>();
  readonly color = input('var(--chart-bar)');
  /** The newest bar, or the one being hovered. */
  readonly activeColor = input('var(--chart-strong)');
  /** Totals such as users only grow, so their bars start near the lowest value to show the change. */
  readonly fromMinimum = input(false);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');

  protected readonly active = linkedSignal<readonly SparkPoint[], { index: number; x: number; y: number } | null>({
    source: this.points,
    computation: () => null,
  });
  protected readonly bars = computed(() => {
    const values = this.points().map((p) => p.value);
    const max = Math.max(0, ...values);
    const min = this.fromMinimum() ? Math.min(...values) : 0;
    return values.map((v) => ({ height: max === min ? (max ? 60 : 4) : Math.max(4, (this.fromMinimum() ? 30 : 0) + ((v - min) / (max - min)) * (this.fromMinimum() ? 70 : 100)) }));
  });

  protected show(index: number, event: PointerEvent): void {
    this.active.set({ index, ...pointIn(event, this.box().nativeElement) });
  }

  protected leave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.active.set(null);
  }
}
