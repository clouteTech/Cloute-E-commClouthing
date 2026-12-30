import { PermissionService } from '../../../core/accounts/permission.service';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order } from '../../../core/models/order.model';
import { InvoiceService } from '../../../core/services/invoice.service';
import { DELIVERY_BADGES, deliveryOf, isCancelled } from '../../../core/utils/order-status';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { OrderDateEditorComponent } from './order-date-editor.component';
import { RupeesPipe } from './rupees.pipe';

@Component({
  selector: 'app-order-detail',
  imports: [CurrencyPipe, DatePipe, ModalComponent, RouterLink, OrderDateEditorComponent, RupeesPipe],
  template: `
    <app-modal [heading]="'Order ' + order().id" (closed)="closed.emit()">
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt class="text-muted">Delivery status</dt>
        <dd><span class="rounded-md px-2 py-1 text-xs font-semibold" [class]="badges[delivery().status]" data-testid="detail-status">{{ delivery().status }}</span>
          <span class="ml-2 text-xs text-muted">updated {{ delivery().updatedAt | date: 'd MMM yyyy, h:mm a' }}</span></dd>
        <dt class="text-muted">Order date</dt><dd>{{ order().placedAt | date: 'd MMMM yyyy, h:mm a' }}</dd>
        <dt class="text-muted">Customer</dt>
        <dd data-testid="detail-customer">{{ order().customer?.name || order().address.name }}
          @if (order().customer; as c) { <span class="block text-xs text-muted">{{ c.mobile }}@if (c.email) { · {{ c.email }} }@if (order().customerId; as id) { · {{ id }} }</span> }</dd>
        <dt class="text-muted">Deliver to</dt><dd>{{ order().address.line }}, {{ order().address.city }} {{ order().address.pincode }}</dd>
        <dt class="text-muted">Payment</dt><dd>{{ order().payment }}</dd>
      </dl>
      <ul class="mt-4 border-t border-line text-sm">
        @for (line of order().lines; track line.key) {
          <li class="flex justify-between gap-3 border-b border-line py-2">
            <span>{{ line.product.name }} × {{ line.quantity }}</span><span>{{ line.total | rupees }}</span>
          </li>
        }
      </ul>
      @if (order().summary.tax !== undefined) {
        <p class="mt-3 flex justify-between text-sm"><span class="text-muted">GST</span><span data-testid="detail-gst">{{ order().summary.tax! | currency: 'INR' : 'symbol' : '1.2-2' }}</span></p>
        <p class="mt-1 flex justify-between text-sm"><span class="text-muted">Delivery</span><span>{{ order().summary.delivery ? (order().summary.delivery | rupees) : 'FREE' }}</span></p>
      }
      <p class="mt-3 flex justify-between font-bold"><span>Total</span><span>{{ order().summary.total | currency: 'INR' : 'symbol' : '1.2-2' }}</span></p>
      @if (delivery().cancellation; as c) {
        <p class="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="detail-cancellation">
          Cancelled on {{ c.at | date: 'd MMM yyyy, h:mm a' }} by {{ c.by }}. Reason: <strong>{{ c.reason }}</strong>
        </p>
      }
      <section class="mt-4 border-t border-line pt-3 text-sm" aria-label="Status history">
        <h3 class="font-semibold">Status history</h3>
        <ol class="mt-2 grid gap-1.5" data-testid="detail-history">
          @for (change of history(); track $index) {
            <li class="flex flex-wrap justify-between gap-x-3 rounded-md bg-section px-2.5 py-1.5">
              <span><strong>{{ change.status }}</strong><span class="ml-1 text-muted">by {{ change.by }}@if (change.note) { · {{ change.note }} }</span></span>
              <span class="text-muted">{{ change.at | date: 'd MMM yyyy, h:mm a' }}</span>
            </li>
          }
        </ol>
      </section>
      @if (editable() && access.can('invoices:view')) {
        <section class="mt-4 border-t border-line pt-3 text-sm" aria-label="Invoice">
          <h3 class="font-semibold">Invoice</h3>
          @if (invoice(); as issued) {
            <dl class="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
              <dt class="text-muted">Invoice number</dt><dd class="font-semibold">{{ issued.invoiceNumber }}</dd>
              <dt class="text-muted">Generated on</dt><dd>{{ issued.generatedAt | date: 'd MMMM yyyy, h:mm a' }}</dd>
              <dt class="text-muted">Invoice status</dt><dd>{{ issued.status }}</dd>
            </dl>
          } @else {
            <p class="mt-1 text-muted">{{ cancelled() ? 'No invoice was generated for this cancelled order.' : 'No invoice has been generated yet. Opening it generates it.' }}</p>
          }
          @if (invoice() || (!cancelled() && access.can('invoices:create'))) {
            <div class="mt-3 flex flex-wrap gap-2">
              <a [routerLink]="['/invoice', order().id]" class="btn-cancel">{{ invoice() ? 'View invoice' : 'Generate and view invoice' }}</a>
              @if (access.can('invoices.download')) { <button type="button" class="btn-cancel disabled:opacity-60" [disabled]="busy()" (click)="download()">{{ busy() ? 'Preparing PDF…' : 'Download invoice PDF' }}</button> }
            </div>
          }
        </section>
      }
      @if (editable() && access.can('orders:edit')) {
        <app-order-date-editor [order]="order()" (changed)="changed.emit($event)" />
      }
    </app-modal>
  `,
})
export class OrderDetailComponent {
  protected readonly access = inject(PermissionService);
  readonly order = input.required<Order>();
  readonly closed = output<void>();
  readonly changed = output<Order>();
  private readonly store = inject(AdminOrdersStore);
  private readonly invoices = inject(InvoiceService);
  protected readonly busy = signal(false);
  protected readonly invoice = computed(() => this.invoices.issued().get(this.order().id));
  /** Sample orders do not exist on the server, so only real ones can be edited. */
  protected readonly editable = computed(() => this.store.orders().some((o) => o.id === this.order().id));
  protected readonly delivery = computed(() => deliveryOf(this.order()));
  /** Newest first. */
  protected readonly history = computed(() => [...this.delivery().history].reverse());
  protected readonly badges = DELIVERY_BADGES;
  protected readonly cancelled = computed(() => isCancelled(this.order()));

  protected async download(): Promise<void> {
    this.busy.set(true);
    await this.invoices.download(this.order().id);
    this.busy.set(false);
  }
}
