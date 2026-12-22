import { CurrencyPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowRight } from '@lucide/angular';
import { Order } from '../../../../core/models/order.model';

@Component({
  selector: 'app-shipment-details',
  imports: [CurrencyPipe, RouterLink, LucideArrowRight],
  templateUrl: './shipment-details.component.html',
})
export class ShipmentDetailsComponent {
  readonly order = input.required<Order>();
  readonly cancellable = input(false);
  readonly cancelled = input(false);
  readonly cancelRequested = output<void>();
}
