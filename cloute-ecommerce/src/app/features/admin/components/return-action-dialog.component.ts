import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminReturnDetail, ReturnRequest } from '../../../core/models/return.model';
import { ToastService } from '../../../core/services/toast.service';
import { AdminReturnsStore } from '../data/admin-returns.store';

export type ReturnAction = { kind: 'approve' } | { kind: 'reject' } | { kind: 'status'; status: string };

/** Confirmation dialog for an administrator's action on a request. Collects the rejection reason or refund reference, then saves. */
@Component({
  selector: 'app-return-action-dialog',
  imports: [FormsModule],
  template: `
    <dialog #box class="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-card p-6 text-ink shadow-xl backdrop:bg-black/40" (close)="closed.emit()">
      <h2 class="text-xl font-bold">{{ heading() }}</h2>
      <p class="mt-2 text-sm text-muted">{{ request().id }} · {{ request().product.name }} · order #{{ request().orderId }}</p>
      @if (action().kind === 'reject') {
        <label class="form-label mt-4">Reason for rejection (shown to the customer)
          <textarea class="field mt-1" rows="3" maxlength="300" [(ngModel)]="text" [attr.aria-invalid]="attempted() && !text().trim()"></textarea>
        </label>
        @if (attempted() && !text().trim()) { <p class="field-error">Enter a reason.</p> }
      } @else if (status() === 'Refund Completed') {
        <p class="notice mt-4">Only confirm this once the money has actually been paid out. No payment gateway is connected, so this is your confirmation.</p>
        <label class="form-label mt-3">Refund reference (UTR / transaction ID)
          <input class="field mt-1" maxlength="80" [(ngModel)]="text" [attr.aria-invalid]="attempted() && !text().trim()" />
        </label>
        @if (attempted() && !text().trim()) { <p class="field-error">Enter the refund reference.</p> }
      } @else {
        <label class="form-label mt-4">Note for the record (optional)
          <textarea class="field mt-1" rows="2" maxlength="300" [(ngModel)]="text" placeholder="e.g. Courier pickup on Monday"></textarea>
        </label>
      }
      <div class="mt-5 flex justify-end gap-3">
        <button type="button" class="btn-cancel" (click)="box.close()">Cancel</button>
        <button type="button" class="btn rounded-lg px-4 py-2 text-[13px] text-white disabled:opacity-60" [class]="action().kind === 'reject' ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-secondary'" [disabled]="saving()" (click)="save()">
          {{ saving() ? 'Saving…' : confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
})
export class ReturnActionDialogComponent {
  readonly request = input.required<ReturnRequest>();
  readonly action = input.required<ReturnAction>();
  readonly closed = output<void>();
  readonly done = output<AdminReturnDetail>();

  private readonly store = inject(AdminReturnsStore);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  protected readonly text = signal('');
  protected readonly attempted = signal(false);
  protected readonly saving = signal(false);

  protected readonly status = computed(() => {
    const a = this.action();
    const r = this.request();
    return a.kind === 'status' ? a.status : a.kind === 'approve' ? (r.type === 'exchange' ? 'Exchange Approved' : 'Return Approved') : r.type === 'exchange' ? 'Exchange Rejected' : 'Refund Rejected';
  });
  protected readonly heading = computed(() => {
    const a = this.action();
    const noun = this.request().type === 'exchange' ? 'exchange' : 'return';
    return a.kind === 'approve' ? `Approve this ${noun}?` : a.kind === 'reject' ? `Reject this ${noun}?` : `Move to “${a.status}”?`;
  });
  protected readonly confirmLabel = computed(() => (this.action().kind === 'reject' ? 'Reject' : this.action().kind === 'approve' ? 'Approve' : 'Confirm'));

  constructor() {
    // The parent creates this component when an action is chosen; it opens as soon as it has rendered.
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected async save(): Promise<void> {
    const kind = this.action().kind;
    const value = this.text().trim();
    this.attempted.set(true);
    if ((kind === 'reject' || this.status() === 'Refund Completed') && !value) return;
    this.saving.set(true);
    const id = this.request().id;
    const updated = kind === 'approve' ? await this.store.act(id, 'approve', { note: value })
      : kind === 'reject' ? await this.store.act(id, 'reject', { reason: value })
      : await this.store.act(id, 'status', { status: this.status(), ...(this.status() === 'Refund Completed' ? { reference: value } : { note: value }) });
    this.saving.set(false);
    if (!updated) return;
    this.toast.success(kind === 'reject' ? `${id} rejected` : kind === 'approve' ? `${id} approved` : `${id} is now ${updated.status}`);
    this.dialog().nativeElement.close();
    this.done.emit(updated);
  }
}
