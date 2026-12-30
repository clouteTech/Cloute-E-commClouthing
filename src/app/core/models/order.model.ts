import { CartLine } from './product.model';

export interface OrderSummary {
  /** Total at original prices. */
  subtotal: number;
  discount: number;
  delivery: number;
  /** Price after discount, before GST. Absent on orders placed while prices included GST. */
  taxable?: number;
  /** GST added to the taxable amount. Absent on orders placed while prices included GST. */
  tax?: number;
  /** Set when GST could not be worked out for some product: the order cannot be placed. */
  taxError?: string;
  /** Goods + GST + delivery. */
  total: number;
  /** True while no pincode has been checked, so delivery is not in the total yet. */
  deliveryPending?: boolean;
}

export interface Address {
  id: string;
  name: string;
  label: string;
  line: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email?: string;
  /** The customer's GSTIN, for business purchases. Optional. */
  gstin?: string;
}

export interface ReturnRequest {
  type: 'return' | 'exchange';
  reason: string;
  note?: string;
  requestedAt: string;
}

export interface Shipment {
  carrier: string;
  trackingNumber: string;
}

/** Who placed an order, as it was when they placed it. */
export interface OrderCustomer {
  name: string;
  /** 10 digits. */
  mobile: string;
  email?: string;
}

export interface Order {
  id: string;
  placedAt: string;
  /**
   * The customer's account id: the one owner whose My Orders lists it. "guest:<mobile>" for a guest whose number
   * has no account yet. Absent on orders placed before it was recorded.
   */
  customerId?: string;
  customer?: OrderCustomer;
  lines: CartLine[];
  summary: OrderSummary;
  address: Address;
  payment: string;
  /** Set when the customer cancels before the order ships. */
  cancelledAt?: string;
  /** Courier details. Not captured at checkout yet: filled in once an order ships. */
  shipment?: Shipment;
  returnRequest?: ReturnRequest;
  delivery?: { pincode: string; distanceKm: number; days: number };
  /** Sample orders: their delivery status before an administrator changes it. Real orders start from their order date. */
  tracking?: import('../delivery/delivery-status').DeliveryRecord;
  /** Demo mode: the invoice as issued, kept with the order so later edits never change it. */
  invoice?: import('../demo/demo-invoice').InvoiceSnapshot;
}

export interface OrderDateChange {
  oldDate: string;
  newDate: string;
  reason: string;
  changedBy: string;
  changedAt: string;
}
