import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
<<<<<<< HEAD
import { AuthError, Registration } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN, MOBILE_PATTERN, NOT_BLANK, normalizeMobile } from '../../core/utils/validators';
import { OtpVerifyComponent } from '../../shared/components/otp-verify/otp-verify.component';
=======
import { AuthError } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN, MOBILE_PATTERN, NOT_BLANK } from '../../core/utils/validators';
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
<<<<<<< HEAD
  imports: [ReactiveFormsModule, RouterLink, OtpVerifyComponent],
=======
  imports: [ReactiveFormsModule, RouterLink],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
<<<<<<< HEAD
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly method = signal<'mobile' | 'email'>('mobile');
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
=======

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      name: ['', [Validators.required, Validators.pattern(NOT_BLANK)]],
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
      mobile: ['', Validators.pattern(MOBILE_PATTERN)],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly attempted = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
<<<<<<< HEAD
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

  protected otpVerified(): void {
    this.verifiedMobile.set(normalizeMobile(this.mobileForm.getRawValue().mobile));
    this.step.set('verified');
    this.toast.success('Mobile number verified');
  }

  protected changeNumber(): void {
    this.verifiedMobile.set('');
    this.step.set('details');
  }

  protected createWithMobile(): Promise<void> {
    if (!this.verifiedMobile()) return Promise.resolve();
    return this.create({ name: this.mobileForm.getRawValue().name, mobile: this.verifiedMobile(), email: '', password: '' });
  }

  protected async createWithEmail(): Promise<void> {
    this.attempted.set(true);
    if (this.emailForm.invalid) return;
    const { name, email, password } = this.emailForm.getRawValue();
    await this.create({ name, email, password, mobile: '' });
  }

  private async create(registration: Registration): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.register(registration);
      this.toast.success(`Account created. Welcome, ${this.auth.firstName()}`);
=======

  protected async submit(): Promise<void> {
    this.attempted.set(true);
    this.error.set('');
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      const { name, email, mobile, password } = this.form.getRawValue();
      await this.auth.register({ name, email, mobile, password });
      this.toast.success(`Welcome, ${this.auth.firstName()}`);
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(e instanceof AuthError ? e.message : 'Could not create the account. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
