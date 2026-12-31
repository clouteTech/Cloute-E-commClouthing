import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { CATEGORIES } from '../data/categories.data';
import { PRODUCT_DETAILS } from '../data/product-details.data';
import { PRODUCTS } from '../data/products.data';
import { Category, CategoryEdit, CategoryId } from '../models/category.model';
import { Product, ProductStatus } from '../models/product.model';
import { sizeRowsFor } from '../inventory/size-stock';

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
  /** Offer price. */
  price: number;
  /** Actual price (MRP). */
  originalPrice: number;
  /** GST rate in per cent; null uses the category's default. */
  gstRate: number | null;
  /** HSN code; blank uses the category's default. */
  hsn: string;
  /** Units available. For a product with sizes, the total available of its sizes. */
  stock: number;
  /** Units sold. For a product with sizes, the total sold of its sizes. */
  sold: number;
  /** Stock taken in for each size, in the order of `sizes`. Units sold per size are kept by the store, never sent. */
  sizeStock: { size: string; stockQuantity: number; soldQuantity: number }[];
  /** 1 to 5 stars. */
  rating: number;
  status: ProductStatus;
  badge: string;
  type: string;
  trending: boolean;
  isNew: boolean;
  sizes: string[];
  colors: string[];
  specs: { label: string; value: string }[];
  gallery: { src: string; label: string }[];
}

const REFRESH_MS = 5_000;

const fromRecord = ({ gallery, sizes, colors, specs, badge, variant, ...product }: ProductRecord): Product => ({
  ...product,
  // Sample reviews and the long summary only exist in the built-in data.
  details: { ...PRODUCT_DETAILS[product.id], gallery, sizes, colors, specs: specs ?? [], badge, variant },
});

/** Lower-case words of a search, without a plural "s", so "kurtas" finds "Kurta Set". */
function searchWords(term: string): string[] {
  return term.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}

/**
 * Single source of truth for the catalogue. The built-in data is shown straight away (and is all
 * there is if the API is unreachable); the API's copy, with live price and stock, replaces it as soon as it arrives.
 */
