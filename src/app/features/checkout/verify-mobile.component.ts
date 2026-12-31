import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthError } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { MobileVerificationService } from '../../core/services/mobile-verification.service';
import { ToastService } from '../../core/services/toast.service';
import { MOBILE_PATTERN, normalizeMobile } from '../../core/utils/validators';
import { OtpVerifyComponent } from '../../shared/components/otp-verify/otp-verify.component';
import { MobileInputDirective } from '../../shared/directives/mobile-input.directive';

/** Guest checkout: mobile number, then OTP, then payment. No email or password is asked. */
@Component({
  selector: 'app-verify-mobile',
  imports: [ReactiveFormsModule, RouterLink, OtpVerifyComponent, MobileInputDirective],
  templateUrl: './verify-mobile.component.html',
})
export class VerifyMobileComponent {
  protected readonly cart = inject(CartService);
  private readonly verification = inject(MobileVerificationService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly busy = signal(false);

  protected readonly mobile = inject(FormBuilder).nonNullable.control('', [Validators.required, Validators.pattern(MOBILE_PATTERN)]);
  protected readonly attempted = signal(false);
  /** The number waiting for its OTP, or empty on the first step. */
  protected readonly sentTo = signal('');

  protected send(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    if (this.mobile.invalid) return;
    this.sentTo.set(normalizeMobile(this.mobile.value));
    this.toast.success('Demo OTP ready');
  }

  /**
   * OTP verified: the customer is signed in to the account with this number, or a new account is created for it, so the
   * order, address and profile are kept. Checkout then asks for the name and delivery address.
   */
  protected async verified(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const mobile = this.sentTo();
    this.verification.remember(mobile);
    this.toast.success('Mobile number verified');
    try {
      const result = await this.auth.signInWithVerifiedMobile(mobile);
      this.toast.success(result === 'created' ? 'Your Cloute account has been created.' : `Welcome back, ${this.auth.firstName() || 'there'}`);
    } catch (e) {
      // Checkout still works with the verified number alone.
      this.toast.error(e instanceof AuthError ? e.message : 'Could not sign you in. You can still check out with your verified number.');
    } finally {
      this.busy.set(false);
    }
    await this.router.navigateByUrl('/checkout');
  }
}
