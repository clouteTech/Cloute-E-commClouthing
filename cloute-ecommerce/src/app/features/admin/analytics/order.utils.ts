import { Order } from '../../../core/models/order.model';
import { orderStatus } from '../../../core/utils/order-status';
import { OrderBucket, SampleOrder } from './analytics.models';

/** Maps the store's seven order stages onto the four shown in the console. */
export function orderBucket(order: Order): OrderBucket {
  const sample = (order as Partial<SampleOrder>).sampleStatus;
  if (sample) return sample;
  const status = orderStatus(order);
  if (status === 'Cancelled' || status === 'Delivered') return status;
  return status === 'Shipped' || status === 'Out for Delivery' ? 'Shipped' : 'Processing';
}

/** Cancelled orders are never counted as money received. */
export const isRevenue = (order: Order) => orderBucket(order) !== 'Cancelled';

/** Browser storage is untrusted: one incomplete record would stop a whole page from rendering. */
export function isCompleteOrder(order: Order): boolean {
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
