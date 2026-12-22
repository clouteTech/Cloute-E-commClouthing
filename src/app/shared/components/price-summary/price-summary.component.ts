import { Component, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { OrderSummary } from '../../../core/models/order.model';

@Component({
  selector: 'app-price-summary',
  imports: [CurrencyPipe],
  template: `
    <dl class="space-y-3 text-sm">
      <div class="flex justify-between"><dt class="text-muted">Subtotal</dt><dd data-testid="subtotal">{{ totals().subtotal | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
      <div class="flex justify-between"><dt class="text-muted">Discount</dt><dd data-testid="discount" class="text-primary">− {{ totals().discount | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
      <div class="flex justify-between"><dt class="text-muted">Delivery Charges</dt><dd data-testid="delivery">{{ totals().deliveryPending ? 'Enter pincode' : totals().delivery ? (totals().delivery | currency: 'INR' : 'symbol' : '1.0-0') : 'FREE' }}</dd></div>
      <div class="flex items-center justify-between rounded-xl bg-primary/10 p-4 font-semibold">
        <dt>Total Amount</dt><dd data-testid="total" class="text-xl font-bold">{{ totals().total | currency: 'INR' : 'symbol' : '1.0-0' }}</dd>
      </div>
    </dl>
  `,
  host: { class: 'block' },
})
export class PriceSummaryComponent {
  readonly totals = input.required<OrderSummary>();
}
