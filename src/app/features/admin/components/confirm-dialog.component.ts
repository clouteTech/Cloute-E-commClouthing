import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { LucideTrash2 } from '@lucide/angular';

@Component({
  selector: 'app-confirm-dialog',
  imports: [LucideTrash2],
  template: `
    <dialog #dialog class="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl bg-card p-6 text-ink shadow-xl backdrop:bg-black/40">
      <span class="grid size-10 place-items-center rounded-lg bg-red-50 text-red-700"><svg lucideTrash2 [size]="18"></svg></span>
      <h2 class="mt-4 text-xl font-bold">{{ heading() }}</h2>
      <p class="mt-2 text-sm text-muted">{{ text() }}</p>
      <p class="mt-3 text-[13px] font-semibold text-red-700">{{ note() }}</p>
      <div class="mt-5 flex justify-end gap-3">
        <button type="button" class="btn-cancel" (click)="dialog.close()">Cancel</button>
        <button type="button" class="btn rounded-lg bg-red-700 text-white hover:bg-red-800" (click)="dialog.close(); confirmed.emit()">{{ action() }}</button>
      </div>
    </dialog>
  `,
})
export class ConfirmDialogComponent {
  readonly heading = input.required<string>();
  readonly text = input.required<string>();
  readonly action = input.required<string>();
  readonly note = input('This action cannot be undone.');
  readonly confirmed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }
}
