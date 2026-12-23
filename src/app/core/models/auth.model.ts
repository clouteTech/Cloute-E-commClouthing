import { Customer } from './customer.model';

/** Profile of the signed-in user. Extends the customer profile used by the account pages. */
export interface AuthUser extends Customer {
  id: string;
  role: 'customer' | 'admin';
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  /** Milliseconds since the epoch. */
  expiresAt: number;
}

export interface Credentials {
  email: string;
  password: string;
  /** Which login form was used. */
  portal?: 'admin' | 'customer';
}

export interface Registration extends Credentials {
  name: string;
  mobile: string;
}

export type AuthErrorCode = 'INVALID_CREDENTIALS' | 'EMAIL_TAKEN' | 'MOBILE_TAKEN' | 'NOT_FOUND' | 'ACCOUNT_DISABLED' | 'WRONG_PORTAL' | 'UNAVAILABLE' | 'REJECTED';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message: string) {
    super(message);
  }
}
