import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideHeadset } from '@lucide/angular';
import { Order, ReturnRequest } from '../../../../core/models/order.model';
import { ToastService } from '../../../../core/services/toast.service';
import { NOT_BLANK } from '../../../../core/utils/validators';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

export type ReturnSubmission = Omit<ReturnRequest, 'requestedAt'>;

@Component({
  selector: 'app-order-support',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, ModalComponent, LucideHeadset],
  templateUrl: './order-support.component.html',
})
export class OrderSupportComponent {
  readonly order = input.required<Order>();
  readonly returnEligible = input(false);
  readonly submitted = output<ReturnSubmission>();

  private readonly toast = inject(ToastService);
  protected readonly open = signal(false);
  protected readonly attempted = signal(false);
  protected readonly reasons = ['Item is damaged or defective', 'Wrong item received', 'Size or fit issue', 'Not as described', 'Changed my mind'];
  protected readonly requested = computed(() => this.order().returnRequest);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    type: ['return' as ReturnRequest['type']],
    reason: ['', Validators.required],
    note: ['', Validators.maxLength(300)],
  });

  protected openForm(): void {
    this.form.reset({ type: 'return', reason: '', note: '' });
    this.attempted.set(false);
    this.open.set(true);
  }

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid) {
      this.toast.error('Please choose a reason for your request');
      return;
    }
    const { type, reason, note } = this.form.getRawValue();
    this.submitted.emit({ type, reason, note: NOT_BLANK.test(note) ? note.trim() : undefined });
    this.open.set(false);
  }
}
