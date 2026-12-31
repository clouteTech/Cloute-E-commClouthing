import { PermissionService } from '../../../core/accounts/permission.service';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminReturnDetail } from '../../../core/models/return.model';
import { errorMessage } from '../../../core/utils/http-error';
import { courierStatus, isRejected, refundStatus, returnBadge } from '../../../core/utils/return-status';
import { ReturnTimelineComponent } from '../../returns/return-timeline.component';
import { ReturnAction, ReturnActionDialogComponent, actionLabel } from '../components/return-action-dialog.component';
import { AdminReturnsStore } from '../data/admin-returns.store';

/** /admin/returns/:id — everything about one request, its history, and the actions available at its current stage. */
@Component({
  selector: 'app-admin-return-detail',
  imports: [CurrencyPipe, DatePipe, FormsModule, ReturnActionDialogComponent, ReturnTimelineComponent, RouterLink],
  template: `
    <a routerLink="/admin/returns" class="back-link">← All return requests</a>
    @if (failure()) {
      <p class="admin-card text-center" role="alert">{{ failure() }}</p>
    } @else if (data(); as r) {
      <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="text-[11px] font-bold uppercase tracking-wider text-(--admin-eyebrow)">{{ r.type === 'exchange' ? 'Exchange request' : 'Return & refund request' }}</p>
          <h1 class="text-[28px] font-bold leading-tight">{{ r.id }}</h1>
        </div>
        <span class="rounded-md px-3 py-1.5 text-sm font-semibold" [class]="badge(r.status)">{{ r.status }}</span>
      </div>

      <div class="grid gap-4 xl:grid-cols-3">
        <div class="grid content-start gap-4 xl:col-span-2">
          <section class="admin-card">
            <h2 class="admin-card-title mb-3">Product</h2>
            <div class="flex items-center gap-4">
              <img [src]="r.product.image" [alt]="r.product.name" class="size-24 shrink-0 rounded-xl bg-section object-contain" />
              <dl class="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt class="text-xs text-muted">Name</dt><dd class="font-semibold">{{ r.product.name }}</dd></div>
                <div><dt class="text-xs text-muted">Price × quantity</dt><dd class="font-semibold">{{ r.product.price | currency: 'INR' : 'symbol' : '1.0-0' }} × {{ r.product.quantity }}</dd></div>
                @if (r.product.size) { <div><dt class="text-xs text-muted">Size</dt><dd>{{ r.product.size }}</dd></div> }
                @if (r.product.color) { <div><dt class="text-xs text-muted">Colour</dt><dd>{{ r.product.color }}</dd></div> }
              </dl>
            </div>
          </section>

          <section class="admin-card">
            <h2 class="admin-card-title mb-3">Customer's request</h2>
            <dl class="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt class="text-xs text-muted">Reason</dt><dd class="font-semibold">{{ r.reason }}</dd></div>
              <div><dt class="text-xs text-muted">Submitted</dt><dd class="font-semibold">{{ r.createdAt | date: 'd MMM y, h:mm a' }}</dd></div>
              <div class="sm:col-span-2"><dt class="text-xs text-muted">Additional description</dt><dd>{{ r.note || 'None given.' }}</dd></div>
              @if (r.type === 'return') {
                <div><dt class="text-xs text-muted">Requested refund amount</dt><dd class="font-semibold">{{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
                <div><dt class="text-xs text-muted">Refund method</dt><dd class="font-semibold">{{ r.refundMethod }}</dd></div>
                @if (r.refundReference) { <div><dt class="text-xs text-muted">Refund reference</dt><dd class="font-semibold">{{ r.refundReference }}</dd></div> }
              } @else {
                <div class="sm:col-span-2"><dt class="text-xs text-muted">Exchange variant requested</dt>
                  <dd class="font-semibold">{{ replacement(r) }}</dd></div>
              }
              @if (r.rejectionReason) { <div class="sm:col-span-2"><dt class="text-xs text-muted">Rejection reason</dt><dd class="font-semibold text-red-700">{{ r.rejectionReason }}</dd></div> }
            </dl>
            <h3 class="mt-4 text-sm font-semibold">Evidence photos</h3>
            @if (r.evidence.length) {
              <div class="mt-2 flex flex-wrap gap-3">
                @for (src of r.evidence; track $index) { <a [href]="src" target="_blank" rel="noopener"><img [src]="src" alt="Photo uploaded by the customer" class="size-28 rounded-lg border border-line object-cover" /></a> }
              </div>
            } @else { <p class="mt-1 text-sm text-muted">The customer did not upload any photos.</p> }
          </section>

          <section class="admin-card">
            <h2 class="admin-card-title mb-3">Customer and order</h2>
            <dl class="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div><dt class="text-xs text-muted">Customer</dt><dd class="font-semibold">{{ r.customer?.name }}</dd></div>
              <div><dt class="text-xs text-muted">Email</dt><dd>{{ r.customer?.email }}</dd></div>
              <div><dt class="text-xs text-muted">Mobile</dt><dd>{{ r.customer?.mobile || '—' }}</dd></div>
              <div><dt class="text-xs text-muted">Order</dt><dd><a routerLink="/admin/orders" [queryParams]="{ q: r.order.id }" class="font-semibold text-primary underline">#{{ r.order.id }}</a> · {{ r.order.total | currency: 'INR' : 'symbol' : '1.0-0' }} · {{ r.order.payment }}</dd></div>
              <div><dt class="text-xs text-muted">Ordered</dt><dd>{{ r.order.placedAt | date: 'd MMM y' }}</dd></div>
              <div><dt class="text-xs text-muted">Delivered</dt><dd>{{ r.deliveredOn | date: 'd MMM y' }}</dd></div>
              <div><dt class="text-xs text-muted">Return deadline</dt><dd>{{ r.deadlineOn | date: 'd MMM y' }}</dd></div>
              <div><dt class="text-xs text-muted">Return eligibility</dt>
                <dd class="font-semibold" [class]="r.eligibilityAtRequest.withinWindow ? 'text-green-700' : 'text-red-700'">{{ r.eligibilityAtRequest.withinWindow ? 'Requested within the 5-day window' : 'Requested after the window' }}</dd></div>
              <div class="sm:col-span-2"><dt class="text-xs text-muted">Delivery address</dt><dd>{{ r.order.address.name }}, {{ r.order.address.line }}, @if (r.order.address.line2) { {{ r.order.address.line2 }}, }{{ r.order.address.city }}, {{ r.order.address.state }} {{ r.order.address.pincode }} · {{ r.order.address.phone }}</dd></div>
            </dl>
          </section>
        </div>

        <div class="grid content-start gap-4">
          <section class="admin-card" data-testid="return-logistics">
            <h2 class="admin-card-title mb-3">Courier &amp; warehouse</h2>
            <dl class="grid gap-y-3 text-sm">
              <div><dt class="text-xs text-muted">Return warehouse</dt><dd class="font-semibold" data-testid="detail-return-warehouse">{{ r.warehouse ? r.warehouse.name + ' (' + r.warehouse.city + ')' : 'Chosen when the courier is scheduled' }}</dd></div>
              <div><dt class="text-xs text-muted">Courier</dt>
                <dd class="font-semibold" data-testid="detail-courier">@if (r.courier; as c) { {{ c.partner }} · AWB {{ c.trackingNumber }}<span class="block text-xs font-normal text-muted">Pickup {{ c.pickupDate | date: 'EEE, d MMM y' }} · booked {{ c.scheduledAt | date: 'd MMM, h:mm a' }}</span> } @else { Not booked yet }</dd></div>
              <div><dt class="text-xs text-muted">Courier status</dt><dd class="font-semibold">{{ courierText(r) }}@if (r.pickedUpAt) { <span class="block text-xs font-normal text-muted">Picked up {{ r.pickedUpAt | date: 'd MMM y, h:mm a' }}</span> }@if (r.receivedAt) { <span class="block text-xs font-normal text-muted">Received {{ r.receivedAt | date: 'd MMM y, h:mm a' }}</span> }</dd></div>
              @if (r.type === 'return') {
                <div><dt class="text-xs text-muted">Refund status</dt><dd class="font-semibold" data-testid="detail-refund">{{ refundText(r) }}@if (r.refundInitiatedAt) { <span class="block text-xs font-normal text-muted">Initiated {{ r.refundInitiatedAt | date: 'd MMM y, h:mm a' }}</span> }@if (r.refundCompletedAt) { <span class="block text-xs font-normal text-muted">Completed {{ r.refundCompletedAt | date: 'd MMM y, h:mm a' }}</span> }</dd></div>
              }
            </dl>
          </section>

          <section class="admin-card">
            <h2 class="admin-card-title mb-3">Actions</h2>
            @if (r.nextStatuses.length && access.can('returns:edit')) {
              <div class="flex flex-wrap gap-2">
                @for (s of r.nextStatuses; track s) {
                  @if (allowed(s)) {
                  <button type="button" class="btn rounded-lg px-4 py-2 text-[13px] text-white" [class]="rejects(s) ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-secondary'" (click)="ask(s)" [attr.data-testid]="'act-' + s">{{ label(r, s) }}</button>
                  }
                }
              </div>
              <label class="form-label mt-4">Update request status
                <span class="mt-1 flex gap-2">
                  <select class="field" [(ngModel)]="picked" aria-label="New status">
                    <option value="">Choose a status</option>
                    @for (s of r.nextStatuses; track s) { @if (allowed(s)) { <option [value]="s">{{ s }}</option> } }
                  </select>
                  <button type="button" class="btn-cancel" [disabled]="!picked()" (click)="ask(picked())">Update</button>
                </span>
              </label>
              <p class="mt-3 text-xs text-muted">Each change is recorded with your name and the time, and the customer is notified. Steps cannot be skipped: a refund can only be initiated after the product is received at the warehouse.</p>
            } @else {
              <p class="text-sm text-muted">{{ r.nextStatuses.length ? 'Your role cannot change this request.' : 'This request is closed (' + r.status + '). No further actions are available.' }}</p>
            }
          </section>

          <section class="admin-card">
            <h2 class="admin-card-title mb-3">History</h2>
            <app-return-timeline [request]="r" />
            @if (customerEvents(r).length) {
              <h3 class="mt-1 text-xs font-semibold text-muted">Recorded by</h3>
              <ul class="mt-1 space-y-1 text-xs text-muted">
                @for (e of r.events; track $index) { <li>{{ e.status }} — {{ e.byName }} ({{ e.byRole }}), {{ e.at | date: 'd MMM y, h:mm a' }}</li> }
              </ul>
            }
          </section>
        </div>
      </div>

      @if (acting(); as action) { <app-return-action-dialog [request]="r" [action]="action" [warehouses]="choices()" (closed)="acting.set(null)" (done)="data.set($event)" /> }
    } @else {
      <p class="admin-card text-center text-muted">Loading…</p>
    }
  `,
})
export class AdminReturnDetailComponent {
  protected readonly access = inject(PermissionService);
  /** Refund steps and approvals each need their own permission. */
  protected allowed(status: string): boolean {
    if (/refund/i.test(status)) return this.access.can('refunds.process');
    return !/approved/i.test(status) || this.access.can('returns.approve');
  }
  private readonly store = inject(AdminReturnsStore);
  readonly id = input.required<string>();
  protected readonly choices = computed(() => (this.store.summary().warehouses ?? []).map((w) => ({ id: w.id, name: w.name, active: w.active })));
  protected readonly courierText = courierStatus;
  protected readonly refundText = refundStatus;

