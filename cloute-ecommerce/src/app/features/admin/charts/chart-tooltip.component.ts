import { Component, ElementRef, afterRenderEffect, inject, input } from '@angular/core';

/**
 * Floating tooltip. (x, y) is the anchor inside the positioned parent. It flips and clamps so it stays
 * inside the nearest [data-bounds] element (or the parent), and ignores the pointer so it cannot flicker.
 */
@Component({
  selector: 'app-chart-tooltip',
  template: '<ng-content />',
  host: {
    role: 'status',
    class: 'pointer-events-none absolute left-0 top-0 z-20 block w-max max-w-64 rounded-lg bg-slate-900 px-3 py-2 text-xs leading-5 text-white shadow-lg',
  },
})
export class ChartTooltipComponent {
  readonly x = input.required<number>();
  readonly y = input.required<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect(() => {
      const tip = this.host.nativeElement;
      const parent = tip.parentElement!;
      const bounds = parent.closest<HTMLElement>('[data-bounds]') ?? parent;
      const parentBox = parent.getBoundingClientRect();
      const box = bounds.getBoundingClientRect();
      // Allowed area, expressed in the parent's coordinates.
      const minX = box.left - parentBox.left;
      const maxX = box.right - parentBox.left - tip.offsetWidth;
      const minY = box.top - parentBox.top;
      const maxY = box.bottom - parentBox.top - tip.offsetHeight;

      let left = this.x() + 14;
      if (left > maxX) left = this.x() - 14 - tip.offsetWidth;
      let top = this.y() - tip.offsetHeight - 10;
      if (top < minY) top = this.y() + 14;
      tip.style.transform = `translate(${Math.max(minX, Math.min(left, maxX))}px, ${Math.max(minY, Math.min(top, maxY))}px)`;
    });
  }
}
