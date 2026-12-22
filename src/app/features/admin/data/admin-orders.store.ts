import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order, OrderDateChange } from '../../../core/models/order.model';
import { AuthService } from '../../../core/services/auth.service';
import { OrderService } from '../../../core/services/order.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorMessage } from '../../../core/utils/http-error';

/** Every customer's orders, for administrators. Emptied as soon as an administrator is no longer signed in. */
@Injectable({ providedIn: 'root' })
export class AdminOrdersStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly ownOrders = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly adminId = computed(() => (this.auth.user()?.role === 'admin' ? this.auth.user()!.id : null));

  readonly orders = signal<readonly Order[]>([]);

  constructor() {
    effect(() => {
      this.adminId();
      untracked(() => {
        this.orders.set([]);
        void this.reload();
      });
    });
  }

  async reload(): Promise<void> {
    const owner = this.adminId();
    if (!owner) return;
    try {
      const orders = await firstValueFrom(this.http.get<Order[]>('/api/admin/orders'));
      if (owner === this.adminId()) this.orders.set(orders);
    } catch (error) {
      if (owner === this.adminId()) this.toast.error(errorMessage(error));
    }
  }

  dateHistory(id: string): Promise<OrderDateChange[]> {
    return firstValueFrom(this.http.get<OrderDateChange[]>(`/api/admin/orders/${id}/date-history`));
  }

  /** Returns the updated order, or null if the server refused the date. */
  async changeDate(id: string, date: string, reason: string): Promise<Order | null> {
    try {
      const order = await firstValueFrom(this.http.patch<Order>(`/api/admin/orders/${id}/date`, { date, reason }));
      this.orders.update((list) => list.map((o) => (o.id === id ? order : o)).sort((a, b) => b.placedAt.localeCompare(a.placedAt)));
      void this.ownOrders.reload(); // in case it is the administrator's own order
      return order;
    } catch (error) {
      this.toast.error(errorMessage(error));
      return null;
    }
  }
}
