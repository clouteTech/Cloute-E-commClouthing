import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { orderStatus } from '../../../core/utils/order-status';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminDataService } from '../data/admin-data.service';

@Component({
  selector: 'app-admin-orders',
  imports: [DatePipe, PageHeaderComponent, RouterLink, RupeesPipe],
  template: `
    <app-page-header heading="Order Management" [subtitle]="data.useSampleOrders() ? 'Showing sample orders.' : 'Orders placed in this browser.'">
      <input #box type="search" class="field !w-64" placeholder="Filter by order ID or customer" aria-label="Filter orders" [value]="term()" (input)="term.set(box.value)" />
    </app-page-header>
    <section class="admin-card overflow-x-auto">
      <table class="admin-table min-w-[640px]">
        <thead><tr><th>Order ID</th><th>Customer</th><th>Date</th><th>Status</th><th class="text-right">Amount</th><th class="text-right">Actions</th></tr></thead>
        <tbody>
          @for (order of rows(); track order.id) {
            <tr>
              <td class="whitespace-nowrap font-medium">{{ order.id }}</td>
              <td>{{ order.address.name }}</td>
              <td class="whitespace-nowrap text-muted">{{ order.placedAt | date: 'dd MMM yyyy' }}</td>
              <td><span class="badge">{{ order.status }}</span></td>
              <td class="text-right">{{ order.summary.total | rupees }}</td>
              <td class="text-right">
                @if (data.useSampleOrders()) {
                  <span class="text-muted">Sample</span>
                } @else {
                  <a class="font-semibold text-primary underline" [routerLink]="['/track-order', order.id]">Track</a>
                }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="py-8 text-center text-muted">No orders to show.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class AdminOrdersComponent {
  readonly q = input<string>();
  protected readonly data = inject(AdminDataService);
  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase();
    return this.data.orders()
      .filter((o) => `${o.id} ${o.address.name}`.toLowerCase().includes(term))
      .map((o) => ({ ...o, status: orderStatus(o) }));
  });
}
