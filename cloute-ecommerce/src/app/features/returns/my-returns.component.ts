import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideBell } from '@lucide/angular';
import { AppNotification } from '../../core/models/return.model';
import { ReturnService } from '../../core/services/return.service';
import { returnBadge, trackLabel } from '../../core/utils/return-status';

/** /my-returns — the customer's own return, refund and exchange requests and their notifications. */
@Component({
  selector: 'app-my-returns',
  imports: [CurrencyPipe, DatePipe, RouterLink, LucideBell],
  template: `
    <div class="container-page pb-10 pt-6">
      <h1 class="section-title mb-4">Returns, Refunds &amp; Exchanges</h1>

      <section class="mb-5 rounded-2xl border border-line bg-card p-4" aria-labelledby="note-heading">
        <div class="flex items-center justify-between gap-3">
          <h2 id="note-heading" class="flex items-center gap-2 font-semibold"><svg lucideBell [size]="16"></svg>Notifications
            @if (returns.notifications().unread) { <span class="rounded-full bg-primary px-2 py-0.5 text-xs text-white">{{ returns.notifications().unread }} new</span> }
          </h2>
          @if (returns.notifications().unread) { <button type="button" class="text-xs font-semibold text-primary underline" (click)="returns.markAllRead()">Mark all as read</button> }
        </div>
        <ul class="mt-2 divide-y divide-line text-sm">
          @for (n of returns.notifications().items.slice(0, 5); track n.id) {
            <li>
              <button type="button" class="flex w-full items-start gap-2 py-2 text-left hover:bg-section" (click)="open(n)">
                <span class="mt-1.5 size-2 shrink-0 rounded-full" [class]="n.read ? 'bg-transparent' : 'bg-primary'"></span>
                <span class="min-w-0 grow"><span class="block" [class.font-semibold]="!n.read">{{ n.title }}</span><span class="block text-muted">{{ n.message }}</span></span>
                <span class="shrink-0 text-xs text-muted">{{ n.createdAt | date: 'd MMM, h:mm a' }}</span>
              </button>
            </li>
          } @empty { <li class="py-2 text-muted">No notifications yet.</li> }
        </ul>
      </section>

      <ul class="space-y-4">
        @for (r of returns.requests(); track r.id) {
          <li class="rounded-2xl bg-section p-4 sm:p-5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p><strong>{{ r.id }}</strong> <span class="text-muted">· {{ r.type === 'exchange' ? 'Exchange' : 'Return' }} · Order #{{ r.orderId }} · {{ r.createdAt | date: 'd MMM y' }}</span></p>
              <span class="rounded-full px-3 py-1 text-xs font-semibold" [class]="badge(r.status)">{{ r.status }}</span>
            </div>
            <div class="mt-3 flex items-center gap-3">
              <img [src]="r.product.image" [alt]="r.product.name" class="size-16 shrink-0 rounded-xl bg-white object-contain" />
              <div class="min-w-0 text-sm"><p class="font-semibold">{{ r.product.name }}</p><p class="text-muted">{{ r.reason }}@if (r.type === 'return') { · Refund {{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }} }</p></div>
              <a [routerLink]="['/my-returns', r.id]" class="btn-primary ml-auto">{{ label(r) }}</a>
            </div>
          </li>
        } @empty {
          <li class="rounded-2xl bg-section p-10 text-center">
            <p class="font-semibold">{{ returns.loaded() ? 'You have not requested any returns or exchanges.' : 'Loading…' }}</p>
            <a routerLink="/orders" class="btn-primary mt-4">Go to My Orders</a>
          </li>
        }
      </ul>
    </div>
  `,
})
export class MyReturnsComponent {
  protected readonly returns = inject(ReturnService);
  private readonly router = inject(Router);
  protected readonly badge = returnBadge;
  protected readonly label = trackLabel;

  constructor() {
    void this.returns.reload();
  }

  protected open(n: AppNotification): void {
    void this.returns.markRead(n.id);
    if (n.requestId) void this.router.navigate(['/my-returns', n.requestId]);
  }
}
