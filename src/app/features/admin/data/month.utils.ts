import { MonthOption } from './admin.model';

export function monthKey(value: Date | string): string {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(key: string, by: number): string {
  const [year, month] = key.split('-').map(Number);
  return monthKey(new Date(year, month - 1 + by, 1));
}

export function monthName(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}

/** "01–30 Nov 2026" */
export function monthRange(key: string): MonthOption {
  const [year, month] = key.split('-').map(Number);
  const days = new Date(year, month, 0).getDate();
  return { key, label: `01–${days} ${monthName(key)} ${year}` };
}

/** Null when there is nothing to compare against. */
export function percentChange(current: number, previous: number): number | null {
  return previous ? ((current - previous) / previous) * 100 : null;
}

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatRupees = (value: number) => rupees.format(value);
