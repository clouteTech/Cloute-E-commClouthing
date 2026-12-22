import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { DeliveryService } from '../../../core/services/delivery.service';

/** Pincode box with availability, distance, charge and delivery date. */
@Component({
  selector: 'app-pincode-check',
  imports: [CurrencyPipe, DatePipe],
  template: `
    <form class="flex gap-2" (submit)="check($event)">
      <input class="field min-w-0 flex-1" inputmode="numeric" maxlength="6" placeholder="Enter pincode" aria-label="Delivery pincode" [value]="pincode()" (input)="pincode.set($any($event.target).value)" />
      <button type="submit" class="btn-light" [disabled]="delivery.checking()">{{ delivery.checking() ? 'Checking…' : 'Check' }}</button>
    </form>
    <div aria-live="polite" data-testid="delivery-result">
      @if (delivery.quote(); as quote) {
        @if (quote.serviceable) {
<<<<<<< HEAD
          <p class="mt-2 text-sm font-medium text-primary">Delivery available to @if (quote.district) { {{ quote.district }}, {{ quote.state }} ({{ quote.pincode }}). } @else { pincode {{ quote.pincode }}. }</p>
          <p class="text-sm">@if (quote.distanceKm) { About {{ quote.distanceKm }} km · } {{ charge() ? (charge() | currency: 'INR' : 'symbol' : '1.0-0') : 'FREE' }} delivery · by {{ quote.estimatedDate | date: 'EEE, d MMM' }} ({{ quote.days }} {{ quote.days === 1 ? 'day' : 'days' }})</p>
        } @else {
          <p role="alert" class="field-error">{{ quote.message }}</p>
=======
          <p class="mt-2 text-sm font-medium text-primary">Delivery available to {{ quote.locationName }}, {{ quote.city }} ({{ quote.pincode }}).</p>
          <p class="text-sm font-semibold" data-testid="delivery-eta">Estimated delivery by {{ quote.estimatedDate | date: 'EEEE, d MMM y' }} ({{ quote.days }} {{ quote.days === 1 ? 'day' : 'days' }})</p>
          <p class="text-sm">About {{ quote.distanceKm }} km · {{ charge() ? (charge() | currency: 'INR' : 'symbol' : '1.0-0') : 'FREE' }} delivery</p>
        } @else {
          <p role="alert" class="field-error text-sm font-semibold" data-testid="delivery-unavailable">{{ quote.message }}</p>
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
        }
      }
    </div>
  `,
  host: { class: 'block' },
})
export class PincodeCheckComponent {
  protected readonly delivery = inject(DeliveryService);
  /** Value of the goods, used for the free-delivery rule. */
  readonly amount = input(0);
  protected readonly pincode = linkedSignal(() => this.delivery.quote()?.pincode ?? '');
  protected readonly charge = computed(() => this.delivery.chargeFor(this.amount()));

  protected check(event: Event): void {
    event.preventDefault();
    void this.delivery.check(this.pincode());
  }
}
