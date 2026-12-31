import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { LucideX } from '@lucide/angular';

/** Accessible dialog shell: Escape or a click outside closes it. Content is projected. */
@Component({
  selector: 'app-modal',
  imports: [LucideX],
  templateUrl: './modal.component.html',
  host: { '(document:keydown.escape)': 'closed.emit()' },
})
export class ModalComponent {
  readonly heading = input.required<string>();
  /** 'wide' uses most of a large screen, for detailed records; the default suits short forms. */
  readonly size = input<'default' | 'wide'>('default');
  readonly closed = output<void>();
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    afterNextRender(() => this.panel().nativeElement.focus());
  }
}
