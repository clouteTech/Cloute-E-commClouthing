import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NewReturn, NotificationFeed, ReturnEligibility, ReturnRequest } from '../models/return.model';
import { errorMessage } from '../utils/http-error';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

const POLL_MS = 45_000;

/**
 * The signed-in customer's return, refund and exchange requests and their notifications.
 * Held in memory and reloaded whenever the user changes, so one account's requests never show in another's.
 * Administrators use AdminReturnsStore instead.
 */
@Injectable({ providedIn: 'root' })
export class ReturnService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly customerId = computed(() => (this.auth.user()?.role === 'customer' ? this.auth.user()!.id : null));

  readonly requests = signal<readonly ReturnRequest[]>([]);
  readonly notifications = signal<NotificationFeed>({ unread: 0, items: [] });
  readonly loaded = signal(false);

  constructor() {
    effect((onCleanup) => {
      const id = this.customerId();
      untracked(() => {
        this.requests.set([]);
        this.notifications.set({ unread: 0, items: [] });
        this.loaded.set(false);
        if (id) void this.reload();
      });
      if (!id) return;
      const timer = setInterval(() => void this.reload(), POLL_MS);
      onCleanup(() => clearInterval(timer));
    });
  }

  async reload(): Promise<void> {
    const owner = this.customerId();
    if (!owner) return;
    try {
      const [requests, notifications] = await Promise.all([
        firstValueFrom(this.http.get<ReturnRequest[]>('/api/returns')),
        firstValueFrom(this.http.get<NotificationFeed>('/api/notifications')),
      ]);
      if (owner !== this.customerId()) return; // the user changed while this was loading
      const before = this.notifications().unread;
      this.requests.set(requests);
      this.notifications.set(notifications);
      const latest = notifications.items.find((n) => !n.read);
      if (this.loaded() && notifications.unread > before && latest) this.toast.info(`${latest.title}: ${latest.message}`);
    } catch (error) {
      if (owner === this.customerId() && !this.loaded()) this.toast.error(errorMessage(error));
    } finally {
      if (owner === this.customerId()) this.loaded.set(true);
    }
  }

  forOrder(orderId: string): ReturnRequest[] {
    return this.requests().filter((r) => r.orderId === orderId);
  }

  forLine(orderId: string, lineKey: string): ReturnRequest | undefined {
    return this.requests().find((r) => r.orderId === orderId && r.lineKey === lineKey);
  }

  eligibility(orderId: string): Promise<ReturnEligibility> {
    return firstValueFrom(this.http.get<ReturnEligibility>(`/api/orders/${orderId}/return-eligibility`));
  }

  detail(id: string): Promise<ReturnRequest> {
    return firstValueFrom(this.http.get<ReturnRequest>(`/api/returns/${id}`));
  }

  /** The created request, or null (the error is already shown) when the server refused it. */
  async create(request: NewReturn): Promise<ReturnRequest | null> {
    const owner = this.customerId();
    try {
      const created = await firstValueFrom(this.http.post<ReturnRequest>('/api/returns', request));
      if (owner === this.customerId()) {
        this.requests.update((list) => [created, ...list]);
        void this.reload();
      }
      return created;
    } catch (error) {
      this.toast.error(errorMessage(error));
      return null;
    }
  }

  async markRead(id: number): Promise<void> {
    this.notifications.update((feed) => ({
      unread: Math.max(0, feed.unread - (feed.items.find((n) => n.id === id && !n.read) ? 1 : 0)),
      items: feed.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
    try { await firstValueFrom(this.http.post(`/api/notifications/${id}/read`, {})); } catch { /* shown as read until the next refresh */ }
  }

  async markAllRead(): Promise<void> {
    this.notifications.update((feed) => ({ unread: 0, items: feed.items.map((n) => ({ ...n, read: true })) }));
    try { await firstValueFrom(this.http.post('/api/notifications/read-all', {})); } catch { /* ditto */ }
  }
}
