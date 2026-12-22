import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Customer, Gender } from '../../../../core/models/customer.model';
import { ToastService } from '../../../../core/services/toast.service';
import { EMAIL_PATTERN, MOBILE_PATTERN, NOT_BLANK } from '../../../../core/utils/validators';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

const today = () => new Date().toISOString().slice(0, 10);
const notFuture = (control: AbstractControl): ValidationErrors | null =>
  control.value && control.value > today() ? { future: true } : null;

@Component({
  selector: 'app-edit-profile',
  imports: [ReactiveFormsModule, ModalComponent],
  templateUrl: './edit-profile.component.html',
})
export class EditProfileComponent implements OnInit {
  readonly customer = input.required<Customer>();
  readonly saved = output<Partial<Customer>>();
  readonly closed = output<void>();

  private readonly toast = inject(ToastService);
  protected readonly attempted = signal(false);
  /** Profile photo as a small data URL. Empty string removes it. */
  protected readonly avatar = signal('');
  protected readonly photoError = signal('');
  protected readonly today = today();
  protected readonly genders: Gender[] = ['Female', 'Male', 'Other', 'Prefer not to say'];

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.pattern(NOT_BLANK)]],
<<<<<<< HEAD
    email: ['', Validators.pattern(EMAIL_PATTERN)],
=======
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
>>>>>>> ace55ef7a90eb12cdc3c487b43bd454586f34502
    mobile: ['', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
    gender: ['' as Gender | ''],
    dateOfBirth: ['', notFuture],
  });

  ngOnInit(): void {
    const { name, email, mobile, gender, dateOfBirth } = this.customer();
    this.form.reset({ name, email, mobile, gender, dateOfBirth });
    this.avatar.set(this.customer().avatar ?? '');
  }

  protected async pickPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return void this.photoError.set('Choose an image file.');
    if (file.size > 5_000_000) return void this.photoError.set('Choose an image under 5 MB.');
    try {
      const bitmap = await createImageBitmap(file);
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const side = Math.min(bitmap.width, bitmap.height);
      canvas.getContext('2d')!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
      this.avatar.set(canvas.toDataURL('image/jpeg', 0.85));
      this.photoError.set('');
    } catch {
      this.photoError.set('That image could not be read.');
    }
  }

  protected showError(key: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[key];
    return control.invalid && (this.attempted() || control.touched);
  }

  protected submit(): void {
    this.attempted.set(true);
    if (this.form.invalid) {
      this.toast.error('Please correct the highlighted fields');
      return;
    }
    const value = this.form.getRawValue();
    this.saved.emit({ ...value, avatar: this.avatar() || undefined, name: value.name.trim(), email: value.email.trim(), mobile: value.mobile.trim() });
  }
}
