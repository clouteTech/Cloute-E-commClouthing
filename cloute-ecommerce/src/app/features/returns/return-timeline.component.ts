import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { LucideCheck, LucideX } from '@lucide/angular';
import { ReturnRequest } from '../../core/models/return.model';
import { isRejected } from '../../core/utils/return-status';

/** Vertical progress for a request: finished steps are ticked, the current one is highlighted, a rejection ends it in red. */
@Component({
  selector: 'app-return-timeline',
  imports: [DatePipe, LucideCheck, LucideX],
  template: `
    <ol class="space-y-0">
      @for (step of steps(); track step.label; let last = $last) {
        <li class="flex gap-3">
          <div class="flex flex-col items-center">
            <span class="grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs"
              [class]="step.rejected ? 'border-red-600 bg-red-600 text-white' : step.done ? 'border-primary bg-primary text-white' : step.current ? 'border-primary bg-card text-primary' : 'border-line bg-card text-muted'">
              @if (step.rejected) { <svg lucideX [size]="14"></svg> }
              @else if (step.done) { <svg lucideCheck [size]="14"></svg> }
              @else { <span class="size-2 rounded-full" [class]="step.current ? 'bg-primary' : 'bg-line'"></span> }
            </span>
            @if (!last) { <span class="w-0.5 grow" [class]="step.done ? 'bg-primary' : 'bg-line'" style="min-height: 1.5rem"></span> }
          </div>
          <div class="pb-5 text-sm">
            <p [class]="step.rejected ? 'font-semibold text-red-700' : step.done || step.current ? 'font-semibold' : 'text-muted'">{{ step.label }}</p>
            @if (step.event; as e) {
              <p class="text-xs text-muted">{{ e.at | date: 'd MMM y, h:mm a' }}</p>
              @if (e.note) { <p class="mt-0.5 text-xs">{{ e.note }}</p> }
            }
          </div>
        </li>
      }
    </ol>
  `,
})
export class ReturnTimelineComponent {
  readonly request = input.required<ReturnRequest>();

  protected readonly steps = computed(() => {
    const r = this.request();
    const events = new Map((r.events ?? []).map((e) => [e.status, e]));
    const rejected = isRejected(r.status);
    const reached = r.flow.indexOf(r.status);
    // A rejected request shows the steps it did reach, then the rejection.
    const lastReached = rejected ? Math.max(0, ...r.flow.map((s, i) => (events.has(s) ? i : -1))) : reached;
    const shown = r.flow.slice(0, rejected ? lastReached + 1 : r.flow.length).map((label, i) => ({
      label,
      done: i < lastReached || (i === lastReached && !rejected && r.status === r.flow.at(-1)) || (rejected && i <= lastReached),
      current: !rejected && i === lastReached && r.status !== r.flow.at(-1),
      rejected: false,
      event: events.get(label),
    }));
    if (rejected) shown.push({ label: r.status, done: false, current: false, rejected: true, event: events.get(r.status) });
    return shown;
  });
}
