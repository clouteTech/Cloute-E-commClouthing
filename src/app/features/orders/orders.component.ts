import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Order } from '../../core/models/order.model';
import { CartLine } from '../../core/models/product.model';
import { InvoiceService } from '../../core/services/invoice.service';
import { OrderService } from '../../core/services/order.service';
import { ReturnService } from '../../core/services/return.service';
import { ReviewService } from '../../core/services/review.service';
import { ReviewFormComponent } from '../../shared/components/review-form/review-form.component';
import { expectedDelivery, isCancelled, orderStatus, paymentState } from '../../core/utils/order-status';
import { daysLeftText, returnBadge, returnWindow, trackLabel } from '../../core/utils/return-status';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, ReviewFormComponent],
  templateUrl: './orders.component.html',
})
export class OrdersComponent {
  protected readonly orders = inject(OrderService);

  protected readonly returns = inject(ReturnService);

  private readonly invoices = inject(InvoiceService);

  protected readonly reviews = inject(ReviewService);

  /** The order line whose Rate & Review dialog is open. */
  protected readonly reviewing = signal<{ order: Order; line: CartLine } | null>(null);

  protected readonly status = orderStatus;
  protected readonly payment = paymentState;
  protected readonly expected = expectedDelivery;

  protected delivered(order: Order): boolean {
    return orderStatus(order) === 'Delivered';
  }
  protected readonly badge = returnBadge;
  protected readonly trackLabel = trackLabel;
  protected readonly daysLeftText = daysLeftText;

  /** Order whose invoice PDF is being prepared. */
  protected readonly downloading = signal<string | null>(null);

  /** Optional ?open=<order id> query parameter expands that order. */
  readonly open = input<string>();

  protected readonly openId = linkedSignal<string | null>(() => this.open() ?? null);

  constructor() {
    void this.orders.reload(); // picks up changes such as a corrected order date
    void this.returns.reload(); // picks up status changes made by the store
  }

  /** Invoices exist for every order that has not been cancelled. */
  protected hasInvoice(order: Order): boolean {
    return !isCancelled(order);
  }

  /** Return, refund and exchange state of one order, for choosing which buttons to show. */
  protected returnState(order: Order) {
    const requests = this.returns.forOrder(order.id);
    const window = returnWindow(order);
    const requestable = order.lines.some((l) => !requests.some((r) => r.lineKey === l.key));
    return { requests, window, requestable };
  }

  protected async downloadInvoice(id: string): Promise<void> {
    this.downloading.set(id);
    await this.invoices.download(id);
    this.downloading.set(null);
  }

  /** The customer's review of this product, if they wrote one (from this order or another). */
  protected myReview(line: CartLine) {
    return this.reviews.myReview(line.product.id);
  }

  protected toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }
}
