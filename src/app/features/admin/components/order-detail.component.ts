import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { Order } from '../../../core/models/order.model';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { orderBucket } from '../analytics/order.utils';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { OrderDateEditorComponent } from './order-date-editor.component';
import { RupeesPipe } from './rupees.pipe';
import { StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-order-detail',
  imports: [DatePipe, ModalComponent, OrderDateEditorComponent, RupeesPipe, StatusBadgeComponent],
  template: `
    <app-modal [heading]="'Order ' + order().id" (closed)="closed.emit()">
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <dt class="text-muted">Status</dt><dd><app-status-badge [status]="status()" /></dd>
        <dt class="text-muted">Order date</dt><dd>{{ order().placedAt | date: 'd MMMM yyyy, h:mm a' }}</dd>
        <dt class="text-muted">Customer</dt><dd>{{ order().address.name }}</dd>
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
      <p class="mt-3 flex justify-between font-bold"><span>Total</span><span>{{ order().summary.total | rupees }}</span></p>
      @if (editable()) {
        <app-order-date-editor [order]="order()" (changed)="changed.emit($event)" />
      }
    </app-modal>
  `,
})
export class OrderDetailComponent {
  readonly order = input.required<Order>();
  readonly closed = output<void>();
  readonly changed = output<Order>();
  private readonly store = inject(AdminOrdersStore);
  /** Sample orders do not exist on the server, so only real ones can be edited. */
  protected readonly editable = computed(() => this.store.orders().some((o) => o.id === this.order().id));
  protected readonly status = computed(() => orderBucket(this.order()));
}
