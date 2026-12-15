import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  template: '{{ initials() }}',
  host: {
    class: 'grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-white',
    'aria-hidden': 'true',
  },
})
export class AvatarComponent {
  readonly name = input.required<string>();
  protected readonly initials = computed(() =>
    this.name().split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
  );
}
