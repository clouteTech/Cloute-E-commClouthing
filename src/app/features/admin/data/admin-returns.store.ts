import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminReturnDetail, NotificationFeed, ReturnPage, ReturnSummary } from '../../../core/models/return.model';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorMessage } from '../../../core/utils/http-error';

export interface ReturnQuery {
  q: string;
  type: string;
  status: string;
  from: string;
  to: string;
  page: number;
  /** A warehouse id, 'none' for requests without one yet, or '' for all. */
  warehouse: string;
}

const POLL_MS = 30_000;
const EMPTY: ReturnSummary = { total: 0, pending: 0, approved: 0, rejected: 0, refundProcessing: 0, completed: 0, exchanges: 0 };

/** Every customer's return requests for administrators, plus the admin notification feed. Emptied when an administrator signs out. */
@Injectable({ providedIn: 'root' })
export class AdminReturnsStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly adminId = computed(() => (this.auth.user()?.role === 'admin' ? this.auth.user()!.id : null));

  readonly summary = signal<ReturnSummary>(EMPTY);
  readonly notifications = signal<NotificationFeed>({ unread: 0, items: [] });
  /** Bumped whenever something changes, so open lists know to refetch. */
  readonly version = signal(0);

  constructor() {
    effect((onCleanup) => {
      const id = this.adminId();
      untracked(() => {
        this.summary.set(EMPTY);
        this.notifications.set({ unread: 0, items: [] });
        if (id) void this.refresh();
      });
      if (!id) return;
      const timer = setInterval(() => void this.refresh(), POLL_MS);
      onCleanup(() => clearInterval(timer));
    });
  }

  async refresh(): Promise<void> {
    const owner = this.adminId();
    if (!owner) return;
    try {
      const [summary, notifications] = await Promise.all([
        firstValueFrom(this.http.get<ReturnSummary>('/api/admin/returns/summary')),
        firstValueFrom(this.http.get<NotificationFeed>('/api/notifications')),
      ]);
      if (owner !== this.adminId()) return;
      const changed = summary.total !== this.summary().total || notifications.unread !== this.notifications().unread;
      this.summary.set(summary);
      this.notifications.set(notifications);
      if (changed) this.version.update((v) => v + 1);
    } catch { /* the next poll tries again */ }
  }

  list(query: ReturnQuery): Promise<ReturnPage> {
    let params = new HttpParams().set('page', query.page).set('pageSize', 10);
    for (const key of ['q', 'type', 'status', 'from', 'to', 'warehouse'] as const) if (query[key]) params = params.set(key, query[key]);
    return firstValueFrom(this.http.get<ReturnPage>('/api/admin/returns', { params }));
  }

  /** Summary counts for one warehouse ('' for all), for the cards of the Return & Refund Management page. */
  summaryFor(warehouse: string): Promise<ReturnSummary> {
    const params = warehouse ? new HttpParams().set('warehouse', warehouse) : undefined;
    return firstValueFrom(this.http.get<ReturnSummary>('/api/admin/returns/summary', { params }));
  }

  detail(id: string): Promise<AdminReturnDetail> {
    return firstValueFrom(this.http.get<AdminReturnDetail>(`/api/admin/returns/${id}`));
  }

  /** The updated request, or null (error already shown) if the server refused the change. */
  async act(id: string, action: 'approve' | 'reject' | 'status', body: Record<string, string | boolean>): Promise<AdminReturnDetail | null> {
    try {
      await firstValueFrom(this.http.post(`/api/admin/returns/${id}/${action}`, body));
      const fresh = await this.detail(id);
      void this.refresh();
      this.version.update((v) => v + 1);
      return fresh;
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
    try { await firstValueFrom(this.http.post(`/api/notifications/${id}/read`, {})); } catch { /* next poll corrects it */ }
  }

  /** Opening a request reads the notifications about it. */
  async markReadFor(requestId: string): Promise<void> {
    for (const n of this.notifications().items.filter((n) => n.requestId === requestId && !n.read)) await this.markRead(n.id);
  }

  async markAllRead(): Promise<void> {
    this.notifications.update((feed) => ({ unread: 0, items: feed.items.map((n) => ({ ...n, read: true })) }));
    try { await firstValueFrom(this.http.post('/api/notifications/read-all', {})); } catch { /* ditto */ }
  }
}
