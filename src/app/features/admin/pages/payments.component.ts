import { DatePipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Order } from '../../../core/models/order.model';
import { orderBucket } from '../analytics/order.utils';
import { DataSourceToggleComponent } from '../components/data-source-toggle.component';
import { DateRangePickerComponent } from '../components/date-range-picker.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { StatCardComponent } from '../components/stat-card.component';
import { AdminDataService } from '../data/admin-data.service';

const PAGE_SIZE = 15;
export const PAYMENT_STATUSES = ['Paid', 'Pending', 'Refunded', 'Cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const BADGES: Record<PaymentStatus, string> = {
  Paid: 'bg-green-50 text-green-800', Pending: 'bg-amber-50 text-amber-800', Refunded: 'bg-blue-50 text-blue-700', Cancelled: 'bg-red-50 text-red-700',
};

const isCashOnDelivery = (method: string) => /cash|cod/i.test(method);

/**
 * What happened to the money of an order. No payment gateway is connected, so this follows the order:
 * cash on delivery is pending until delivered, and a cancelled prepaid order is refunded.
 */
export function paymentStatus(order: Order): PaymentStatus {
  const bucket = orderBucket(order);
  if (bucket === 'Cancelled') return isCashOnDelivery(order.payment) ? 'Cancelled' : 'Refunded';
  if (isCashOnDelivery(order.payment) && bucket !== 'Delivered') return 'Pending';
  return 'Paid';
}

/** One payment per order, numbered after it: CL-8246 is paid by PAY-8246. */
export const paymentId = (orderId: string) => `PAY-${orderId.replace(/^[A-Z]+-/, '')}`;

@Component({
  selector: 'app-admin-payments',
  imports: [DataSourceToggleComponent, DatePipe, DateRangePickerComponent, PageHeaderComponent, RupeesPipe, StatCardComponent],
  template: `
    <app-page-header heading="Payment Management" [subtitle]="data.useSampleOrders() ? 'Showing sample payments.' : 'The payment of each order in the date range. No payment gateway is connected.'">
      <app-data-source-toggle />
      <app-date-range-picker />
    </app-page-header>
    <div class="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="payment-totals">
      @for (card of totals(); track card.status) {
        <app-stat-card [label]="card.status" [value]="card.total | rupees" [note]="card.count + ' payments'" />
      }
    </div>
    <section class="admin-card">
      <div class="mb-3 flex flex-wrap gap-2">
        <input #box type="search" class="field !w-72" placeholder="Search payment ID, order ID or customer" aria-label="Search payments" [value]="term()" (input)="term.set(box.value)" />
        <select #method class="field !w-auto" aria-label="Filter by payment method" (change)="methodFilter.set(method.value)">
          <option value="">All methods</option>
          @for (m of methods(); track m) { <option [value]="m">{{ m }}</option> }
        </select>
        <select #pick class="field !w-auto" aria-label="Filter by payment status" (change)="statusFilter.set(pick.value)">
          <option value="">All statuses</option>
          @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
        </select>
      </div>
      <div class="overflow-x-auto">
        <table class="admin-table min-w-[860px]" data-testid="payments-table">
          <thead><tr>
            <th>Payment ID</th><th>Order ID</th><th>Customer</th><th>Date</th><th>Method</th><th class="text-right">Amount</th><th>Status</th>
          </tr></thead>
          <tbody>
            @for (row of pageRows(); track row.id) {
              <tr>
                <td class="font-medium">{{ row.id }}</td>
                <td>{{ row.orderId }}</td>
                <td><span class="block font-medium">{{ row.customer }}</span>@if (row.contact) { <span class="block text-xs text-muted">{{ row.contact }}</span> }</td>
                <td class="whitespace-nowrap text-muted">{{ row.date | date: 'dd MMM yyyy' }}</td>
                <td class="whitespace-nowrap">{{ row.method }}</td>
                <td class="text-right">{{ row.amount | rupees }}</td>
                <td><span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="badge(row.status)">{{ row.status }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="py-8 text-center text-muted">{{ payments().length ? 'No payments match these filters.' : 'No payments in this date range.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted">
        <span>{{ rows().length }} payments · page {{ current() }} of {{ pageCount() }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === 1" (click)="page.set(current() - 1)">Previous</button>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === pageCount()" (click)="page.set(current() + 1)">Next</button>
        </span>
      </div>
    </section>
  `,
})
export class PaymentsComponent {
  protected readonly data = inject(AdminDataService);
  protected readonly statuses = PAYMENT_STATUSES;
  protected readonly term = signal('');
  protected readonly methodFilter = signal('');
  protected readonly statusFilter = signal('');

  /** Newest first, like the orders. */
  protected readonly payments = computed(() =>
    this.data.orders().map((order) => ({
      id: paymentId(order.id),
      orderId: order.id,
      customer: order.address.name,
      contact: order.address.phone ? `+91 ${order.address.phone}` : order.address.email ?? '',
      date: order.placedAt,
      method: order.payment,
      amount: order.summary.total,
      status: paymentStatus(order),
    })),
  );
  protected readonly methods = computed(() => [...new Set(this.payments().map((p) => p.method))].sort());
  protected readonly totals = computed(() =>
    PAYMENT_STATUSES.map((status) => {
      const list = this.payments().filter((p) => p.status === status);
      return { status, count: list.length, total: list.reduce((sum, p) => sum + p.amount, 0) };
    }),
  );

  protected readonly rows = computed(() => {
    const term = this.term().trim().toLowerCase().replace(/^#/, '');
    return this.payments().filter(
      (p) =>
        (!this.methodFilter() || p.method === this.methodFilter()) &&
        (!this.statusFilter() || p.status === this.statusFilter()) &&
        `${p.id} ${p.orderId} ${p.customer} ${p.contact}`.toLowerCase().includes(term),
    );
  });
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly page = linkedSignal({ source: () => this.rows(), computation: () => 1 });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageRows = computed(() => this.rows().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE));

  protected badge(status: PaymentStatus): string {
    return BADGES[status];
  }
}
