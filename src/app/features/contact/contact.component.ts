import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/config/site.config';
import { ToastService } from '../../core/services/toast.service';
import { EMAIL_PATTERN } from '../../core/utils/validators';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './contact.component.html',
})
export class ContactComponent {
  private readonly toast = inject(ToastService);
  protected readonly site = SITE;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    message: ['', [Validators.required, Validators.minLength(10)]],
  });
  protected readonly attempted = signal(false);

  protected send(): void {
    this.attempted.set(true);
    if (this.form.invalid) return;
    this.toast.info('Your details are valid. Connect a contact API to deliver messages.');
    this.form.reset();
    this.attempted.set(false);
  }
}
