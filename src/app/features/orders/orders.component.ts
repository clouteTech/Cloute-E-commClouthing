import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { OrderService } from '../../core/services/order.service';
import { orderStatus } from '../../core/utils/order-status';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './orders.component.html',
})
export class OrdersComponent {
  protected readonly orders = inject(OrderService);

  protected readonly status = orderStatus;

  protected readonly openId = signal<string | null>(null);

  protected toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }
}
