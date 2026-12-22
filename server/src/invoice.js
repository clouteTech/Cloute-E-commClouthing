// Invoices: numbering, GST and the stored invoice record. Everything the invoice page and the PDF show comes from here,
// so the preview and the download cannot disagree. Amounts are worked out in paise (integers) and returned in rupees.
import { config } from './config.js';
import { istDay } from './dates.js';
import { transaction } from './db.js';
import { HttpError } from './http.js';
import { orderStatus } from './order-status.js';

const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => paise / 100;
const stateKey = (state) => String(state ?? '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z]/g, '');

/** GST rate (%) for a product: its own rate, else its category's, else the default. */
export function gstRate(product, gst = config.invoice.gst) {
  const rate = gst.productRates?.[product.id] ?? gst.categoryRates?.[product.category] ?? gst.defaultRate;
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error(`Invalid GST rate for ${product.id}`);
  return rate;
}

/**
 * Splits a GST-inclusive amount into taxable value and tax. Prices in this store already include GST, so the tax is
 * taken out of the amount, never added on top, and the total stays what the customer was charged.
 * Intra-state supplies split the tax into CGST and SGST; inter-state supplies carry it all as IGST.
 */
export function splitInclusive(grossPaise, rate, intraState) {
  const taxable = Math.round((grossPaise * 100) / (100 + rate));
  const tax = grossPaise - taxable;
  const cgst = intraState ? Math.floor(tax / 2) : 0;
  const sgst = intraState ? tax - cgst : 0;
  return { gross: grossPaise, taxable, tax, cgst, sgst, igst: intraState ? 0 : tax };
}

const sum = (items, key) => items.reduce((total, item) => total + item[key], 0);

/** The frozen part of an invoice: customer, addresses, products and tax. */
export function computeInvoiceData(order, customer, settings = config.invoice) {
  const { company, gst } = settings;
  const address = order.address;
  const intra = stateKey(address.state) === stateKey(company.state);

  const rows = order.lines.map((line, index) => {
    const rate = gstRate(line.product, gst);
    const split = splitInclusive(toPaise(line.total), rate, intra);
    const mrp = toPaise(line.product.originalPrice) * line.quantity;
    return { line, index, rate, ...split, discount: Math.max(0, mrp - split.gross) };
  });
  const shippingRate = gst.shippingRate ?? gst.defaultRate;
  const shipping = splitInclusive(toPaise(order.summary.delivery ?? 0), shippingRate, intra);

  const goodsTotal = sum(rows, 'gross');
  const grandTotal = goodsTotal + shipping.gross;
  if (grandTotal !== toPaise(order.summary.total)) throw new Error(`Invoice total differs from order ${order.id}`);

  const everything = [...rows, ...(shipping.gross ? [{ rate: shippingRate, ...shipping }] : [])];
  const gstSummary = [...new Set(everything.map((r) => r.rate))].sort((a, b) => a - b).map((rate) => {
    const group = everything.filter((r) => r.rate === rate);
    return {
      rate,
      taxableValue: toRupees(sum(group, 'taxable')),
      cgst: toRupees(sum(group, 'cgst')),
      sgst: toRupees(sum(group, 'sgst')),
      igst: toRupees(sum(group, 'igst')),
      tax: toRupees(sum(group, 'tax')),
    };
  });

  return {
    company,
    customer: {
      id: customer.id,
      code: `CUS-${customer.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`,
      name: customer.name,
      email: customer.email,
      mobile: customer.mobile || address.phone,
    },
    // The store keeps one address per order, so billing and shipping are the same.
    billingAddress: address,
    shippingAddress: address,
    placeOfSupply: address.state,
    supplyType: intra ? 'intra-state' : 'inter-state',
    lines: rows.map((r) => ({
      sno: r.index + 1,
      productId: r.line.product.id,
      name: r.line.product.name,
      variant: [r.line.color, r.line.size].filter(Boolean).join(' / '),
      image: r.line.product.image,
      quantity: r.line.quantity,
      unitPrice: r.line.product.originalPrice,
      discount: toRupees(r.discount),
      gstRate: r.rate,
      taxableValue: toRupees(r.taxable),
      cgst: toRupees(r.cgst),
      sgst: toRupees(r.sgst),
      igst: toRupees(r.igst),
      tax: toRupees(r.tax),
      total: toRupees(r.gross),
    })),
    totals: {
      subtotal: toRupees(sum(rows, 'gross') + sum(rows, 'discount')),
      discount: toRupees(sum(rows, 'discount')),
      goodsTotal: toRupees(goodsTotal),
      shipping: toRupees(shipping.gross),
      shippingGstRate: shippingRate,
      taxableAmount: toRupees(sum(everything, 'taxable')),
      cgst: toRupees(sum(everything, 'cgst')),
      sgst: toRupees(sum(everything, 'sgst')),
      igst: toRupees(sum(everything, 'igst')),
      totalTax: toRupees(sum(everything, 'tax')),
      grandTotal: toRupees(grandTotal),
      gstSummary,
    },
    terms: settings.terms,
  };
}

/** Cash on delivery is paid once the order is delivered; other methods are paid at checkout. */
export function paymentStatus(order) {
  if (order.cancelledAt) return 'Cancelled';
  if (order.payment === 'Cash on Delivery') return orderStatus(order) === 'Delivered' ? 'Paid' : 'Pending';
  return 'Paid';
}

/** The invoice as the client sees it: frozen figures plus the order's current date, payment and status. */
export function toInvoice(row, order) {
  return {
    invoiceNumber: row.invoice_number,
    invoiceDate: row.generated_at,
    generatedAt: row.generated_at,
    status: order.cancelledAt ? 'Cancelled' : 'Issued',
    orderId: order.id,
    orderDate: order.placedAt,
    payment: { method: order.payment, status: paymentStatus(order) },
    ...JSON.parse(row.data_json),
  };
}

export const invoiceFor = (db, orderId) => db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(orderId);

/** Issues the invoice for an order. Call it inside a transaction: the next number is read and used atomically. */
export function issueInvoice(db, order, customer, now = new Date()) {
  const year = Number(istDay(now).slice(0, 4));
  const { next } = db.prepare('SELECT COALESCE(MAX(sequence), 0) + 1 AS next FROM invoices WHERE invoice_year = ?').get(year);
  const number = `${config.invoice.numberPrefix}-${year}-${String(next).padStart(4, '0')}`;
  db.prepare(
    'INSERT INTO invoices (invoice_number, invoice_year, sequence, order_id, user_id, generated_at, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(number, year, next, order.id, customer.id, now.toISOString(), JSON.stringify(computeInvoiceData(order, customer)));
  return invoiceFor(db, order.id);
}

/**
 * The invoice for an order, issued on first request for orders placed before invoices existed.
 * A cancelled order without an invoice gets none; one that was invoiced keeps it, marked Cancelled.
 */
export function ensureInvoice(db, order) {
  const existing = invoiceFor(db, order.id);
  if (existing) return toInvoice(existing, order);
  if (order.cancelledAt) throw new HttpError(409, 'No invoice is available for a cancelled order.');
  const row = transaction(db, () => {
    const customer = db.prepare('SELECT * FROM users WHERE id = ?').get(order.userId);
    return invoiceFor(db, order.id) ?? issueInvoice(db, order, customer);
  });
  return toInvoice(row, order);
}
