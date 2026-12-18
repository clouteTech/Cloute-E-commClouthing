import { Injectable, computed, inject } from '@angular/core';
import { Customer } from '../models/customer.model';
import { AuthService } from './auth.service';

const SIGNED_OUT: Customer = { name: '', email: '', mobile: '', gender: '', dateOfBirth: '', accountType: '' };

/** The signed-in customer's profile, read from the authenticated user. Empty when nobody is signed in. */
@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly auth = inject(AuthService);

  readonly customer = computed<Customer>(() => this.auth.user() ?? SIGNED_OUT);

  update(changes: Partial<Omit<Customer, 'accountType'>>): Promise<void> {
    return this.auth.updateProfile(changes);
  }
}
