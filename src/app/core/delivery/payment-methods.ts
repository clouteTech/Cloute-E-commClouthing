/** The store takes online payment only: Cash on Delivery is not offered. */
export const ONLINE_PAYMENTS = ['UPI', 'Credit/Debit Card', 'Net Banking'] as const;
export type OnlinePayment = (typeof ONLINE_PAYMENTS)[number];
