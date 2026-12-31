/**
 * Demo mode: starting return and exchange requests for Return & Refund Management, made once per browser from the
 * delivered sample orders that Order Management already lists (core/delivery/sample-orders.ts). Only Bengaluru and
 * Chennai orders are used, so each request belongs to the warehouse that dispatched it. Courier and payment references
 * are marked SAMPLE so they are never mistaken for real ones. Real customer requests are added alongside them.
 */
import { Warehouse } from '../delivery/pincode-directory';
import { sampleOrders } from '../delivery/sample-orders';
import { summarize } from '../utils/pricing';
import { RETURN_WINDOW_DAYS } from '../utils/return-status';
import type { DemoReturn, ReturnsData } from './demo-returns';

const HOUR = 3_600_000;
const STAFF = 'Store admin';
const REASONS = ['Product damaged', 'Size or fit issue', 'Wrong product received', 'Product defective', 'Product not as described'];
/** City of the sample order → the warehouse that dispatches to it. */
const WAREHOUSE_OF: Record<string, string> = { Bengaluru: 'WH-BLR', Chennai: 'WH-CHN' };

const RETURN_STEPS = ['Return Requested', 'Return Approved', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Refund Initiated', 'Refund Completed'];
const EXCHANGE_STEPS = ['Exchange Requested', 'Exchange Approved', 'Courier Scheduled', 'Product Picked Up', 'Product Received', 'Replacement Processing', 'Replacement Shipped', 'Exchange Completed'];
/** One request per entry, in this order, alternating Bangalore and Chennai: every stage appears in both warehouses' lists. */
const PLAN: { type: 'return' | 'exchange'; status: string }[] = [
  ...RETURN_STEPS.flatMap((status) => [{ type: 'return' as const, status }, { type: 'return' as const, status }]),
  { type: 'return', status: 'Return Rejected' }, { type: 'return', status: 'Return Rejected' },
  ...['Exchange Requested', 'Exchange Approved', 'Courier Scheduled', 'Product Received', 'Replacement Shipped', 'Exchange Completed'].map((status) => ({ type: 'exchange' as const, status })),
];

/** Adds the sample requests the first time Return & Refund Management is opened in this browser. */
export function addSampleReturns(db: ReturnsData & { returnsSampled?: boolean }, warehouses: readonly Warehouse[]): void {
  if (db.returnsSampled) return;
  db.returnsSampled = true;
  const list = (db.returns ??= []);
  const now = Date.now();
  const byWarehouse = new Map<string, ReturnType<typeof sampleOrders>[number][]>();
  for (const order of sampleOrders()) {
    const id = WAREHOUSE_OF[order.address.city];
    const delivered = order.tracking?.status === 'Delivered' ? Date.parse(order.tracking.updatedAt) : NaN;
    // Delivered over a day ago, so every stage (2 hours after delivery, then every 3 hours) has happened by now.
    if (!id || !(delivered < now - 24 * HOUR)) continue;
    byWarehouse.set(id, [...(byWarehouse.get(id) ?? []), order]);
  }

  PLAN.forEach((plan, i) => {
    const warehouseId = i % 2 ? 'WH-CHN' : 'WH-BLR';
    const order = byWarehouse.get(warehouseId)?.[Math.floor(i / 2)];
    const warehouse = warehouses.find((w) => w.id === warehouseId);
    if (!order || !warehouse) return;
    const line = order.lines[0];
    const deliveredAt = Date.parse(order.tracking!.updatedAt);
    const steps = plan.type === 'exchange' ? EXCHANGE_STEPS : RETURN_STEPS;
    const reached = plan.status === 'Return Rejected' ? [steps[0], plan.status] : steps.slice(0, steps.indexOf(plan.status) + 1);
    const at = (step: number) => new Date(deliveredAt + 2 * HOUR + step * 3 * HOUR).toISOString();
    const reason = REASONS[i % REASONS.length];
    const id = `RET-${String(10_000_000 + i * 7_919 + 1_000).padStart(8, '0')}`;
    const stamp = (status: string) => (reached.includes(status) ? at(reached.indexOf(status)) : undefined);
    const ref = id.replace('RET-', '');
    const scheduled = stamp('Courier Scheduled');

    const request: DemoReturn = {
      id,
      customerKey: `sample:${order.id}`,
      orderId: order.id,
      lineKey: line.key,
      product: { productId: line.product.id, name: line.product.name, image: line.product.image, price: line.product.price, quantity: line.quantity },
      type: plan.type,
      reason,
      note: '',
      photoCount: 0,
      refundAmount: plan.type === 'return' ? summarize([line], 0).total : 0,
      refundMethod: plan.type === 'return' ? `Original payment method (${order.payment})` : '',
      refundReference: stamp('Refund Completed') ? `SAMPLE-UTR-${ref}` : '',
      status: plan.status,
      rejectionReason: plan.status === 'Return Rejected' ? 'Photos show the product was used after delivery.' : '',
      deliveredOn: new Date(deliveredAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      deadlineOn: new Date(deliveredAt + RETURN_WINDOW_DAYS * 24 * HOUR).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      createdAt: at(0),
      updatedAt: at(reached.length - 1),
      customer: { id: `sample:${order.id}`, name: order.address.name, email: '', mobile: order.address.phone },
      order: { id: order.id, placedAt: order.placedAt, payment: order.payment, total: order.summary.total, address: order.address },
      warehouse: { id: warehouse.id, name: warehouse.name, city: warehouse.city },
      ...(scheduled
        ? { courier: { partner: 'Sample courier', trackingNumber: `SAMPLE-AWB-${ref}`, pickupDate: new Date(Date.parse(scheduled)).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), scheduledAt: scheduled } }
        : {}),
      ...(stamp('Product Picked Up') ? { pickedUpAt: stamp('Product Picked Up') } : {}),
      ...(stamp('Product Received') ? { receivedAt: stamp('Product Received') } : {}),
      ...(stamp('Refund Initiated') ? { refundInitiatedAt: stamp('Refund Initiated') } : {}),
      ...(stamp('Refund Completed') ? { refundCompletedAt: stamp('Refund Completed') } : {}),
      events: reached.map((status, step) => ({
        status,
        note: step === 0 ? reason : status === 'Return Rejected' ? 'Photos show the product was used after delivery.' : '',
        at: at(step),
        byName: step === 0 ? order.address.name : STAFF,
        byRole: step === 0 ? 'customer' : 'admin',
      })),
    };
    list.push(request);
  });
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
