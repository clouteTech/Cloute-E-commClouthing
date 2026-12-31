import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal, untracked, computed } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { DeliveryQuote } from '../models/delivery.model';
import { PINCODE_PATTERN } from '../utils/validators';
import { PINCODE_MESSAGES } from '../delivery/pincode-directory';
import { AuthService } from './auth.service';

const PINCODE_KEY = 'cloute.pincode';

/** The pincode being shopped for, and the server's delivery quote for it. Cleared when the user changes. */
@Injectable({ providedIn: 'root' })
export class DeliveryService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private request = 0;

  readonly quote = signal<DeliveryQuote | null>(null);
  readonly checking = signal(false);
  private readonly userId = computed(() => this.auth.user()?.id ?? null);

  constructor() {
    let previous = this.userId();
    effect(() => {
      const next = this.userId();
      // A guest logging in keeps the pincode; leaving an account forgets it.
      if (previous && previous !== next) untracked(() => this.clear());
      previous = next;
    });
    const saved = read();
    if (saved) void this.check(saved);
    // The Masters can change while a customer browses: ask again now and then, and when the tab is shown again.
    if (typeof document !== 'undefined') {
      const again = () => document.visibilityState === 'visible' && this.quote() && !this.checking() && void this.check(this.quote()!.pincode, true);
      setInterval(again, 60_000);
      document.addEventListener('visibilitychange', again);
    }
  }

  /** Asks the server (which reads the Bangalore and Chennai masters) for this pincode. `quiet` re-checks without a busy state or an error. */
  async check(pincode: string, quiet = false): Promise<DeliveryQuote | null> {
    const code = pincode.trim();
    const request = ++this.request;
    if (!PINCODE_PATTERN.test(code)) {
      this.checking.set(false);
      this.quote.set({ pincode: code, serviceable: false, message: code ? PINCODE_MESSAGES.format : PINCODE_MESSAGES.required });
      return this.quote();
    }
    if (!quiet) this.checking.set(true);
    let result: DeliveryQuote;
    try {
      result = await firstValueFrom(this.http.get<DeliveryQuote>('/api/delivery/quote', { params: { pincode: code } }));
      write(code);
    } catch {
      if (quiet) return null; // keep what is shown
      result = { pincode: code, serviceable: false, message: 'Could not check delivery just now. Please try again.' };
    }
    if (request !== this.request) return null; // a newer check replaced this one
    this.quote.set(result);
    this.checking.set(false);
    return result;
  }

  /**
   * Delivery charge for the order, or null until a serviceable pincode is known. It depends on the location only
   * (config/delivery-zones.ts): there is no free delivery, whatever the order value.
   */
  chargeFor(_amount: number): number | null {
    const quote = this.quote();
    if (!quote?.serviceable) return null;
    return quote.standardCharge ?? quote.charge ?? 0;
  }

  clear(): void {
    this.request++;
    this.quote.set(null);
    this.checking.set(false);
    write('');
  }
}

function read(): string {
  try {
    return sessionStorage.getItem(PINCODE_KEY) ?? '';
  } catch {
    return '';
  }
}

function write(value: string): void {
  try {
    if (value) sessionStorage.setItem(PINCODE_KEY, value);
    else sessionStorage.removeItem(PINCODE_KEY);
  } catch {
    // Storage is unavailable: the pincode lasts until the page is closed.
  }
}
