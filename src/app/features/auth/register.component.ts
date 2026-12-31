import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthError, Registration } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN, MOBILE_PATTERN, NOT_BLANK, normalizeMobile } from '../../core/utils/validators';
import { DEMO_MODE } from '../../core/demo/demo-mode';
import { OtpVerifyComponent } from '../../shared/components/otp-verify/otp-verify.component';
import { MobileInputDirective } from '../../shared/directives/mobile-input.directive';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, OtpVerifyComponent, MobileInputDirective],
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Mobile OTP sign-up exists only in the demo: the backend needs an email and password. */
  protected readonly otpAvailable = DEMO_MODE;
  protected readonly method = signal<'mobile' | 'email'>(DEMO_MODE ? 'mobile' : 'email');
  /** Mobile sign-up steps: details, then OTP, then Create Account. */
  protected readonly step = signal<'details' | 'otp' | 'verified'>('details');
  protected readonly mobileForm = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(NOT_BLANK)]],
    mobile: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
  });
  protected readonly emailForm = this.fb.group(
    {
      name: this.fb.control('', [Validators.required, Validators.pattern(NOT_BLANK)]),
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
      // Required where customers log in by mobile OTP, so an email account can be found by its number too.
      mobile: ['', DEMO_MODE ? [Validators.required, Validators.pattern(MOBILE_PATTERN)] : Validators.pattern(MOBILE_PATTERN)],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly attempted = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly verifiedMobile = signal('');

  protected choose(method: 'mobile' | 'email'): void {
    this.method.set(method);
    this.step.set('details');
    this.attempted.set(false);
    this.error.set('');
  }

  protected sendOtp(): void {
    this.attempted.set(true);
    this.error.set('');
    if (this.mobileForm.invalid) return;
    this.step.set('otp');
    this.toast.success('Demo OTP ready');
  }

  protected normalized(): string {
    return normalizeMobile(this.mobileForm.getRawValue().mobile);
  }

  /** The account is created as soon as the OTP is verified; the button on the verified step is only a retry. */
  protected otpVerified(): Promise<void> {
    this.verifiedMobile.set(normalizeMobile(this.mobileForm.getRawValue().mobile));
    this.step.set('verified');
    this.toast.success('Mobile number verified');
    return this.createWithMobile();
  }

  protected changeNumber(): void {
    this.verifiedMobile.set('');
    this.step.set('details');
  }

  /** A number that already has an account signs in to it: no second account is made. */
  protected async createWithMobile(): Promise<void> {
    const mobile = this.verifiedMobile();
    if (!mobile || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.auth.signInWithVerifiedMobile(mobile, this.mobileForm.getRawValue().name);
      this.toast.success(
        result === 'created'
          ? `Your Cloute account has been created. Welcome, ${this.auth.firstName()}`
          : `This number already has an account. Welcome back, ${this.auth.firstName() || 'there'}`,
      );
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof AuthError ? e.message : 'Could not create the account. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async createWithEmail(): Promise<void> {
    this.attempted.set(true);
    if (this.emailForm.invalid) return;
    const { name, email, mobile, password } = this.emailForm.getRawValue();
    await this.create({ name, email, password, mobile: normalizeMobile(mobile) });
  }

  private async create(registration: Registration): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.register(registration);
      this.toast.success(`Account created. Welcome, ${this.auth.firstName()}`);
      // replaceUrl: Back must not return to the sign-up form of an account that now exists.
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof AuthError ? e.message : 'Could not create the account. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
