import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideHeart, LucideRotateCcw, LucideRuler, LucideShieldCheck, LucideStar, LucideTruck, LucideZoomIn } from '@lucide/angular';
import { discountPercent, isAvailable } from '../../core/models/product.model';
import { CartService, MAX_QUANTITY, quantityLimit } from '../../core/services/cart.service';
import { SIZE_OUT_OF_STOCK, availableFor } from '../../core/inventory/size-stock';
import { ProductService } from '../../core/services/product.service';
import { ReviewService } from '../../core/services/review.service';
import { ProductReviewsComponent } from './product-reviews.component';
import { keptChoice } from '../../core/utils/kept-choice';
import { ToastService } from '../../core/services/toast.service';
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
    PincodeCheckComponent, ProductCardComponent, ProductReviewsComponent, QuantitySelectorComponent, SizeGuideTableComponent,
  ],
  templateUrl: './product-details.component.html',
})
export class ProductDetailsComponent {
  protected readonly catalogue = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly wishlist = inject(WishlistService);
  private readonly zoom = viewChild<ElementRef<HTMLDialogElement>>('zoom');
  private readonly guide = viewChild<ElementRef<HTMLDialogElement>>('guide');
  private readonly sizePicker = viewChild<ElementRef<HTMLElement>>('sizePicker');

  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  protected readonly product = computed(() => this.catalogue.getById(this.id()));
  private readonly reviewStore = inject(ReviewService);
  /** Average and count with verified customer reviews counted in. */
  protected readonly rating = computed(() => {
    const product = this.product();
    return product ? this.reviewStore.ratingOf(product) : { rating: 0, count: 0, verified: 0, breakdown: [] };
  });

  /** Scrolls to the reviews on this page and moves focus there, without changing the URL. */
  protected showReviews(section: HTMLElement): void {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    section.focus({ preventScroll: true });
  }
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

  /** Units that can be bought: of the chosen size once one is chosen, else of the whole product. */
  protected readonly stock = computed(() => {
    const product = this.product();
    if (!product) return MAX_QUANTITY;
    const left = availableFor(product, this.size());
    return Number.isFinite(left) ? left : MAX_QUANTITY;
  });
  /** Inactive products, and products whose every size has run out, are Out of Stock. */
  protected readonly inStock = computed(() => {
    const product = this.product();
    return !product || isAvailable(product);
  });
  protected readonly maxQuantity = computed(() => {
    const product = this.product();
    return Math.max(1, product ? quantityLimit(product, this.size()) : MAX_QUANTITY);
  });
  protected readonly stockLabel = computed(() => {
    if (!this.inStock()) return 'Out of Stock';
    const size = this.size() && this.product()?.sizeStock?.length ? ` in size ${this.size()}` : '';
    if (size && this.stock() <= 0) return `Out of stock${size}`;
    return this.stock() <= 10 ? `Only ${this.stock()} left${size || ' in stock'}` : 'In stock';
  });
  /** "This size is currently out of stock." after a sold-out size is clicked. */
  protected readonly sizeNotice = linkedSignal({ source: this.id, computation: () => '' });

  /** True when this size has run out; the product's other sizes can still be bought. */
  protected soldOut(size: string): boolean {
    const product = this.product();
    return !!product?.sizeStock?.length && availableFor(product, size) <= 0;
  }
  protected readonly saved = computed(() => this.wishlist.has(this.id()));
  protected readonly stars = [1, 2, 3, 4, 5];

  // Each selection resets when another product is opened, never when the catalogue refreshes in the background.
  protected readonly image = keptChoice(() => this.id(), () => this.gallery().map((g) => g.src), (srcs) => srcs[0]);
  protected readonly color = keptChoice(() => this.id(), () => this.details()?.colors ?? [], (colors) => colors[0]);
  /** The customer has to choose a size when there is more than one. */
  protected readonly size = keptChoice(() => this.id(), () => this.details()?.sizes ?? [], (sizes) => (sizes.length === 1 ? sizes[0] : undefined));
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
    if (this.soldOut(option)) {
      this.sizeNotice.set(SIZE_OUT_OF_STOCK);
      if (this.size() === option) this.size.set(undefined);
      return;
    }
    this.sizeNotice.set('');
    this.size.set(option);
    this.sizeError.set(false);
    this.quantity.update((q) => Math.min(q, this.maxQuantity()));
  }

  protected addToCart(): void {
    const key = this.add();
    if (key) void this.router.navigate(['/added-to-cart'], { queryParams: { item: key } });
  }

  /** Checks out just this product in the chosen size and quantity, without adding to what is already in the bag. */
  protected buyNow(): void {
    const product = this.product();
    if (!product || !this.inStock() || !this.hasSize()) return;
    const key = this.cart.buyNow(product, Math.min(this.quantity(), this.maxQuantity()), { size: this.size(), color: this.color() });
    if (key) void this.router.navigate(['/checkout']);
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
    if (!product || !this.inStock() || !this.hasSize()) return null;
    return this.cart.add(product, Math.min(this.quantity(), this.maxQuantity()), { size: this.size(), color: this.color() });
  }

  /** True when a size is chosen or none is needed. Otherwise shows the size message, says so and brings the sizes into view. */
  private hasSize(): boolean {
    const chosen = this.size();
    if (chosen && this.soldOut(chosen)) {
      // Sold out since it was chosen (stock is re-read in the background).
      this.sizeNotice.set(SIZE_OUT_OF_STOCK);
      this.toast.error(SIZE_OUT_OF_STOCK);
      return false;
    }
    if (!this.details()?.sizes?.length || chosen) return true;
    this.sizeError.set(true);
    this.toast.error('Please select a size before continuing.');
    this.sizePicker()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return false;
  }
}
