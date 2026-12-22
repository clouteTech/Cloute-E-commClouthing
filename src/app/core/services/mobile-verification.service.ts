import { Injectable, signal } from '@angular/core';
import { DEMO_OTP } from '../demo/demo-mode';
import { normalizeMobile } from '../utils/validators';

/** Kept for this browser tab only: survives a refresh, ends when the tab is closed. */
const KEY = 'cloute.demo.verifiedMobile';

/**
 * Simulated mobile verification. No SMS is sent and nothing is proved: replace with a real
 * OTP service on the server before going live.
 */
@Injectable({ providedIn: 'root' })
export class MobileVerificationService {
  /** The guest's verified 10-digit mobile number, used to allow guest checkout. */
  readonly verifiedMobile = signal<string | null>(read());

  matches(code: string): boolean {
    return code === DEMO_OTP;
  }

  remember(mobile: string): void {
    const value = normalizeMobile(mobile);
    this.verifiedMobile.set(value);
    try {
      sessionStorage.setItem(KEY, value);
    } catch {
      // Storage is unavailable: verification lasts until the page is reloaded.
    }
  }

  clear(): void {
    this.verifiedMobile.set(null);
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing stored.
    }
  }
}

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
