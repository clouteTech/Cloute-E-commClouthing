import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideSearch } from '@lucide/angular';
import { ORDER_BUCKETS, OrderBucket } from '../analytics/analytics.models';
import { AnalyticsStore } from '../analytics/analytics.store';
import { orderBucket } from '../analytics/order.utils';
import { OrdersTableComponent } from './orders-table.component';

@Component({
  selector: 'app-recent-orders',
  imports: [LucideSearch, OrdersTableComponent, RouterLink],
  template: `
    <div class="mb-3 flex items-start justify-between gap-3">
      <div>
        <h2 class="admin-card-title">Recent Orders</h2>
        <p class="text-[13px] text-muted">Latest transactions across your store</p>
      </div>
      <div class="flex gap-2">
        <button type="button" class="icon-btn !size-8 bg-(--admin-soft)" aria-label="Search and filter orders" [attr.aria-expanded]="filtering()" (click)="toggleFilters()">
          <svg lucideSearch [size]="15"></svg>
        </button>
        <a routerLink="/admin/orders" [queryParams]="{ q: term() || null, status: status() || null }" class="inline-flex items-center whitespace-nowrap rounded-lg bg-(--admin-soft) px-3 text-xs font-semibold text-(--chart-strong)">View all ↗</a>
      </div>
    </div>
    @if (filtering()) {
    <div class="mb-3 flex flex-wrap gap-2">
      <input #box type="search" class="field !w-auto grow !py-2" placeholder="Search ID, customer or product" aria-label="Search recent orders" [value]="term()" (input)="term.set(box.value)" />
      <select #pick class="field !w-auto !py-2" aria-label="Filter by status" (change)="setStatus(pick.value)">
        <option value="">All statuses</option>
        @for (name of statuses; track name) { <option [value]="name">{{ name }}</option> }
      </select>
    </div>
    }
    <app-orders-table [orders]="rows()" />
  `,
  host: { class: 'block min-w-0' },
})
export class RecentOrdersComponent {
  private readonly store = inject(AnalyticsStore);
  protected readonly statuses = ORDER_BUCKETS;
  protected readonly term = signal('');
  protected readonly status = signal<OrderBucket | ''>('');
  protected readonly filtering = signal(false);

  /** Closing the controls also clears them, so no hidden filter stays applied. */
  protected toggleFilters(): void {
    this.filtering.update((open) => !open);
    this.term.set('');
    this.status.set('');
  }

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase().replace(/^#/, '');
    const status = this.status();
    // The full list is only built once someone searches or filters.
    if (!term && !status) return this.store.latestOrders();
    return this.store
      .orders()
      .filter(
        (o) =>
          (!status || orderBucket(o) === status) &&
          `${o.id} ${o.address.name} ${o.lines.map((l) => l.product.name).join(' ')}`.toLowerCase().includes(term),
      )
      .slice(0, 5);
  });

  protected setStatus(value: string): void {
    this.status.set(ORDER_BUCKETS.find((b) => b === value) ?? '');
  }
}
