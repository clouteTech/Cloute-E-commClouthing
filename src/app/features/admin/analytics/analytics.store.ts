import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { AdminOrdersStore } from '../data/admin-orders.store';
import { ProductService } from '../../../core/services/product.service';
import { UserStore } from '../data/user.store';
import { Bucket, DailyRecord, DateRange, ORDER_BUCKETS, Period, ProductSales } from './analytics.models';
import {
  addDays, addMonths, bucketKey, clampKey, daysBetween, endOfMonth, fromKey, longDate, rangeLabel,
  shiftByPeriod, shortDate, startOfMonth, startOfWeek, toKey,
} from './date.utils';
import { isCompleteOrder } from './order.utils';
import { SAMPLE_CATEGORIES, sampleDays, sampleOrdersFor, sampleSnapshot } from './sample-data';
import { storeDays } from './store-data';

/**
 * The single data source and filter state for the console.
 * To connect an analytics API, replace the `days` computed with its response (an array of DailyRecord).
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsStore {
  private readonly orderStore = inject(AdminOrdersStore);
  private readonly catalogue = inject(ProductService);
  private readonly users = inject(UserStore).users;

  readonly savedOrders = computed(() => this.orderStore.orders().filter(isCompleteOrder));

  /**
   * False: real orders from the server. True: generated sample data, so the console is never empty.
   * Starts on sample data while the store has no orders and switches to real orders once there are some.
   * The toggle still changes it; that choice lasts until the store gains its first order or loses its last.
   */
  readonly sample = linkedSignal({ source: () => this.savedOrders().length === 0, computation: (empty: boolean) => empty });
  readonly period = signal<Period>('month');
  /** Monthly shows a single month day by day; a longer range is grouped by month. */
  readonly grouping = computed<Period>(() => {
    const { from, to } = this.range();
    return this.period() === 'month' && from.slice(0, 7) === to.slice(0, 7) ? 'day' : this.period();
  });

  private readonly days = computed<readonly DailyRecord[]>(() =>
    this.sample() ? sampleDays() : storeDays(this.savedOrders(), (id) => this.catalogue.categoryName(id)),
  );

  /** First and last day that have data. */
  readonly bounds = computed<DateRange>(() => ({ from: this.days()[0].date, to: this.days()[this.days().length - 1].date }));

  /** Starts on the latest month, and returns there when the data source changes. */
  readonly range = linkedSignal<boolean, DateRange>({
    source: this.sample,
    computation: () => ({ from: startOfMonth(this.bounds().to), to: this.bounds().to }),
  });

  readonly label = computed(() => rangeLabel(this.range()));

  setRange(from: string, to: string): void {
    if (!from || !to) return;
    const [a, b] = from <= to ? [from, to] : [to, from];
    this.range.set({ from: clampKey(a, this.bounds()), to: clampKey(b, this.bounds()) });
  }

  /** Changes the view, with a date range that suits it: 7 days, 12 weeks, one month, or all years. */
  selectPeriod(period: Period): void {
    const end = this.range().to;
    const ranges: Record<Period, DateRange> = {
      day: { from: addDays(end, -6), to: end },
      week: { from: addDays(startOfWeek(end), -77), to: end },
      month: { from: startOfMonth(end), to: endOfMonth(end) },
      year: this.bounds(),
    };
    this.period.set(period);
    this.setRange(ranges[period].from, ranges[period].to);
  }

  private slice(from: string, to: string): readonly DailyRecord[] {
    const first = this.bounds().from;
    return this.days().slice(Math.max(0, daysBetween(first, from)), Math.max(0, daysBetween(first, to) + 1));
  }

  readonly selected = computed(() => this.slice(this.range().from, this.range().to));

  readonly totals = computed(() => sum(this.selected()));

  /** The period of equal length just before the selection (whole months compare with whole months). */
  readonly previousRange = computed<DateRange | null>(() => {
    const { from, to } = this.range();
    let previous: DateRange;
    if (from === startOfMonth(from) && to === endOfMonth(to)) {
      const months = (fromKey(to).getFullYear() - fromKey(from).getFullYear()) * 12 + fromKey(to).getMonth() - fromKey(from).getMonth() + 1;
      previous = { from: addMonths(from, -months), to: addDays(from, -1) };
    } else {
      previous = { from: addDays(from, -daysBetween(from, to) - 1), to: addDays(from, -1) };
    }
    return previous.from >= this.bounds().from ? previous : null;
  });

  readonly previousTotals = computed(() => {
    const previous = this.previousRange();
    return previous ? sum(this.slice(previous.from, previous.to)) : null;
  });

  readonly comparisonLabel = computed(() => {
    const { from, to } = this.range();
    return from.slice(0, 7) === to.slice(0, 7) && from === startOfMonth(from) && to === endOfMonth(to)
      ? 'vs. last month'
      : 'vs. previous period';
  });

  readonly buckets = computed(() => this.group(this.grouping()));

  /** Grouping for the overview and the card sparklines: fine for short ranges, coarser for long ones. */
  readonly autoPeriod = computed<Period>(() => {
    const length = this.selected().length;
    return length <= 92 ? 'day' : length <= 400 ? 'week' : 'month';
  });
  readonly overview = computed(() => this.group(this.autoPeriod()));

  private group(period: Period): Bucket[] {
    const groups = new Map<string, DailyRecord[]>();
    for (const day of this.selected()) {
      const key = bucketKey(day.date, period);
      const group = groups.get(key);
      if (group) group.push(day);
      else groups.set(key, [day]);
    }
    const { from: rangeFrom, to: rangeTo } = this.range();
    const manyMonths = rangeFrom.slice(0, 7) !== rangeTo.slice(0, 7);
    const manyYears = rangeFrom.slice(0, 4) !== rangeTo.slice(0, 4);

    return [...groups.values()].map((days) => {
      const from = days[0].date;
      const to = days[days.length - 1].date;
      const date = fromKey(from);
      const month = date.toLocaleDateString('en-IN', { month: 'short' });
      const labels: Record<Period, [string, string]> = {
        day: [manyMonths ? shortDate(from) : from.slice(8), longDate(from)],
        week: [shortDate(from), from === to ? longDate(from) : `${shortDate(from)} – ${longDate(to)}`],
        month: [
          manyYears ? `${month} ${from.slice(2, 4)}` : month,
          from === startOfMonth(from) && to === endOfMonth(to)
            ? date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
            : rangeLabel({ from, to }),
        ],
        year: [from.slice(0, 4), from.endsWith('-01-01') && to.endsWith('-12-31') ? from.slice(0, 4) : rangeLabel({ from, to })],
      };
      const [label, title] = labels[period];
      const earlierFrom = shiftByPeriod(from, period);
      const earlier = earlierFrom >= this.bounds().from ? sum(this.slice(earlierFrom, shiftByPeriod(to, period))) : null;
      const { revenue, orders } = sum(days);
      return { from, to, label, title, revenue, orders, previous: earlier && { revenue: earlier.revenue, orders: earlier.orders } };
    });
  }

  /**
   * Order Statistics. For a single whole month the design shows a longer fulfilment period,
   * so it covers the four months ending there; any other range is used as it is.
   */
  readonly statisticsRange = computed<DateRange>(() => {
    const { from, to } = this.range();
    const wholeMonth = from === startOfMonth(from) && to === endOfMonth(from);
    return wholeMonth ? { from: clampKey(addMonths(from, -3), this.bounds()), to } : { from, to };
  });
  readonly statistics = computed(() => sum(this.slice(this.statisticsRange().from, this.statisticsRange().to)).status);

  readonly categorySales = computed(() => {
    const totals = new Map<string, number>(this.sample() ? SAMPLE_CATEGORIES.map((c) => [c, 0]) : []);
    for (const day of this.selected()) {
      for (const [name, value] of Object.entries(day.categories)) totals.set(name, (totals.get(name) ?? 0) + value);
    }
    const all = [...totals.values()].reduce((a, b) => a + b, 0);
    return [...totals]
      .map(([name, revenue]) => ({ name, revenue, share: all ? (revenue / all) * 100 : 0 }))
      .sort((a, b) => (this.sample() ? 0 : b.revenue - a.revenue));
  });

  /** Best five by units sold. */
  readonly topProducts = computed<ProductSales[]>(() => {
    const totals = new Map<string, ProductSales>();
    for (const day of this.selected()) {
      for (const [name, value] of Object.entries(day.products)) {
        const entry = totals.get(name) ?? { name, units: 0, revenue: 0 };
        entry.units += value.units;
        entry.revenue += value.revenue;
        totals.set(name, entry);
      }
    }
    return [...totals.values()].filter((p) => p.units).sort((a, b) => b.units - a.units).slice(0, 5);
  });

  /** Users and catalogue size at the end of a day. Null before the data starts. */
  snapshot(date: string): { users: number; products: number } | null {
    if (this.sample()) return sampleSnapshot(date);
    return {
      users: this.users().filter((u) => toKey(new Date(u.joinedAt)) <= date).length,
      products: this.catalogue.products().length,
    };
  }

  /** Every order in the selected range, newest first. */
  readonly orders = computed(() => {
    if (this.sample()) return [...this.selected()].reverse().flatMap((day) => [...sampleOrdersFor(day)].reverse());
    const { from, to } = this.range();
    return this.savedOrders()
      .filter((o) => {
        const key = toKey(new Date(o.placedAt));
        return key >= from && key <= to;
      })
      .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  });

  /** "December", or the date range when it is not one whole month. */
  readonly periodName = computed(() => {
    const { from, to } = this.range();
    return from === startOfMonth(from) && to === endOfMonth(from) ? fromKey(from).toLocaleDateString('en-IN', { month: 'long' }) : this.label();
  });

  /** The newest orders only, without building the whole list. */
  readonly latestOrders = computed(() => {
    if (!this.sample()) return this.orders().slice(0, 5);
    const newest = this.selected()[this.selected().length - 1];
    return newest ? [...sampleOrdersFor(newest)].reverse().slice(0, 5) : [];
  });
}

function sum(days: readonly DailyRecord[]) {
  const total = { revenue: 0, orders: 0, status: { Delivered: 0, 'Courier Placed': 0, Processing: 0, Cancelled: 0 } };
  for (const day of days) {
    total.revenue += day.revenue;
    total.orders += day.orders;
    for (const bucket of ORDER_BUCKETS) total.status[bucket] += day.status[bucket];
  }
  return total;
}
