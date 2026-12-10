import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Product } from '../models/product.model';
import { readStorage, writeStorage } from '../utils/storage';
import { ProductService } from './product.service';
import { ToastService } from './toast.service';

const STORAGE_KEY = 'cloute.wishlist';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly catalogue = inject(ProductService);
  private readonly toast = inject(ToastService);

  readonly ids = signal<readonly string[]>(this.restore());

  readonly products = computed(() =>
    this.ids().flatMap((id) => this.catalogue.getById(id) ?? []),
  );
  readonly count = computed(() => this.products().length);

  constructor() {
    effect(() => writeStorage(STORAGE_KEY, this.ids()));
  }

  has(id: string): boolean {
    return this.ids().includes(id);
  }

  toggle(product: Product): void {
    const saved = this.has(product.id);
    this.ids.update((ids) => (saved ? ids.filter((id) => id !== product.id) : [...ids, product.id]));
    this.toast.success(`${product.name} ${saved ? 'removed from' : 'added to'} wishlist`);
  }

  /** Silent removal, used when an item moves to the cart. */
  remove(id: string): void {
    this.ids.update((ids) => ids.filter((saved) => saved !== id));
  }

  private restore(): string[] {
    const saved = readStorage(STORAGE_KEY);
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : [];
  }
}
