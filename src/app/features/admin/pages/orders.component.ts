import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { ORDER_BUCKETS } from '../analytics/analytics.models';
import { orderBucket } from '../analytics/order.utils';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { DateRangePickerComponent } from '../components/date-range-picker.component';
import { OrdersTableComponent } from '../components/orders-table.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminDataService } from '../data/admin-data.service';

const PAGE_SIZE = 15;

@Component({
  selector: 'app-admin-orders',
  imports: [DataSourceToggleComponent, DateRangePickerComponent, OrdersTableComponent, PageHeaderComponent],
  template: `
    <app-page-header heading="Order Management" [subtitle]="data.useSampleOrders() ? 'Showing sample orders.' : 'Orders from all customers. Open an order to change its date or see its invoice.'">
      <app-data-source-toggle />
      <app-date-range-picker />
    </app-page-header>
    <section class="admin-card">
      <div class="mb-3 flex flex-wrap gap-2">
        <input #box type="search" class="field !w-72" placeholder="Filter by order ID, customer or product" aria-label="Filter orders" [value]="term()" (input)="term.set(box.value)" />
        <select #pick class="field !w-auto" aria-label="Filter by status" (change)="filter.set(pick.value)">
          <option value="" [selected]="!filter()">All statuses</option>
          @for (name of statuses; track name) { <option [value]="name" [selected]="filter() === name">{{ name }}</option> }
        </select>
      </div>
      <app-orders-table [orders]="pageRows()" [showDate]="true" [showInvoice]="!data.useSampleOrders()" />
      <div class="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted">
        <span>{{ rows().length }} orders · page {{ current() }} of {{ pageCount() }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === 1" (click)="page.set(current() - 1)">Previous</button>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === pageCount()" (click)="page.set(current() + 1)">Next</button>
        </span>
      </div>
    </section>
  `,
})
export class AdminOrdersComponent {
  readonly q = input<string>();
  readonly status = input<string>();
  protected readonly data = inject(AdminDataService);
  protected readonly statuses = ORDER_BUCKETS;
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly filter = linkedSignal(() => this.status() ?? '');

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase().replace(/^#/, '');
    const status = this.filter();
    return this.data.orders().filter(
      (o) =>
        (!status || orderBucket(o) === status) &&
        `${o.id} ${o.address.name} ${o.lines.map((l) => l.product.name).join(' ')}`.toLowerCase().includes(term),
    );
  });
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly page = linkedSignal({ source: () => this.rows(), computation: () => 1 });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageRows = computed(() => this.rows().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE));
}
