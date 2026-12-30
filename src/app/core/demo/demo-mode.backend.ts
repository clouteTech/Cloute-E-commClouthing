/** Used by the "backend" configuration: the server in /server answers every request. */
export const DEMO_MODE: boolean = false;

/** No SMS is sent in demo mode. This code verifies any mobile number. */
export const DEMO_OTP = '123456';

/** The browser store behind demo mode, read and written by core/demo/demo-api.interceptor.ts. */
export const DEMO_DB_KEY = 'cloute.demo.db';
