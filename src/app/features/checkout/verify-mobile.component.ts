import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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

  protected async verified(): Promise<void> {
    this.verification.remember(this.sentTo());
    this.toast.success('Mobile number verified');
    await this.router.navigateByUrl('/checkout');
  }
}
