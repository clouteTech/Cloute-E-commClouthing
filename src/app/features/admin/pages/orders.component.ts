import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { LucideBan, LucideEye, LucidePencil } from '@lucide/angular';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { PermissionService } from '../../../core/accounts/permission.service';
import {
  BULK_STATUSES, CANCEL_REASONS, DELIVERY_STATUSES, DeliveryRecord, DeliveryStatus, canMoveTo, deliveryRecords, nextStage,
  saveDeliveries, transitionError, withStatus,
} from '../../../core/delivery/delivery-status';
import { ORDERS_PER_DAY, SAMPLE_DAYS, isSampleOrder, resetSampleOrders, sampleOrders, samplePaymentResult } from '../../../core/delivery/sample-orders';
import { Order } from '../../../core/models/order.model';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { DELIVERY_BADGES, deliveryOf } from '../../../core/utils/order-status';
import { ModalComponent } from '../../../shared/components/modal/modal.component';
import { toKey } from '../analytics/date.utils';
import { OrderDetailComponent } from '../components/order-detail.component';
import { PageHeaderComponent } from '../components/page-header.component';
import { RupeesPipe } from '../components/rupees.pipe';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { paymentStatus } from './payments.component';

const PAGE_SIZES = [50, 100] as const;
type OrderPayment = 'Paid' | 'Pending' | 'Refunded' | 'Failed' | 'Cancelled';
const PAYMENT_BADGES: Record<OrderPayment, string> = {
  Paid: 'bg-green-50 text-green-800', Pending: 'bg-amber-50 text-amber-800', Refunded: 'bg-blue-50 text-blue-700',
  Failed: 'bg-red-50 text-red-700', Cancelled: 'bg-slate-100 text-slate-700',
};

interface Row {
  order: Order;
  day: string;
  product: string;
  quantity: number;
  customer: string;
  email: string;
  /** One line: street, city, state and pincode. */
  address: string;
  record: DeliveryRecord;
  payment: OrderPayment;
  sample: boolean;
}

interface BulkResult {
  status: DeliveryStatus;
  updated: number;
  failures: { reason: string; count: number }[];
}

/** Sample orders: the gateway result, refunded or closed when the order is cancelled. Real orders follow the Payments page. */
function paymentOf(order: Order, status: DeliveryStatus): OrderPayment {
  const result = samplePaymentResult(order.id);
  if (!result) return paymentStatus(order);
  if (status !== 'Cancelled') return result;
  return result === 'Paid' ? 'Refunded' : result === 'Pending' ? 'Cancelled' : 'Failed';
}

/**
 * Order Management: every customer order plus about 1,000 sample orders a day, with delivery status updates,
 * cancellation and bulk updates. Frontend only: changes are saved in localStorage (core/delivery/delivery-status.ts),
 * where the customer's Track Order reads them.
 */
