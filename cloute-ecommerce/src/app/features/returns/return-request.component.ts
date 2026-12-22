import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideCamera, LucideX } from '@lucide/angular';
import { ReturnEligibility, ReturnLineOption, ReturnType } from '../../core/models/return.model';
import { ReturnService } from '../../core/services/return.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/utils/http-error';
import { compressImage } from '../../core/utils/image-upload';
import { daysLeftText } from '../../core/utils/return-status';
import { NOT_BLANK } from '../../core/utils/validators';

const MAX_PHOTOS = 3;

/** /my-returns/new/:orderId — choose an item, a reason, and whether to return or exchange it. */
@Component({
  selector: 'app-return-request',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink, LucideCamera, LucideX],
  templateUrl: './return-request.component.html',
})
export class ReturnRequestComponent {
  private readonly returns = inject(ReturnService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly orderId = input.required<string>();
  /** Optional ?line=<line key> to preselect an item. */
  readonly line = input<string>();

  protected readonly data = signal<ReturnEligibility | null>(null);
  protected readonly failure = signal('');
  protected readonly selectedKey = signal<string | null>(null);
  protected readonly photos = signal<string[]>([]);
  protected readonly photoError = signal('');
  protected readonly attempted = signal(false);
  protected readonly sending = signal(false);
  protected readonly maxPhotos = MAX_PHOTOS;
  protected readonly daysLeftText = daysLeftText;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    type: ['return' as ReturnType],
    reason: ['', Validators.required],
    note: ['', Validators.maxLength(500)],
    size: [''],
    color: [''],
  });

  protected readonly selected = computed<ReturnLineOption | undefined>(() => this.data()?.lines.find((l) => l.key === this.selectedKey()));
  protected readonly type = signal<ReturnType>('return');

  constructor() {
    this.form.controls.type.valueChanges.subscribe((t) => this.type.set(t));
    effect(() => {
      const id = this.orderId();
      this.data.set(null);
      this.failure.set('');
      void this.returns.eligibility(id).then(
        (data) => {
          this.data.set(data);
          const wanted = data.lines.find((l) => l.key === this.line() && l.canRequest) ?? data.lines.find((l) => l.canRequest);
          this.selectedKey.set(wanted?.key ?? null);
        },
        (error) => this.failure.set(errorMessage(error)),
      );
    });
  }

  protected choose(key: string): void {
    this.selectedKey.set(key);
    this.form.patchValue({ size: '', color: '' });
  }

  protected async addPhotos(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    this.photoError.set('');
    for (const file of files) {
      if (this.photos().length >= MAX_PHOTOS) return void this.photoError.set(`You can attach up to ${MAX_PHOTOS} photos.`);
      if (!file.type.startsWith('image/') || file.size > 8_000_000) {
        this.photoError.set('Choose image files under 8 MB.');
        continue;
      }
      try {
        const photo = await compressImage(file);
        this.photos.update((list) => [...list, photo]);
      } catch {
        this.photoError.set('One of the images could not be read.');
      }
    }
  }

  protected removePhoto(index: number): void {
    this.photos.update((list) => list.filter((_, i) => i !== index));
  }

  protected invalid(key: 'reason' | 'note' | 'size' | 'color'): boolean {
    if (!this.attempted()) return false;
    const { reason, note } = this.form.getRawValue();
    if (key === 'reason') return !reason;
    if (key === 'note') return reason === 'Other' && !NOT_BLANK.test(note);
    const variants = this.selected()?.variants;
    return this.type() === 'exchange' && !!variants?.[key === 'size' ? 'sizes' : 'colors'].length && !this.form.controls[key].value;
  }

  protected async submit(): Promise<void> {
    this.attempted.set(true);
    const line = this.selected();
    const value = this.form.getRawValue();
    if (!line) return void this.toast.error('Choose the item you want to return or exchange');
    if (this.invalid('reason') || this.invalid('note') || this.invalid('size') || this.invalid('color')) {
      return void this.toast.error('Please complete the highlighted fields');
    }
    this.sending.set(true);
    const created = await this.returns.create({
      orderId: this.orderId(),
      lineKey: line.key,
      type: value.type,
      reason: value.reason,
      note: value.note.trim(),
      evidence: this.photos(),
      exchange: value.type === 'exchange' ? { size: value.size || undefined, color: value.color || undefined } : undefined,
    });
    this.sending.set(false);
    if (!created) return;
    this.toast.success(`Your ${created.type} request ${created.id} has been submitted`);
    void this.router.navigate(['/my-returns', created.id]);
  }
}
