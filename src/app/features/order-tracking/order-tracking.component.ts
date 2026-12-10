import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
import { OrderService } from '../../core/services/order.service';
import { orderProgress, orderStatus } from '../../core/utils/order-status';

@Component({
  selector: 'app-order-tracking',
  imports: [DatePipe, RouterLink, LucideCheck],
  templateUrl: './order-tracking.component.html',
})
export class OrderTrackingComponent {
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);

  /** Optional route parameter: without it the latest order is shown. */
  readonly id = input<string>();

  protected readonly order = computed(() => {
    const id = this.id();
    return id ? this.orders.getById(id) : this.orders.orders()[0];
  });
  protected readonly steps = computed(() => {
    const order = this.order();
    return order ? orderProgress(order) : [];
  });
  protected readonly current = computed(() => {
    const order = this.order();
    return order ? orderStatus(order) : '';
  });

  protected search(event: Event, value: string): void {
    event.preventDefault();
    const id = value.trim().replace(/^#/, '').toUpperCase();
    if (id) void this.router.navigate(['/track-order', id]);
  }
}
