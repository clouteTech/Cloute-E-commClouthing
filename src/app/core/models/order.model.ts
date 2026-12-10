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

export interface Order {
  id: string;
  placedAt: string;
  lines: CartLine[];
  summary: OrderSummary;
  address: Address;
  payment: string;
}
