import { Component, computed, input } from '@angular/core';
import { percentText } from '../charts/chart.utils';
import { SparkBarsComponent, SparkPoint } from '../charts/spark-bars.component';

/** Dashboard figure with growth and a small interactive trend. `hero` is the wide revenue card. */
@Component({
  selector: 'app-summary-card',
  imports: [SparkBarsComponent],
  template: `
    <div class="flex items-center justify-between gap-2 text-sm" [class]="hero() ? 'text-white/80' : 'text-muted'">
      <h2>{{ label() }}</h2>
      <span class="grid size-9 place-items-center rounded-lg" [class]="hero() ? 'bg-(--admin-hero-chip) text-white' : 'bg-(--admin-soft) text-(--chart-strong)'"><ng-content /></span>
    </div>
    <div class="mt-1 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
      <div class="min-w-0">
        <p class="font-bold leading-tight" [class]="hero() ? 'text-[30px]' : 'text-[28px]'">{{ display() }}</p>
        <p class="mt-2 text-xs" [class]="hero() ? 'text-white/75' : 'text-muted'">
          @if (change(); as text) {
            <span class="font-semibold" [class]="hero() ? 'text-white' : text.startsWith('↓') ? 'text-red-700' : 'text-green-700'">{{ text }}</span>
            {{ comparison() }}
          } @else {
            {{ note() }}
          }
        </p>
      </div>
      <app-spark-bars
        class="w-28 shrink-0"
        [points]="points()"
        [label]="label()"
        [format]="format()"
        [color]="color()"
        [activeColor]="activeColor()"
        [fromMinimum]="fromMinimum()"
      />
    </div>
  `,
  host: {
    'data-bounds': '',
    class: 'block min-w-0 rounded-xl p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0',
    '[class]': "hero() ? 'bg-(--admin-hero) text-white' : 'border border-line bg-card'",
  },
})
export class SummaryCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly previous = input<number | null | undefined>(null);
  readonly comparison = input('vs. last month');
  readonly note = input('No earlier data to compare');
  readonly format = input<(value: number) => string>((v) => v.toLocaleString('en-IN'));
  readonly points = input.required<readonly SparkPoint[]>();
  readonly color = input('#bddde4');
  readonly activeColor = input('var(--chart-strong)');
  readonly fromMinimum = input(false);
  readonly hero = input(false);

  protected readonly display = computed(() => this.format()(this.value()));
  protected readonly change = computed(() => percentText(this.value(), this.previous() ?? 0));
}
