import { Component, computed, input } from '@angular/core';
import { OrderBucket } from '../analytics/analytics.models';

const CLASSES: Record<OrderBucket, string> = {
  Delivered: 'bg-green-50 text-green-700',
  'Courier Placed': 'bg-blue-50 text-blue-700',
  Processing: 'bg-orange-50 text-orange-700',
  Cancelled: 'bg-red-50 text-red-700',
};

@Component({
  selector: 'app-status-badge',
  template: '<span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>{{ status() }}',
  host: {
    class: 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold',
    '[class]': 'classes()',
  },
})
export class StatusBadgeComponent {
  readonly status = input.required<OrderBucket>();
  protected readonly classes = computed(() => CLASSES[this.status()]);
}
