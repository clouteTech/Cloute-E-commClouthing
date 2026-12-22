import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthError } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN, MOBILE_PATTERN, NOT_BLANK } from '../../core/utils/validators';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      name: ['', [Validators.required, Validators.pattern(NOT_BLANK)]],
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
      mobile: ['', Validators.pattern(MOBILE_PATTERN)],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  protected readonly attempted = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async submit(): Promise<void> {
    this.attempted.set(true);
    this.error.set('');
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      const { name, email, mobile, password } = this.form.getRawValue();
      await this.auth.register({ name, email, mobile, password });
      this.toast.success(`Welcome, ${this.auth.firstName()}`);
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(e instanceof AuthError ? e.message : 'Could not create the account. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
