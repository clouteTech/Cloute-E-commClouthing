import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DEMO_MODE } from '../demo/demo-mode';
import { CATEGORIES } from '../data/categories.data';
import { PRODUCT_DETAILS } from '../data/product-details.data';
import { PRODUCTS } from '../data/products.data';
import { CategoryId } from '../models/category.model';
import { Product } from '../models/product.model';

/** What the API stores and returns for a product: details are flattened onto the product. */
export interface ProductRecord extends Omit<Product, 'details'> {
  gallery?: { src: string; label: string }[];
  sizes?: string[];
  colors?: string[];
  specs?: { label: string; value: string }[];
  badge?: string;
  variant?: string;
}

/** What an administrator can set when adding or editing a product. */
export interface ProductEdit {
  name: string;
  category: CategoryId;
  description: string;
  price: number;
  originalPrice: number;
  stock: number;
  badge: string;
  type: string;
  trending: boolean;
  isNew: boolean;
  sizes: string[];
  colors: string[];
  specs: { label: string; value: string }[];
  gallery: { src: string; label: string }[];
}

const fromRecord = ({ gallery, sizes, colors, specs, badge, variant, ...product }: ProductRecord): Product => ({
  ...product,
  // Sample reviews and the long summary only exist in the built-in data.
  details: { ...PRODUCT_DETAILS[product.id], gallery, sizes, colors, specs: specs ?? [], badge, variant },
});

/**
 * Single source of truth for the catalogue. The built-in data is shown straight away (and is all
 * there is if the API is unreachable); the API's copy, with live price and stock, replaces it as soon as it arrives.
 */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);

  readonly products = signal<readonly Product[]>(
    PRODUCTS.map((product) => ({ ...product, details: PRODUCT_DETAILS[product.id] })),
  );
  readonly categories = signal(CATEGORIES);
  /** True once the live catalogue has been loaded (or the attempt failed). */
  readonly loaded = signal(false);
  readonly failed = signal(false);

  readonly searchTerm = signal('');
  readonly trending = computed(() => this.products().filter((p) => p.trending));
  readonly newArrivals = computed(() => this.products().filter((p) => p.isNew));

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    // Demo mode: the built-in catalogue is the catalogue. Nothing is requested.
    if (DEMO_MODE) return this.loaded.set(true);
    try {
      const records = await firstValueFrom(this.http.get<ProductRecord[]>('/api/products'));
      this.products.set(records.map(fromRecord));
      this.failed.set(false);
    } catch {
      this.failed.set(true); // keep the built-in data
    } finally {
      this.loaded.set(true);
    }
  }

  /** Administrator: adds a product and returns the stored result. */
  async create(edit: ProductEdit): Promise<Product> {
    const saved = fromRecord(await firstValueFrom(this.http.post<ProductRecord>('/api/admin/products', edit)));
    this.products.update((all) => [...all, saved]);
    return saved;
  }

  /** Administrator: saves a product and shows the stored result. */
  async save(id: string, edit: ProductEdit): Promise<Product> {
    const saved = fromRecord(await firstValueFrom(this.http.put<ProductRecord>(`/api/admin/products/${id}`, edit)));
    this.products.update((all) => all.map((p) => (p.id === id ? saved : p)));
    return saved;
  }

  /** Administrator: removes a product from the store. */
  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/products/${id}`));
    this.products.update((all) => all.filter((p) => p.id !== id));
  }

  getById(id: string): Product | undefined {
    return this.products().find((p) => p.id === id);
  }

  categoryName(id: CategoryId): string {
    return this.categories().find((c) => c.id === id)?.name ?? id;
  }

  isCategory(value: string | undefined | null): value is CategoryId {
    return this.categories().some((c) => c.id === value);
  }
}

/** The editable fields of an existing product, for the admin form. */
export function toEdit(product: Product): ProductEdit {
  const d = product.details;
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    price: product.price,
    originalPrice: product.originalPrice,
    stock: product.stock ?? 0,
    badge: d?.badge ?? '',
    type: product.type ?? '',
    trending: product.trending,
    isNew: !!product.isNew,
    sizes: [...(d?.sizes ?? [])],
    colors: [...(d?.colors ?? [])],
    specs: (d?.specs ?? []).map((s) => ({ ...s })),
    gallery: (d?.gallery ?? [{ src: product.image, label: 'Full look' }]).map((g) => ({ src: g.src, label: g.label })),
  };
}

/** A blank form for a new product. */
export const emptyEdit = (): ProductEdit => ({
  name: '', category: 'dresses-gowns', description: '', price: 0, originalPrice: 0, stock: 10, badge: '', type: '',
  trending: false, isNew: true, sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], colors: [], specs: [], gallery: [],
});
