import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { CartService } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';

@Component({
  selector: 'app-wishlist',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './wishlist.component.html',
})
export class WishlistComponent {
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected moveToCart(product: Product): void {
    // A product with several sizes needs the customer's choice first: open it instead of guessing a size.
    if ((product.details?.sizes?.length ?? 0) > 1) {
      this.toast.info(`Choose a size for ${product.name}, then add it to your cart.`);
      void this.router.navigate(['/product', product.id]);
      return;
    }
    // Keep the item saved if the cart already holds the maximum quantity.
    if (this.cart.add(product)) void this.wishlist.remove(product.id);
  }
}
