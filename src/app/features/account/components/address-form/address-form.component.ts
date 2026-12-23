import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Address } from '../../../../core/models/order.model';
import { CustomerService } from '../../../../core/services/customer.service';
import { ToastService } from '../../../../core/services/toast.service';
import { MOBILE_PATTERN, NOT_BLANK, PINCODE_PATTERN } from '../../../../core/utils/validators';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { MobileInputDirective } from '../../../../shared/directives/mobile-input.directive';

const required = [Validators.required, Validators.pattern(NOT_BLANK)];

@Component({
  selector: 'app-address-form',
  imports: [ReactiveFormsModule, ModalComponent, MobileInputDirective],
  templateUrl: './address-form.component.html',
})
export class AddressFormComponent implements OnInit {
  /** The address being edited, or null for a new one. */
  readonly address = input<Address | null>(null);
  readonly saved = output<Address>();
  readonly closed = output<void>();

  private readonly customer = inject(CustomerService).customer;
  private readonly toast = inject(ToastService);
  protected readonly attempted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    label: ['Home', required],
    name: ['', required],
    phone: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
    line: ['', required],
    city: ['', required],
    state: ['', required],
    pincode: ['', [Validators.required, Validators.pattern(PINCODE_PATTERN)]],
  });

  /** Home and Office, plus any other label an address already carries (e.g. from checkout). */
  protected readonly types = computed(() => {
    const current = this.address()?.label;
    return current && !['Home', 'Office'].includes(current) ? ['Home', 'Office', current] : ['Home', 'Office'];
  });

  ngOnInit(): void {
    const existing = this.address();
    if (existing) {
      const { label, name, phone, line, city, state, pincode } = existing;
      this.form.reset({ label, name, phone, line, city, state, pincode });
    } else {
      const { name, mobile } = this.customer();
      this.form.reset({ label: 'Home', name, phone: mobile, line: '', city: '', state: '', pincode: '' });
    }
  }

  protected showError(key: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[key];
    return control.invalid && (this.attempted() || control.touched);
  }

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid) {
      this.toast.error('Please correct the highlighted fields');
      return;
    }
    const value = this.form.getRawValue();
    const existing = this.address();
    this.saved.emit({
      ...existing,
      ...value,
      id: existing?.id ?? '',
      email: existing?.email ?? this.customer().email,
    });
  }
}
