import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideShoppingBag } from '@lucide/angular';

import { CartService } from '../../core/services/cart.service';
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
  protected readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  protected readonly delivery = inject(DeliveryService);

  protected removeProduct(key: string, name: string): void {
    this.cart.remove(key);
    this.toast.success(`${name} removed from your bag`);
  }
}
