import { Directive, ElementRef, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

/**
 * Keeps a mobile number field to at most 10 digits while typing or pasting.
 * A pasted or autofilled "+91" or leading "0" is dropped, so "+91 98765 43210" becomes "9876543210".
 */
@Directive({
  selector: 'input[appMobileInput]',
  host: { type: 'tel', inputmode: 'numeric', maxlength: '10' },
})
export class MobileInputDirective {
  private readonly control = inject(NgControl, { optional: true, self: true });
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef);

  @HostListener('input')
  protected onInput(): void {
    const input = this.el.nativeElement;
    let digits = input.value.replace(/\D/g, '');
    if (digits.length > 10) digits = digits.replace(/^(91|0)/, '');
    digits = digits.slice(0, 10);
    if (digits === input.value) return;
    input.value = digits;
    this.control?.control?.setValue(digits);
  }
}
