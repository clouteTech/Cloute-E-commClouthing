import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminReturnDetail, ReturnRequest } from '../../../core/models/return.model';
import { ToastService } from '../../../core/services/toast.service';
import { AdminReturnsStore } from '../data/admin-returns.store';

export type ReturnAction = { kind: 'approve' } | { kind: 'reject' } | { kind: 'status'; status: string };
export interface WarehouseChoice {
  id: string;
  name: string;
  active: boolean;
}

const MAX_PICKUP_DAYS = 14;
const istDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Short names of the actions, as buttons show them. */
export function actionLabel(r: Pick<ReturnRequest, 'type'>, status: string): string {
  switch (status) {
    case 'Return Approved': return 'Approve';
    case 'Exchange Approved': return 'Approve';
    case 'Return Rejected': case 'Exchange Rejected': return 'Reject';
    case 'Courier Scheduled': return 'Schedule Courier';
    case 'Product Picked Up': return 'Mark Picked Up';
    case 'Product Received': return 'Confirm Product Received';
    case 'Refund Initiated': return 'Refund Initiate';
    case 'Refund Completed': return 'Refund Complete';
    default: return `Mark ${status}`;
  }
}

/** Confirms an administrator's action and collects what that step needs, then saves it. */
@Component({
  selector: 'app-return-action-dialog',
  imports: [CurrencyPipe, FormsModule],
  template: `
    <dialog #box class="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl bg-card p-6 text-ink shadow-xl backdrop:bg-black/40" (close)="closed.emit()" data-testid="return-dialog">
      <h2 class="text-xl font-bold">{{ heading() }}</h2>
      <p class="mt-2 text-sm text-muted">{{ request().id }} · {{ request().product.name }} · order #{{ request().orderId }}</p>

      @switch (status()) {
        @case ('Courier Scheduled') {
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <label class="form-label">Courier partner *
              <input class="field mt-1" maxlength="60" [(ngModel)]="partner" data-testid="dlg-partner" />
            </label>
            <label class="form-label">Tracking (AWB) number *
              <input class="field mt-1" maxlength="40" [(ngModel)]="tracking" data-testid="dlg-awb" />
            </label>
            <label class="form-label">Pickup date *
              <input class="field mt-1" type="date" [min]="today" [max]="latest" [(ngModel)]="pickupDate" data-testid="dlg-date" />
            </label>
            <label class="form-label">Return to warehouse *
              <select class="field mt-1" [(ngModel)]="warehouseId" data-testid="dlg-warehouse">
                <option value="">Choose</option>
                @for (w of warehouses(); track w.id) { <option [value]="w.id" [disabled]="!w.active">{{ w.name }}{{ w.active ? '' : ' (inactive)' }}</option> }
              </select>
            </label>
          </div>
          <p class="mt-2 text-xs text-muted">{{ request().warehouse ? 'Preset to ' + request().warehouse!.name + ', which dispatched the order.' : 'This order has no dispatching warehouse recorded; choose where the product goes back to.' }}</p>
        }
        @case ('Product Received') {
          <label class="mt-4 flex items-start gap-2 text-sm" data-testid="dlg-verify-label">
            <input type="checkbox" class="mt-0.5 size-4 accent-(--primary)" [(ngModel)]="verified" data-testid="dlg-verify" />
            <span>I confirm the product has been received at <strong>{{ request().warehouse?.name ?? 'the warehouse' }}</strong> and checked (right item, condition as described).</span>
          </label>
          <label class="form-label mt-3">Condition note (optional)
            <textarea class="field mt-1" rows="2" maxlength="300" [(ngModel)]="text"></textarea>
          </label>
        }
        @case ('Refund Initiated') {
          <p class="notice mt-4">Initiate a refund of <strong>{{ request().refundAmount | currency: 'INR' : 'symbol' : '1.2-2' }}</strong> to the {{ request().refundMethod }}. No payment gateway is connected: start the refund with your payment provider, then confirm here.</p>
          <label class="form-label mt-3">Note (optional)
            <textarea class="field mt-1" rows="2" maxlength="300" [(ngModel)]="text"></textarea>
          </label>
        }
        @case ('Refund Completed') {
          <p class="notice mt-4">Only confirm this once the money has actually reached the customer.</p>
          <label class="form-label mt-3">Refund reference (UTR / transaction ID) *
            <input class="field mt-1" maxlength="80" [(ngModel)]="text" data-testid="dlg-reference" />
          </label>
        }
        @default {
          @if (action().kind === 'reject') {
            <label class="form-label mt-4">Reason for rejection (shown to the customer) *
              <textarea class="field mt-1" rows="3" maxlength="300" [(ngModel)]="text" data-testid="dlg-reason"></textarea>
            </label>
          } @else {
            <label class="form-label mt-4">Note for the record (optional)
              <textarea class="field mt-1" rows="2" maxlength="300" [(ngModel)]="text"></textarea>
            </label>
          }
        }
      }
      @if (attempted() && problem(); as p) { <p class="field-error mt-2" role="alert" data-testid="dlg-error">{{ p }}</p> }

      <div class="mt-5 flex justify-end gap-3">
        <button type="button" class="btn-cancel" (click)="box.close()">Cancel</button>
        <button type="button" class="btn rounded-lg px-4 py-2 text-[13px] text-white disabled:opacity-60" [class]="action().kind === 'reject' ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-secondary'" [disabled]="saving()" (click)="save()" data-testid="dlg-confirm">
          {{ saving() ? 'Saving…' : confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
})
export class ReturnActionDialogComponent {
  readonly request = input.required<ReturnRequest>();
  readonly action = input.required<ReturnAction>();
  /** Warehouses a product can go back to (Schedule Courier). */
  readonly warehouses = input<readonly WarehouseChoice[]>([]);
  readonly closed = output<void>();
  readonly done = output<AdminReturnDetail>();

  private readonly store = inject(AdminReturnsStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  protected readonly today = istDay(new Date());
  protected readonly latest = istDay(new Date(Date.now() + MAX_PICKUP_DAYS * 86_400_000));
  protected readonly text = signal('');
  protected readonly partner = signal('');
  protected readonly tracking = signal('');
  protected readonly pickupDate = signal('');
  protected readonly warehouseId = signal('');
  protected readonly verified = signal(false);
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);

  protected readonly status = computed(() => {
    const a = this.action();
    const exchange = this.request().type === 'exchange';
    return a.kind === 'status' ? a.status : a.kind === 'approve' ? (exchange ? 'Exchange Approved' : 'Return Approved') : exchange ? 'Exchange Rejected' : 'Return Rejected';
  });
  protected readonly heading = computed(() => {
    const noun = this.request().type === 'exchange' ? 'exchange' : 'return';
    switch (this.status()) {
      case 'Courier Scheduled': return 'Schedule courier pickup';
      case 'Product Picked Up': return 'Mark as picked up by the courier?';
      case 'Product Received': return 'Confirm product received';
      case 'Refund Initiated': return 'Initiate refund';
      case 'Refund Completed': return 'Mark refund as completed';
    }
    return this.action().kind === 'approve' ? `Approve this ${noun}?` : this.action().kind === 'reject' ? `Reject this ${noun}?` : `Move to “${this.status()}”?`;
  });
  protected readonly confirmLabel = computed(() => (this.action().kind === 'reject' ? 'Reject' : this.action().kind === 'approve' ? 'Approve' : actionLabel(this.request(), this.status())));

  /** What is missing, checked here so the administrator sees it at once; the API checks again. */
  protected readonly problem = computed(() => {
    switch (this.status()) {
      case 'Courier Scheduled':
        if (!this.partner().trim()) return 'Enter the courier partner.';
        if (!/^[A-Za-z0-9-]{4,40}$/.test(this.tracking().trim())) return 'Enter the tracking (AWB) number: 4 to 40 letters, digits or hyphens.';
        if (!this.pickupDate() || this.pickupDate() < this.today || this.pickupDate() > this.latest) return `Choose a pickup date from today to ${MAX_PICKUP_DAYS} days ahead.`;
        return this.warehouseId() ? null : 'Choose the warehouse the product goes back to.';
      case 'Product Received':
        return this.verified() ? null : 'Tick the box to confirm the product was received and checked.';
      case 'Refund Completed':
        return this.text().trim() ? null : 'Enter the refund reference.';
    }
    return this.action().kind === 'reject' && !this.text().trim() ? 'Enter a reason.' : null;
  });

  constructor() {
    // The parent creates this component when an action is chosen; it opens as soon as it has rendered.
    afterNextRender(() => {
      const preset = this.request().warehouse?.id;
      if (preset && this.warehouses().some((w) => w.id === preset && w.active)) this.warehouseId.set(preset);
      this.pickupDate.set(this.today);
      this.dialog().nativeElement.showModal();
    });
  }

  protected async save(): Promise<void> {
    this.attempted.set(true);
    if (this.problem()) return;
    const kind = this.action().kind;
    const status = this.status();
    const value = this.text().trim();
    this.saving.set(true);
    const id = this.request().id;
    const body: Record<string, string | boolean> =
      status === 'Courier Scheduled' ? { status, courierPartner: this.partner().trim(), trackingNumber: this.tracking().trim(), pickupDate: this.pickupDate(), warehouseId: this.warehouseId() }
      : status === 'Product Received' ? { status, verified: this.verified(), note: value }
      : status === 'Refund Completed' ? { status, reference: value }
      : { status, note: value };
    const updated = kind === 'approve' ? await this.store.act(id, 'approve', { note: value })
      : kind === 'reject' ? await this.store.act(id, 'reject', { reason: value })
      : await this.store.act(id, 'status', body);
    this.saving.set(false);
    if (!updated) return;
    this.toast.success(kind === 'reject' ? `${id} rejected` : kind === 'approve' ? `${id} approved` : `${id} is now ${updated.status}`);
    this.dialog().nativeElement.close();
    this.done.emit(updated);
  }
}
