import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import invoiceSettings from '../../../../server/config/invoice.json';
import { GST_STATES, GSTIN_PATTERN, findState, supplyTypeFor } from '../../core/tax/gst-states';
import { taxLines } from '../../core/utils/pricing';
import { Router, RouterLink } from '@angular/router';
import { DeliveryQuote } from '../../core/models/delivery.model';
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
import { EMAIL_PATTERN, normalizeMobile } from '../../core/utils/validators';
import { AddressLocationComponent } from '../../shared/components/address-location/address-location.component';
import { MobileInputDirective } from '../../shared/directives/mobile-input.directive';
import { GstSplit, PriceSummaryComponent } from '../../shared/components/price-summary/price-summary.component';

const required = [Validators.required, Validators.pattern(/\S/)];
/** Optional; when given it must be a well-formed GSTIN. */
const gstin = (c: AbstractControl): ValidationErrors | null =>
  !c.value?.trim() || GSTIN_PATTERN.test(c.value.trim().toUpperCase()) ? null : { gstin: true };

@Component({
  selector: 'app-checkout',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, PriceSummaryComponent, AddressLocationComponent, MobileInputDirective],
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
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    label: ['Home', required],
    line: ['', required],
    line2: [''],
    // City, State and Pincode are checked against the Pincode Master by <app-address-location>.
    city: [''],
    state: [''],
    pincode: [''],
    gstin: ['', gstin],
  });
  protected readonly sellerState = invoiceSettings.company.state;
  private readonly state = toSignal(this.form.controls.state.valueChanges, { initialValue: this.form.controls.state.value });
  /** CGST + SGST for a Karnataka address, IGST for any other state. Null until a valid state is entered. */
  protected readonly gstSplit = computed<GstSplit | null>(() => {
    if (!findState(this.state())) return null;
    const supply = supplyTypeFor(invoiceSettings.company.state, this.state());
    const { cgst, sgst, igst } = taxLines(this.cart.payable(), supply);
    return { supply, cgst, sgst, igst };
  });
  /** Labels of the required fields, in form order, for the "still needed" hint. */
  private readonly labels: Record<string, string> = {
    name: 'Full name', email: 'Email', phone: 'Mobile number', label: 'Address type', line: 'Address Line 1',
    city: 'City', state: 'State', pincode: 'Pincode', gstin: 'GSTIN',
  };

  constructor() {
    const pincode = this.form.controls.pincode;
    // Quote as soon as the form holds a complete pincode, typed or filled from a saved address.
    pincode.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      const quote = this.delivery.quote();
      if (pincode.valid) {
        if (quote?.pincode !== value || !quote.serviceable) void this.delivery.check(value);
      } else if (quote && !pincode.hasError('loading')) this.delivery.clear(); // not while the Pincode Master loads
    });
    // The pincode checked in the bag may be quoted after the form was filled: use it if none was entered meanwhile.
    effect(() => {
      const quote = this.delivery.quote();
      if (!quote?.serviceable) return;
      untracked(() => {
        if (!pincode.value && !pincode.dirty) pincode.setValue(quote.pincode);
      });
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
    this.form.reset({
      ...address,
      phone: normalizeMobile(address.phone ?? ''),
      line2: address.line2 ?? '',
      email: address.email || this.auth.user()?.email || '',
      state: address.state ?? '',
      gstin: address.gstin ?? '',
    });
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
    this.form.reset({ email, phone, label: 'Home', line2: '' });
    this.attempted.set(false);
  }

  /** Shows a field's error once it was left, or after a submit attempt. */
  protected showError(key: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[key];
    return control.invalid && (this.attempted() || control.touched);
  }

  /** Bumps on every form change (value, status, touched), including validators added by <app-address-location>. */
  private readonly formChanged = toSignal(this.form.events, { initialValue: null });

  /** What still blocks Place Order, in words. Empty when the order can be placed. */
  protected readonly missing = computed(() => {
    this.formChanged();
    const fields = Object.entries(this.form.controls).filter(([, c]) => c.invalid).map(([key]) => this.labels[key] ?? key);
    const quote = this.delivery.quote();
    if (this.cart.hasShortage()) fields.push('lower quantities that are more than the stock left (see your bag)');
    if (!fields.includes('Pincode') && this.form.controls.pincode.valid && quote && !quote.serviceable) fields.push('a deliverable pincode');
    return fields;
  });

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
      const value = { ...raw, line: raw.line.trim(), line2: raw.line2.trim(), state: findState(raw.state)!.name, gstin: raw.gstin.trim().toUpperCase() };
      // Always asked again, so the date shown is the one the Masters give right now.
      const quote = await this.delivery.check(value.pincode);
      if (!quote?.serviceable) {
        this.toast.error(quote?.message ?? 'Check the delivery pincode');
        return;
      }
      const order = await this.orders.place({ id: this.addressId() ?? '', ...value }, this.payment());
      if (order) {
        if (!this.auth.user()?.name?.trim()) void this.auth.verify(); // the order may have filled in the account's name
        await this.router.navigate(['/order-confirmation', order.id]);
      }
      else await this.catalogue.refresh(true); // a refused order is usually stock or availability: show the latest
    } finally {
      this.placing.set(false);
    }
  }
}
