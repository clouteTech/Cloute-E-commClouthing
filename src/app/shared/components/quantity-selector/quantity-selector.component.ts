import { Component, input, output } from '@angular/core';
import { LucideMinus, LucidePlus } from '@lucide/angular';

@Component({
  selector: 'app-quantity-selector',
  imports: [LucideMinus, LucidePlus],
  template: `
    <div class="flex items-center gap-1">
      <button type="button" class="grid size-10 place-items-center rounded-full bg-section disabled:opacity-40" [attr.aria-label]="'Decrease quantity of ' + label()" [disabled]="value() <= 1" (click)="valueChange.emit(value() - 1)"><svg lucideMinus [size]="14"></svg></button>
      <span class="w-8 text-center text-sm font-semibold" aria-live="polite">{{ value() }}</span>
      <button type="button" class="grid size-10 place-items-center rounded-full bg-section disabled:opacity-40" [attr.aria-label]="'Increase quantity of ' + label()" [disabled]="value() >= max()" (click)="valueChange.emit(value() + 1)"><svg lucidePlus [size]="14"></svg></button>
    </div>
  `,
})
export class QuantitySelectorComponent {
  readonly value = input.required<number>();
  readonly label = input('item');
  readonly max = input(10);
  readonly valueChange = output<number>();
}
