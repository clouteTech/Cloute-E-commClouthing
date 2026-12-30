import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import invoiceSettings from '../../../../server/config/invoice.json';
import { GST_STATES, GSTIN_PATTERN, findState, supplyTypeFor } from '../../core/tax/gst-states';
import { taxLines } from '../../core/utils/pricing';
import { Router, RouterLink } from '@angular/router';
import { Address } from '../../core/models/order.model';
import { DEMO_MODE } from '../../core/demo/demo-mode';
import { ONLINE_PAYMENTS, OnlinePayment } from '../../core/delivery/payment-methods';
import { AuthService } from '../../core/services/auth.service';
import { MobileVerificationService } from '../../core/services/mobile-verification.service';
import { CartService } from '../../core/services/cart.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { OrderService } from '../../core/services/order.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN } from '../../core/utils/validators';
import { GstSplit, PriceSummaryComponent } from '../../shared/components/price-summary/price-summary.component';

const required = [Validators.required, Validators.pattern(/\S/)];
/** The state decides whether CGST + SGST or IGST is charged, so it must be one we recognise. */
const knownState = (c: AbstractControl): ValidationErrors | null => (!c.value?.trim() || findState(c.value) ? null : { state: true });
/** Optional; when given it must be a well-formed GSTIN. */
const gstin = (c: AbstractControl): ValidationErrors | null =>
  !c.value?.trim() || GSTIN_PATTERN.test(c.value.trim().toUpperCase()) ? null : { gstin: true };

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, PriceSummaryComponent],
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  protected readonly cart = inject(CartService);
  protected readonly orders = inject(OrderService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly verification = inject(MobileVerificationService);
  protected readonly delivery = inject(DeliveryService);
  private readonly catalogue = inject(ProductService);
  protected readonly demo = DEMO_MODE;
  protected readonly placing = signal(false);

  /** Id of the saved address filling the form, or null for a new one. */
  protected readonly addressId = signal<string | null>(null);
  /** Online payment only: Cash on Delivery is not offered. */
  protected readonly payments = ONLINE_PAYMENTS;
  protected readonly payment = signal<OnlinePayment>(ONLINE_PAYMENTS[0]);
  protected readonly attempted = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', required],
    email: ['', Validators.pattern(EMAIL_PATTERN)],
    phone: ['', [Validators.required, Validators.pattern(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/)]],
    label: ['Home', required],
    line: ['', required],
    city: ['', required],
    state: ['', [...required, knownState]],
    pincode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],
    gstin: ['', gstin],
  });
  protected readonly states = GST_STATES;
  protected readonly sellerState = invoiceSettings.company.state;
  private readonly state = toSignal(this.form.controls.state.valueChanges, { initialValue: this.form.controls.state.value });
  /** CGST + SGST for a Karnataka address, IGST for any other state. Null until a valid state is entered. */
  protected readonly gstSplit = computed<GstSplit | null>(() => {
    if (!findState(this.state())) return null;
    const supply = supplyTypeFor(invoiceSettings.company.state, this.state());
    const { cgst, sgst, igst } = taxLines(this.cart.payable(), supply);
    return { supply, cgst, sgst, igst };
  });
  protected readonly fields = [
    { key: 'name', label: 'Full name', type: 'text', complete: 'name' },
    { key: 'email', label: 'Email address (optional)', type: 'email', complete: 'email' },
    { key: 'phone', label: 'Mobile number', type: 'tel', complete: 'tel' },
    { key: 'label', label: 'Address type', type: 'text', complete: 'off' },
    { key: 'line', label: 'Delivery address', type: 'text', complete: 'street-address' },
    { key: 'city', label: 'City', type: 'text', complete: 'address-level2' },
    { key: 'state', label: 'State', type: 'text', complete: 'address-level1', list: 'gst-states', error: 'Choose your state from the list.' },
    { key: 'pincode', label: 'Pincode', type: 'text', complete: 'postal-code' },
    { key: 'gstin', label: 'GSTIN (optional, for business purchases)', type: 'text', complete: 'off', error: 'Enter a valid 15-character GSTIN, or leave it blank.' },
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
        if (!this.form.pristine) return;
        this.form.patchValue({
          name: user?.name ?? '',
          email: user?.email ?? '',
          phone: user?.mobile || this.verification.verifiedMobile() || '',
          pincode: this.delivery.quote()?.pincode ?? '',
        });
      });
    });
  }

  protected select(address: Address): void {
    this.addressId.set(address.id);
    this.form.reset({ ...address, email: address.email || this.auth.user()?.email || '', state: address.state ?? '', gstin: address.gstin ?? '' });
  }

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
    this.attempted.set(false);
  }

  protected async placeOrder(): Promise<void> {
    this.attempted.set(true);
    if (this.placing() || !this.cart.payable().length) return;
    if (this.form.invalid) {
      this.toast.info('Please complete your delivery details');
      return;
    }
    const taxError = this.cart.summary().taxError;
    if (taxError) {
      this.toast.error(taxError);
      return;
    }
    this.placing.set(true);
    try {
      // Availability may have changed since the page opened (an administrator can make a product Inactive at any time).
      const chosen = this.cart.payable().map((l) => l.key);
      await this.catalogue.refresh(true);
      if (chosen.some((key) => !this.cart.selectedKeys().has(key))) {
        this.toast.error('A product you selected has just gone out of stock. Check your order and try again.');
        return;
      }
      const raw = this.form.getRawValue();
      const value = { ...raw, state: findState(raw.state)!.name, gstin: raw.gstin.trim().toUpperCase() };
      // Always asked again, so the date shown is the one the Masters give right now.
      const quote = await this.delivery.check(value.pincode);
      if (!quote?.serviceable) {
        this.toast.error(quote?.message ?? 'Check the delivery pincode');
        return;
      }
      const order = await this.orders.place({ id: this.addressId() ?? '', ...value }, this.payment());
      if (order) await this.router.navigate(['/order-confirmation', order.id]);
      else await this.catalogue.refresh(true); // a refused order is usually stock or availability: show the latest
    } finally {
      this.placing.set(false);
    }
  }
}
