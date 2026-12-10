import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CartItem, CartLine, Product } from '../models/product.model';
import { summarize } from '../utils/pricing';
import { readStorage, writeStorage } from '../utils/storage';
import { ProductService } from './product.service';
import { ToastService } from './toast.service';

const STORAGE_KEY = 'cloute.cart';
export const MAX_QUANTITY = 10;

const lineKey = (i: Omit<CartItem, 'quantity'>) => [i.productId, i.size ?? '', i.color ?? ''].join('_');

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly products = inject(ProductService);
  private readonly toast = inject(ToastService);

  readonly items = signal<readonly CartItem[]>(this.restore());

  readonly lines = computed<CartLine[]>(() =>
    this.items().flatMap((item) => {
      const product = this.products.getById(item.productId);
      return product ? [{ ...item, key: lineKey(item), product, total: product.price * item.quantity }] : [];
    }),
  );
  readonly totalQuantity = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));
  readonly totalAmount = computed(() => this.lines().reduce((sum, line) => sum + line.total, 0));
  readonly summary = computed(() => summarize(this.lines()));

  constructor() {
    effect(() => writeStorage(STORAGE_KEY, this.items()));
  }

  /** Returns the cart line key, or null when the quantity limit is already reached. */
  add(product: Product, quantity = 1, options: { size?: string; color?: string } = {}): string | null {
    const item = {
      productId: product.id,
      size: options.size ?? product.details?.sizes?.[0],
      color: options.color ?? product.details?.colors?.[0],
    };
    const key = lineKey(item);
    const current = this.items().find((i) => lineKey(i) === key)?.quantity ?? 0;
    if (current >= MAX_QUANTITY) {
      this.toast.info(`You can add up to ${MAX_QUANTITY} of ${product.name}`);
      return null;
    }
    const next = Math.min(current + quantity, MAX_QUANTITY);
    this.items.update((items) =>
      current
        ? items.map((i) => (lineKey(i) === key ? { ...i, quantity: next } : i))
        : [...items, { ...item, quantity: next }],
    );
    this.toast.success(`${product.name} added to cart`);
    return key;
  }

  setQuantity(key: string, quantity: number): void {
    if (quantity < 1) return;
    this.items.update((items) =>
      items.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.min(quantity, MAX_QUANTITY) } : i)),
    );
  }

  remove(key: string): void {
    this.items.update((items) => items.filter((i) => lineKey(i) !== key));
  }

  clear(): void {
    this.items.set([]);
  }

  private restore(): CartItem[] {
    const saved = readStorage(STORAGE_KEY);
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (i): i is CartItem =>
        typeof i?.productId === 'string' && Number.isInteger(i?.quantity) && i.quantity > 0 && i.quantity <= MAX_QUANTITY,
    );
  }
}
