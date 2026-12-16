import { Customer } from './customer.model';

/** Profile of the signed-in user. Extends the customer profile used by the account pages. */
export interface AuthUser extends Customer {
  id: string;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface Registration extends Credentials {
  name: string;
  mobile: string;
}

export type AuthErrorCode = 'INVALID_CREDENTIALS' | 'EMAIL_TAKEN' | 'UNAVAILABLE';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message: string) {
    super(message);
  }
}
