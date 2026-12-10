import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';

type SortOrder = 'featured' | 'price-asc' | 'price-desc' | 'rating';

@Component({
  selector: 'app-shop',
  imports: [RouterLink, ProductCardComponent],
  templateUrl: './shop.component.html',
})
export class ShopComponent {
  protected readonly catalogue = inject(ProductService);

  /** Bound from ?category= by the router. */
  readonly category = input<string>();

  protected readonly sort = signal<SortOrder>('featured');

  protected readonly results = computed(() => {
    const list = [...this.catalogue.filteredProducts()];
    switch (this.sort()) {
      case 'price-asc': return list.sort((a, b) => a.price - b.price);
      case 'price-desc': return list.sort((a, b) => b.price - a.price);
      case 'rating': return list.sort((a, b) => b.rating - a.rating);
      default: return list;
    }
  });

  constructor() {
    // The URL is the source of truth for the selected category.
    effect(() => {
      const category = this.category();
      this.catalogue.activeCategory.set(this.catalogue.isCategory(category) ? category : null);
    });
  }

  protected onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortOrder);
  }
}
