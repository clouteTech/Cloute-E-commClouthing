import invoiceSettings from '../../../../server/config/invoice.json';
import { CATEGORIES } from '../data/categories.data';
import { AuthUser } from '../models/auth.model';
import { Invoice, InvoiceAddress } from '../models/invoice.model';
import { Order } from '../models/order.model';
import { GstError, addRupees, gstTotals, lineTax } from '../tax/gst';
import { GSTIN_PATTERN, findState, stateWithCode, supplyTypeFor } from '../tax/gst-states';
import { orderProgress, orderStatus } from '../utils/order-status';
import { lineProfile } from '../utils/pricing';

/** The part of an invoice that is frozen when it is issued. Status fields are worked out when it is read. */
export type InvoiceSnapshot = Omit<Invoice, 'status' | 'payment' | 'orderStatus' | 'deliveryStatus'>;

const amount = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Builds the invoice from what was stored on the order, never from today's catalogue, and works out its GST.
 * `buyer` is passed only while the order is being placed; older orders use the contact details saved with them.
 *
 * Orders that carry `summary.tax` had GST added to the price after discount. Older orders were charged prices that
 * already contained GST, so their GST is taken out of what was paid and their total does not change.
 * Throws GstError when the delivery state or a product's GST rate is missing.
 */
export function buildSnapshot(order: Order, invoiceNumber: string, buyer?: AuthUser, loginEmail = ''): InvoiceSnapshot {
  const { company } = invoiceSettings;
  const saved = (order.address ?? {}) as Partial<Order['address']>;
  const address: InvoiceAddress = {
    name: text(saved.name), line: [text(saved.line), text(saved.line2)].filter(Boolean).join(', '), city: text(saved.city),
    state: text(saved.state), pincode: text(saved.pincode), phone: text(saved.phone),
  };
  const supply = supplyTypeFor(company.state, address.state);
  const state = findState(address.state)!;
  address.state = state.name;
  const inclusive = amount(order.summary?.tax) === null;

  const lines = (Array.isArray(order.lines) ? order.lines : []).map((line, index) => {
    const quantity = amount(line?.quantity) ?? 0;
    if (quantity <= 0) throw new GstError(`The quantity of ${text(line?.product?.name) || 'a product'} is missing.`);
    const value = amount(line?.total) ?? (amount(line?.product?.price) ?? NaN) * quantity;
    const price = value / quantity;
    const mrp = Math.max(amount(line?.product?.originalPrice) ?? price, price);
    const { rate, hsn } = lineProfile({ ...line, total: value });
    const tax = lineTax(value, rate, supply, inclusive);
    return {
      sno: index + 1,
      productId: text(line?.product?.id),
      name: text(line?.product?.name) || 'Product details unavailable',
      category: CATEGORIES.find((c) => c.id === line?.product?.category)?.name ?? text(line?.product?.category),
      variant: [text(line?.color), text(line?.size)].filter(Boolean).join(' / '),
      image: text(line?.product?.image),
      hsn,
      quantity,
      unitPrice: mrp,
      price,
      discount: Math.max(0, addRupees(mrp * quantity, -value)),
      gstRate: rate,
      taxableValue: tax.taxable,
      cgst: tax.cgst,
      sgst: tax.sgst,
      igst: tax.igst,
      tax: tax.tax,
      total: tax.total,
    };
  });
  if (!lines.length) throw new GstError('This order has no products, so there is no invoice.');

  const gst = gstTotals(lines.map((l) => ({ ...l, taxable: l.taxableValue, rate: l.gstRate })));
  const goods = addRupees(...lines.map((l) => l.total));
  const shipping = amount(order.summary?.delivery) ?? 0;
  const grandTotal = addRupees(goods, shipping);
  const charged = amount(order.summary?.total);
  if (charged !== null && Math.abs(charged - grandTotal) > 0.005) {
    throw new GstError(`The invoice total (₹${grandTotal}) does not match the order total (₹${charged}).`);
  }
  const subtotal = addRupees(...lines.map((l) => l.unitPrice * l.quantity));
  const gstin = text(saved.gstin).toUpperCase();

  return {
    invoiceNumber,
    invoiceDate: order.placedAt,
    generatedAt: new Date().toISOString(),
    orderId: order.id,
    orderDate: order.placedAt,
    company: { ...company, name: 'Cloute Technologies Pvt Ltd' },
    customer: {
      id: buyer?.id ?? '',
      code: '',
      name: text(buyer?.name) || address.name,
      email: text(buyer?.email) || text(saved.email) || loginEmail,
      mobile: text(buyer?.mobile) || address.phone,
      ...(GSTIN_PATTERN.test(gstin) ? { gstin } : {}),
    },
    billingAddress: address,
    shippingAddress: address,
    placeOfSupply: stateWithCode(state),
    supplyType: supply,
    taxMode: inclusive ? 'inclusive' : 'exclusive',
    lines,
    totals: {
      subtotal,
      discount: addRupees(...lines.map((l) => l.discount)),
      goodsTotal: goods,
      shipping,
      shippingGstRate: 0,
      taxableAmount: gst.taxable,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      totalTax: gst.tax,
      grandTotal,
      gstSummary: gst.slabs,
    },
    terms: [
      inclusive
        ? 'Prices on this order were inclusive of GST. The tax shown is the GST contained in the amount paid.'
        : 'GST is charged on the price after discount, at the rate shown for each product. No GST is charged on delivery.',
      ...invoiceSettings.terms.slice(1),
    ],
  };
}

/**
 * Invoices saved before GST was calculated show no tax. Recalculates one, keeping its number, date and customer.
 * Returns true if the snapshot changed and should be saved.
 */
export function upgradeSnapshot(order: Order): boolean {
  const old = order.invoice;
  if (!old || old.taxMode) return false;
  let fresh: InvoiceSnapshot;
  try {
    fresh = buildSnapshot(order, old.invoiceNumber);
  } catch (error) {
    if (error instanceof GstError) return false; // e.g. no valid state on an old address: keep the invoice as issued
    throw error;
  }
  order.invoice = {
    ...fresh,
    invoiceDate: old.invoiceDate,
    generatedAt: old.generatedAt,
    customer: { ...fresh.customer, ...old.customer, ...(fresh.customer.gstin ? { gstin: fresh.customer.gstin } : {}) },
  };
  return true;
}

/** The saved snapshot plus the order's status today. */
export function toInvoice(snapshot: InvoiceSnapshot, order: Order): Invoice {
  const status = orderStatus(order);
  const cancelled = status === 'Cancelled';
  const due = orderProgress(order).at(-1)!.date;
  const payment = cancelled ? 'Cancelled' : order.payment === 'Cash on Delivery' ? 'Pending (pay on delivery)' : 'Not charged (demo)';
  return {
    ...snapshot,
    status: cancelled ? 'Cancelled' : 'Issued',
    payment: { method: order.payment || 'Not recorded', status: payment },
    orderStatus: status,
    deliveryStatus: cancelled
      ? 'Cancelled'
      : status === 'Delivered'
        ? 'Delivered'
        : `Expected by ${due.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`,
  };
}
