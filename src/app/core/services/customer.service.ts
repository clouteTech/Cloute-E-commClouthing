import { Injectable, effect, signal } from '@angular/core';
import { Customer } from '../models/customer.model';
import { readStorage, writeStorage } from '../utils/storage';

const STORAGE_KEY = 'cloute.customer';

const DEFAULT_CUSTOMER: Customer = {
  name: 'Prema',
  email: 'prema@example.com',
  mobile: '+91 90000 01234',
  gender: 'Female',
  dateOfBirth: '1995-05-14',
  accountType: 'CLOUTE customer',
};

/** Sign-in is not connected yet, so the profile is kept in this browser. Replace with an API. */
@Injectable({ providedIn: 'root' })
export class CustomerService {
  readonly customer = signal<Customer>(this.restore());

  constructor() {
    effect(() => writeStorage(STORAGE_KEY, this.customer()));
  }

  update(changes: Partial<Omit<Customer, 'accountType'>>): void {
    this.customer.update((c) => ({ ...c, ...changes }));
  }

  private restore(): Customer {
    const saved = readStorage(STORAGE_KEY) as Partial<Customer> | null;
    return saved && typeof saved.name === 'string' && typeof saved.email === 'string'
      ? { ...DEFAULT_CUSTOMER, ...saved }
      : DEFAULT_CUSTOMER;
  }
}