@Component({
  selector: 'app-admin-orders',
  imports: [DatePipe, DecimalPipe, NgTemplateOutlet, LucideBan, LucideEye, LucidePencil, ModalComponent, OrderDetailComponent, PageHeaderComponent, RupeesPipe],
  template: `
    <app-page-header heading="Order Management" [subtitle]="'Customer orders and about ' + (perDay | number) + ' sample orders a day for the last ' + days + ' days. Status changes are saved in this browser and shown to the customer in Track Order.'">
      <button type="button" class="btn-cancel" (click)="confirmingReset.set(true)">Reset sample orders</button>
    </app-page-header>

    <section class="admin-card @container">
      <div class="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Orders by delivery status">
        <button type="button" class="rounded-full border px-3 py-1 text-xs font-semibold" [class]="!filter() ? 'border-primary bg-primary text-white' : 'border-line hover:bg-section'" (click)="filter.set('')">
          All <span class="font-normal">{{ statusCounts().all | number }}</span>
        </button>
        @for (name of statuses; track name) {
          <button type="button" class="rounded-full border px-3 py-1 text-xs font-semibold" [class]="filter() === name ? 'border-primary bg-primary text-white' : 'border-line hover:bg-section'" (click)="filter.set(name)" [attr.data-testid]="'count-' + name">
            {{ name }} <span class="font-normal">{{ statusCounts()[name] | number }}</span>
          </button>
        }
      </div>

      <div class="mb-3 grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
        <label class="col-span-2 grid gap-1 text-xs font-semibold">Search
          <input #box type="search" class="field !w-full sm:!w-64" placeholder="Order ID, customer or email" [value]="term()" (input)="term.set(box.value)" data-testid="orders-search" />
        </label>
        <label class="col-span-2 grid gap-1 text-xs font-semibold sm:col-span-1">Order date
          <input #day type="date" class="field !w-full sm:!w-auto" [value]="date()" [max]="today" (change)="date.set(day.value)" data-testid="orders-date" />
        </label>
        <label class="grid gap-1 text-xs font-semibold">Delivery status
          <select #pick class="field !w-full sm:!w-auto" (change)="filter.set(pick.value)" data-testid="orders-status-filter">
            <option value="" [selected]="!filter()">All statuses</option>
            @for (name of statuses; track name) { <option [value]="name" [selected]="filter() === name">{{ name }}</option> }
          </select>
        </label>
        <label class="grid gap-1 text-xs font-semibold">Orders
          <select #src class="field !w-full sm:!w-auto" (change)="source.set(src.value)">
            <option value="" [selected]="!source()">All orders</option>
            <option value="customer" [selected]="source() === 'customer'">Customer orders</option>
            <option value="sample" [selected]="source() === 'sample'">Sample orders</option>
          </select>
        </label>
        @if (term() || date() || filter() || source()) {
          <button type="button" class="btn-cancel col-span-2 sm:col-span-1" (click)="clearFilters()">Clear filters</button>
        }
      </div>

      @if (canEdit()) {
        <div class="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-section px-3 py-2.5 text-[13px]" data-testid="bulk-bar">
          <span class="font-semibold" data-testid="selected-count">{{ selected().size | number }} {{ selected().size === 1 ? 'order' : 'orders' }} selected</span>
          @if (rows().length > selected().size && !allMatchingSelected()) {
            <button type="button" class="font-semibold text-primary hover:underline" (click)="selectAllMatching()" data-testid="select-all-matching">Select all {{ rows().length | number }} matching orders</button>
          }
          @if (selected().size) { <button type="button" class="font-semibold text-muted hover:underline" (click)="clearSelection()">Clear selection</button> }
          <span class="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
            <label class="sr-only" for="bulk-status">Bulk update status</label>
            <select id="bulk-status" #bulk class="field min-w-0 flex-1 !py-2 sm:!w-auto sm:flex-none" (change)="bulkStatus.set($any(bulk.value))" data-testid="bulk-status">
              <option value="" [selected]="!bulkStatus()">Set status…</option>
              @for (name of bulkStatuses; track name) { <option [value]="name" [selected]="bulkStatus() === name">{{ name }}</option> }
            </select>
            <button type="button" class="btn-primary !py-2 disabled:opacity-50" [disabled]="!selected().size || !bulkStatus()" (click)="confirmingBulk.set(true)" data-testid="bulk-update">Update Status</button>
          </span>
        </div>
      }

      @if (bulkResult(); as result) {
        <div class="mb-3 grid gap-2 text-[13px]" aria-live="polite" data-testid="bulk-result">
          @if (result.updated) {
            <p class="flex items-start justify-between gap-3 rounded-lg bg-green-50 px-3 py-2 text-green-800" data-testid="bulk-success">
              <span><strong>{{ result.updated | number }}</strong> {{ result.updated === 1 ? 'order' : 'orders' }} updated to {{ result.status }}.</span>
              <button type="button" class="font-semibold" aria-label="Dismiss" (click)="bulkResult.set(null)">×</button>
            </p>
          }
          @if (failedCount(); as failed) {
            <div class="rounded-lg bg-red-50 px-3 py-2 text-red-800" data-testid="bulk-failure">
              <p><strong>{{ failed | number }}</strong> {{ failed === 1 ? 'order was' : 'orders were' }} not updated:</p>
              <ul class="mt-1 list-disc pl-5">
                @for (failure of result.failures; track failure.reason) { <li>{{ failure.count | number }} × {{ failure.reason }}</li> }
              </ul>
            </div>
          }
        </div>
      }

      <div class="hidden overflow-x-auto @min-[960px]:block">
        <table class="admin-table min-w-[1120px]" data-testid="orders-table">
          <thead>
            <tr>
              @if (canEdit()) {
                <th class="w-8"><input type="checkbox" class="size-4 accent-[var(--primary)]" aria-label="Select all orders on this page" [checked]="pageAllSelected()" [indeterminate]="pageSomeSelected()" (change)="togglePage()" data-testid="select-page" /></th>
              }
              <th>Order ID</th><th>Customer</th><th>Order Date</th><th>Product Name</th><th class="text-right">Qty</th><th>Delivery Address</th>
              <th class="text-right">Total Amount</th><th>Payment Status</th><th>Delivery Status</th><th class="sticky right-0 text-right shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (row of pageRows(); track row.order.id) {
              <tr [class]="selected().has(row.order.id) ? 'bg-primary/5' : ''" [attr.data-order]="row.order.id">
                @if (canEdit()) {
                  <td><input type="checkbox" class="size-4 accent-[var(--primary)]" [attr.aria-label]="'Select order ' + row.order.id" [checked]="selected().has(row.order.id)" (change)="toggle(row.order.id)" /></td>
                }
                <td class="whitespace-nowrap font-semibold">
                  #{{ row.order.id }}
                  @if (!row.sample) { <span class="block w-fit rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">Customer order</span> }
                </td>
                <td class="max-w-[190px]">
                  <span class="block truncate font-medium" data-testid="row-customer">{{ row.customer }}</span>
                  <span class="block truncate text-[11px] text-muted" data-testid="row-email" [title]="row.email">{{ row.email || '—' }}</span>
                </td>
                <td class="whitespace-nowrap">{{ row.order.placedAt | date: 'dd MMM yyyy' }}<span class="block text-[11px] text-muted">{{ row.order.placedAt | date: 'h:mm a' }}</span></td>
                <td class="max-w-[140px] truncate" [title]="row.product">{{ row.product }}</td>
                <td class="text-right">{{ row.quantity }}</td>
                <td class="max-w-[180px] text-[12px]" data-testid="row-address" [title]="row.address"><span class="line-clamp-2">{{ row.address }}</span>@if (row.order.delivery?.warehouseName; as wh) { <span class="mt-0.5 block text-[11px] text-muted" data-testid="row-warehouse">From {{ wh }}</span> }</td>
                <td class="text-right">{{ row.order.summary.total | rupees }}</td>
                <td><span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="paymentBadges[row.payment]">{{ row.payment }}</span></td>
                <td class="whitespace-nowrap">
                  <ng-container *ngTemplateOutlet="statusControl; context: { $implicit: row }" />
                  <span class="mt-0.5 block text-[11px] text-muted" title="Last status update">{{ row.record.updatedAt | date: 'd MMM, h:mm a' }}</span>
                </td>
                <td class="sticky right-0 whitespace-nowrap bg-card text-right shadow-[-6px_0_6px_-6px_rgb(0_0_0/0.15)]">
                  <ng-container *ngTemplateOutlet="actions; context: { $implicit: row }" />
                </td>
              </tr>
            } @empty {
              <tr><td [attr.colspan]="canEdit() ? 11 : 10" class="py-8 text-center text-muted">No orders match.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Tablets and phones: one card per order, with the same selection, status and actions as the table. -->
      <ul class="grid gap-3 sm:grid-cols-2 @min-[960px]:hidden" data-testid="orders-cards">
        @if (canEdit() && pageRows().length) {
          <li class="sm:col-span-2">
            <label class="inline-flex items-center gap-2 text-[13px] font-semibold">
              <input type="checkbox" class="size-4 accent-[var(--primary)]" [checked]="pageAllSelected()" [indeterminate]="pageSomeSelected()" (change)="togglePage()" />
              Select all on this page
            </label>
          </li>
        }
        @for (row of pageRows(); track row.order.id) {
          <li class="min-w-0 rounded-xl border p-3 text-[13px]" [class]="selected().has(row.order.id) ? 'border-primary bg-primary/5' : 'border-line'" [attr.data-card]="row.order.id">
            <div class="flex items-start gap-2.5">
              @if (canEdit()) {
                <input type="checkbox" class="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" [attr.aria-label]="'Select order ' + row.order.id" [checked]="selected().has(row.order.id)" (change)="toggle(row.order.id)" />
              }
              <div class="min-w-0 flex-1">
                <p class="font-semibold">#{{ row.order.id }}
                  @if (!row.sample) { <span class="ml-1 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">Customer order</span> }
                </p>
                <p class="text-[12px] text-muted">{{ row.order.placedAt | date: 'dd MMM yyyy, h:mm a' }}</p>
              </div>
              <span class="shrink-0 rounded-md px-2 py-1 text-xs font-semibold" [class]="paymentBadges[row.payment]">{{ row.payment }}</span>
            </div>
            <p class="mt-2 font-semibold">{{ row.customer }}@if (row.email) { <span class="font-normal text-muted"> · {{ row.email }}</span> }</p>
            <p class="truncate text-[12px] text-muted" [title]="row.address">{{ row.address }}</p>
            <p class="flex justify-between gap-3 text-muted"><span class="truncate" [title]="row.product">{{ row.product }} × {{ row.quantity }}</span><span class="shrink-0 font-bold text-ink">{{ row.order.summary.total | rupees }}</span></p>
            <div class="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3">
              <div>
                <ng-container *ngTemplateOutlet="statusControl; context: { $implicit: row }" />
                <span class="mt-0.5 block text-[11px] text-muted">Updated {{ row.record.updatedAt | date: 'd MMM, h:mm a' }}</span>
              </div>
              <ng-container *ngTemplateOutlet="actions; context: { $implicit: row }" />
            </div>
          </li>
        } @empty {
          <li class="py-8 text-center text-muted sm:col-span-2">No orders match.</li>
        }
      </ul>

      <ng-template #statusControl let-item>
        @let row = asRow(item);
        @if (canEdit() && nextOf(row.record.status)) {
                    <select class="rounded-md border-0 px-2 py-1 text-xs font-semibold focus:outline-2 focus:outline-primary" [class]="badges[row.record.status]" [attr.aria-label]="'Delivery status of order ' + row.order.id" (change)="pickStatus(row, $event)" data-testid="row-status">
                      @for (name of statuses; track name) {
                        <option [value]="name" [selected]="name === row.record.status" [disabled]="name !== row.record.status && !canMove(row.record.status, name) || (name === 'Cancelled' && !canCancel())">{{ name }}</option>
                      }
                    </select>
                  } @else {
                    <span class="inline-block rounded-md px-2 py-1 text-xs font-semibold" [class]="badges[row.record.status]" data-testid="row-status-final">{{ row.record.status }}</span>
                  }
      </ng-template>
      <ng-template #actions let-item>
        @let row = asRow(item);
                  <span class="inline-flex gap-1">
                    <button type="button" class="grid size-8 place-items-center rounded-lg border border-line hover:bg-section" title="View" [attr.aria-label]="'View order ' + row.order.id" (click)="viewing.set(row.order)" data-testid="row-view"><svg lucideEye [size]="15"></svg></button>
                    @if (canEdit()) {
                      <button type="button" class="grid size-8 place-items-center rounded-lg border border-line hover:bg-section disabled:opacity-35" title="Edit status" [disabled]="!nextOf(row.record.status)" [attr.aria-label]="'Edit status of order ' + row.order.id" (click)="openEdit(row)" data-testid="row-edit"><svg lucidePencil [size]="15"></svg></button>
                    }
                    @if (canCancel()) {
                      <button type="button" class="grid size-8 place-items-center rounded-lg border border-line text-red-700 hover:bg-red-50 disabled:opacity-35" title="Cancel order" [disabled]="!canMove(row.record.status, 'Cancelled')" [attr.aria-label]="'Cancel order ' + row.order.id" (click)="openCancel(row)" data-testid="row-cancel"><svg lucideBan [size]="15"></svg></button>
                    }
                  </span>
      </ng-template>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
        <span data-testid="orders-summary">{{ rows().length | number }} {{ rows().length === 1 ? 'order' : 'orders' }} · page {{ current() }} of {{ pageCount() }}</span>
        <span class="flex flex-wrap items-center gap-2">
          <label class="flex items-center gap-2">Per page
            <select #size class="field !w-auto !py-1.5" (change)="pageSize.set(+size.value)" data-testid="page-size">
              @for (n of pageSizes; track n) { <option [value]="n" [selected]="pageSize() === n">{{ n }}</option> }
            </select>
          </label>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === 1" (click)="page.set(current() - 1)">Previous</button>
          <button type="button" class="btn-cancel disabled:opacity-40" [disabled]="current() === pageCount()" (click)="page.set(current() + 1)" data-testid="next-page">Next</button>
        </span>
      </div>
    </section>

    @if (viewing(); as order) {
      <app-order-detail [order]="order" (changed)="viewing.set($event)" (closed)="viewing.set(null)" />
    }

    @if (editing(); as row) {
      <app-modal [heading]="'Update status · ' + row.order.id" (closed)="editing.set(null)">
        <form class="grid gap-3 text-sm" (submit)="saveEdit($event, row, editStatus.value, editNote.value)">
          <p>Current status: <span class="rounded-md px-2 py-1 text-xs font-semibold" [class]="badges[row.record.status]">{{ row.record.status }}</span></p>
          <label class="font-semibold">New status
            <select #editStatus class="field mt-1" data-testid="edit-status">
              @for (name of statuses; track name) {
                @if (name !== 'Cancelled') {
                  <option [value]="name" [selected]="name === nextOf(row.record.status)" [disabled]="!canMove(row.record.status, name)">{{ name }}</option>
                }
              }
            </select>
          </label>
          <label class="font-semibold">Note (optional)
            <input #editNote class="field mt-1" maxlength="160" placeholder="For example: handed to courier" />
          </label>
          <p class="text-xs text-muted">Orders move forward and may skip stages, never back. Delivered is final. Use Cancel to cancel an order before it is delivered.</p>
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-cancel" (click)="editing.set(null)">Close</button>
            <button type="submit" class="btn-primary" data-testid="edit-save">Save status</button>
          </div>
        </form>
      </app-modal>
    }

    @if (cancelling(); as row) {
      <app-modal [heading]="'Cancel order ' + row.order.id + '?'" (closed)="cancelling.set(null)">
        <form class="grid gap-3 text-sm" novalidate (submit)="confirmCancel($event, row)">
          <p class="text-muted">{{ row.customer }} · {{ row.product }} · {{ row.order.summary.total | rupees }}. The customer sees the cancellation and its reason in Track Order. This cannot be undone.</p>
          <label class="font-semibold">Cancellation reason
            <select #reason class="field mt-1" (change)="cancelReason.set(reason.value); cancelError.set('')" data-testid="cancel-reason" required>
              <option value="" [selected]="!cancelReason()">Choose a reason</option>
              @for (r of cancelReasons; track r) { <option [value]="r" [selected]="cancelReason() === r">{{ r }}</option> }
            </select>
          </label>
          <label class="font-semibold">Details {{ cancelReason() === 'Other' ? '' : '(optional)' }}
            <textarea #details class="field mt-1" rows="2" maxlength="200" (input)="cancelDetails.set(details.value); cancelError.set('')" data-testid="cancel-details"></textarea>
          </label>
          @if (cancelError()) { <p class="field-error" role="alert">{{ cancelError() }}</p> }
          <div class="flex justify-end gap-2">
            <button type="button" class="btn-cancel" (click)="cancelling.set(null)">Keep order</button>
            <button type="submit" class="btn bg-red-700 text-white hover:bg-red-800" data-testid="cancel-confirm">Cancel order</button>
          </div>
        </form>
      </app-modal>
    }

    @if (confirmingBulk()) {
      <app-modal heading="Update selected orders?" (closed)="confirmingBulk.set(false)">
        <div class="text-sm">
          <p>Change the delivery status of <strong>{{ selected().size | number }}</strong> selected {{ selected().size === 1 ? 'order' : 'orders' }} to <strong>{{ bulkStatus() }}</strong>?</p>
          <ul class="mt-3 grid gap-1 rounded-lg bg-section p-3" data-testid="bulk-preview">
            <li><strong>{{ bulkPreview().eligible | number }}</strong> will be updated</li>
            @if (bulkPreview().skipped) {
              <li class="text-red-700"><strong>{{ bulkPreview().skipped | number }}</strong> will be skipped (cancelled, delivered, or already at or past {{ bulkStatus() }})</li>
            }
          </ul>
          <div class="mt-5 flex justify-end gap-2">
            <button type="button" class="btn-cancel" (click)="confirmingBulk.set(false)">Go back</button>
            <button type="button" class="btn-primary" (click)="applyBulk()" data-testid="bulk-confirm">Update {{ bulkPreview().eligible | number }} {{ bulkPreview().eligible === 1 ? 'order' : 'orders' }}</button>
          </div>
        </div>
      </app-modal>
    }

    @if (confirmingReset()) {
      <app-modal heading="Reset sample orders?" (closed)="confirmingReset.set(false)">
        <p class="text-sm text-muted">Builds a new set of about {{ perDay | number }} orders a day for the last {{ days }} days, dated up to today, and forgets every status change made to the old sample orders. Customer orders are not changed.</p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn-cancel" (click)="confirmingReset.set(false)">Keep them</button>
          <button type="button" class="btn-primary" (click)="reset()">Reset</button>
        </div>
      </app-modal>
    }
  `,
})
export class AdminOrdersComponent {
  /** Optional ?q= and ?status= from links elsewhere in the console. */
  readonly q = input<string>();
  readonly status = input<string>();

