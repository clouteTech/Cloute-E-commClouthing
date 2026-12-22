import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthError } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
<<<<<<< HEAD
import { EMAIL_PATTERN, MOBILE_PATTERN, normalizeMobile } from '../../core/utils/validators';
import { OtpVerifyComponent } from '../../shared/components/otp-verify/otp-verify.component';
import { DEMO_MODE } from '../../core/demo/demo-mode';
=======
import { EMAIL_PATTERN } from '../../core/utils/validators';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
import { safeReturnUrl } from './return-url';

@Component({
  selector: 'app-login',
<<<<<<< HEAD
  imports: [ReactiveFormsModule, RouterLink, OtpVerifyComponent],
=======
  imports: [ReactiveFormsModule, RouterLink],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    password: ['', Validators.required],
  });
<<<<<<< HEAD
  /** Mobile OTP login exists only in the demo: the backend has no OTP endpoint. */
  protected readonly otpAvailable = DEMO_MODE;
  protected readonly method = signal<'mobile' | 'email'>(DEMO_MODE ? 'mobile' : 'email');
  protected readonly mobile = inject(FormBuilder).nonNullable.control('', [Validators.required, Validators.pattern(MOBILE_PATTERN)]);
  protected readonly sentTo = signal('');
=======
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  protected readonly attempted = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

<<<<<<< HEAD
  protected choose(method: 'mobile' | 'email'): void {
    this.method.set(method);
    this.sentTo.set('');
    this.attempted.set(false);
    this.error.set('');
  }

  protected sendOtp(event: Event): void {
    event.preventDefault();
    this.attempted.set(true);
    this.error.set('');
    if (this.mobile.invalid) return;
    this.sentTo.set(normalizeMobile(this.mobile.value));
    this.toast.success('Demo OTP ready');
  }

  protected otpVerified(): Promise<void> {
    return this.signIn(() => this.auth.loginWithMobile(this.sentTo()));
  }

  protected async submit(): Promise<void> {
    this.attempted.set(true);
    this.error.set('');
    if (this.form.invalid) return;
    await this.signIn(() => this.auth.login(this.form.getRawValue()));
  }

  private async signIn(attempt: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await attempt();
=======
  protected async submit(): Promise<void> {
    this.attempted.set(true);
    this.error.set('');
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      await this.auth.login(this.form.getRawValue());
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      this.toast.success(`Welcome, ${this.auth.firstName()}`);
      await this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
    } catch (e) {
      this.error.set(e instanceof AuthError ? e.message : 'Could not log in. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
