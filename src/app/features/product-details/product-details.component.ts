import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideZoomIn } from '@lucide/angular';
import { discountPercent } from '../../core/models/product.model';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { PincodeCheckComponent } from '../../shared/components/pincode-check/pincode-check.component';
import { QuantitySelectorComponent } from '../../shared/components/quantity-selector/quantity-selector.component';
import { RecommendationCardComponent } from './recommendation-card.component';

const RECOMMENDED = ['running-shoes', 'headphones', 'smart-watch', 'premium-fragrance'];

@Component({
  selector: 'app-product-details',
  imports: [CurrencyPipe, RouterLink, LucideZoomIn, QuantitySelectorComponent, RecommendationCardComponent, PincodeCheckComponent],
  templateUrl: './product-details.component.html',
})
export class ProductDetailsComponent {
  private readonly catalogue = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly zoom = viewChild<ElementRef<HTMLDialogElement>>('zoom');

  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();

  protected readonly product = computed(() => this.catalogue.getById(this.id()));
  protected readonly details = computed(() => this.product()?.details);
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
    return product?.details?.gallery ?? (product ? [{ src: product.image, label: 'Full view' }] : []);
  });
  protected readonly related = computed(() =>
    RECOMMENDED.filter((id) => id !== this.id())
      .flatMap((id) => this.catalogue.getById(id) ?? [])
      .slice(0, 4),
  );

  // Each selection resets when another product is opened.
  protected readonly image = linkedSignal(() => this.gallery()[0]?.src);
  protected readonly color = linkedSignal(() => this.details()?.colors?.[0]);
  protected readonly size = linkedSignal(() => this.details()?.sizes?.[0]);
  protected readonly quantity = linkedSignal({ source: this.id, computation: () => 1 });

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

  private add(): string | null {
    const product = this.product();
    return product ? this.cart.add(product, this.quantity(), { size: this.size(), color: this.color() }) : null;
  }
}
