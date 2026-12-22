import { formatRupees } from '../data/month.utils';

export const rupees = formatRupees;
export const count = (value: number) => Math.round(value).toLocaleString('en-IN');

/** Indian short form for axes: ₹50K, ₹2.5L, ₹1.2Cr. */
export function shortRupees(value: number): string {
  const trim = (n: number) => `${+n.toFixed(2)}`;
  if (value >= 10_000_000) return `₹${trim(value / 10_000_000)}Cr`;
  if (value >= 100_000) return `₹${trim(value / 100_000)}L`;
  if (value >= 1000) return `₹${trim(value / 1000)}K`;
  return `₹${Math.round(value)}`;
}

/** A clean axis maximum that divides into three readable steps. */
export function niceMax(max: number): number {
  if (max <= 3) return 3;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 1.5, 2, 3, 4.5, 6, 9, 10].map((n) => n * power).find((n) => n >= max)!;
}

export function percentText(current: number, previous: number): string | null {
  if (!previous) return null;
  const change = ((current - previous) / previous) * 100;
  return `${change >= 0 ? '↑' : '↓'} ${Math.abs(change).toFixed(1)}%`;
}

/** Cursor position inside an element. */
export function pointIn(event: PointerEvent | FocusEvent, box: HTMLElement): { x: number; y: number } {
  const rect = box.getBoundingClientRect();
  if (event instanceof PointerEvent) return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  const target = (event.target as Element).getBoundingClientRect();
  return { x: target.left + target.width / 2 - rect.left, y: target.top + target.height / 2 - rect.top };
}
