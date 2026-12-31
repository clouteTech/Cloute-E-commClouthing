import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
import { CartService } from '../../core/services/cart.service';
import { DeliveryService } from '../../core/services/delivery.service';

@Component({
  selector: 'app-added-to-cart',
  imports: [CurrencyPipe, DatePipe, RouterLink, LucideCheck],
  templateUrl: './added-to-cart.component.html',
})
export class AddedToCartComponent {
  private readonly cart = inject(CartService);

  /** Cart line key from the ?item= query parameter. */
  readonly item = input<string>();

  protected readonly line = computed(
    () => this.cart.lines().find((l) => l.key === this.item()) ?? this.cart.lines().at(-1),
  );
  protected readonly delivery = inject(DeliveryService);
  protected readonly benefits = [
    { title: 'Delivery date by pincode', text: 'Shown at checkout for your pincode' },
    { title: 'Secure payment', text: 'Protected checkout' },
    { title: 'Easy returns', text: 'Within 5 days of delivery' },
  ];
}
