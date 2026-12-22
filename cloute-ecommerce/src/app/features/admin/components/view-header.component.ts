import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { DateRangePickerComponent } from './date-range-picker.component';
import { PageHeaderComponent } from './page-header.component';

/** Heading shared by Chart View and Graph View: view switch and date range. */
@Component({
  selector: 'app-view-header',
  imports: [DateRangePickerComponent, PageHeaderComponent, RouterLink, RouterLinkActive],
  template: `
    <app-page-header [eyebrow]="eyebrow()" [heading]="heading()" [subtitle]="subtitle()">
      <nav class="flex rounded-xl bg-(--admin-soft) p-1 sm:mr-2" aria-label="Dashboard view">
        @for (view of views; track view.path) {
          <a
            class="rounded-lg px-5 py-2 text-[13px] font-semibold text-muted"
            [routerLink]="view.path"
            routerLinkActive="bg-card !text-ink shadow-sm"
            [routerLinkActiveOptions]="{ exact: true }"
            ariaCurrentWhenActive="page"
          >{{ view.label }}</a>
        }
      </nav>
      <app-date-range-picker />
    </app-page-header>
  `,
  host: { class: 'block' },
})
export class ViewHeaderComponent {
  readonly eyebrow = input.required<string>();
  readonly heading = input.required<string>();
  readonly subtitle = input.required<string>();
  protected readonly views = [
    { path: '/admin', label: 'Chart View' },
    { path: '/admin/graph', label: 'Graph View' },
  ];
}
