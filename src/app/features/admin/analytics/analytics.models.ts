import { Order } from '../../../core/models/order.model';

export const ORDER_BUCKETS = ['Delivered', 'Courier Placed', 'Processing', 'Cancelled'] as const;
export type OrderBucket = (typeof ORDER_BUCKETS)[number];

export const PERIODS = ['day', 'week', 'month', 'year'] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABELS: Record<Period, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' };

export interface ProductSales {
  name: string;
  units: number;
  revenue: number;
}

/** One calendar day. Every card and chart is an aggregate of these, so their totals always agree. */
export interface DailyRecord {
  /** yyyy-MM-dd */
  date: string;
  /** Cancelled orders are not revenue. */
  revenue: number;
  /** All orders, cancelled ones included. */
  orders: number;
  status: Record<OrderBucket, number>;
  categories: Record<string, number>;
  products: Record<string, { units: number; revenue: number }>;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface Bucket {
  from: string;
  to: string;
  /** Short X-axis text. */
  label: string;
  /** Full tooltip heading. */
  title: string;
  revenue: number;
  orders: number;
  /** Same figures one day, week, month or year earlier; null when the data does not reach that far back. */
  previous: { revenue: number; orders: number } | null;
}

/** An order generated for the sample data set, with a fixed status. */
export interface SampleOrder extends Order {
  sampleStatus: OrderBucket;
}
