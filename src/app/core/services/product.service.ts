import { Injectable, computed, signal } from '@angular/core';
import { CATEGORIES } from '../data/categories.data';
import { PRODUCT_DETAILS } from '../data/product-details.data';
import { PRODUCTS } from '../data/products.data';
import { CategoryId } from '../models/category.model';
import { Product } from '../models/product.model';

/**
 * Single source of truth for the catalogue.
 * To use a REST API, replace the `products` signal with `httpResource<Product[]>(...)`
 * and keep the computed values as they are.
 */
@Injectable({ providedIn: 'root' })
export class ProductService {
  readonly products = signal<readonly Product[]>(
    PRODUCTS.map((product) => ({ ...product, details: PRODUCT_DETAILS[product.id] })),
  );
  readonly categories = signal(CATEGORIES);

  readonly searchTerm = signal('');
  readonly activeCategory = signal<CategoryId | null>(null);

  readonly trending = computed(() => this.products().filter((p) => p.trending));

  readonly filteredProducts = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const category = this.activeCategory();
    return this.products().filter(
      (p) =>
        (!category || p.category === category) &&
        (!term || `${p.name} ${this.categoryName(p.category)}`.toLowerCase().includes(term)),
    );
  });

  getById(id: string): Product | undefined {
    return this.products().find((p) => p.id === id);
  }

  categoryName(id: CategoryId): string {
    return this.categories().find((c) => c.id === id)?.name ?? id;
  }

  isCategory(value: string | undefined): value is CategoryId {
    return this.categories().some((c) => c.id === value);
  }
}
