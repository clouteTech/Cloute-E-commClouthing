/** Turns the orders saved by the store into the same daily records the sample data uses. */
import { Order } from '../../../core/models/order.model';
import { Product } from '../../../core/models/product.model';
import { DailyRecord } from './analytics.models';
import { addDays, toKey } from './date.utils';
import { isRevenue, orderBucket } from './order.utils';

export function emptyDay(date: string): DailyRecord {
  return { date, revenue: 0, orders: 0, status: { Delivered: 0, 'Courier Placed': 0, Processing: 0, Cancelled: 0 }, categories: {}, products: {} };
}

/** One record for every day from the first order (at least a year back) to today. */
export function storeDays(orders: readonly Order[], categoryName: (id: Product['category']) => string): DailyRecord[] {
  const today = toKey(new Date());
  const earliest = orders.reduce((min, o) => {
    const key = toKey(new Date(o.placedAt));
    return key < min ? key : min;
  }, addDays(today, -365));

  const byDate = new Map<string, DailyRecord>();
  for (let date = earliest; date <= today; date = addDays(date, 1)) byDate.set(date, emptyDay(date));

  for (const order of orders) {
    const day = byDate.get(toKey(new Date(order.placedAt)));
    if (!day) continue;
    day.orders++;
    day.status[orderBucket(order)]++;
    if (!isRevenue(order)) continue;
    day.revenue += order.summary.total;
    for (const line of order.lines) {
      const category = categoryName(line.product.category);
      day.categories[category] = (day.categories[category] ?? 0) + line.total;
      const product = (day.products[line.product.name] ??= { units: 0, revenue: 0 });
      product.units += line.quantity;
      product.revenue += line.total;
    }
  }
  return [...byDate.values()];
}
