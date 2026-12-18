import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, input, linkedSignal } from '@angular/core';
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

  /** Optional ?open=<order id> query parameter expands that order. */
  readonly open = input<string>();

  protected readonly openId = linkedSignal<string | null>(() => this.open() ?? null);

  constructor() {
    void this.orders.reload(); // picks up changes such as a corrected order date
  }

  protected toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }
}
