import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideEye, LucideHeart, LucideShoppingBag, LucideStar } from '@lucide/angular';
<<<<<<< HEAD
import { Product, discountPercent } from '../../../core/models/product.model';
=======
import { Product, discountPercent, isAvailable } from '../../../core/models/product.model';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';
import { QuickViewComponent } from '../quick-view/quick-view.component';

@Component({
  selector: 'app-product-card',
  imports: [CurrencyPipe, RouterLink, LucideEye, LucideHeart, LucideShoppingBag, LucideStar, QuickViewComponent],
  templateUrl: './product-card.component.html',
  host: { class: 'block h-full' },
})
export class ProductCardComponent {
  readonly product = input.required<Product>();

  protected readonly cart = inject(CartService);
  protected readonly wishlist = inject(WishlistService);
  private readonly router = inject(Router);
  private readonly quick = viewChild.required(QuickViewComponent);

  protected readonly saved = computed(() => this.wishlist.has(this.product().id));
  protected readonly discount = computed(() => discountPercent(this.product()));
<<<<<<< HEAD
  protected readonly soldOut = computed(() => (this.product().stock ?? 1) <= 0);
=======
  protected readonly soldOut = computed(() => !isAvailable(this.product()));
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly reviewLabel = computed(() => {
    const count = this.product().reviews;
    return count >= 1000 ? `${(count / 1000).toFixed(1)}k` : `${count}`;
  });

  protected openQuickView(): void {
    this.quick().open();
  }

  /** A product with a choice of size or colour opens Quick View so the customer picks first; anything else is added straight away. */
  protected addToCart(): void {
    const details = this.product().details;
    if ((details?.sizes?.length ?? 0) > 1 || (details?.colors?.length ?? 0) > 1) {
      this.openQuickView();
      return;
    }
    const key = this.cart.add(this.product());
    if (key) void this.router.navigate(['/added-to-cart'], { queryParams: { item: key } });
  }
}
