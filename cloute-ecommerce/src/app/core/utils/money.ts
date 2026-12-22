const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rupees with two decimals and Indian digit grouping, e.g. ₹1,23,456.00. */
export const formatInr = (value: number): string => inr.format(value);
