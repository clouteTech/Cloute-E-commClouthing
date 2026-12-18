import { DateRange, Period } from './analytics.models';

/** Dates are handled as local yyyy-MM-dd strings, which also sort correctly. */
export function toKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);
}

export const startOfMonth = (key: string) => `${key.slice(0, 7)}-01`;

export function endOfMonth(key: string): string {
  const date = fromKey(key);
  return toKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

/** Keeps month ends as month ends, and never overflows (31 Mar - 1 month = 28/29 Feb). */
export function addMonths(key: string, months: number): string {
  const date = fromKey(key);
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const last = fromKey(endOfMonth(toKey(first))).getDate();
  const day = key === endOfMonth(key) ? last : Math.min(date.getDate(), last);
  return toKey(new Date(first.getFullYear(), first.getMonth(), day));
}

/** Weeks start on Monday. */
export const startOfWeek = (key: string) => addDays(key, -((fromKey(key).getDay() + 6) % 7));

export const clampKey = (key: string, range: DateRange) => (key < range.from ? range.from : key > range.to ? range.to : key);

const format = (key: string, options: Intl.DateTimeFormatOptions) => fromKey(key).toLocaleDateString('en-IN', options);

export const longDate = (key: string) => format(key, { day: 'numeric', month: 'long', year: 'numeric' });
export const shortDate = (key: string) => format(key, { day: '2-digit', month: 'short' });

/** "01–31 Dec 2026", "01 Nov – 31 Dec 2026" or "01 Jan 2024 – 31 Dec 2026". */
export function rangeLabel({ from, to }: DateRange): string {
  const end = format(to, { day: '2-digit', month: 'short', year: 'numeric' });
  if (from === to) return end;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${from.slice(8)}–${end}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${shortDate(from)} – ${end}`;
  return `${format(from, { day: '2-digit', month: 'short', year: 'numeric' })} – ${end}`;
}

export function bucketKey(date: string, period: Period): string {
  if (period === 'day') return date;
  if (period === 'week') return startOfWeek(date);
  return date.slice(0, period === 'month' ? 7 : 4);
}

export function shiftByPeriod(key: string, period: Period): string {
  if (period === 'day') return addDays(key, -1);
  if (period === 'week') return addDays(key, -7);
  return addMonths(key, period === 'month' ? -1 : -12);
}
