import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { CartItem, CartLine, Product, isAvailable } from '../models/product.model';
import { SIZE_OUT_OF_STOCK, availableFor } from '../inventory/size-stock';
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

/** The most of this product and size one order can have: what is in stock in that size, and never more than MAX_QUANTITY. */
export const quantityLimit = (product: Product, size?: string): number => Math.max(0, Math.min(MAX_QUANTITY, availableFor(product, size)));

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
  /**
   * Lines that cannot be bought now: the product was made Inactive, or the chosen size has run out, since it was added.
   * They are not counted in the totals.
   */
  readonly unavailableKeys = computed(() => new Set(this.lines().filter((l) => !isAvailable(l.product) || availableFor(l.product, l.size) <= 0).map((l) => l.key)));
  /**
   * Lines asking for more than is left in their size, with how many are left. They stay ticked but checkout is blocked
   * until the quantity is lowered, so nobody orders units the store does not have.
   */
  readonly shortages = computed(() => {
    const short = new Map<string, number>();
    for (const line of this.lines()) {
      const left = availableFor(line.product, line.size);
      if (left > 0 && line.quantity > left) short.set(line.key, left);
    }
    return short;
  });
  /** A ticked line asks for more than is in stock. */
  readonly hasShortage = computed(() => this.payable().some((l) => this.shortages().has(l.key)));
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
    const item = this.itemFor(product, options);
    if (!item) return null;
    const limit = this.limitOrSay(product, item.size);
    if (!limit) return null;
    const key = lineKey(item);
    const current = this.items().find((i) => lineKey(i) === key)?.quantity ?? 0;
    if (current >= limit) {
      this.toast.info(this.limitMessage(product, item.size, limit));
      return null;
    }
    const next = Math.min(current + quantity, limit);
    if (current + quantity > limit) this.toast.info(this.limitMessage(product, item.size, limit));
    // Adding it again ticks it again.
    this.items.update((items) =>
      current
        ? items.map((i) => (lineKey(i) === key ? { ...i, quantity: next, selected: true } : i))
        : [...items, { ...item, quantity: next, selected: true }],
    );
    this.toast.success(`${product.name} added to cart`);
    return key;
  }

  /**
   * Buy Now: puts exactly this product, size and quantity in the bag (a line that is already there gets this quantity
   * instead of more) and ticks only it, so checkout shows just this item. Other items stay in the bag, unticked.
   * Returns the line key, or null when it cannot be bought.
   */
  buyNow(product: Product, quantity = 1, options: { size?: string; color?: string } = {}): string | null {
    if (!isAvailable(product)) {
      this.toast.error(`${product.name} is out of stock`);
      return null;
    }
    const item = this.itemFor(product, options);
    if (!item) return null;
    const limit = this.limitOrSay(product, item.size);
    if (!limit) return null;
    const key = lineKey(item);
    if (quantity > limit) this.toast.info(this.limitMessage(product, item.size, limit));
    const amount = Math.max(1, Math.min(quantity, limit));
    this.items.update((items) => {
      const others = items.map((i) => ({ ...i, selected: false }));
      return others.some((i) => lineKey(i) === key)
        ? others.map((i) => (lineKey(i) === key ? { ...i, quantity: amount, selected: true } : i))
        : [...others, { ...item, quantity: amount, selected: true }];
    });
    return key;
  }

  /**
   * The size and colour a new line is saved with. With a single size or colour it is chosen for the customer;
   * with several, a size must be given: the bag never quietly picks one. Returns null (and says why) when it is missing.
   */
  private itemFor(product: Product, options: { size?: string; color?: string }): { productId: string; size?: string; color?: string } | null {
    const sizes = product.details?.sizes ?? [];
    const colors = product.details?.colors ?? [];
    const size = options.size ?? (sizes.length === 1 ? sizes[0] : undefined);
    if (sizes.length > 1 && (!size || !sizes.includes(size))) {
      this.toast.error(`Please select a size for ${product.name}.`);
      return null;
    }
    return { productId: product.id, size, color: options.color ?? colors[0] };
  }

  /** Changes a line's quantity, never above what is left in its size. */
  setQuantity(key: string, quantity: number): void {
    if (quantity < 1) return;
    const line = this.lines().find((l) => l.key === key);
    const limit = line ? Math.max(1, quantityLimit(line.product, line.size)) : MAX_QUANTITY;
    if (line && quantity > limit && quantity > line.quantity) this.toast.info(this.limitMessage(line.product, line.size, limit));
    this.items.update((items) =>
      items.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.min(quantity, limit) } : i)),
    );
  }

  /** How many of this size can be ordered; 0 (after saying the size is out of stock) when none. */
  private limitOrSay(product: Product, size: string | undefined): number {
    const limit = quantityLimit(product, size);
    if (!limit) this.toast.error(size && product.sizeStock?.length ? SIZE_OUT_OF_STOCK : `${product.name} is out of stock`);
    return limit;
  }

  private limitMessage(product: Product, size: string | undefined, limit: number): string {
    return limit < MAX_QUANTITY
      ? `Only ${limit} left${size ? ` in size ${size}` : ''} of ${product.name}.`
      : `You can add up to ${MAX_QUANTITY} of ${product.name}`;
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
