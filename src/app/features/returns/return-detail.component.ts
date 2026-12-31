import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReturnRequest } from '../../core/models/return.model';
import { ReturnService } from '../../core/services/return.service';
import { errorMessage } from '../../core/utils/http-error';
import { isRejected, returnBadge } from '../../core/utils/return-status';
import { ReturnTimelineComponent } from './return-timeline.component';

/** /my-returns/:id — status, refund or exchange details and the progress timeline of one request. */
@Component({
  selector: 'app-return-detail',
  imports: [CurrencyPipe, DatePipe, RouterLink, ReturnTimelineComponent],
  template: `
    <div class="container-page max-w-3xl pb-10 pt-6">
      <a routerLink="/my-returns" class="back-link">← All return requests</a>
      @if (failure()) {
        <div class="rounded-2xl bg-section p-8 text-center" role="alert"><p class="font-semibold">{{ failure() }}</p><a routerLink="/orders" class="btn-primary mt-4">My Orders</a></div>
      } @else if (request(); as r) {
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h1 class="section-title">{{ r.type === 'exchange' ? 'Exchange' : 'Return' }} {{ r.id }}</h1>
          <span class="rounded-full px-3 py-1 text-xs font-semibold" [class]="badge(r.status)">{{ r.status }}</span>
        </div>
        <p class="mt-1 text-sm text-muted">Order <a [routerLink]="['/track-order', r.orderId]" class="underline">#{{ r.orderId }}</a> · requested {{ r.createdAt | date: 'd MMM y, h:mm a' }}</p>

        @if (rejected(r)) {
          <p class="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="status"><strong>Request rejected.</strong> Reason: {{ r.rejectionReason }}</p>
        } @else if (r.status === 'Refund Completed') {
          <p class="mt-4 rounded-xl bg-green-50 p-4 text-sm text-green-800" role="status"><strong>Your refund of {{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }} is complete.</strong> Reference: {{ r.refundReference }}</p>
        } @else if (r.status === 'Exchange Completed') {
          <p class="mt-4 rounded-xl bg-green-50 p-4 text-sm text-green-800" role="status"><strong>Your exchange is complete.</strong></p>
        }

        <section class="mt-4 flex items-center gap-4 rounded-2xl bg-section p-4">
          <img [src]="r.product.image" [alt]="r.product.name" class="size-20 shrink-0 rounded-xl bg-white object-contain" />
          <div class="min-w-0 text-sm">
            <p class="font-semibold">{{ r.product.name }}</p>
            <p class="text-muted">{{ r.product.price | currency: 'INR' : 'symbol' : '1.0-0' }} × {{ r.product.quantity }} @if (r.product.size) { · Size {{ r.product.size }} } @if (r.product.color) { · {{ r.product.color }} }</p>
            <p class="mt-1">Reason: <strong>{{ r.reason }}</strong></p>
            @if (r.note) { <p class="text-muted">“{{ r.note }}”</p> }
          </div>
        </section>

        <dl class="mt-4 grid gap-3 rounded-2xl border border-line bg-card p-4 text-sm sm:grid-cols-2">
          @if (r.type === 'return') {
            <div><dt class="text-xs text-muted">Refund amount</dt><dd class="font-semibold">{{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
            <div><dt class="text-xs text-muted">Refund method</dt><dd class="font-semibold">{{ r.refundMethod }}</dd></div>
            <div><dt class="text-xs text-muted">Refund requested on</dt><dd class="font-semibold">{{ r.createdAt | date: 'd MMM y' }}</dd></div>
            <div><dt class="text-xs text-muted">Refund status</dt><dd class="font-semibold">{{ refundStatus(r) }}</dd></div>
          } @else {
            <div><dt class="text-xs text-muted">Replacement</dt><dd class="font-semibold">{{ replacement(r) }}</dd></div>
            <div><dt class="text-xs text-muted">Exchange requested on</dt><dd class="font-semibold">{{ r.createdAt | date: 'd MMM y' }}</dd></div>
          }
          @if (r.courier; as c) {
            <div data-testid="customer-courier"><dt class="text-xs text-muted">Courier pickup</dt><dd class="font-semibold">{{ c.partner }} · {{ c.pickupDate | date: 'EEE, d MMM y' }}<span class="block text-xs font-normal text-muted">Tracking (AWB) {{ c.trackingNumber }}</span></dd></div>
            <div><dt class="text-xs text-muted">Pickup status</dt><dd class="font-semibold">{{ r.receivedAt ? 'Received at our warehouse' : r.pickedUpAt ? 'Picked up, on its way to our warehouse' : 'Waiting for the courier' }}</dd></div>
          }
          <div><dt class="text-xs text-muted">Delivered on</dt><dd class="font-semibold">{{ r.deliveredOn | date: 'd MMM y' }}</dd></div>
          <div><dt class="text-xs text-muted">Return deadline was</dt><dd class="font-semibold">{{ r.deadlineOn | date: 'd MMM y' }}</dd></div>
        </dl>

        @if (r.evidence.length) {
          <div class="mt-4 flex flex-wrap gap-3">
            @for (src of r.evidence; track $index) { <img [src]="src" alt="Photo you attached" class="size-24 rounded-lg border border-line object-cover" /> }
          </div>
        }

        <section class="mt-6 rounded-2xl border border-line bg-card p-4 sm:p-5" aria-labelledby="track-heading">
          <h2 id="track-heading" class="mb-4 font-semibold">{{ r.type === 'exchange' ? 'Exchange progress' : 'Refund progress' }}</h2>
          <app-return-timeline [request]="r" />
        </section>
      } @else {
        <p class="rounded-2xl bg-section p-8 text-center text-muted">Loading…</p>
      }
    </div>
  `,
})
export class ReturnDetailComponent {
  private readonly returns = inject(ReturnService);
  readonly id = input.required<string>();
  protected readonly request = signal<ReturnRequest | null>(null);
  protected readonly failure = signal('');
  protected readonly badge = returnBadge;
  protected readonly rejected = (r: ReturnRequest) => isRejected(r.status);

  constructor() {
    effect((onCleanup) => {
      const id = this.id();
      this.request.set(null);
      this.failure.set('');
      void this.load(id);
      // Changes the store makes show up without a page refresh.
      const timer = setInterval(() => void this.load(id), 30_000);
      onCleanup(() => clearInterval(timer));
    });
  }

  protected replacement(r: ReturnRequest): string {
    return [r.exchange?.size, r.exchange?.color].filter(Boolean).join(' · ') || 'Same product';
  }

  protected refundStatus(r: ReturnRequest): string {
    if (isRejected(r.status)) return 'No refund (request rejected)';
    if (r.status === 'Refund Completed') return 'Refund Completed';
    if (r.status === 'Refund Initiated') return 'Refund Initiated';
    return r.status === 'Product Received' ? 'Product received; refund will be initiated' : 'Starts once the product reaches our warehouse';
  }

  private async load(id: string): Promise<void> {
    try {
      const fresh = await this.returns.detail(id);
      if (id === this.id()) this.request.set(fresh);
    } catch (error) {
      if (id === this.id() && !this.request()) this.failure.set(errorMessage(error));
    }
  }
}

