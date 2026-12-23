/**
 * On by default: mobile OTP login, guest checkout and browser-stored invoices.
 * `npm run start:admin` swaps in demo-mode.backend.ts (see angular.json).
 */
export const DEMO_MODE: boolean = true;

/** No SMS is sent in demo mode. This code verifies any mobile number. */
export const DEMO_OTP = '123456';
