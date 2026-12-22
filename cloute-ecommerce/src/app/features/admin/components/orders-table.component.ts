import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Order } from '../../../core/models/order.model';
import { InvoiceService } from '../../../core/services/invoice.service';
import { orderBucket } from '../analytics/order.utils';
import { OrderDetailComponent } from './order-detail.component';
import { RupeesPipe } from './rupees.pipe';
import { StatusBadgeComponent } from './status-badge.component';

/** Order rows with a details dialog. Used by the dashboard and Order Management. */
@Component({
  selector: 'app-orders-table',
  imports: [DatePipe, OrderDetailComponent, RupeesPipe, StatusBadgeComponent],
  template: `
    <div class="overflow-x-auto">
      <table class="admin-table min-w-[540px]">
        <thead>
          <tr>
            <th>Order ID</th><th>Customer</th><th>Product</th>
            @if (showDate()) { <th>Date</th> }
            <th class="text-right">Amount</th><th>Status</th>
            @if (showInvoice()) { <th>Invoice</th> }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.order.id) {
            <tr>
              <td class="whitespace-nowrap">
                <button type="button" class="font-semibold text-primary hover:underline" [attr.aria-label]="'View order ' + row.order.id" (click)="selected.set(row.order)">#{{ row.order.id }}</button>
              </td>
              <td class="whitespace-nowrap">{{ row.order.address.name }}</td>
              <td>{{ row.product }}</td>
              @if (showDate()) { <td class="whitespace-nowrap text-muted">{{ row.order.placedAt | date: 'dd MMM yyyy' }}</td> }
              <td class="text-right">{{ row.order.summary.total | rupees }}</td>
              <td><app-status-badge [status]="row.status" /></td>
              @if (showInvoice()) {
                <td class="whitespace-nowrap">
                  @if (invoices.issued().get(row.order.id); as invoice) {
                    <button type="button" class="font-semibold text-primary hover:underline" [attr.aria-label]="'Invoice details for order ' + row.order.id" (click)="selected.set(row.order)">{{ invoice.invoiceNumber }}</button>
                  } @else {
                    <span class="text-muted">Not generated</span>
                  }
                </td>
              }
            </tr>
          } @empty {
            <tr><td [attr.colspan]="(showDate() ? 6 : 5) + (showInvoice() ? 1 : 0)" class="py-8 text-center text-muted">No orders match.</td></tr>
          }
        </tbody>
      </table>
    </div>
    @if (selected(); as order) {
      <app-order-detail [order]="order" (changed)="selected.set($event)" (closed)="selected.set(null)" />
    }
  `,
  host: { class: 'block min-w-0' },
})
export class OrdersTableComponent {
  readonly orders = input.required<readonly Order[]>();
  readonly showDate = input(false);
  /** Adds the invoice number column (Order Management only). */
  readonly showInvoice = input(false);
  protected readonly invoices = inject(InvoiceService);
  protected readonly selected = signal<Order | null>(null);

  constructor() {
    effect(() => {
      if (this.showInvoice()) untracked(() => void this.invoices.loadIssued());
    });
  }

  protected readonly rows = computed(() =>
    this.orders().map((order) => {
      const [first, ...more] = order.lines;
      const product = first ? `${first.product.name}${more.length ? ` +${more.length}` : ''}` : '—';
      return { order, product, status: orderBucket(order) };
    }),
  );
}