  protected readonly data = signal<AdminReturnDetail | null>(null);
  protected readonly failure = signal('');
  protected readonly acting = signal<ReturnAction | null>(null);
  protected readonly picked = signal('');
  protected readonly badge = returnBadge;
  protected readonly customerEvents = (r: AdminReturnDetail) => r.events ?? [];

  constructor() {
    effect(() => {
      const id = this.id();
      this.data.set(null);
      this.failure.set('');
      this.store.detail(id).then(
        (detail) => {
          if (id === this.id()) this.data.set(detail);
          void this.store.markReadFor(id);
        },
        (error) => this.failure.set(errorMessage(error)),
      );
    });
  }

  protected replacement(r: AdminReturnDetail): string {
    const parts = [r.exchange?.size ? `Size ${r.exchange.size}` : '', r.exchange?.color ?? ''].filter(Boolean);
    return parts.length ? parts.join(' · ') : 'Same product (no other variants exist)';
  }

  protected rejects = (status: string) => isRejected(status);

  /** Names the action the way an administrator thinks of it. */
  protected label(r: AdminReturnDetail, status: string): string {
    if (status === 'Return Approved') return 'Approve Return';
    if (status === 'Exchange Approved') return 'Approve Exchange';
    if (isRejected(status)) return r.type === 'exchange' ? 'Reject Exchange' : 'Reject Return';
    return actionLabel(r, status);
  }

  protected ask(status: string): void {
    if (!status) return;
    this.acting.set(status === 'Return Approved' || status === 'Exchange Approved' ? { kind: 'approve' } : isRejected(status) ? { kind: 'reject' } : { kind: 'status', status });
    this.picked.set('');
  }
}
