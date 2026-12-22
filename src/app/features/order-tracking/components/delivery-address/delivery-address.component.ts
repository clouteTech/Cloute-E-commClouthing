import { Component, input } from '@angular/core';
import { LucideMapPin } from '@lucide/angular';
import { Address } from '../../../../core/models/order.model';

@Component({
  selector: 'app-delivery-address',
  imports: [LucideMapPin],
  templateUrl: './delivery-address.component.html',
})
export class DeliveryAddressComponent {
  readonly address = input.required<Address>();
}
