import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { LucideCalendar } from '@lucide/angular';
import { AnalyticsStore } from '../analytics/analytics.store';
import { addDays, clampKey, startOfMonth } from '../analytics/date.utils';

@Component({
  selector: 'app-date-range-picker',
  imports: [LucideCalendar],
  template: `
    <button type="button" class="btn-cancel !py-2.5" aria-label="Date range" [attr.aria-expanded]="open()" (click)="toggle()">
      <svg lucideCalendar [size]="16"></svg>{{ store.label() }}
    </button>
    @if (open()) {
      <form class="absolute left-0 top-12 z-30 w-72 rounded-xl border border-line bg-card p-3 shadow-lg sm:left-auto sm:right-0" (submit)="apply($event, from.value, to.value)">
        <label class="form-label">Start date
          <input #from type="date" class="field mt-1" required [value]="store.range().from" [min]="store.bounds().from" [max]="store.bounds().to" />
        </label>
        <label class="form-label mt-2">End date
          <input #to type="date" class="field mt-1" required [value]="store.range().to" [min]="store.bounds().from" [max]="store.bounds().to" />
        </label>
        <div class="mt-3 flex flex-wrap gap-1.5">
          @for (preset of presets(); track preset.label) {
            <button type="button" class="rounded-md border border-line px-2 py-1 text-xs hover:bg-section" (click)="use(preset.from, preset.to)">{{ preset.label }}</button>
          }
        </div>
        <button type="submit" class="btn-primary mt-3 w-full !rounded-lg !py-2">Apply</button>
      </form>
    }
  `,
  host: {
    class: 'relative block',
    '(document:click)': 'outside($event)',
    '(keydown.escape)': 'open.set(false)',
  },
})
export class DateRangePickerComponent {
  protected readonly store = inject(AnalyticsStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly open = signal(false);

  protected readonly presets = computed(() => {
    const bounds = this.store.bounds();
    const to = bounds.to;
    const preset = (label: string, from: string) => ({ label, from: clampKey(from, bounds), to });
    return [
      preset('Last 7 days', addDays(to, -6)),
      preset('Last 30 days', addDays(to, -29)),
      preset('This month', startOfMonth(to)),
      preset('This year', `${to.slice(0, 4)}-01-01`),
      preset('All data', bounds.from),
    ];
  });

  protected toggle(): void {
    this.open.update((open) => !open);
  }

  protected use(from: string, to: string): void {
    this.store.setRange(from, to);
    this.open.set(false);
  }

  protected apply(event: Event, from: string, to: string): void {
    event.preventDefault();
    this.use(from, to);
  }

  protected outside(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
