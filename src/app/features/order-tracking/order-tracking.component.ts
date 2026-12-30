import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck, LucideCircleX, LucideClock } from '@lucide/angular';
import { OrderService } from '../../core/services/order.service';
import { ToastService } from '../../core/services/toast.service';
import { findSampleOrder } from '../../core/delivery/sample-orders';
import { canCancel, deliveryOf, orderProgress, statusBadgeClass, statusMessage } from '../../core/utils/order-status';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { DeliveryAddressComponent } from './components/delivery-address/delivery-address.component';
import { OrderProgressComponent } from './components/order-progress/order-progress.component';
import { OrderSupportComponent } from './components/order-support/order-support.component';
import { ShipmentDetailsComponent } from './components/shipment-details/shipment-details.component';

@Component({
  selector: 'app-order-tracking',
  imports: [
    DatePipe, RouterLink, ConfirmDialogComponent, DeliveryAddressComponent, OrderProgressComponent,
    OrderSupportComponent, ShipmentDetailsComponent, LucideCheck, LucideCircleX, LucideClock,
  ],
  templateUrl: './order-tracking.component.html',
})
export class OrderTrackingComponent {
  protected readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Optional route parameter: without it the latest order is shown. */
  readonly id = input<string>();

  protected readonly confirmingCancel = signal(false);

  /** The customer's own order, or one of the sample orders looked up by its ID. */
  protected readonly order = computed(() => {
    const id = this.id();
    return id ? (this.orders.getById(id) ?? findSampleOrder(id)) : this.orders.orders()[0];
  });
  protected readonly own = computed(() => !!this.order() && this.orders.orders().includes(this.order()!));
  /** Saved by Order Management in localStorage: follows every change, also from another tab. */
  protected readonly record = computed(() => {
    const order = this.order();
    return order ? deliveryOf(order) : null;
  });
  protected readonly steps = computed(() => {
    const order = this.order();
    this.record(); // recompute when the status changes
    return order ? orderProgress(order) : [];
  });
  protected readonly status = computed(() => this.record()?.status ?? '');
  /** Newest change first. */
  protected readonly history = computed(() => [...(this.record()?.history ?? [])].reverse());
  protected readonly badge = computed(() => statusBadgeClass(this.status()));
  protected readonly message = computed(() => statusMessage(this.status()));
  protected readonly cancelled = computed(() => this.status() === 'Cancelled');
  protected readonly delivered = computed(() => this.status() === 'Delivered');
  protected readonly cancellable = computed(() => {
    const order = this.order();
    return !!order && this.own() && canCancel(order);
  });

  constructor() {
    void this.orders.reload();
  }

  protected search(event: Event, value: string): void {
    event.preventDefault();
    const id = value.trim().replace(/^#/, '').toUpperCase();
    if (id) void this.router.navigate(['/track-order', id]);
  }

  protected async cancelOrder(): Promise<void> {
    const order = this.order();
    this.confirmingCancel.set(false);
    if (order && (await this.orders.cancel(order.id))) {
      this.toast.success(`Order #${order.id} has been cancelled`);
    }
  }
}
