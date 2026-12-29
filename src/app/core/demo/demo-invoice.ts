import invoiceSettings from '../../../../server/config/invoice.json';
import { CATEGORIES } from '../data/categories.data';
import { AuthUser } from '../models/auth.model';
import { Invoice, InvoiceAddress } from '../models/invoice.model';
import { Order } from '../models/order.model';
import { orderProgress, orderStatus } from '../utils/order-status';

/** The part of an invoice that is frozen when it is issued. Status fields are worked out when it is read. */
export type InvoiceSnapshot = Omit<Invoice, 'status' | 'payment' | 'orderStatus' | 'deliveryStatus'>;

const amount = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Builds the invoice from what was stored on the order, never from today's catalogue.
 * `buyer` is passed only while the order is being placed; older orders use the contact details saved with them.
 * No GST is split out: the store has no confirmed tax rates, and prices already include tax.
 */
export function buildSnapshot(order: Order, invoiceNumber: string, buyer?: AuthUser, loginEmail = ''): InvoiceSnapshot {
  const lines = (Array.isArray(order.lines) ? order.lines : []).map((line, index) => {
    const quantity = amount(line?.quantity) ?? 0;
    const price = amount(line?.product?.price);
    const total = amount(line?.total) ?? (price ?? 0) * quantity;
    const original = amount(line?.product?.originalPrice) ?? price ?? 0;
    return {
      sno: index + 1,
      productId: text(line?.product?.id),
      name: text(line?.product?.name) || 'Product details unavailable',
      category: CATEGORIES.find((c) => c.id === line?.product?.category)?.name ?? text(line?.product?.category),
      variant: [text(line?.color), text(line?.size)].filter(Boolean).join(' / '),
      image: text(line?.product?.image),
      quantity,
      unitPrice: Math.max(original, quantity ? total / quantity : 0),
      discount: Math.max(0, original * quantity - total),
      gstRate: 0, taxableValue: total, cgst: 0, sgst: 0, igst: 0, tax: 0,
      total,
    };
  });

  const goods = lines.reduce((sum, l) => sum + l.total, 0);
  const shipping = amount(order.summary?.delivery) ?? 0;
  const discount = amount(order.summary?.discount) ?? lines.reduce((sum, l) => sum + l.discount, 0);
  const grandTotal = amount(order.summary?.total) ?? goods + shipping;

  const saved = (order.address ?? {}) as Partial<Order['address']>;
  const address: InvoiceAddress = {
    name: text(saved.name), line: text(saved.line), city: text(saved.city),
    state: text(saved.state), pincode: text(saved.pincode), phone: text(saved.phone),
  };
  const { company } = invoiceSettings;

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
    },
    billingAddress: address,
    shippingAddress: address,
    placeOfSupply: address.state,
    supplyType: 'intra-state',
    lines,
    totals: {
      subtotal: amount(order.summary?.subtotal) ?? goods + discount,
      discount,
      goodsTotal: goods,
      shipping,
      shippingGstRate: 0, taxableAmount: grandTotal, cgst: 0, sgst: 0, igst: 0, totalTax: 0,
      grandTotal,
      gstSummary: [],
    },
    terms: [
      'Prices are inclusive of all taxes.',
      ...invoiceSettings.terms.slice(1),
    ],
  };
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
