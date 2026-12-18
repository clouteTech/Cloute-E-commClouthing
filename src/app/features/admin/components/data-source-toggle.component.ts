import { Component, inject } from '@angular/core';
import { AdminDataService } from '../data/admin-data.service';

/** Says where the figures come from, and switches between real store orders and sample data. */
@Component({
  selector: 'app-data-source-toggle',
  template: `
    <button
      type="button"
      class="rounded-xl bg-(--admin-soft) px-6 py-2.5 text-[13px] font-semibold text-muted hover:text-ink"
      [attr.aria-pressed]="data.useSampleOrders()"
      [title]="data.useSampleOrders() ? 'Showing sample data. Click to use real store orders.' : 'Showing real store orders. Click to use sample data.'"
      (click)="data.useSampleOrders.set(!data.useSampleOrders())"
    >{{ data.useSampleOrders() ? 'Sample data' : 'Store data' }}</button>
  `,
  host: { class: 'block' },
})
export class DataSourceToggleComponent {
  protected readonly data = inject(AdminDataService);
}
