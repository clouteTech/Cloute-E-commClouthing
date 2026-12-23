import { PermissionService } from '../../../core/accounts/permission.service';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReturnPage, ReturnRequest } from '../../../core/models/return.model';
import { errorMessage } from '../../../core/utils/http-error';
import { returnBadge } from '../../../core/utils/return-status';
import { ReturnAction, ReturnActionDialogComponent } from '../components/return-action-dialog.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminReturnsStore } from '../data/admin-returns.store';

const STATUSES = [
  'Refund Requested', 'Return Approved', 'Product Pickup Scheduled', 'Product Received', 'Refund Processing', 'Refund Completed', 'Refund Rejected',
  'Exchange Requested', 'Exchange Approved', 'Pickup Scheduled', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed', 'Exchange Rejected',
];

/** /admin/returns — every customer's return, refund and exchange requests. */
@Component({
  selector: 'app-admin-returns',
  imports: [CurrencyPipe, DatePipe, FormsModule, PageHeaderComponent, ReturnActionDialogComponent, RouterLink],
  template: `
    <app-page-header eyebrow="Management" heading="Return & Refund Management" subtitle="Return, refund and exchange requests from customers. New requests appear here and in the bell menu." />

    <section class="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7" aria-label="Summary">
      @for (card of cards(); track card.label) {
        <button type="button" class="admin-card !p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md" (click)="applyCard(card)" [attr.aria-label]="card.label + ': ' + card.value">
          <span class="block text-xs text-muted">{{ card.label }}</span>
          <span class="mt-1 block text-2xl font-bold" [class.text-amber-700]="card.label === 'Pending Requests' && card.value > 0">{{ card.value }}</span>
        </button>
      }
    </section>

    <section class="admin-card">
      <div class="mb-3 flex flex-wrap items-end gap-2">
        <input type="search" class="field !w-64" placeholder="Search order ID, customer, request ID" aria-label="Search requests" [ngModel]="q()" (ngModelChange)="q.set($event); page.set(1)" />
        <select class="field !w-auto" aria-label="Filter by request type" [ngModel]="type()" (ngModelChange)="type.set($event); page.set(1)">
          <option value="">All types</option><option value="return">Return</option><option value="refund">Refund</option><option value="exchange">Exchange</option>
        </select>
        <select class="field !w-auto" aria-label="Filter by status" [ngModel]="status()" (ngModelChange)="status.set($event); page.set(1)">
          <option value="">All statuses</option>
          <option value="pending">Pending (awaiting review)</option>
          @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
        </select>
        <label class="text-xs text-muted">From <input type="date" class="field !w-auto" [ngModel]="from()" (ngModelChange)="from.set($event); page.set(1)" /></label>
        <label class="text-xs text-muted">To <input type="date" class="field !w-auto" [ngModel]="to()" (ngModelChange)="to.set($event); page.set(1)" /></label>
        @if (filtered()) { <button type="button" class="btn-cancel" (click)="clear()">Clear</button> }
      </div>

      <div class="overflow-x-auto">
        <table class="admin-table min-w-[880px]">
          <thead><tr>
            <th>Request / Order</th><th>Customer</th><th>Product</th><th>Type</th><th>Reason</th><th>Date</th><th>Status</th><th class="text-right">Action</th>
          </tr></thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr [class.bg-amber-50]="isNew(r)">
                <td><span class="block font-semibold">{{ r.id }}</span><span class="block text-xs text-muted">Order #{{ r.orderId }}</span></td>
                <td><span class="block font-medium">{{ r.customer?.name }}</span><span class="block text-xs text-muted">{{ r.customer?.email }}</span></td>
                <td><span class="flex items-center gap-2"><img [src]="r.product.image" [alt]="r.product.name" class="size-10 shrink-0 rounded-md bg-white object-contain" /><span class="max-w-28 truncate">{{ r.product.name }}</span></span></td>
                <td>{{ r.type === 'exchange' ? 'Exchange' : 'Return' }}@if (r.type === 'return') { <span class="block text-xs text-muted">{{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }}</span> }</td>
                <td class="max-w-32">{{ r.reason }}</td>
                <td class="whitespace-nowrap">{{ r.createdAt | date: 'd MMM y' }}</td>
                <td><span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="badge(r.status)">{{ r.status }}</span></td>
                <td class="whitespace-nowrap text-right"><span class="inline-flex flex-wrap justify-end gap-1">
                  <a [routerLink]="[r.id]" class="btn-cancel !px-3 !py-1.5">View</a>
                  @if (canDecide(r) && access.can('returns:edit') && access.can('returns.approve')) {
                    <button type="button" class="btn-cancel !px-3 !py-1.5 !text-green-700" (click)="ask(r, { kind: 'approve' })">Approve</button>
                    <button type="button" class="btn-cancel !px-3 !py-1.5 !text-red-700" (click)="ask(r, { kind: 'reject' })">Reject</button>
                  }
                </span></td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="py-8 text-center text-muted">{{ loading() ? 'Loading requests…' : error() || (filtered() ? 'No requests match these filters.' : 'No return requests yet.') }}</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted">
        <span>{{ result().total }} request{{ result().total === 1 ? '' : 's' }} · page {{ result().page }} of {{ pageCount() }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="result().page <= 1" (click)="page.set(result().page - 1)">Previous</button>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="result().page >= pageCount()" (click)="page.set(result().page + 1)">Next</button>
        </span>
      </div>
    </section>

    @if (acting(); as a) {
      <app-return-action-dialog [request]="a.request" [action]="a.action" (closed)="acting.set(null)" (done)="onDone()" />
    }
  `,
})
export class AdminReturnsComponent {
  protected readonly access = inject(PermissionService);
  protected readonly store = inject(AdminReturnsStore);
  protected readonly statuses = STATUSES;
  protected readonly q = signal('');
  protected readonly type = signal('');
  protected readonly status = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly page = signal(1);
  protected readonly result = signal<ReturnPage>({ items: [], total: 0, page: 1, pageSize: 10 });
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly acting = signal<{ request: ReturnRequest; action: ReturnAction } | null>(null);
  protected readonly badge = returnBadge;

