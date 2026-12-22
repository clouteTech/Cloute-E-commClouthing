import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideHeart, LucideRotateCcw, LucideRuler, LucideShieldCheck, LucideStar, LucideTruck, LucideZoomIn } from '@lucide/angular';
<<<<<<< HEAD
import { discountPercent } from '../../core/models/product.model';
=======
import { discountPercent, isAvailable } from '../../core/models/product.model';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { CartService, MAX_QUANTITY } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { PincodeCheckComponent } from '../../shared/components/pincode-check/pincode-check.component';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';
import { QuantitySelectorComponent } from '../../shared/components/quantity-selector/quantity-selector.component';
import { SizeGuideTableComponent } from '../../shared/components/size-guide-table/size-guide-table.component';

/** Swatch colours for common colour names; any other name gets a neutral dot. */
const SWATCHES: Record<string, string> = {
  'rust red': '#b8431f', 'crimson red': '#b3262e', 'royal blue': '#1f5fa8', 'heather grey': '#8b8984', 'olive and beige': '#8a8a52',
  gold: '#c9a24b', 'antique gold': '#b8923f', 'gold and green': '#9b8a3a', black: '#1b1b1c', white: '#ffffff', beige: '#d9c3a5', red: '#b3262e',
  'sky blue': '#6fb1e0', 'dusty rose': '#c98b8b', 'sunshine yellow': '#f3d34a', 'burnt orange': '#d9561f', 'olive green': '#6b7a2f',
  'green and purple': '#3f6a4a', teal: '#1d7a78', 'mustard and maroon': '#d9a21b', 'peach': '#f0b79a', 'chocolate brown': '#5a3524',
  'sage green': '#a6c3a0', 'red and navy': '#9c2a2a', camel: '#b98a55', cream: '#f3ead8', navy: '#1f2a44', 'navy and brown': '#2b3550',
  'black and denim blue': '#2b3a55', 'grey and blue': '#7f8590', 'white and beige': '#e7dccb', 'red and cream': '#b3262e', 'cream and charcoal': '#6b6b6b',
};

@Component({
  selector: 'app-product-details',
  imports: [
    CurrencyPipe, RouterLink, LucideHeart, LucideRotateCcw, LucideRuler, LucideShieldCheck, LucideStar, LucideTruck, LucideZoomIn,
    PincodeCheckComponent, ProductCardComponent, QuantitySelectorComponent, SizeGuideTableComponent,
  ],
  templateUrl: './product-details.component.html',
})
export class ProductDetailsComponent {
  protected readonly catalogue = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  protected readonly wishlist = inject(WishlistService);
  private readonly zoom = viewChild<ElementRef<HTMLDialogElement>>('zoom');
  private readonly guide = viewChild<ElementRef<HTMLDialogElement>>('guide');

  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  protected readonly product = computed(() => this.catalogue.getById(this.id()));
  protected readonly details = computed(() => this.product()?.details);
  protected readonly isJewellery = computed(() => this.product()?.category === 'jewellery');
  /** The size chart only applies to garments with real sizes (not jewellery, not one-size sarees). */
  protected readonly hasSizeGuide = computed(() => !!this.details()?.sizes?.some((s) => s !== 'Free Size'));
  protected readonly discount = computed(() => {
    const product = this.product();
    return product ? discountPercent(product) : 0;
  });
  protected readonly categoryName = computed(() => {
    const product = this.product();
    return product ? this.catalogue.categoryName(product.category) : '';
  });
  protected readonly gallery = computed(() => {
    const product = this.product();
    return product?.details?.gallery?.length ? product.details.gallery : product ? [{ src: product.image, label: 'Full view' }] : [];
  });
  /** Other products, the same category first. */
  protected readonly related = computed(() => {
    const current = this.product();
    return this.catalogue.products()
      .filter((p) => p.id !== this.id())
      .sort((a, b) => Number(b.category === current?.category) - Number(a.category === current?.category))
      .slice(0, 4);
  });

  protected readonly stock = computed(() => this.product()?.stock ?? MAX_QUANTITY);
<<<<<<< HEAD
  protected readonly inStock = computed(() => this.stock() > 0);
  protected readonly maxQuantity = computed(() => Math.max(1, Math.min(MAX_QUANTITY, this.stock())));
  protected readonly stockLabel = computed(() => (this.stock() <= 0 ? 'Out of stock' : this.stock() <= 10 ? `Only ${this.stock()} left in stock` : 'In stock'));
=======
  /** Inactive products are Out of Stock whatever their stock count. */
  protected readonly inStock = computed(() => {
    const product = this.product();
    return !product || isAvailable(product);
  });
  protected readonly maxQuantity = computed(() => Math.max(1, Math.min(MAX_QUANTITY, this.stock())));
  protected readonly stockLabel = computed(() => (!this.inStock() ? 'Out of Stock' : this.stock() <= 10 ? `Only ${this.stock()} left in stock` : 'In stock'));
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly saved = computed(() => this.wishlist.has(this.id()));
  protected readonly stars = [1, 2, 3, 4, 5];

  // Each selection resets when another product is opened.
  protected readonly image = linkedSignal(() => this.gallery()[0]?.src);
  protected readonly color = linkedSignal(() => this.details()?.colors?.[0]);
  /** The customer has to choose a size when there is more than one. */
  protected readonly size = linkedSignal<string | undefined>(() => {
    const sizes = this.details()?.sizes;
    return sizes?.length === 1 ? sizes[0] : undefined;
  });
  protected readonly quantity = linkedSignal({ source: this.id, computation: () => 1 });
  protected readonly sizeError = signal(false);
  protected readonly zooming = signal(false);
  protected readonly zoomOrigin = signal('50% 50%');

  protected swatch(name: string): string {
    return SWATCHES[name.toLowerCase()] ?? '#d8cfc8';
  }

  protected trackZoom(event: MouseEvent): void {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.zoomOrigin.set(`${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`);
  }

  protected chooseSize(option: string): void {
    this.size.set(option);
    this.sizeError.set(false);
  }

  protected addToCart(): void {
    const key = this.add();
    if (key) void this.router.navigate(['/added-to-cart'], { queryParams: { item: key } });
  }

  protected buyNow(): void {
    if (this.add()) void this.router.navigate(['/checkout']);
  }

  protected openZoom(): void {
    this.zoom()?.nativeElement.showModal();
  }

  protected openGuide(): void {
    this.guide()?.nativeElement.showModal();
  }

  protected toggleWishlist(): void {
    const product = this.product();
    if (product) void this.wishlist.toggle(product);
  }

  private add(): string | null {
    const product = this.product();
    if (!product || !this.inStock()) return null;
    if (this.details()?.sizes?.length && !this.size()) {
      this.sizeError.set(true);
      return null;
    }
    return this.cart.add(product, Math.min(this.quantity(), this.maxQuantity()), { size: this.size(), color: this.color() });
  }
}
