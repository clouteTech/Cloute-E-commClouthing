<<<<<<< HEAD
import { CurrencyPipe } from '@angular/common';
=======
import { CurrencyPipe, DatePipe } from '@angular/common';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Address } from '../../core/models/order.model';
import { AuthService } from '../../core/services/auth.service';
<<<<<<< HEAD
import { MobileVerificationService } from '../../core/services/mobile-verification.service';
import { CartService } from '../../core/services/cart.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { OrderService } from '../../core/services/order.service';
=======
import { CartService } from '../../core/services/cart.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN } from '../../core/utils/validators';
import { PriceSummaryComponent } from '../../shared/components/price-summary/price-summary.component';

const required = [Validators.required, Validators.pattern(/\S/)];

@Component({
  selector: 'app-checkout',
<<<<<<< HEAD
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PriceSummaryComponent],
=======
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, PriceSummaryComponent],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  protected readonly cart = inject(CartService);
  protected readonly orders = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
<<<<<<< HEAD
  protected readonly auth = inject(AuthService);
  protected readonly verification = inject(MobileVerificationService);
  protected readonly delivery = inject(DeliveryService);
=======
  private readonly auth = inject(AuthService);
  protected readonly delivery = inject(DeliveryService);
  private readonly catalogue = inject(ProductService);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly placing = signal(false);

  /** Id of the saved address filling the form, or null for a new one. */
  protected readonly addressId = signal<string | null>(null);
  protected readonly payments = ['Cash on Delivery', 'UPI', 'Credit/Debit Card', 'Net Banking'];
  protected readonly payment = signal(this.payments[0]);
  protected readonly attempted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', required],
<<<<<<< HEAD
    email: ['', Validators.pattern(EMAIL_PATTERN)],
=======
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    phone: ['', [Validators.required, Validators.pattern(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/)]],
    label: ['Home', required],
    line: ['', required],
    city: ['', required],
    state: ['', required],
    pincode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],
  });
  protected readonly fields = [
    { key: 'name', label: 'Full name', type: 'text', complete: 'name' },
<<<<<<< HEAD
    { key: 'email', label: 'Email address (optional)', type: 'email', complete: 'email' },
=======
    { key: 'email', label: 'Email address', type: 'email', complete: 'email' },
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    { key: 'phone', label: 'Mobile number', type: 'tel', complete: 'tel' },
    { key: 'label', label: 'Address type', type: 'text', complete: 'off' },
    { key: 'line', label: 'Delivery address', type: 'text', complete: 'street-address' },
    { key: 'city', label: 'City', type: 'text', complete: 'address-level2' },
    { key: 'state', label: 'State', type: 'text', complete: 'address-level1' },
    { key: 'pincode', label: 'Pincode', type: 'text', complete: 'postal-code' },
  ] as const;

  constructor() {
    const pincode = this.form.controls.pincode;
    // Quote as soon as the form holds a complete pincode, typed or filled from a saved address.
    pincode.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      if (pincode.valid) void this.delivery.check(value);
      else this.delivery.clear();
    });
    // Saved addresses arrive from the server: fill in the first one if nothing has been typed.
    let filled = false;
    effect(() => {
      if (filled || !this.orders.loaded()) return;
      filled = true;
      untracked(() => {
        const first = this.orders.addresses()[0];
        if (first && this.form.pristine) return this.select(first);
        const user = this.auth.user();
<<<<<<< HEAD
        if (!this.form.pristine) return;
        this.form.patchValue({
          name: user?.name ?? '',
          email: user?.email ?? '',
          phone: user?.mobile || this.verification.verifiedMobile() || '',
          pincode: this.delivery.quote()?.pincode ?? '',
        });
=======
        if (user && this.form.pristine) {
          this.form.patchValue({ name: user.name, email: user.email, phone: user.mobile, pincode: this.delivery.quote()?.pincode ?? '' });
        }
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      });
    });
  }

  protected select(address: Address): void {
    this.addressId.set(address.id);
    this.form.reset({ ...address, email: address.email || this.auth.user()?.email || '', state: address.state ?? '' });
  }

<<<<<<< HEAD
  /** The name shown above the order: the account's, or the one being typed by a guest. */
  protected customerName(): string {
    return this.auth.user()?.name || this.form.controls.name.value.trim();
  }

  protected async changeMobile(): Promise<void> {
    this.verification.clear();
    await this.router.navigateByUrl('/checkout/verify');
  }

  protected newAddress(): void {
    const { email, phone } = this.form.getRawValue();
    this.addressId.set(null);
    this.form.reset({ email, phone, label: 'Home' });
=======
  protected newAddress(): void {
    const { email } = this.form.getRawValue();
    this.addressId.set(null);
    this.form.reset({ email });
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    this.attempted.set(false);
  }

  protected async placeOrder(): Promise<void> {
    this.attempted.set(true);
    if (this.placing() || !this.cart.lines().length) return;
    if (this.form.invalid) {
      this.toast.info('Please complete your delivery details');
      return;
    }
    this.placing.set(true);
    try {
<<<<<<< HEAD
      const value = this.form.getRawValue();
      const quote = this.delivery.quote()?.pincode === value.pincode ? this.delivery.quote() : await this.delivery.check(value.pincode);
=======
      // Availability may have changed since the page opened (an administrator can make a product Inactive at any time).
      await this.catalogue.refresh(true);
      if (this.cart.hasUnavailable()) {
        this.toast.error('Some items in your bag are out of stock. Remove them to continue.');
        return;
      }
      const value = this.form.getRawValue();
      // Always asked again, so the date shown is the one the Masters give right now.
      const quote = await this.delivery.check(value.pincode);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      if (!quote?.serviceable) {
        this.toast.error(quote?.message ?? 'Check the delivery pincode');
        return;
      }
      const order = await this.orders.place({ id: this.addressId() ?? '', ...value }, this.payment());
      if (order) await this.router.navigate(['/order-confirmation', order.id]);
<<<<<<< HEAD
=======
      else await this.catalogue.refresh(true); // a refused order is usually stock or availability: show the latest
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    } finally {
      this.placing.set(false);
    }
  }
}
