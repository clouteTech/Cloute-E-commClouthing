import { Component, input, output } from '@angular/core';
import { ModalComponent } from '../modal/modal.component';

/** Confirmation step for destructive actions. Replaces window.confirm. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [ModalComponent],
  templateUrl: './confirm-dialog.component.html',
})
export class ConfirmDialogComponent {
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Keep it');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
