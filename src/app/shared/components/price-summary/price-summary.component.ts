import { Component, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { OrderSummary } from '../../../core/models/order.model';

/** How the GST in the summary splits, once the delivery state is known. */
export interface GstSplit {
  supply: 'intra-state' | 'inter-state';
  cgst: number;
  sgst: number;
  igst: number;
}

@Component({
  selector: 'app-price-summary',
  imports: [CurrencyPipe],
  template: `
    @let t = totals();
    <dl class="space-y-3 text-sm">
      <div class="flex justify-between"><dt class="text-muted">Subtotal</dt><dd data-testid="subtotal">{{ t.subtotal | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
      <div class="flex justify-between"><dt class="text-muted">Discount</dt><dd data-testid="discount" class="text-primary">− {{ t.discount | currency: 'INR' : 'symbol' : '1.0-0' }}</dd></div>
      @if (t.tax !== undefined) {
        @if (split(); as s) {
          @if (s.supply === 'intra-state') {
            <div class="flex justify-between"><dt class="text-muted">CGST</dt><dd data-testid="cgst">+ {{ s.cgst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
            <div class="flex justify-between"><dt class="text-muted">SGST</dt><dd data-testid="sgst">+ {{ s.sgst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
          } @else {
            <div class="flex justify-between"><dt class="text-muted">IGST</dt><dd data-testid="igst">+ {{ s.igst | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
          }
        } @else {
          <div class="flex justify-between"><dt class="text-muted">GST</dt><dd data-testid="gst">+ {{ t.tax | currency: 'INR' : 'symbol' : '1.2-2' }}</dd></div>
        }
      }
      <div class="flex justify-between"><dt class="text-muted">Delivery Charges</dt><dd data-testid="delivery">{{ t.deliveryPending ? 'Enter pincode' : t.delivery ? (t.delivery | currency: 'INR' : 'symbol' : '1.0-0') : 'FREE' }}</dd></div>
      <div class="flex items-center justify-between rounded-xl bg-primary/10 p-4 font-semibold">
        <dt>Total Amount</dt><dd data-testid="total" class="text-xl font-bold">{{ t.total | currency: 'INR' : 'symbol' : '1.2-2' }}</dd>
      </div>
    </dl>
    @if (t.taxError) { <p class="mt-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-800" role="alert" data-testid="tax-error">{{ t.taxError }}</p> }
  `,
  host: { class: 'block' },
})
export class PriceSummaryComponent {
  readonly totals = input.required<OrderSummary>();
  /** Shown as CGST + SGST or IGST instead of one GST line. */
  readonly split = input<GstSplit | null>(null);
}
