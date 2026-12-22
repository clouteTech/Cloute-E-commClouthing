import { Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { DEMO_OTP } from '../../../core/demo/demo-mode';
import { MobileVerificationService } from '../../../core/services/mobile-verification.service';
import { ToastService } from '../../../core/services/toast.service';

const RESEND_SECONDS = 30;

/** The "Verify Your Mobile Number" step, shared by login, registration and guest checkout. */
@Component({
  selector: 'app-otp-verify',
  templateUrl: './otp-verify.component.html',
})
export class OtpVerifyComponent {
  private readonly verification = inject(MobileVerificationService);
  private readonly toast = inject(ToastService);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  private timer: ReturnType<typeof setInterval> | undefined;

  /** 10-digit number the code was "sent" to. */
  readonly mobile = input.required<string>();
  readonly busy = input(false);
  readonly verified = output<void>();
  readonly changeNumber = output<void>();

  protected readonly demoOtp = DEMO_OTP;
  protected readonly code = signal('');
  protected readonly error = signal('');
  protected readonly seconds = signal(RESEND_SECONDS);

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
    afterNextRender(() => {
      this.box().nativeElement.focus();
      this.countdown();
    });
  }

  protected type(input: HTMLInputElement): void {
    input.value = input.value.replace(/\D/g, '').slice(0, 6);
    this.code.set(input.value);
    this.error.set('');
  }

  protected verify(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    if (this.code().length !== 6) return this.error.set('Enter the 6-digit OTP.');
    if (!this.verification.matches(this.code())) {
      this.error.set('That OTP is not correct. Please try again.');
      this.toast.error('Invalid OTP');
      this.box().nativeElement.select();
      return;
    }
    this.verified.emit();
  }

  protected resend(): void {
    this.code.set('');
    this.error.set('');
    this.box().nativeElement.value = '';
    this.box().nativeElement.focus();
    this.toast.success(`Demo OTP resent. Use ${DEMO_OTP}`);
    this.countdown();
  }

  /** Screen countdown only: no requests are made. */
  private countdown(): void {
    clearInterval(this.timer);
    this.seconds.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      this.seconds.update((s) => s - 1);
      if (this.seconds() <= 0) clearInterval(this.timer);
    }, 1000);
  }
}
