import { Component, input } from '@angular/core';
import { LucideCircleCheck } from '@lucide/angular';
import { Flash } from '../data/flash.service';

@Component({
  selector: 'app-flash-banner',
  imports: [LucideCircleCheck],
  template: `
    @if (message(); as flash) {
      <div role="status" class="mb-4 flex gap-2 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
        <svg lucideCircleCheck [size]="18" class="mt-0.5 shrink-0"></svg>
        <p><span class="font-semibold">{{ flash.title }}</span>@if (flash.text) {<span class="block text-[13px]">{{ flash.text }}</span>}</p>
      </div>
    }
  `,
})
export class FlashBannerComponent {
  readonly message = input<Flash | null>(null);
}
