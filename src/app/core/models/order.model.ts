import { CartLine } from './product.model';

export interface OrderSummary {
  /** Total at original prices. */
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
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

export interface Order {
  id: string;
  placedAt: string;
  lines: CartLine[];
  summary: OrderSummary;
  address: Address;
  payment: string;
  /** Set when the customer cancels before the order ships. */
  cancelledAt?: string;
  /** Courier details. Not captured at checkout yet: filled in once an order ships. */
  shipment?: Shipment;
  returnRequest?: ReturnRequest;
}
