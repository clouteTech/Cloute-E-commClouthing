import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideShoppingBag } from '@lucide/angular';

import { CartLine } from '../../core/models/product.model';
import { CartService, quantityLimit } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { PincodeCheckComponent } from '../../shared/components/pincode-check/pincode-check.component';

import { PriceSummaryComponent } from '../../shared/components/price-summary/price-summary.component';
import { QuantitySelectorComponent } from '../../shared/components/quantity-selector/quantity-selector.component';

@Component({
  selector: 'app-shopping-bag',
  standalone: true,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    LucideShoppingBag,
    PriceSummaryComponent,
    QuantitySelectorComponent,
    PincodeCheckComponent,
  ],
  templateUrl: './shopping-bag.component.html',
})
export class ShoppingBagComponent {
  /** The quantity buttons stop at what is left in the line's size (at least the current quantity, so it can be lowered). */
  protected maxFor(line: CartLine): number {
    return Math.max(1, quantityLimit(line.product, line.size));
  }

  protected readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  protected readonly delivery = inject(DeliveryService);

  protected removeProduct(key: string, name: string): void {
    this.cart.remove(key);
    this.toast.success(`${name} removed from your bag`);
  }
}
