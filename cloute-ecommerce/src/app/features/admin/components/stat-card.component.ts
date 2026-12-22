import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-stat-card',
  imports: [DecimalPipe],
  template: `
    <div class="flex items-center justify-between text-[15px] text-muted">
      <h2>{{ label() }}</h2>
      <ng-content />
    </div>
    <p class="mt-2 truncate text-[28px] font-bold leading-tight">{{ value() }}</p>
    <p class="mt-1 text-xs text-muted">
      @if (change(); as delta) {
        <span class="font-semibold" [class]="delta < 0 ? 'text-red-700' : 'text-green-700'">
          {{ delta < 0 ? '↓' : '↑' }} {{ (delta < 0 ? -delta : delta) | number: '1.0-1' }}%
        </span>
        vs. last month
      } @else if (change() === 0) {
        No change vs. last month
      } @else {
        {{ note() }}
      }
    </p>
  `,
  host: { class: 'panel block h-full min-w-0 !rounded-xl p-4 shadow-sm' },
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly change = input<number | null>(null);
  readonly note = input('No data for last month');
}