  private readonly store = inject(AdminOrdersStore);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly access = inject(PermissionService);

  protected readonly statuses = DELIVERY_STATUSES;
  protected readonly bulkStatuses = BULK_STATUSES;
  protected readonly cancelReasons = CANCEL_REASONS;
  protected readonly badges = DELIVERY_BADGES;
  protected readonly paymentBadges = PAYMENT_BADGES;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly perDay = ORDERS_PER_DAY;
  protected readonly days = SAMPLE_DAYS;
  protected readonly today = toKey(new Date());
  protected readonly canMove = canMoveTo;
  protected readonly nextOf = nextStage;

  protected readonly canEdit = computed(() => this.access.can('orders:edit'));
  protected readonly canCancel = computed(() => this.access.can('orders.cancel'));

  protected readonly term = linkedSignal(() => this.q() ?? '');
  protected readonly filter = linkedSignal(() => (DELIVERY_STATUSES.includes(this.status() as DeliveryStatus) ? this.status()! : ''));
  protected readonly date = signal('');
  protected readonly source = signal('');
  protected readonly pageSize = signal<number>(PAGE_SIZES[0]);

  /** Bumped by Reset, so the sample list is read again. */
  private readonly version = signal(0);

  /** Every order, newest first: the customers' and the sample ones. */
  private readonly all = computed(() => {
    this.version();
    const orders = [...this.store.orders(), ...sampleOrders()].sort((a, b) => b.placedAt.localeCompare(a.placedAt));
    return orders.map((order) => {
      const [first, ...more] = order.lines;
      return {
        order,
        day: toKey(new Date(order.placedAt)),
        product: first ? `${first.product.name}${more.length ? ` +${more.length} more` : ''}` : '—',
        quantity: order.lines.reduce((sum, line) => sum + line.quantity, 0),
        /** The account holder; older orders only have the delivery name. */
        customer: order.customer?.name || order.address.name,
        email: order.customer?.email || order.address.email || '',
        address: [order.address.line, order.address.line2, order.address.city, `${order.address.state} ${order.address.pincode}`.trim()].filter(Boolean).join(', '),
        sample: isSampleOrder(order.id),
      };
    });
  });

