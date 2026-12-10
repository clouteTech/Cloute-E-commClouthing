import { Injectable, effect, inject, signal } from '@angular/core';
import { Address, Order } from '../models/order.model';
import { readStorage, writeStorage } from '../utils/storage';
import { CartService } from './cart.service';

const ORDERS_KEY = 'cloute.orders';
const ADDRESS_KEY = 'cloute.addresses';

const SAMPLE_ADDRESSES: Address[] = [
  { id: 'home', name: 'Ananya Sharma', label: 'Home', line: '24, 2nd Cross, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038', phone: '+91 98765 43210' },
  { id: 'office', name: 'Ananya Sharma', label: 'Office', line: '86, Residency Road, Ashok Nagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560025', phone: '+91 98765 43210' },
];

/** Orders and addresses are kept in this browser only. Replace with API calls. */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly cart = inject(CartService);

  readonly orders = signal<readonly Order[]>(this.restore<Order>(ORDERS_KEY, []));
  readonly addresses = signal<readonly Address[]>(this.restore(ADDRESS_KEY, SAMPLE_ADDRESSES));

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

  private restore<T>(key: string, fallback: T[]): T[] {
    const saved = readStorage(key);
    return Array.isArray(saved) && saved.length ? (saved as T[]) : fallback;
  }
}
