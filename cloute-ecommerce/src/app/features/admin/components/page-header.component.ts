import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `
    <div>
      <p class="text-[11px] font-bold uppercase tracking-wider text-(--admin-eyebrow)">{{ eyebrow() }}</p>
      <h1 class="text-[28px] font-bold leading-tight">{{ heading() }}</h1>
      <p class="mt-1 text-sm text-muted">{{ subtitle() }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-3"><ng-content /></div>
  `,
  host: { class: 'mb-5 flex flex-wrap items-end justify-between gap-3' },
})
export class PageHeaderComponent {
  readonly eyebrow = input('Management');
  readonly heading = input.required<string>();
  readonly subtitle = input.required<string>();
}