  protected readonly rows = computed(() => this.result().items);
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.result().total / this.result().pageSize)));
  protected readonly filtered = computed(() => !!(this.q() || this.type() || this.status() || this.from() || this.to()));
  protected readonly cards = computed(() => {
    const s = this.store.summary();
    return [
      { label: 'Total Return Requests', value: s.total, type: '', status: '' },
      { label: 'Pending Requests', value: s.pending, type: '', status: 'pending' },
      { label: 'Approved Requests', value: s.approved, type: '', status: 'approved' },
      { label: 'Rejected Requests', value: s.rejected, type: '', status: 'rejected' },
      { label: 'Refund Processing', value: s.refundProcessing, type: '', status: 'Refund Processing' },
      { label: 'Completed Returns', value: s.completed, type: '', status: 'completed' },
      { label: 'Exchange Requests', value: s.exchanges, type: 'exchange', status: '' },
    ];
  });

  constructor() {
    effect(() => {
      const query = { q: this.q().trim(), type: this.type(), status: this.status(), from: this.from(), to: this.to(), page: this.page() };
      this.store.version(); // refetch when a request arrives or changes
      untracked(() => void this.load(query));
    });
  }

  private seen = Date.now() - 60_000;
  protected isNew(r: ReturnRequest): boolean {
    return Date.parse(r.createdAt) > this.seen && ['Refund Requested', 'Exchange Requested'].includes(r.status);
  }

  protected canDecide(r: ReturnRequest): boolean {
    return r.nextStatuses.some((s) => s.endsWith('Approved')) && r.nextStatuses.some((s) => s.endsWith('Rejected'));
  }

  protected applyCard(card: { type: string; status: string }): void {
    this.q.set(''); this.from.set(''); this.to.set('');
    this.type.set(card.type);
    this.status.set(card.status);
    this.page.set(1);
  }

  protected clear(): void {
    this.q.set(''); this.type.set(''); this.status.set(''); this.from.set(''); this.to.set(''); this.page.set(1);
  }

  protected ask(request: ReturnRequest, action: ReturnAction): void {
    this.acting.set({ request, action });
  }

  protected onDone(): void {
    this.acting.set(null);
  }

  private async load(query: Parameters<AdminReturnsStore['list']>[0]): Promise<void> {
    try {
      const result = await this.store.list(query);
      this.result.set(result);
      if (result.page !== this.page()) this.page.set(result.page);
      this.error.set('');
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
