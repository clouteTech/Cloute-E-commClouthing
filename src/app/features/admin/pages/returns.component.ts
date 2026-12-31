import { PermissionService } from '../../../core/accounts/permission.service';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReturnPage, ReturnRequest } from '../../../core/models/return.model';
import { errorMessage } from '../../../core/utils/http-error';
import { courierStatus, isRejected, refundStatus, returnBadge } from '../../../core/utils/return-status';
import { ReturnAction, ReturnActionDialogComponent, actionLabel } from '../components/return-action-dialog.component';
import { ReturnSummary } from '../../../core/models/return.model';
import { PageHeaderComponent } from '../components/page-header.component';
import { AdminReturnsStore } from '../data/admin-returns.store';

const STATUSES = [
  'Return Requested', 'Return Approved', 'Return Rejected', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Refund Initiated', 'Refund Completed',
  'Exchange Requested', 'Exchange Approved', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed', 'Exchange Rejected',
];

/** /admin/returns — every customer's return, refund and exchange requests. */
@Component({
  selector: 'app-admin-returns',
  imports: [CurrencyPipe, DatePipe, FormsModule, PageHeaderComponent, ReturnActionDialogComponent, RouterLink],
  template: `
    <app-page-header eyebrow="Management" heading="Return & Refund Management" subtitle="Return, refund and exchange requests from customers. New requests appear here and in the bell menu." />

    <nav class="mb-4 flex flex-wrap gap-2" aria-label="Warehouse" data-testid="warehouse-tabs">
      @for (tab of tabs(); track tab.id) {
        <button type="button" class="rounded-full border px-4 py-2 text-[13px] font-semibold transition" [attr.aria-pressed]="warehouse() === tab.id"
          [class]="warehouse() === tab.id ? 'border-primary bg-primary text-white' : 'border-line bg-card hover:border-primary'" (click)="warehouse.set(tab.id); page.set(1)" [attr.data-testid]="'tab-' + (tab.id || 'all')">
          {{ tab.label }} <span class="ml-1 rounded-full px-2 py-0.5 text-[11px]" [class]="warehouse() === tab.id ? 'bg-white/20' : 'bg-section'">{{ tab.count }}</span>
        </button>
      }
    </nav>

    <section class="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7" aria-label="Summary" data-testid="return-cards">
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
          <option value="courier">With courier (scheduled or picked up)</option>
          @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
        </select>
        <label class="text-xs text-muted">From <input type="date" class="field !w-auto" [ngModel]="from()" (ngModelChange)="from.set($event); page.set(1)" /></label>
        <label class="text-xs text-muted">To <input type="date" class="field !w-auto" [ngModel]="to()" (ngModelChange)="to.set($event); page.set(1)" /></label>
        @if (filtered()) { <button type="button" class="btn-cancel" (click)="clear()">Clear</button> }
      </div>

      <div class="overflow-x-auto">
        <table class="admin-table min-w-[1120px]" data-testid="returns-table">
          <thead><tr>
            <th>Request / Order</th><th>Customer</th><th>Product</th><th>Type / Reason</th><th>Date</th><th>Status</th><th>Courier</th><th>Refund</th><th class="sticky right-0 bg-section text-right shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]">Action</th>
          </tr></thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr [class.bg-amber-50]="isNew(r)" [attr.data-testid]="'return-' + r.id">
                <td><span class="block font-semibold">{{ r.id }}</span><span class="block text-xs text-muted">Order #{{ r.orderId }}</span>
                  <span class="mt-0.5 block text-[11px] font-semibold text-primary" data-testid="row-warehouse">{{ r.warehouse?.name ?? 'No warehouse yet' }}</span></td>
                <td><span class="block font-medium">{{ r.customer?.name }}</span><span class="block text-xs text-muted">{{ r.customer?.email }}</span></td>
                <td><span class="flex items-center gap-2"><img [src]="r.product.image" [alt]="r.product.name" class="size-10 shrink-0 rounded-md bg-white object-contain" /><span class="max-w-28 truncate">{{ r.product.name }}</span></span></td>
                <td class="max-w-36">{{ r.type === 'exchange' ? 'Exchange' : 'Return' }}@if (r.type === 'return') { · {{ r.refundAmount | currency: 'INR' : 'symbol' : '1.0-0' }} }<span class="block text-xs text-muted">{{ r.reason }}</span></td>
                <td class="whitespace-nowrap">{{ r.createdAt | date: 'd MMM y' }}</td>
                <td><span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="badge(r.status)" data-testid="row-status">{{ r.status }}</span></td>
                <td class="text-xs" data-testid="row-courier"><span class="font-medium">{{ courier(r) }}</span>@if (r.courier; as c) { <span class="block text-muted">{{ c.partner }} · {{ c.trackingNumber }}</span> }</td>
                <td class="text-xs font-medium" data-testid="row-refund">{{ refund(r) }}</td>
                <td class="sticky right-0 whitespace-nowrap bg-white text-right shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]" [class.!bg-amber-50]="isNew(r)"><span class="inline-flex flex-col items-end gap-1">
                  <a [routerLink]="[r.id]" class="btn-cancel !px-3 !py-1.5">View</a>
                  @if (canDecide(r) && access.can('returns:edit') && access.can('returns.approve')) {
                    <button type="button" class="btn-cancel !px-3 !py-1.5 !text-green-700" (click)="ask(r, { kind: 'approve' })" data-testid="row-approve">Approve</button>
                    <button type="button" class="btn-cancel !px-3 !py-1.5 !text-red-700" (click)="ask(r, { kind: 'reject' })" data-testid="row-reject">Reject</button>
                  } @else if (nextStep(r); as step) {
                    <button type="button" class="btn-cancel !px-3 !py-1.5 !text-primary" (click)="ask(r, { kind: 'status', status: step })" [attr.data-testid]="'row-next'">{{ label(r, step) }}</button>
                  }
                </span></td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="py-8 text-center text-muted">{{ loading() ? 'Loading requests…' : error() || (filtered() ? 'No requests match these filters.' : 'No return requests yet. A request appears here when a customer opens a Delivered order in My Orders and chooses Return or Exchange.') }}</td></tr>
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
      <app-return-action-dialog [request]="a.request" [action]="a.action" [warehouses]="choices()" (closed)="acting.set(null)" (done)="onDone()" />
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
  /** Warehouse tab: a warehouse id, 'none' (no warehouse yet), or '' for all. */
  protected readonly warehouse = signal('');
  /** Cards for the selected warehouse. */
  protected readonly local = signal<ReturnSummary | null>(null);
  protected readonly courier = courierStatus;
  protected readonly refund = refundStatus;
  protected readonly label = actionLabel;
  protected readonly result = signal<ReturnPage>({ items: [], total: 0, page: 1, pageSize: 10 });
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly acting = signal<{ request: ReturnRequest; action: ReturnAction } | null>(null);
  protected readonly badge = returnBadge;

  protected readonly rows = computed(() => this.result().items);
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.result().total / this.result().pageSize)));
  protected readonly filtered = computed(() => !!(this.q() || this.type() || this.status() || this.from() || this.to()));
  protected readonly tabs = computed(() => {
    const all = this.store.summary();
    const tabs = [{ id: '', label: 'All warehouses', count: all.total }];
    for (const w of all.warehouses ?? []) tabs.push({ id: w.id, label: w.name, count: w.total });
    if (all.unassigned) tabs.push({ id: 'none', label: 'No warehouse yet', count: all.unassigned });
    return tabs;
  });
  protected readonly choices = computed(() => (this.store.summary().warehouses ?? []).map((w) => ({ id: w.id, name: w.name, active: w.active })));
  protected readonly cards = computed(() => {
    const s = this.local() ?? this.store.summary();
    return [
      { label: 'Total Return Requests', value: s.total, type: '', status: '' },
      { label: 'Pending Requests', value: s.pending, type: '', status: 'pending' },
      { label: 'Approved Requests', value: s.approved, type: '', status: 'approved' },
      { label: 'Rejected Requests', value: s.rejected, type: '', status: 'rejected' },
      { label: 'Refund Processing', value: s.refundProcessing, type: '', status: 'Refund Initiated' },
      { label: 'Completed Returns', value: s.completed, type: '', status: 'completed' },
      { label: 'Exchange Requests', value: s.exchanges, type: 'exchange', status: '' },
    ];
  });

  constructor() {
    effect(() => {
      const query = { q: this.q().trim(), type: this.type(), status: this.status(), from: this.from(), to: this.to(), page: this.page(), warehouse: this.warehouse() };
      this.store.version(); // refetch when a request arrives or changes
      untracked(() => {
        void this.load(query);
        void this.store.summaryFor(query.warehouse).then((s) => this.local.set(s), () => this.local.set(null));
      });
    });
  }

  private seen = Date.now() - 60_000;
  protected isNew(r: ReturnRequest): boolean {
    return Date.parse(r.createdAt) > this.seen && ['Return Requested', 'Exchange Requested'].includes(r.status);
  }

  /** The step after this one, when this administrator may take it (rejection is offered on View). */
  protected nextStep(r: ReturnRequest): string | null {
    const step = r.nextStatuses.find((s) => !isRejected(s));
    if (!step || !this.access.can('returns:edit')) return null;
    if (/refund/i.test(step)) return this.access.can('refunds.process') ? step : null;
    return !/approved/i.test(step) || this.access.can('returns.approve') ? step : null;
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
