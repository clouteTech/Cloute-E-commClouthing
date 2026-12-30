import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CartItem, CartLine, Product, isAvailable } from '../models/product.model';
import { summarize } from '../utils/pricing';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';
import { AuthService } from './auth.service';
import { DeliveryService } from './delivery.service';
import { ProductService } from './product.service';
import { ToastService } from './toast.service';

const STORAGE_KEY = 'cloute.cart';
/** Id of the user the bag belongs to; absent for a guest's bag. */
const OWNER_KEY = 'cloute.cart.owner';
export const MAX_QUANTITY = 10;

const lineKey = (i: Omit<CartItem, 'quantity'>) => [i.productId, i.size ?? '', i.color ?? ''].join('_');

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly products = inject(ProductService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly delivery = inject(DeliveryService);
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  readonly items = signal<readonly CartItem[]>(this.restore());

  readonly lines = computed<CartLine[]>(() =>
    this.items().flatMap((item) => {
      const product = this.products.getById(item.productId);
      return product ? [{ ...item, key: lineKey(item), product, total: product.price * item.quantity }] : [];
    }),
  );
  /** Lines whose product has been made Inactive (or has run out) since it was added. They are not counted in the totals. */
  readonly unavailableKeys = computed(() => new Set(this.lines().filter((l) => !isAvailable(l.product)).map((l) => l.key)));
  readonly hasUnavailable = computed(() => this.unavailableKeys().size > 0);
  /** Lines the customer has ticked for this order (an unavailable line counts as unticked). */
  readonly selectedKeys = computed(() => {
    const ticked = new Set(this.items().filter((i) => i.selected !== false).map(lineKey));
    return new Set(this.lines().filter((l) => ticked.has(l.key) && !this.unavailableKeys().has(l.key)).map((l) => l.key));
  });
  /** Lines that can be ticked: every line that is still available. */
  readonly selectable = computed(() => this.lines().filter((l) => !this.unavailableKeys().has(l.key)));
  readonly allSelected = computed(() => this.selectable().length > 0 && this.selectable().every((l) => this.selectedKeys().has(l.key)));
  /** The lines that are charged and ordered: the ticked ones. The summary, checkout and the order use only these. */
  readonly payable = computed(() => this.lines().filter((l) => this.selectedKeys().has(l.key)));
  readonly totalQuantity = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));
  readonly selectedQuantity = computed(() => this.payable().reduce((sum, line) => sum + line.quantity, 0));
  readonly totalAmount = computed(() => this.payable().reduce((sum, line) => sum + line.total, 0));
  readonly summary = computed(() => summarize(this.payable(), this.delivery.chargeFor(this.totalAmount())));

  constructor() {
    // A guest's bag follows them when they log in. An account's bag is emptied on logout,
    // session expiry or a switch of user, so the next person never sees it.
    effect(() => {
      const user = this.userId();
      untracked(() => {
        const owner = readStorage(OWNER_KEY);
        if (owner && owner !== user) this.items.set([]);
        if (user) writeStorage(OWNER_KEY, user);
        else removeStorage(OWNER_KEY);
      });
    });
    effect(() => writeStorage(STORAGE_KEY, this.items()));
  }

  /** Returns the cart line key, or null when the quantity limit is already reached. */
  add(product: Product, quantity = 1, options: { size?: string; color?: string } = {}): string | null {
    // An Inactive (or sold-out) product can never enter the bag.
    if (!isAvailable(product)) {
      this.toast.error(`${product.name} is out of stock`);
      return null;
    }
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
    // Adding it again ticks it again.
    this.items.update((items) =>
      current
        ? items.map((i) => (lineKey(i) === key ? { ...i, quantity: next, selected: true } : i))
        : [...items, { ...item, quantity: next, selected: true }],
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

  /** Ticks or unticks one line for this order. */
  setSelected(key: string, selected: boolean): void {
    this.items.update((items) => items.map((i) => (lineKey(i) === key ? { ...i, selected } : i)));
  }

  /** Ticks or unticks every line. */
  selectAll(selected: boolean): void {
    this.items.update((items) => items.map((i) => ({ ...i, selected })));
  }

  /** Takes these lines out of the bag: the ones just ordered. The rest stay for later. */
  removeKeys(keys: ReadonlySet<string>): void {
    this.items.update((items) => items.filter((i) => !keys.has(lineKey(i))));
  }

  clear(): void {
    this.items.set([]);
  }

  /** Removes every line that can no longer be bought. */
  removeUnavailable(): void {
    const gone = this.unavailableKeys();
    this.items.update((items) => items.filter((i) => !gone.has(lineKey(i))));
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
