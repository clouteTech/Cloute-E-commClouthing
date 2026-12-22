import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
<<<<<<< HEAD
import { AuthService } from '../../core/services/auth.service';
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { OrderService } from '../../core/services/order.service';
import { estimatedDelivery } from '../../core/utils/pricing';

@Component({
  selector: 'app-order-confirmation',
  imports: [CurrencyPipe, DatePipe, RouterLink, LucideCheck],
  templateUrl: './order-confirmation.component.html',
})
export class OrderConfirmationComponent {
  protected readonly orders = inject(OrderService);
<<<<<<< HEAD
  protected readonly auth = inject(AuthService);
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  protected readonly order = computed(() => this.orders.getById(this.id()));
  protected readonly deliveryDate = computed(() => estimatedDelivery(this.order()?.placedAt, this.order()?.delivery?.days));
}
