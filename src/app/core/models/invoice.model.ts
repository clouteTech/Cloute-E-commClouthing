/** An invoice exactly as the server issued it. Amounts are in rupees. */
export interface Invoice {
  invoiceNumber: string;
  /** ISO timestamp the invoice was issued. */
  invoiceDate: string;
  generatedAt: string;
  status: 'Issued' | 'Cancelled';
  orderId: string;
  orderDate: string;
  /** Sent by the demo store only. */
  orderStatus?: string;
  deliveryStatus?: string;
  payment: { method: string; status: string };
  company: InvoiceCompany;
  customer: { id: string; code: string; name: string; email: string; mobile: string; gstin?: string };
  billingAddress: InvoiceAddress;
  shippingAddress: InvoiceAddress;
  /** "Karnataka (29)": the delivery state, which decides the tax. */
  placeOfSupply: string;
  /** Same state as the seller: CGST + SGST. Different state: IGST. */
  supplyType: 'intra-state' | 'inter-state';
  /** exclusive: GST added to the price. inclusive: older orders, whose prices already contained GST. Absent on invoices made before GST was shown. */
  taxMode?: 'exclusive' | 'inclusive';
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
  /** The store's web address, e.g. cloute.in. Older invoices have none. */
  website?: string;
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
  category?: string;
  /** Colour and size, if the product has them. */
  variant: string;
  image: string;
  hsn?: string;
  quantity: number;
  /** Price before discount (MRP). */
  unitPrice: number;
  /** Selling price of one unit after discount, as listed: before GST, or including it on older orders. */
  price?: number;
  discount: number;
  gstRate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  /** GST contained in `total`. */
  tax: number;
  /** Taxable value + GST: what the customer pays for the line. */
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
  /** Delivery charge. No GST is charged on it. */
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
