/**
 * Frontend-only demo mode. While true, no request reaches a server: products come from
 * core/data and every other /api call is answered in the browser by demo-api.interceptor.ts.
 * Set to false to use the backend in /server again.
 */
export const DEMO_MODE: boolean = false;

/** No SMS is sent in demo mode. This code verifies any mobile number. */
export const DEMO_OTP = '123456';
