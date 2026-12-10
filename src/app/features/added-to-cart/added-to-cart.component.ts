import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCheck } from '@lucide/angular';
import { CartService } from '../../core/services/cart.service';
import { FREE_DELIVERY_FROM, estimatedDelivery } from '../../core/utils/pricing';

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
  protected readonly deliveryDate = estimatedDelivery();
  protected readonly benefits = [
    { title: 'Free delivery', text: `On orders above ₹${FREE_DELIVERY_FROM}` },
    { title: 'Secure payment', text: 'Protected checkout' },
    { title: 'Easy returns', text: 'Within 7 days of delivery' },
  ];
}
