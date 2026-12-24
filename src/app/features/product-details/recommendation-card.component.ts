import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideHeart } from '@lucide/angular';
import { Product, discountPercent } from '../../core/models/product.model';
import { WishlistService } from '../../core/services/wishlist.service';

@Component({
  selector: 'app-recommendation-card',
  imports: [CurrencyPipe, RouterLink, LucideHeart],
  host: { class: 'block h-full' },
  template: `
    <article class="panel relative h-full p-3">
      <a [routerLink]="['/product', product().id]" target="_blank" rel="noopener" class="block">
        <img [src]="product().image" [alt]="product().name" loading="lazy" class="aspect-square w-full rounded-xl object-contain" />
        <span class="mt-2 block text-xs text-muted">★ {{ product().rating }}</span>
        <span class="block truncate text-sm font-semibold">{{ product().name }}</span>
        <span class="block text-lg font-bold">{{ product().price | currency: 'INR' : 'symbol' : '1.0-0' }}</span>
        <span class="block text-xs text-muted"><s>{{ product().originalPrice | currency: 'INR' : 'symbol' : '1.0-0' }}</s> · {{ discount() }}% off</span>
      </a>
      <button type="button" class="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-white text-primary shadow-sm" [attr.aria-pressed]="saved()" [attr.aria-label]="'Wishlist ' + product().name" (click)="wishlist.toggle(product())">
        <svg lucideHeart [size]="16" [class]="saved() ? 'fill-current' : ''"></svg>
      </button>
    </article>
  `,
})
export class RecommendationCardComponent {
  readonly product = input.required<Product>();
  protected readonly wishlist = inject(WishlistService);
  protected readonly saved = computed(() => this.wishlist.has(this.product().id));
  protected readonly discount = computed(() => discountPercent(this.product()));
}
