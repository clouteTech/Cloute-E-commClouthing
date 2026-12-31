import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Address, Order, ReturnRequest } from '../models/order.model';
import { errorMessage } from '../utils/http-error';
import { saveDeliveries, startDelivery } from '../delivery/delivery-status';
import { deliveryOf } from '../utils/order-status';
import { DEMO_DB_KEY, DEMO_MODE } from '../demo/demo-mode';
import { MobileVerificationService } from './mobile-verification.service';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { ToastService } from './toast.service';

/**
 * The signed-in user's orders and addresses, held in memory only and reloaded whenever the user changes. In demo
 * mode they come from this browser's store (core/demo), which Order Management reads too; their delivery status
 * comes from core/delivery/delivery-status.ts, so a status saved there shows here at once.
 */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly verification = inject(MobileVerificationService);
  /** The account, or in demo mode a guest with a verified mobile number. */
  private readonly userId = computed(() => {
    const guest = DEMO_MODE ? this.verification.verifiedMobile() : null;
    return this.auth.user()?.id ?? (guest ? `guest:${guest}` : null);
  });

  readonly orders = signal<readonly Order[]>([]);
  readonly addresses = signal<readonly Address[]>([]);
  /** False until the current user's data has arrived. */
  readonly loaded = signal(false);

  constructor() {
    if (DEMO_MODE && typeof window !== 'undefined') {
      // Another tab placed or changed an order: read the list again, once the burst of writes is over.
      let timer: ReturnType<typeof setTimeout> | undefined;
      window.addEventListener('storage', (event) => {
        if (event.key !== DEMO_DB_KEY && event.key !== null) return;
        clearTimeout(timer);
        timer = setTimeout(() => void this.reload(), 300);
      });
    }
    effect(() => {
      const id = this.userId();
      untracked(() => {
        this.orders.set([]);
        this.addresses.set([]);
        this.loaded.set(false);
        if (id) void this.reload();
      });
    });
  }

  async reload(): Promise<void> {
    const owner = this.userId();
    if (!owner) return;
    try {
      const [orders, addresses] = await Promise.all([
        firstValueFrom(this.http.get<Order[]>('/api/orders')),
        firstValueFrom(this.http.get<Address[]>('/api/addresses')),
      ]);
      if (owner !== this.userId()) return; // the user changed while this was loading
      this.orders.set(orders);
      this.addresses.set(addresses);
      this.loaded.set(true);
    } catch (error) {
      if (owner !== this.userId()) return;
      this.loaded.set(true);
      this.toast.error(errorMessage(error));
    }
  }

  /** Adds a new address, or updates the saved one with the same id. Returns false on failure. */
  saveAddress(address: Address): Promise<boolean> {
    const exists = this.addresses().some((a) => a.id === address.id);
    return this.run(async (current) => {
      const saved = await firstValueFrom(
        exists
          ? this.http.put<Address>(`/api/addresses/${address.id}`, address)
          : this.http.post<Address>('/api/addresses', address),
      );
      if (current()) this.addresses.update((list) => (exists ? list.map((a) => (a.id === saved.id ? saved : a)) : [...list, saved]));
    });
  }

  /** Removes a saved address. Orders keep their own copy of the address. */
  deleteAddress(id: string): Promise<boolean> {
    return this.run(async (current) => {
      await firstValueFrom(this.http.delete(`/api/addresses/${id}`));
      if (current()) this.addresses.update((list) => list.filter((a) => a.id !== id));
    });
  }

  cancel(id: string): Promise<boolean> {
    return this.run(async (current) => {
      const order = await firstValueFrom(this.http.post<Order>(`/api/orders/${id}/cancel`, {}));
      if (current()) this.replace(order);
      saveDeliveries({ [order.id]: deliveryOf(order) }); // Order Management shows the cancellation and its reason
    });
  }

  requestReturn(id: string, request: Omit<ReturnRequest, 'requestedAt'>): Promise<boolean> {
    return this.run(async (current) => {
      const order = await firstValueFrom(this.http.post<Order>(`/api/orders/${id}/return`, request));
      if (current()) this.replace(order);
    });
  }

  /** The server prices the order and works out delivery. Returns null if it was refused. */
  async place(address: Address, payment: string): Promise<Order | null> {
    let placed: Order | null = null;
    await this.run(async (current) => {
      // Only the lines ticked in the bag are ordered; the rest stay in it.
      const chosen = this.cart.payable();
      const lines = chosen.map(({ product, quantity, size, color }) => ({ productId: product.id, quantity, size, color }));
      const order = await firstValueFrom(this.http.post<Order>('/api/orders', { lines, address, payment }));
      if (!current()) return;
      placed = order;
      startDelivery(order.id, order.placedAt); // tracked from Order Placed until Order Management moves it on
      this.orders.update((list) => [order, ...list.filter((o) => o.id !== order.id)]);
      this.cart.removeKeys(new Set(chosen.map((l) => l.key)));
      void this.reload(); // picks up the address saved with the order
    });
    return placed;
  }

  getById(id: string | undefined): Order | undefined {
    return this.orders().find((o) => o.id === id);
  }

  private replace(order: Order): void {
    this.orders.update((list) => list.map((o) => (o.id === order.id ? order : o)));
  }

  /** Runs a change and reports failures. `current()` is false if the user changed meanwhile. */
  private async run(work: (current: () => boolean) => Promise<void>): Promise<boolean> {
    const owner = this.userId();
    try {
      await work(() => owner === this.userId());
      return owner === this.userId();
    } catch (error) {
      if (owner === this.userId()) this.toast.error(errorMessage(error));
      return false;
    }
  }
}
