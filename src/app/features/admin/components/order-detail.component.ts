import { PermissionService } from '../../../core/accounts/permission.service';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import invoiceSettings from '../../../../../server/config/invoice.json';
import { Order } from '../../../core/models/order.model';
import { CartLine } from '../../../core/models/product.model';
import { addRupees } from '../../../core/tax/gst';
import { supplyTypeFor } from '../../../core/tax/gst-states';
import { taxLines } from '../../../core/utils/pricing';
import { InvoiceService } from '../../../core/services/invoice.service';
import { DELIVERY_BADGES, deliveryOf, isCancelled } from '../../../core/utils/order-status';
import { expectedDate } from '../../../core/delivery/pincode-directory';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { OrderDateEditorComponent } from './order-date-editor.component';

@Component({
  selector: 'app-order-detail',
  imports: [CurrencyPipe, DatePipe, ModalComponent, RouterLink, OrderDateEditorComponent],
  template: `
    <app-modal size="wide" [heading]="'Order #' + order().id" (closed)="closed.emit()">
      @let o = order();
      <div class="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" data-testid="order-detail">
        <div class="min-w-0 space-y-6">
          <section aria-labelledby="od-info">
            <h3 id="od-info" class="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Order information</h3>
            <dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt class="text-muted">Order ID</dt><dd class="font-semibold" data-testid="detail-id">#{{ o.id }}</dd></div>
              <div>
                <dt class="text-muted">Delivery status</dt>
                <dd class="flex flex-wrap items-center gap-2">
                  <span class="rounded-md px-2 py-1 text-xs font-semibold" [class]="badges[delivery().status]" data-testid="detail-status">{{ delivery().status }}</span>
                  <span class="text-xs text-muted">updated {{ delivery().updatedAt | date: 'd MMM yyyy, h:mm a' }}</span>
                </dd>
              </div>
              <div><dt class="text-muted">Order date</dt><dd>{{ o.placedAt | date: 'd MMMM yyyy, h:mm a' }}</dd></div>
              <div><dt class="text-muted">Payment method</dt><dd data-testid="detail-payment">{{ o.payment }}</dd></div>
              <div>
                <dt class="text-muted">Customer</dt>
                <dd data-testid="detail-customer"><span class="font-semibold">{{ o.customer?.name || o.address.name }}</span>
                  @if (o.customer; as c) { <span class="block text-xs text-muted">{{ c.mobile }}@if (c.email) { · {{ c.email }} }@if (o.customerId; as id) { · {{ id }} }</span> }
                </dd>
              </div>
              <div>
                <dt class="text-muted">Delivery address</dt>
                <dd data-testid="detail-address">{{ o.address.name }}, {{ o.address.line }}, @if (o.address.line2) { {{ o.address.line2 }}, }{{ o.address.city }}, {{ o.address.state }} {{ o.address.pincode }}
                  @if (o.address.phone) { <span class="block text-xs text-muted">Phone {{ o.address.phone }}</span> }
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="od-warehouse">
            <h3 id="od-warehouse" class="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Delivery &amp; warehouse</h3>
            <dl class="grid gap-3 rounded-xl border border-line p-4 text-sm sm:grid-cols-2" data-testid="detail-warehouse">
              <div><dt class="text-muted">Delivery location</dt>
                <dd data-testid="detail-location">{{ o.delivery?.city || o.address.city }}@if (o.delivery?.district && o.delivery?.district !== (o.delivery?.city || o.address.city)) { ({{ o.delivery?.district }}) }, {{ o.delivery?.state || o.address.state }} {{ o.delivery?.pincode || o.address.pincode }}</dd>
              </div>
              <div><dt class="text-muted">Assigned warehouse</dt>
                <dd data-testid="detail-warehouse-name">
                  @if (o.delivery?.warehouseName) { <span class="font-semibold">{{ o.delivery?.warehouseName }}</span><span class="block text-xs text-muted">{{ o.delivery?.warehouseId }} · {{ o.delivery?.warehouseCity }}</span> }
                  @else { <span class="text-muted">Not recorded (placed before warehouse assignment)</span> }
                </dd>
              </div>
              <div><dt class="text-muted">Distance from warehouse</dt>
                <dd data-testid="detail-distance">{{ o.delivery?.warehouseName ? o.delivery?.distanceKm + ' km' : '—' }}</dd>
              </div>
              <div><dt class="text-muted">Expected delivery</dt>
                <dd data-testid="detail-expected">@if (expected(); as date) { {{ date | date: 'EEE, d MMMM yyyy' }}<span class="block text-xs text-muted">{{ o.delivery?.days }} {{ o.delivery?.days === 1 ? 'day' : 'days' }} from the order date</span> } @else { — }</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="od-products">
            <h3 id="od-products" class="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Products ({{ itemCount() }} {{ itemCount() === 1 ? 'item' : 'items' }})</h3>
            <ul class="divide-y divide-line rounded-xl border border-line" data-testid="detail-lines">
              @for (line of o.lines; track line.key) {
                <li class="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[4rem_minmax(0,1fr)_auto] sm:items-center" data-testid="detail-line">
                  <img [src]="line.product.image" [alt]="line.product.name" class="aspect-[3/4] w-14 rounded-lg bg-section object-cover object-top sm:w-16" />
                  <div class="min-w-0 text-sm">
                    <p class="font-semibold">{{ line.product.name }}</p>
                    <p class="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                      @if (line.size) { <span>Size: <strong class="text-ink" data-testid="detail-line-size">{{ line.size }}</strong></span> }
                      @if (line.color) { <span>Colour: <strong class="text-ink">{{ line.color }}</strong></span> }
                      <span>Qty: <strong class="text-ink" data-testid="detail-line-qty">{{ line.quantity }}</strong></span>
                      <span>Price: <strong class="text-ink">{{ unitPrice(line) | currency: 'INR' : 'symbol' : '1.2-2' }}</strong></span>
                    </p>
                  </div>
                  <p class="col-start-2 text-sm font-semibold sm:col-start-auto sm:text-right">{{ line.total | currency: 'INR' : 'symbol' : '1.2-2' }}<span class="block text-[11px] font-normal text-muted">subtotal, before GST</span></p>
                </li>
              }
            </ul>
          </section>

          @if (delivery().cancellation; as c) {
            <p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="detail-cancellation">
              Cancelled on {{ c.at | date: 'd MMM yyyy, h:mm a' }} by {{ c.by }}. Reason: <strong>{{ c.reason }}</strong>
            </p>
          }
        </div>

        <div class="min-w-0 space-y-6">
          <section class="rounded-xl bg-section p-4" aria-labelledby="od-summary">
            <h3 id="od-summary" class="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Order summary</h3>
            <dl class="space-y-1.5 text-sm" data-testid="detail-summary">
              @if (o.summary.discount > 0) {
                <div class="flex justify-between gap-3"><dt class="text-muted">MRP total</dt><dd>{{ o.summary.subtotal | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
                <div class="flex justify-between gap-3"><dt class="text-muted">Discount</dt><dd class="text-green-700">−{{ o.summary.discount | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
              }
              <div class="flex justify-between gap-3"><dt class="text-muted">Product subtotal</dt><dd data-testid="detail-subtotal">{{ productSubtotal() | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted">Delivery charges</dt><dd data-testid="detail-delivery">{{ o.summary.delivery | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
              @if (o.summary.tax !== undefined) {
                @if (gstSplit(); as g) {
                  @if (g.igst) {
                    <div class="flex justify-between gap-3"><dt class="text-muted">IGST</dt><dd>{{ g.igst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
                  } @else {
                    <div class="flex justify-between gap-3"><dt class="text-muted">CGST</dt><dd>{{ g.cgst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
                    <div class="flex justify-between gap-3"><dt class="text-muted">SGST</dt><dd>{{ g.sgst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
                  }
                }
                <div class="flex justify-between gap-3"><dt class="text-muted">GST total</dt><dd data-testid="detail-gst">{{ o.summary.tax! | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
              } @else {
                <div class="flex justify-between gap-3"><dt class="text-muted">GST</dt><dd class="text-muted">Included in prices</dd></div>
              }
              <div class="mt-2 flex justify-between gap-3 border-t border-line pt-2 text-base font-bold"><dt>Grand total</dt><dd data-testid="detail-total">{{ o.summary.total | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
            </dl>
          </section>

          <section aria-labelledby="od-history">
            <h3 id="od-history" class="mb-3 text-xs font-bold uppercase tracking-wide text-muted">Status history</h3>
            <ol class="relative space-y-3 border-l-2 border-line pl-5" data-testid="detail-history">
              @for (change of history(); track $index; let first = $first) {
                <li class="relative text-sm">
                  <span class="absolute -left-[1.6rem] top-1 size-3 rounded-full ring-4 ring-card" [class]="change.status === 'Cancelled' ? 'bg-red-600' : first ? 'bg-primary' : 'bg-green-600'" aria-hidden="true"></span>
                  <p class="font-semibold">{{ change.status }}</p>
                  <p class="text-xs text-muted">{{ change.at | date: 'd MMM yyyy, h:mm a' }} · by {{ change.by }}</p>
                  @if (change.note) { <p class="text-xs text-muted">{{ change.note }}</p> }
                </li>
              }
            </ol>
          </section>

          @if (editable() && access.can('invoices:view')) {
            <section class="border-t border-line pt-4 text-sm" aria-labelledby="od-invoice">
              <h3 id="od-invoice" class="text-xs font-bold uppercase tracking-wide text-muted">Invoice</h3>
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
                  <a [routerLink]="['/invoice', o.id]" class="btn-cancel">{{ invoice() ? 'View invoice' : 'Generate and view invoice' }}</a>
                  @if (access.can('invoices.download')) { <button type="button" class="btn-cancel disabled:opacity-60" [disabled]="busy()" (click)="download()">{{ busy() ? 'Preparing PDF…' : 'Download invoice PDF' }}</button> }
                </div>
              }
            </section>
          }
        </div>
      </div>
      @if (editable() && access.can('orders:edit')) {
        <div class="mt-6 border-t border-line pt-2"><app-order-date-editor [order]="o" (changed)="changed.emit($event)" /></div>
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
  /** Saved with the order when it was placed; older orders get it from their order date and delivery days. */
  protected readonly expected = computed(() => {
    const o = this.order();
    return o.delivery?.expectedDate ?? (o.delivery?.days ? expectedDate(o.delivery.days, o.placedAt) : null);
  });
  /** Newest first. */
  protected readonly history = computed(() => [...this.delivery().history].reverse());
  protected readonly badges = DELIVERY_BADGES;
  protected readonly cancelled = computed(() => isCancelled(this.order()));
  protected readonly itemCount = computed(() => this.order().lines.reduce((n, l) => n + l.quantity, 0));
  /** Price after discount, before GST: the goods the GST is charged on. */
  protected readonly productSubtotal = computed(() => this.order().summary.taxable ?? addRupees(...this.order().lines.map((l) => l.total)));
  /** CGST + SGST for a delivery in the seller's state, IGST otherwise; null when the state is unknown. */
  protected readonly gstSplit = computed(() => {
    try {
      const split = taxLines(this.order().lines, supplyTypeFor(invoiceSettings.company.state, this.order().address.state));
      return split.error ? null : split;
    } catch {
      return null;
    }
  });

  protected unitPrice(line: CartLine): number {
    return line.quantity ? line.total / line.quantity : line.product.price;
  }

  protected async download(): Promise<void> {
    this.busy.set(true);
    await this.invoices.download(this.order().id);
    this.busy.set(false);
  }
}
