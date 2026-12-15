import { Injectable, computed, inject, signal } from '@angular/core';
import { Order } from '../../../core/models/order.model';
import { OrderService } from '../../../core/services/order.service';
import { ProductService } from '../../../core/services/product.service';
import { monthKey, monthRange, shiftMonth } from './month.utils';
import { buildSampleOrders } from './sample.data';
import { UserStore } from './user.store';

/** Everything the admin pages read. Swap the sources here when the APIs exist. */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly orderService = inject(OrderService);
  readonly catalogue = inject(ProductService);

  readonly profile = { name: 'Priya Sharma', firstName: 'Priya', role: 'Super Admin' };
  readonly users = inject(UserStore).users;

  readonly useSampleOrders = signal(false);
  private readonly sampleOrders = computed(() => buildSampleOrders(this.catalogue.products()));

  private readonly savedOrders = computed(() => this.orderService.orders().filter(isCompleteOrder));
  /** Saved records the console cannot display, for example from an older version of the app. */
  readonly skippedOrders = computed(() => this.orderService.orders().length - this.savedOrders().length);

  /** Newest first. */
  readonly orders = computed(() =>
    [...(this.useSampleOrders() ? this.sampleOrders() : this.savedOrders())].sort((a, b) =>
      b.placedAt.localeCompare(a.placedAt),
    ),
  );

  readonly months = Array.from({ length: 12 }, (_, i) => monthRange(shiftMonth(monthKey(new Date()), -i)));
  readonly month = signal(monthKey(new Date()));
}

/** Browser storage is untrusted: one incomplete record would stop a whole page from rendering. */
function isCompleteOrder(order: Order): boolean {
  return (
    typeof order?.id === 'string' &&
    !Number.isNaN(Date.parse(order.placedAt)) &&
    Number.isFinite(order.summary?.total) &&
    typeof order.address?.name === 'string' &&
    typeof order.payment === 'string' &&
    Array.isArray(order.lines) &&
    order.lines.every((line) => line?.product && Number.isFinite(line.quantity))
  );
}
