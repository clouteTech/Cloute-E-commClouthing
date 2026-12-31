export type ReturnType = 'return' | 'exchange';

export interface ReturnProduct {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
}

export interface ReturnEvent {
  status: string;
  note: string;
  at: string;
  byName: string;
  byRole: 'customer' | 'admin';
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  lineKey: string;
  product: ReturnProduct;
  type: ReturnType;
  reason: string;
  note: string;
  evidence: string[];
  refundAmount: number;
  refundMethod: string;
  refundReference: string;
  exchange?: { size?: string; color?: string };
  status: string;
  rejectionReason: string;
  deliveredOn: string;
  deadlineOn: string;
  createdAt: string;
  updatedAt: string;
  /** Statuses an administrator may move this request to. */
  nextStatuses: string[];
  /** The ordered steps of this request's flow, for the progress timeline. */
  flow: string[];
  customer?: { id: string; name: string; email: string; mobile: string };
  events?: ReturnEvent[];
  /** Warehouse the product goes back to: the one that dispatched the order, or the one chosen when booking the courier. */
  warehouse?: ReturnWarehouse;
  /** Courier booked for the pickup (Courier Scheduled). */
  courier?: ReturnCourier;
  pickedUpAt?: string;
  /** When the warehouse confirmed it received and checked the product. */
  receivedAt?: string;
  refundInitiatedAt?: string;
  refundCompletedAt?: string;
}

export interface ReturnWarehouse {
  id: string;
  name: string;
  city: string;
}

export interface ReturnCourier {
  partner: string;
  trackingNumber: string;
  /** yyyy-mm-dd */
  pickupDate: string;
  scheduledAt: string;
}

export interface AdminReturnDetail extends ReturnRequest {
  order: { id: string; placedAt: string; payment: string; total: number; address: { name: string; line: string; line2?: string; city: string; state: string; pincode: string; phone: string } };
  eligibilityAtRequest: { deliveredOn: string; deadlineOn: string; withinWindow: boolean };
}

export interface ReturnLineOption {
  key: string;
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
  total: number;
  canRequest: boolean;
  existing?: { id: string; type: ReturnType; status: string };
  variants: { sizes: string[]; colors: string[]; availableSizes: string[]; availableColors: string[] };
}

export interface ReturnEligibility {
  orderId: string;
  windowDays: number;
  reasons: string[];
  eligible: boolean;
  code: 'OK' | 'CANCELLED' | 'NOT_DELIVERED' | 'EXPIRED';
  message: string;
  deliveredOn: string;
  deadlineOn: string;
  daysLeft?: number;
  lines: ReturnLineOption[];
}

export interface NewReturn {
  orderId: string;
  lineKey: string;
  type: ReturnType;
  reason: string;
  note: string;
  evidence: string[];
  exchange?: { size?: string; color?: string };
}

export interface ReturnSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  refundProcessing: number;
  completed: number;
  exchanges: number;
  /** Requests per return warehouse, for the warehouse tabs; `none` counts those without one yet. */
  warehouses?: { id: string; name: string; city: string; active: boolean; total: number; open: number }[];
  unassigned?: number;
}

export interface ReturnPage {
  items: ReturnRequest[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AppNotification {
  id: number;
  requestId: string | null;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationFeed {
  unread: number;
  items: AppNotification[];
}