@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private last = 0;
  /** Tells other tabs of this browser (the storefront while the admin edits) to reload the catalogue at once. */
  private readonly channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cloute-products') : undefined;

  readonly products = signal<readonly Product[]>(
    PRODUCTS.map((product) => ({ ...product, details: PRODUCT_DETAILS[product.id] })),
  );
  /** Built-in until the stored list arrives; then whatever Category Management holds. */
  readonly categories = signal<readonly Category[]>(CATEGORIES);
  /** True once the live catalogue has been loaded (or the attempt failed). */
  readonly loaded = signal(false);
  readonly failed = signal(false);

  readonly searchTerm = signal('');
  readonly trending = computed(() => this.products().filter((p) => p.trending));
  readonly newArrivals = computed(() => this.products().filter((p) => p.isNew));

  constructor() {
    void this.refresh();
    // Keeps what customers see in step with the admin console: Active / Inactive, stock and prices are
    // re-read every 15 seconds, whenever the tab comes back into view and on every page change.
    if (this.channel) this.channel.onmessage = () => void this.refresh(true);
    if (typeof document !== 'undefined') {
      setInterval(() => document.visibilityState === 'visible' && void this.refresh(true), REFRESH_MS);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void this.refresh(true));
      // Opening a product, the cart or checkout always shows the current availability.
      this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => Date.now() - this.last > 2000 && void this.refresh(true));
    }
  }

  /** Re-reads the live catalogue. `quiet` (background refresh) never reports a failure. */
  async refresh(quiet = false): Promise<void> {
    this.last = Date.now();
    try {
      const [records, categories] = await Promise.all([
        firstValueFrom(this.http.get<ProductRecord[]>('/api/products')),
        // A server without stored categories keeps the built-in six.
        firstValueFrom(this.http.get<Category[]>('/api/categories')).catch(() => null),
      ]);
      this.products.set(records.map(fromRecord));
      if (Array.isArray(categories) && categories.length) this.categories.set(categories);
      this.failed.set(false);
    } catch {
      if (!quiet) this.failed.set(true); // keep the data already shown
    } finally {
      this.loaded.set(true);
    }
  }

  /** Administrator: adds a product and returns the stored result. */
  async create(edit: ProductEdit): Promise<Product> {
    const saved = fromRecord(await firstValueFrom(this.http.post<ProductRecord>('/api/admin/products', edit)));
    this.products.update((all) => [...all, saved]);
    this.channel?.postMessage('changed');
    return saved;
  }

  /** Administrator: saves a product and shows the stored result. */
  async save(id: string, edit: ProductEdit): Promise<Product> {
    const saved = fromRecord(await firstValueFrom(this.http.put<ProductRecord>(`/api/admin/products/${id}`, edit)));
    this.products.update((all) => all.map((p) => (p.id === id ? saved : p)));
    this.channel?.postMessage('changed');
    return saved;
  }

  /** Administrator: removes a product from the store. */
  async remove(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/products/${id}`));
    this.products.update((all) => all.filter((p) => p.id !== id));
    this.channel?.postMessage('changed');
  }

  /** Administrator: adds a category; its id is made from the name. */
  async createCategory(edit: CategoryEdit): Promise<Category> {
    const saved = await firstValueFrom(this.http.post<Category>('/api/admin/categories', edit));
    this.categories.update((all) => [...all, saved]);
    this.channel?.postMessage('changed');
    return saved;
  }

  /** Administrator: saves a category. Its id, and so its products and links, stay the same. */
  async saveCategory(id: string, edit: CategoryEdit): Promise<Category> {
    const saved = await firstValueFrom(this.http.put<Category>(`/api/admin/categories/${id}`, edit));
    this.categories.update((all) => all.map((c) => (c.id === id ? saved : c)));
    this.channel?.postMessage('changed');
    return saved;
  }

  /** Administrator: removes a category. Refused while it still has products. */
  async removeCategory(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/admin/categories/${id}`));
    this.categories.update((all) => all.filter((c) => c.id !== id));
    this.channel?.postMessage('changed');
  }

  getById(id: string): Product | undefined {
    return this.products().find((p) => p.id === id);
  }


  /**
   * Store search, shared by the header's suggestions and the Shop page: products matching every word typed, in the
   * name, category, subcategory, type, colours or description. Best first: names that start with the words, then
   * names that contain them, then the rest.
   */
  search(term: string): Product[] {
    const words = searchWords(term);
    if (!words.length) return [];
    const phrase = words.join(' ');
    const scored: [number, Product][] = [];
    for (const product of this.products()) {
      if (!this.matchesWords(product, words)) continue;
      const name = product.name.toLowerCase();
      scored.push([name.startsWith(phrase) ? 0 : name.includes(phrase) ? 1 : words.every((w) => name.includes(w)) ? 2 : 3, product]);
    }
    return scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(([, product]) => product);
  }

  /** Whether the product matches the search term. An empty term matches everything. */
  matchesSearch(product: Product, term: string): boolean {
    const words = searchWords(term);
    return !words.length || this.matchesWords(product, words);
  }

  private matchesWords(product: Product, words: string[]): boolean {
    const category = this.categories().find((c) => c.id === product.category);
    const text = [
      product.name, category?.name, category?.navLabel, product.subcategory, product.type,
      ...(product.details?.colors ?? []), product.description,
    ].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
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
    gstRate: product.gstRate ?? null,
    hsn: product.hsn ?? '',
    stock: product.stock ?? 0,
    sold: product.sold ?? 0,
    rating: product.rating,
    status: product.status ?? 'active',
    badge: d?.badge ?? '',
    type: product.type ?? '',
    trending: product.trending,
    isNew: !!product.isNew,
    sizes: [...(d?.sizes ?? [])],
    sizeStock: sizeRowsFor(d?.sizes ?? [], product.sizeStock, { stock: product.stock, sold: product.sold }).map(({ size, stockQuantity, soldQuantity }) => ({ size, stockQuantity, soldQuantity })),
    colors: [...(d?.colors ?? [])],
    specs: (d?.specs ?? []).map((s) => ({ ...s })),
    gallery: (d?.gallery ?? [{ src: product.image, label: 'Full look' }]).map((g) => ({ src: g.src, label: g.label })),
  };
}

/** The sizes a new garment starts with. */
export const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

/** A blank form for a new product. */
export const emptyEdit = (): ProductEdit => ({
  name: '', category: 'dresses-gowns', description: '', price: 0, originalPrice: 0, gstRate: null, hsn: '', stock: 10, sold: 0, rating: 4,
  status: 'active', badge: '', type: '',
  trending: false, isNew: true, sizes: [...STANDARD_SIZES], sizeStock: STANDARD_SIZES.map((size) => ({ size, stockQuantity: 0, soldQuantity: 0 })),
  colors: [], specs: [], gallery: [],
});
