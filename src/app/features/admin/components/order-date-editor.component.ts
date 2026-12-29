import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Order, OrderDateChange } from '../../../core/models/order.model';
import { ToastService } from '../../../core/services/toast.service';
import { isCancelled } from '../../../core/utils/order-status';
import { AdminOrdersStore } from '../data/admin-orders.store';

const toDay = (value: Date | string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(value));

/** Lets an administrator correct an order's date, with a reason, and lists earlier corrections. */
@Component({
  selector: 'app-order-date-editor',
  imports: [DatePipe],
  template: `
    <section class="mt-4 border-t border-line pt-3 text-sm" aria-label="Change order date">
      <h3 class="font-semibold">Change order date</h3>
      @if (cancelled()) {
        <p class="mt-1 text-muted">The date of a cancelled order cannot be changed.</p>
      } @else {
        <form class="mt-2 grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end" (submit)="save($event)">
          <label class="text-xs font-semibold">New date
            <input type="date" class="field mt-1" name="date" [min]="min()" [max]="today" [value]="date()" (input)="date.set($any($event.target).value)" required />
          </label>
          <label class="text-xs font-semibold">Reason
            <input class="field mt-1" name="reason" maxlength="200" placeholder="Why is it changing?" [value]="reason()" (input)="reason.set($any($event.target).value)" required />
          </label>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Update' }}</button>
        </form>
      }
      @if (history().length) {
        <ul class="mt-3 space-y-1 text-xs text-muted" data-testid="date-history">
          @for (change of history(); track change.changedAt) {
            <li>{{ change.oldDate | date: 'd MMM y' }} → {{ change.newDate | date: 'd MMM y' }} by {{ change.changedBy }} on {{ change.changedAt | date: 'd MMM y, h:mm a' }}: {{ change.reason }}</li>
          }
        </ul>
      }
    </section>
  `,
  host: { class: 'block' },
})
export class OrderDateEditorComponent {
  private readonly store = inject(AdminOrdersStore);
  private readonly toast = inject(ToastService);

  readonly order = input.required<Order>();
  protected readonly cancelled = computed(() => isCancelled(this.order()));
  readonly changed = output<Order>();

  protected readonly today = toDay(new Date());
  /** The server allows up to 365 days before the real order date; this is a hint for the picker. */
  protected readonly min = computed(() => toDay(new Date(new Date(this.order().placedAt).getTime() - 365 * 86_400_000)));
  protected readonly date = signal('');
  protected readonly reason = signal('');
  protected readonly saving = signal(false);
  protected readonly history = signal<OrderDateChange[]>([]);

  constructor() {
    effect(() => {
      const order = this.order();
      untracked(() => {
        this.date.set(toDay(order.placedAt));
        this.reason.set('');
        void this.store.dateHistory(order.id).then((list) => this.history.set(list), () => this.history.set([]));
      });
    });
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    if (!this.date() || !this.reason().trim()) {
      this.toast.error('Choose a date and enter a reason');
      return;
    }
    this.saving.set(true);
    const updated = await this.store.changeDate(this.order().id, this.date(), this.reason().trim());
    this.saving.set(false);
    if (updated) {
      this.toast.success(`Order #${updated.id} date updated`);
      this.changed.emit(updated);
    }
  }
}
