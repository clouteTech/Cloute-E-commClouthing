import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Address } from '../../core/models/order.model';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN } from '../../core/utils/validators';
import { PriceSummaryComponent } from '../../shared/components/price-summary/price-summary.component';

const required = [Validators.required, Validators.pattern(/\S/)];

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PriceSummaryComponent],
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  protected readonly cart = inject(CartService);
  protected readonly orders = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Id of the saved address filling the form, or null for a new one. */
  protected readonly addressId = signal<string | null>(null);
  protected readonly payments = ['Cash on Delivery', 'UPI', 'Credit/Debit Card', 'Net Banking'];
  protected readonly payment = signal(this.payments[0]);
  protected readonly attempted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', required],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    phone: ['', [Validators.required, Validators.pattern(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/)]],
    label: ['Home', required],
    line: ['', required],
    city: ['', required],
    state: ['', required],
    pincode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],
  });
  protected readonly fields = [
    { key: 'name', label: 'Full name', type: 'text', complete: 'name' },
    { key: 'email', label: 'Email address', type: 'email', complete: 'email' },
    { key: 'phone', label: 'Mobile number', type: 'tel', complete: 'tel' },
    { key: 'label', label: 'Address type', type: 'text', complete: 'off' },
    { key: 'line', label: 'Delivery address', type: 'text', complete: 'street-address' },
    { key: 'city', label: 'City', type: 'text', complete: 'address-level2' },
    { key: 'state', label: 'State', type: 'text', complete: 'address-level1' },
    { key: 'pincode', label: 'Pincode', type: 'text', complete: 'postal-code' },
  ] as const;

  constructor() {
    const first = this.orders.addresses()[0];
    if (first) this.select(first);
  }

  protected select(address: Address): void {
    this.addressId.set(address.id);
    this.form.reset({ ...address, email: address.email ?? this.form.controls.email.value, state: address.state ?? '' });
  }

  protected newAddress(): void {
    const { email } = this.form.getRawValue();
    this.addressId.set(null);
    this.form.reset({ email });
    this.attempted.set(false);
  }

  protected placeOrder(): void {
    this.attempted.set(true);
    if (!this.cart.lines().length) return;
    if (this.form.invalid) {
      this.toast.info('Please complete your delivery details');
      return;
    }
    const address: Address = { id: this.addressId() ?? `address-${Date.now()}`, ...this.form.getRawValue() };
    this.orders.saveAddress(address);
    const order = this.orders.place(address, this.payment());
    void this.router.navigate(['/order-confirmation', order.id]);
  }
}
