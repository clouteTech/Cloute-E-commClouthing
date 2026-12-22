/** An invoice exactly as the server issued it. Amounts are in rupees. */
export interface Invoice {
  invoiceNumber: string;
  /** ISO timestamp the invoice was issued. */
  invoiceDate: string;
  generatedAt: string;
  status: 'Issued' | 'Cancelled';
  orderId: string;
  orderDate: string;
<<<<<<< HEAD
  /** Sent by the demo store only. */
  orderStatus?: string;
  deliveryStatus?: string;
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  payment: { method: string; status: string };
  company: InvoiceCompany;
  customer: { id: string; code: string; name: string; email: string; mobile: string };
  billingAddress: InvoiceAddress;
  shippingAddress: InvoiceAddress;
  placeOfSupply: string;
  supplyType: 'intra-state' | 'inter-state';
  lines: InvoiceLine[];
  totals: InvoiceTotals;
  terms: string[];
}

export interface InvoiceCompany {
  name: string;
  legalName: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  email: string;
  phone: string;
}

export interface InvoiceAddress {
  name: string;
  line: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
}

export interface InvoiceLine {
  sno: number;
  productId: string;
  name: string;
<<<<<<< HEAD
  category?: string;
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  /** Colour and size, if the product has them. */
  variant: string;
  image: string;
  quantity: number;
  /** Price before discount (MRP). */
  unitPrice: number;
  discount: number;
  gstRate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** GST contained in `total`. */
  tax: number;
  /** What the customer pays for the line, GST included. */
  total: number;
}

export interface InvoiceGstRow {
  rate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
}

export interface InvoiceTotals {
  /** Products at original prices. */
  subtotal: number;
  discount: number;
  goodsTotal: number;
  /** Delivery charge, GST included. */
  shipping: number;
  shippingGstRate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  grandTotal: number;
  gstSummary: InvoiceGstRow[];
}

/** One row of the administrator's invoice list. */
export interface InvoiceSummary {
  orderId: string;
  invoiceNumber: string;
  generatedAt: string;
  status: 'Issued' | 'Cancelled';
}
