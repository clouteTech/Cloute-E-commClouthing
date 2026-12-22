import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category } from '../../core/models/category.model';
import { discountPercent } from '../../core/models/product.model';
import { ProductService } from '../../core/services/product.service';
import { CategoryStripComponent } from '../../shared/components/category-strip/category-strip.component';
import { ProductCardComponent } from '../../shared/components/product-card/product-card.component';

type SortOrder = 'featured' | 'popular' | 'new' | 'price-asc' | 'price-desc' | 'rating' | 'discount';

const PRICE_RANGES = [
  { id: 'u2', label: 'Under ₹2,000', min: 0, max: 2000 },
  { id: '2-4', label: '₹2,000 – ₹4,000', min: 2000, max: 4000 },
  { id: '4-6', label: '₹4,000 – ₹6,000', min: 4000, max: 6000 },
  { id: 'o6', label: 'Above ₹6,000', min: 6000, max: Infinity },
] as const;

const DISCOUNTS = [30, 40, 50];
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

<<<<<<< HEAD
/** Product listing: one page per collection, New Arrivals, or everything, with search, filters and sorting. */
=======
/** Product listing: one page per category, New Arrivals, or everything, with search, filters and sorting. */
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
@Component({
  selector: 'app-shop',
  imports: [RouterLink, CategoryStripComponent, ProductCardComponent],
  templateUrl: './shop.component.html',
})
export class ShopComponent {
  protected readonly catalogue = inject(ProductService);

  /** Bound from the :category route parameter. */
  readonly category = input<string>();
  /** Bound from the route data: the New Arrivals page. */
  readonly onlyNew = input<boolean>();

  protected readonly priceRanges = PRICE_RANGES;
  protected readonly discounts = DISCOUNTS;
  protected readonly sort = signal<SortOrder>('featured');
  protected readonly price = signal<string | null>(null);
  protected readonly sizes = signal<readonly string[]>([]);
  protected readonly colors = signal<readonly string[]>([]);
  protected readonly types = signal<readonly string[]>([]);
  protected readonly minDiscount = signal(0);
  protected readonly minRating = signal(0);
  protected readonly filtersOpen = signal(false);

  protected readonly active = computed<Category | undefined>(() => this.catalogue.categories().find((c) => c.id === this.category()));
  protected readonly heading = computed(() => (this.onlyNew() ? 'New Arrivals' : this.active()?.name ?? "Women's Fashion & Jewellery"));
  protected readonly blurb = computed(() =>
    this.onlyNew() ? 'The latest additions to our collection.' : this.active()?.description ?? 'Dresses, sarees, kurtas, winter wear, casual outfits and jewellery.');

  /** Products in the current page (category or New Arrivals) before the filters; the filter options come from these. */
  private readonly scope = computed(() => {
    const category = this.active()?.id;
    return this.catalogue.products().filter((p) => (!category || p.category === category) && (!this.onlyNew() || p.isNew));
  });

  protected readonly sizeOptions = computed(() => this.unique(this.scope().flatMap((p) => p.details?.sizes ?? []))
    .sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)));
  protected readonly colorOptions = computed(() => this.unique(this.scope().flatMap((p) => p.details?.colors ?? [])).sort());
  protected readonly typeOptions = computed(() => this.unique(this.scope().flatMap((p) => (p.category === 'jewellery' && p.type ? [p.type] : []))).sort());

  protected readonly results = computed(() => {
    const term = this.catalogue.searchTerm().trim().toLowerCase();
    const range = PRICE_RANGES.find((r) => r.id === this.price());
    const sizes = this.sizes();
    const colors = this.colors();
    const types = this.types();
    const list = this.scope().filter((p) => {
      if (term && !`${p.name} ${p.description} ${this.catalogue.categoryName(p.category)} ${p.type ?? ''} ${(p.details?.colors ?? []).join(' ')}`.toLowerCase().includes(term)) return false;
      if (range && (p.price < range.min || p.price >= range.max)) return false;
      if (sizes.length && !sizes.some((s) => p.details?.sizes?.includes(s))) return false;
      if (colors.length && !colors.some((c) => p.details?.colors?.includes(c))) return false;
      if (types.length && !(p.type && types.includes(p.type))) return false;
      if (discountPercent(p) < this.minDiscount()) return false;
      return p.rating >= this.minRating();
    });
    switch (this.sort()) {
      case 'price-asc': return list.sort((a, b) => a.price - b.price);
      case 'price-desc': return list.sort((a, b) => b.price - a.price);
      case 'rating': return list.sort((a, b) => b.rating - a.rating);
      case 'popular': return list.sort((a, b) => b.reviews - a.reviews);
      case 'discount': return list.sort((a, b) => discountPercent(b) - discountPercent(a));
      case 'new': return list.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
      default: return list;
    }
  });

  protected readonly filterCount = computed(() =>
    (this.price() ? 1 : 0) + this.sizes().length + this.colors().length + this.types().length + (this.minDiscount() ? 1 : 0) + (this.minRating() ? 1 : 0));

  protected onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortOrder);
  }

  protected toggle(list: typeof this.sizes, value: string): void {
    list.update((current) => (current.includes(value) ? current.filter((v) => v !== value) : [...current, value]));
  }

  protected clear(): void {
    this.price.set(null);
    this.sizes.set([]);
    this.colors.set([]);
    this.types.set([]);
    this.minDiscount.set(0);
    this.minRating.set(0);
    this.catalogue.searchTerm.set('');
  }


  private unique(values: string[]): string[] {
    return [...new Set(values)];
  }
}
