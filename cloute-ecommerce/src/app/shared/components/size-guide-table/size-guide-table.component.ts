import { Component, input } from '@angular/core';
import { SIZE_GUIDE } from '../../../core/data/size-guide.data';

/** Size chart (inches) with measuring tips; the selected size's row is highlighted. */
@Component({
  selector: 'app-size-guide-table',
  template: `
    <div class="overflow-x-auto rounded-2xl border border-line">
      <table class="w-full min-w-[420px] text-center text-sm" data-testid="size-table">
        <caption class="sr-only">Size chart in inches</caption>
        <thead class="bg-section text-xs uppercase tracking-wide text-muted">
          <tr>@for (c of guide.columns; track c) { <th scope="col" class="px-3 py-3 font-semibold">{{ c }}</th> }</tr>
        </thead>
        <tbody class="divide-y divide-line">
          @for (row of guide.rows; track row[0]) {
            <tr [class]="row[0] === highlight() ? 'bg-section font-semibold text-primary' : ''">
              @for (cell of row; track $index) {
                @if ($index === 0) { <th scope="row" class="px-3 py-3 font-bold">{{ cell }}</th> } @else { <td class="px-3 py-3">{{ cell }}</td> }
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="mt-2 text-xs text-muted">All measurements are in inches, taken flat on the garment.</p>
    <ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6">
      @for (tip of guide.tips; track tip) { <li>{{ tip }}</li> }
    </ul>
  `,
})
export class SizeGuideTableComponent {
  readonly highlight = input<string | undefined>();
  protected readonly guide = SIZE_GUIDE;
}
