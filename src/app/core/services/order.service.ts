import { Injectable, effect, inject, signal } from '@angular/core';
import { Address, Order, ReturnRequest } from '../models/order.model';
import { readStorage, writeStorage } from '../utils/storage';
import { canCancel, canReturn } from '../utils/order-status';
import { summarize } from '../utils/pricing';
import { CartService } from './cart.service';

const ORDERS_KEY = 'cloute.orders';
const ADDRESS_KEY = 'cloute.addresses';

const SAMPLE_ADDRESSES: Address[] = [
  { id: 'home', name: 'Prema', label: 'Home', line: '28 Lakeview Road, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '+91 90000 01234', email: 'prema@example.com' },
  { id: 'office', name: 'Prema', label: 'Office', line: 'Studio 6, 11 Richmond Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560025', phone: '+91 90000 01234', email: 'prema@example.com' },
];

/** Orders and addresses are kept in this browser only. Replace with API calls. */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly cart = inject(CartService);

  readonly orders = signal<readonly Order[]>(this.restoreOrders());
  readonly addresses = signal<readonly Address[]>(this.restore(ADDRESS_KEY, SAMPLE_ADDRESSES, true));

  constructor() {
    effect(() => writeStorage(ORDERS_KEY, this.orders()));
    effect(() => writeStorage(ADDRESS_KEY, this.addresses()));
  }

  /** Adds a new address, or updates the saved one with the same id. */
  saveAddress(address: Address): void {
    this.addresses.update((list) =>
      list.some((a) => a.id === address.id) ? list.map((a) => (a.id === address.id ? address : a)) : [...list, address],
    );
  }

  /** Removes a saved address. Orders keep their own copy of the address. */
  deleteAddress(id: string): void {
    this.addresses.update((list) => list.filter((a) => a.id !== id));
  }

  /** Returns false when the order is missing or already past the point it can be cancelled. */
  cancel(id: string): boolean {
    const order = this.getById(id);
    if (!order || !canCancel(order)) return false;
    this.patch(id, { cancelledAt: new Date().toISOString() });
    return true;
  }

  /** Returns false when the order is not eligible for a return or exchange. */
  requestReturn(id: string, request: Omit<ReturnRequest, 'requestedAt'>): boolean {
    const order = this.getById(id);
    if (!order || !canReturn(order)) return false;
    this.patch(id, { returnRequest: { ...request, requestedAt: new Date().toISOString() } });
    return true;
  }

  place(address: Address, payment: string): Order {
    const order: Order = {
      id: `CLT-${Date.now().toString().slice(-8)}`,
      placedAt: new Date().toISOString(),
      lines: this.cart.lines(),
      summary: this.cart.summary(),
      address,
      payment,
    };
    this.orders.update((list) => [order, ...list]);
    this.cart.clear();
    return order;
  }

  getById(id: string | undefined): Order | undefined {
    return this.orders().find((o) => o.id === id);
  }

  /** Orders saved by older versions can miss items, totals or an address: repair them instead of crashing pages. */
  private restoreOrders(): Order[] {
    const saved = readStorage(ORDERS_KEY);
    if (!Array.isArray(saved)) return [];
    return saved.flatMap((raw): Order[] => {
      if (!raw || typeof raw.id !== 'string' || Number.isNaN(Date.parse(raw.placedAt))) return [];
      const lines = (Array.isArray(raw.lines) ? raw.lines : [])
        .filter((l: any) => l?.product && typeof l.product.name === 'string' && typeof l.product.image === 'string' && Number.isFinite(l.quantity))
        .map((l: any, i: number) => ({
          ...l,
          key: l.key ?? `${l.product.id ?? 'item'}_${i}`,
          total: Number.isFinite(l.total) ? l.total : (l.product.price ?? 0) * l.quantity,
        }));
      // An order with no readable items (and no total) cannot be shown or tracked: drop it.
      if (!lines.length) return [];
      const summary = raw.summary && Number.isFinite(raw.summary.total) ? raw.summary : summarize(lines);
      const address = raw.address && typeof raw.address.name === 'string'
        ? raw.address
        : { id: 'unknown', name: 'Not available', label: 'Home', line: '', city: '', state: '', pincode: '', phone: '' };
      return [{ ...raw, lines, summary, address }];
    });
  }

  private patch(id: string, changes: Partial<Order>): void {
    this.orders.update((list) => list.map((o) => (o.id === id ? { ...o, ...changes } : o)));
  }

  /** With keepEmpty, a saved empty list is respected (the customer deleted every address). */
  private restore<T>(key: string, fallback: T[], keepEmpty = false): T[] {
    const saved = readStorage(key);
    // Replace the untouched demo addresses from the first version, so they match the demo profile.
    if (key === ADDRESS_KEY && Array.isArray(saved) && saved.length === 2 &&
        saved.every((a) => a?.name === 'Ananya Sharma' && (a.id === 'home' || a.id === 'office'))) {
      return fallback;
    }
    return Array.isArray(saved) && (keepEmpty || saved.length) ? (saved as T[]) : fallback;
  }
}