  /** With their current delivery status: recomputed whenever a status is saved, here or in another tab. */
  private readonly withStatus = computed<Row[]>(() => {
    deliveryRecords();
    return this.all().map((row) => {
      const record = deliveryOf(row.order);
      return { ...row, record, payment: paymentOf(row.order, record.status) };
    });
  });

  /** Search, date and source filters; the status filter is applied after counting. */
  private readonly matching = computed(() => {
    const term = this.term().trim().toLowerCase().replace(/^#/, '');
    const date = this.date();
    const source = this.source();
    return this.withStatus().filter(
      (row) =>
        (!date || row.day === date) &&
        (!source || (source === 'sample') === row.sample) &&
        (!term || row.order.id.toLowerCase().includes(term) || row.customer.toLowerCase().includes(term) || row.email.toLowerCase().includes(term) || row.order.address.name.toLowerCase().includes(term)),
    );
  });

  protected readonly statusCounts = computed(() => {
    const counts = Object.fromEntries(DELIVERY_STATUSES.map((s) => [s, 0])) as Record<DeliveryStatus, number> & { all: number };
    counts.all = 0;
    for (const row of this.matching()) {
      counts[row.record.status]++;
      counts.all++;
    }
    return counts;
  });

  protected readonly rows = computed(() => {
    const status = this.filter();
    return status ? this.matching().filter((row) => row.record.status === status) : this.matching();
  });

  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.rows().length / this.pageSize())));
  protected readonly page = linkedSignal({
    source: () => [this.term(), this.filter(), this.date(), this.source(), this.pageSize()],
    computation: () => 1,
  });
  protected readonly current = computed(() => Math.min(this.page(), this.pageCount()));
  protected readonly pageRows = computed(() => this.rows().slice((this.current() - 1) * this.pageSize(), this.current() * this.pageSize()));

  // Selection: kept by order ID across pages and filters.
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly pageAllSelected = computed(() => this.pageRows().length > 0 && this.pageRows().every((r) => this.selected().has(r.order.id)));
  protected readonly pageSomeSelected = computed(() => !this.pageAllSelected() && this.pageRows().some((r) => this.selected().has(r.order.id)));
  protected readonly allMatchingSelected = computed(() => this.rows().every((r) => this.selected().has(r.order.id)));

  protected readonly bulkStatus = signal<(typeof BULK_STATUSES)[number] | ''>('');
  protected readonly confirmingBulk = signal(false);
  protected readonly bulkResult = signal<BulkResult | null>(null);
  protected readonly failedCount = computed(() => this.bulkResult()?.failures.reduce((sum, f) => sum + f.count, 0) ?? 0);
  protected readonly bulkPreview = computed(() => {
    const target = this.bulkStatus();
    const byId = this.byId();
    let eligible = 0;
    for (const id of this.selected()) {
      const row = byId.get(id);
      if (target && row && canMoveTo(row.record.status, target)) eligible++;
    }
    return { eligible, skipped: this.selected().size - eligible };
  });
  private readonly byId = computed(() => new Map(this.withStatus().map((row) => [row.order.id, row])));

  protected readonly viewing = signal<Order | null>(null);
  protected readonly editing = signal<Row | null>(null);
  protected readonly cancelling = signal<Row | null>(null);
  protected readonly cancelReason = signal('');
  protected readonly cancelDetails = signal('');
  protected readonly cancelError = signal('');
  protected readonly confirmingReset = signal(false);

  /** Types the row handed to the shared status and action templates. */
  protected asRow(row: Row): Row {
    return row;
  }

  private get adminName(): string {
    return this.auth.user()?.name || 'Admin';
  }

  protected clearFilters(): void {
    this.term.set('');
    this.date.set('');
    this.filter.set('');
    this.source.set('');
  }

  protected toggle(id: string): void {
    this.selected.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected togglePage(): void {
    const ids = this.pageRows().map((r) => r.order.id);
    const select = !this.pageAllSelected();
    this.selected.update((set) => {
      const next = new Set(set);
      for (const id of ids) {
        if (select) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  protected selectAllMatching(): void {
    this.selected.update((set) => new Set([...set, ...this.rows().map((r) => r.order.id)]));
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  /** The row's dropdown: moves the order on at once, or opens the cancellation dialog. */
  protected pickStatus(row: Row, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const to = select.value as DeliveryStatus;
    select.value = row.record.status; // the list shows the saved status until the change is saved
    if (to === 'Cancelled') return this.openCancel(row);
    this.update(row, to);
  }

  protected openEdit(row: Row): void {
    this.editing.set(row);
  }

  protected saveEdit(event: Event, row: Row, status: string, note: string): void {
    event.preventDefault();
    if (this.update(row, status as DeliveryStatus, note)) this.editing.set(null);
  }

  /** Saves one order's new status. Returns false, with a message, when the change is not allowed. */
  private update(row: Row, to: DeliveryStatus, note?: string): boolean {
    const record = deliveryOf(row.order); // the latest, in case another tab changed it
    const error = transitionError(record.status, to);
    if (error) {
      this.toast.error(`Order #${row.order.id}: ${error}`);
      return false;
    }
    saveDeliveries({ [row.order.id]: withStatus(record, to, this.adminName, note) });
    this.toast.success(`Order #${row.order.id} is now ${to}`);
    return true;
  }

  protected openCancel(row: Row): void {
    this.cancelReason.set('');
    this.cancelDetails.set('');
    this.cancelError.set('');
    this.cancelling.set(row);
  }

  protected confirmCancel(event: Event, row: Row): void {
    event.preventDefault();
    const reason = this.cancelReason();
    const details = this.cancelDetails().trim();
    if (!reason) return this.cancelError.set('Choose a cancellation reason.');
    if (reason === 'Other' && details.length < 3) return this.cancelError.set('Describe the reason for cancelling.');
    const record = deliveryOf(row.order);
    const error = transitionError(record.status, 'Cancelled');
    if (error) return this.cancelError.set(error);
    const text = reason === 'Other' ? details : details ? `${reason}: ${details}` : reason;
    saveDeliveries({ [row.order.id]: withStatus(record, 'Cancelled', this.adminName, text) });
    this.selected.update((set) => {
      const next = new Set(set);
      next.delete(row.order.id);
      return next;
    });
    this.cancelling.set(null);
    this.toast.success(`Order #${row.order.id} has been cancelled`);
  }

  /** Updates every selected order that can move to the chosen status, in one save, and reports the rest. */
  protected applyBulk(): void {
    const target = this.bulkStatus();
    this.confirmingBulk.set(false);
    if (!target) return;
    const byId = this.byId();
    const changed: Record<string, DeliveryRecord> = {};
    const failures = new Map<string, number>();
    for (const id of this.selected()) {
      const row = byId.get(id);
      const record = row && deliveryOf(row.order);
      const error = record ? transitionError(record.status, target) : 'Order not found.';
      if (error || !record) failures.set(error!, (failures.get(error!) ?? 0) + 1);
      else changed[id] = withStatus(record, target, this.adminName, 'Bulk update');
    }
    saveDeliveries(changed);
    const updated = Object.keys(changed).length;
    this.bulkResult.set({ status: target, updated, failures: [...failures].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count) });
    if (updated) this.toast.success(`${updated.toLocaleString('en-IN')} ${updated === 1 ? 'order' : 'orders'} updated to ${target}`);
    else this.toast.error('No selected order could be updated');
    this.selected.set(new Set());
  }

  protected reset(): void {
    this.confirmingReset.set(false);
    resetSampleOrders();
    this.selected.set(new Set());
    this.bulkResult.set(null);
    this.version.update((v) => v + 1);
    this.toast.success('Sample orders have been reset');
  }
}
