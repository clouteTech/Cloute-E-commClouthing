import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { DeliveryQuote } from '../../../core/models/delivery.model';
import { DeliveryService } from '../../../core/services/delivery.service';
import { ToastService } from '../../../core/services/toast.service';

/** Pincode box: checks the pincode against the Pincode Master and shows the place, delivery time and charge. */
@Component({
  selector: 'app-pincode-check',
  imports: [CurrencyPipe, DatePipe],
  template: `
    <form class="flex gap-2" novalidate (submit)="check($event)">
      <input
        class="field min-w-0 flex-1"
        inputmode="numeric"
        maxlength="6"
        autocomplete="postal-code"
        placeholder="Enter pincode"
        aria-label="Delivery pincode"
        data-testid="pincode-input"
        [attr.aria-invalid]="!!error()"
        [value]="pincode()"
        (input)="typed($event)"
      />
      <button type="submit" class="btn-light" [disabled]="delivery.checking()">{{ delivery.checking() ? 'Checking…' : 'Check' }}</button>
    </form>
    <div aria-live="polite" data-testid="delivery-result">
      @if (error(); as message) {
        <p role="alert" class="field-error text-sm font-semibold" data-testid="delivery-unavailable">{{ message }}</p>
      } @else if (delivery.quote(); as quote) {
        @if (quote.serviceable) {
          <p class="mt-2 text-sm font-medium text-primary" data-testid="delivery-place">Delivery available to @if (place(quote); as where) { {{ where }} ({{ quote.pincode }}). } @else { pincode {{ quote.pincode }}. }</p>
          <p class="text-sm font-semibold" data-testid="delivery-eta">Estimated delivery: within {{ quote.days }} {{ quote.days === 1 ? 'day' : 'days' }} (by {{ quote.estimatedDate | date: 'EEE, d MMM' }})</p>
          @if (charge() !== null) {
            <p class="text-sm" data-testid="delivery-details">
              Delivery charge {{ charge() | currency: 'INR' : 'symbol' : '1.0-0' }}
            </p>
          }
        }
      }
    </div>
  `,
  host: { class: 'block' },
})
export class PincodeCheckComponent {
  protected readonly delivery = inject(DeliveryService);
  private readonly toast = inject(ToastService);
  /** Value of the goods (kept for callers; the charge depends on the location only). */
  readonly amount = input(0);
  protected readonly pincode = linkedSignal(() => this.delivery.quote()?.pincode ?? '');
  protected readonly charge = computed(() => this.delivery.chargeFor(this.amount()));
  /** Hidden while the customer is typing, so an old message never sits under a new pincode. */
  private readonly editing = signal(false);
  protected readonly error = computed(() => {
    const quote = this.delivery.quote();
    return !this.editing() && quote && !quote.serviceable ? quote.message : null;
  });

  /** Area (when known), city, district when it differs, and state, from the Pincode Master. The warehouse is not shown. */
  protected place(quote: DeliveryQuote): string {
    const city = quote.city || quote.district;
    const area = quote.postOffice || (quote.locationName && quote.locationName !== `${quote.district} ${quote.pincode}` ? quote.locationName : '');
    return [area, city, quote.district !== city ? quote.district : '', quote.state].filter(Boolean).join(', ');
  }

  /** Digits only. Six digits are checked straight away. */
  protected typed(event: Event): void {
    const field = event.target as HTMLInputElement;
    const digits = field.value.replace(/\D/g, '').slice(0, 6);
    if (field.value !== digits) field.value = digits;
    this.pincode.set(digits);
    this.editing.set(true);
    if (digits.length === 6) void this.run(false);
  }

  protected check(event: Event): void {
    event.preventDefault();
    void this.run(true);
  }

  private async run(announce: boolean): Promise<void> {
    this.editing.set(false);
    const quote = await this.delivery.check(this.pincode());
    if (announce && quote && !quote.serviceable) this.toast.error(quote.message);
  }
}
