import { Component, input } from '@angular/core';

const COLOURS: Record<string, string> = {
  Active: 'bg-green-50 text-green-800', Inactive: 'bg-section text-muted', Blocked: 'bg-red-50 text-red-700', Deleted: 'bg-red-50 text-red-700',
};

@Component({
  selector: 'app-status-pill',
  template: `<span class="inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold" [class]="colour()">{{ status() }}</span>`,
})
export class StatusPillComponent {
  readonly status = input.required<string>();
  protected colour(): string {
    return COLOURS[this.status()] ?? '';
  }
}
