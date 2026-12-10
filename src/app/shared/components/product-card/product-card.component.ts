import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart, LucideShoppingCart, LucideStar } from '@lucide/angular';
import { Product } from '../../../core/models/product.model';
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';

@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe, RouterLink, LucideHeart, LucideShoppingCart, LucideStar],
  templateUrl: './product-card.component.html',
  host: { class: 'block h-full' },
})
export class ProductCardComponent {
  readonly product = input.required<Product>();

  protected readonly cart = inject(CartService);
  protected readonly wishlist = inject(WishlistService);

  protected readonly saved = computed(() => this.wishlist.has(this.product().id));
  protected readonly reviewLabel = computed(() => {
    const count = this.product().reviews;
    return count >= 1000 ? `${(count / 1000).toFixed(1)}k` : `${count}`;
  });
}
