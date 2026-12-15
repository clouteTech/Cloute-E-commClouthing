import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck, LucideClock } from '@lucide/angular';
import { OrderService } from '../../core/services/order.service';
import { ToastService } from '../../core/services/toast.service';
import { canCancel, canReturn, orderProgress, orderStatus, statusBadgeClass, statusMessage } from '../../core/utils/order-status';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { DeliveryAddressComponent } from './components/delivery-address/delivery-address.component';
import { OrderProgressComponent } from './components/order-progress/order-progress.component';
import { OrderSupportComponent, ReturnSubmission } from './components/order-support/order-support.component';
import { ShipmentDetailsComponent } from './components/shipment-details/shipment-details.component';

@Component({
  selector: 'app-order-tracking',
  imports: [
    DatePipe, RouterLink, ConfirmDialogComponent, DeliveryAddressComponent, OrderProgressComponent,
    OrderSupportComponent, ShipmentDetailsComponent, LucideCheck, LucideClock,
  ],
  templateUrl: './order-tracking.component.html',
})
export class OrderTrackingComponent {
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Optional route parameter: without it the latest order is shown. */
  readonly id = input<string>();

  protected readonly confirmingCancel = signal(false);

  protected readonly order = computed(() => {
    const id = this.id();
    return id ? this.orders.getById(id) : this.orders.orders()[0];
  });
  protected readonly steps = computed(() => {
    const order = this.order();
    return order ? orderProgress(order) : [];
  });
  protected readonly status = computed(() => {
    const order = this.order();
    return order ? orderStatus(order) : '';
  });
  protected readonly badge = computed(() => statusBadgeClass(this.status()));
  protected readonly message = computed(() => statusMessage(this.status()));
  protected readonly cancelled = computed(() => this.status() === 'Cancelled');
  protected readonly cancellable = computed(() => {
    const order = this.order();
    return !!order && canCancel(order);
  });
  protected readonly returnEligible = computed(() => {
    const order = this.order();
    return !!order && canReturn(order);
  });

  protected search(event: Event, value: string): void {
    event.preventDefault();
    const id = value.trim().replace(/^#/, '').toUpperCase();
    if (id) void this.router.navigate(['/track-order', id]);
  }

  protected cancelOrder(): void {
    const order = this.order();
    this.confirmingCancel.set(false);
    if (order && this.orders.cancel(order.id)) {
      this.toast.success(`Order #${order.id} has been cancelled`);
    } else {
      this.toast.error('This order can no longer be cancelled');
    }
  }

  protected submitReturn(request: ReturnSubmission): void {
    const order = this.order();
    if (order && this.orders.requestReturn(order.id, request)) {
      this.toast.success(`Your ${request.type} request has been submitted`);
    } else {
      this.toast.error('This order is not eligible for a return or exchange');
    }
  }
}
